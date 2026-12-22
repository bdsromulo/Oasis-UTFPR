/**
 * Lê no navegador o histórico em PDF sem texto (TASK-107).
 *
 * Cada página tenta primeiro o contorno das letras, que é exato e rápido. Só a página que não
 * tem letra desenhada baixa o motor de OCR.
 */
import * as pdfjs from "pdfjs-dist";
import workerUrl from "virtual:worker-pdf";
import { prepararTabela, type CodigosPdf, type TabelaBruta } from "./contornos";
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

export async function lerSemTexto(
  dados: ArrayBuffer,
  opcoes: { aoProgredir: (p: ProgressoDaLeitura) => void; sinal: AbortSignal },
): Promise<LeituraSemTexto> {
  const { aoProgredir, sinal } = opcoes;
  const parar = () => {
    if (sinal.aborted) throw new LeituraCancelada();
  };
  const [{ default: bruta }, doc] = await Promise.all([
    import("../../../data/formas-letras.json"),
    pdfjs.getDocument({ data: dados }).promise,
  ]);
  const tabela = prepararTabela(bruta as unknown as TabelaBruta);
  const paginas = doc.numPages;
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
      const lida = lerPorContorno(p, await pagina.getOperatorList(), pdfjs.OPS as unknown as CodigosPdf, tabela);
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
      const viewport = pagina.getViewport({ scale: escala });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const contexto = canvas.getContext("2d", { willReadFrequently: true });
      if (!contexto) throw new Error("Este navegador não conseguiu abrir a imagem da página.");
      contexto.fillStyle = "#fff";
      contexto.fillRect(0, 0, canvas.width, canvas.height);
      await pagina.render({ canvasContext: contexto, viewport }).promise;
      const imagem = contexto.getImageData(0, 0, canvas.width, canvas.height);
      // Devolve a memória na hora. O Safari guarda o canvas até a coleta de lixo.
      canvas.width = 0;
      canvas.height = 0;
      await leitor.lerPagina(imagem, { largura: original.width, altura: original.height });
      deImagem.push(p);
    }
    if (leitor) {
      const conhecidos = await codigosConhecidos();
      const reparar = criarReparo(conhecidos);
      (await leitor.terminar([...conhecidos])).forEach((trechos, i) => {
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
