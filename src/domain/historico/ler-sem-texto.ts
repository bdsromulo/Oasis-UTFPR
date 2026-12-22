/**
 * Lê no navegador o histórico em PDF sem texto (TASK-107).
 *
 * Cada página tenta primeiro o contorno das letras, que é exato e rápido. Só a página que não
 * tem letra desenhada baixa o motor de OCR.
 */
import { abrirPdf } from "./erro-do-pdf";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "virtual:worker-pdf";
import { escalaDaImagem, prepararTabela, type CodigosPdf, type TabelaBruta } from "./contornos";
import { agruparEmLinhas, type LinhaPdf } from "./extrair-linhas";
import { lerPorContorno } from "./porContorno";
import { LeituraCancelada, type LeituraSemTexto, type ProgressoDaLeitura } from "./semTexto";
import { LARGURA_DE_LEITURA } from "./ocr/imagem";
import type { LeitorDeImagens } from "./ocr/motor-navegador";
import { criarReparo } from "./ocr/reparo";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** O Safari do iPhone recusa canvas acima de 16.777.216 pixels. */
const MAXIMO_DE_PIXELS = 16_700_000;

export async function codigosConhecidos(): Promise<Set<string>> {
  const { default: lista } = await import("../../../data/codigos-conhecidos.json");
  return new Set(lista.codigos.split(" "));
}

const OPS = pdfjs.OPS as unknown as CodigosPdf;

function novoCanvas(largura: number, altura: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(largura);
  canvas.height = Math.floor(altura);
  return canvas;
}

function contextoDe(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const contexto = canvas.getContext("2d", { willReadFrequently: true });
  if (!contexto) throw new Error("Este navegador não conseguiu abrir a imagem da página.");
  return contexto;
}

/** Devolve a memória na hora. O Safari guarda o canvas até a coleta de lixo. */
function soltar(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

async function desenharPagina(pagina: pdfjs.PDFPageProxy, escala: number): Promise<HTMLCanvasElement> {
  const viewport = pagina.getViewport({ scale: escala });
  const canvas = novoCanvas(viewport.width, viewport.height);
  const contexto = contextoDe(canvas);
  contexto.fillStyle = "#fff";
  contexto.fillRect(0, 0, canvas.width, canvas.height);
  await pagina.render({ canvasContext: contexto, viewport }).promise;
  return canvas;
}

function ampliar(origem: HTMLCanvasElement, largura: number, altura: number): HTMLCanvasElement {
  const destino = novoCanvas(largura, altura);
  const contexto = contextoDe(destino);
  contexto.imageSmoothingQuality = "high";
  contexto.drawImage(origem, 0, 0, destino.width, destino.height);
  soltar(origem);
  return destino;
}

export async function lerSemTexto(
  dados: ArrayBuffer,
  opcoes: {
    aoProgredir: (p: ProgressoDaLeitura) => void;
    sinal: AbortSignal;
    /** Lê só as primeiras páginas. O envio de curso confere apenas o cabeçalho. */
    ate?: number;
  },
): Promise<LeituraSemTexto> {
  const { aoProgredir, sinal } = opcoes;
  const parar = () => {
    if (sinal.aborted) throw new LeituraCancelada();
  };
  const [{ default: bruta }, doc] = await Promise.all([
    import("../../../data/formas-letras.json"),
    abrirPdf(pdfjs.getDocument({ data: dados })),
  ]);
  const tabela = prepararTabela(bruta as unknown as TabelaBruta);
  const paginas = Math.min(doc.numPages, opcoes.ate ?? Infinity);
  const porPagina: LinhaPdf[][] = [];
  const deImagem: number[] = [];
  let semLeitura = 0;
  let leitor: LeitorDeImagens | null = null;
  const aoAbortar = () => leitor?.encerrar();
  sinal.addEventListener("abort", aoAbortar);
  try {
    for (let p = 1; p <= paginas; p++) {
      parar();
      aoProgredir({ etapa: "lendo", pagina: p, paginas });
      const pagina = await doc.getPage(p);
      const operacoes = await pagina.getOperatorList();
      const lida = lerPorContorno(p, operacoes, OPS, tabela);
      if (lida) {
        porPagina[p - 1] = lida.linhas;
        semLeitura += lida.semLeitura;
        continue;
      }
      if (!leitor) {
        aoProgredir({ etapa: "preparando", pagina: p, paginas });
        const { abrirLeitorDeImagens } = await import("./ocr/motor-navegador");
        leitor = await abrirLeitorDeImagens();
        parar();
        aoProgredir({ etapa: "lendo", pagina: p, paginas });
      }
      const original = pagina.getViewport({ scale: 1 });
      const escala = Math.min(
        LARGURA_DE_LEITURA / original.width,
        Math.sqrt(MAXIMO_DE_PIXELS / (original.width * original.height)),
      );
      const daImagem = escalaDaImagem(operacoes, OPS, original.width);
      // Imagem menor do que a leitura precisa sai no tamanho dela e é ampliada com suavização.
      const desenho = daImagem && daImagem < escala ? Math.max(daImagem, escala / 6) : escala;
      let canvas = await desenharPagina(pagina, desenho);
      if (desenho < escala) canvas = ampliar(canvas, original.width * escala, original.height * escala);
      const imagem = contextoDe(canvas).getImageData(0, 0, canvas.width, canvas.height);
      soltar(canvas);
      await leitor.lerPagina(imagem, { largura: original.width, altura: original.height });
      deImagem.push(p);
    }
    if (leitor) {
      const conhecidos = await codigosConhecidos();
      const lido = await leitor.terminar([...conhecidos]);
      const reparar = criarReparo(new Set([...conhecidos, ...lido.confirmados]));
      lido.paginas.forEach((trechos, i) => {
        porPagina[deImagem[i] - 1] = agruparEmLinhas(deImagem[i], trechos).map((l) => ({ ...l, texto: reparar(l.texto) }));
      });
    }
    parar();
    return { linhas: porPagina.flat().map((l) => l.texto), porImagem: deImagem.length > 0, semLeitura };
  } catch (e) {
    if (sinal.aborted) throw new LeituraCancelada();
    throw e;
  } finally {
    sinal.removeEventListener("abort", aoAbortar);
    (leitor as LeitorDeImagens | null)?.encerrar();
    await doc.destroy();
  }
}
