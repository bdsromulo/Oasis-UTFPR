/**
 * Desenha o histórico com as tarjas (TASK-106). Só roda no navegador e chega sob demanda.
 *
 * Cada página vira pixels num canvas e a tarja é pintada por cima. O PDF enviado sai desses
 * mesmos canvas, então o texto original não vai junto e a pessoa envia o que viu.
 */
import * as pdfjs from "pdfjs-dist";
// Configura o worker do pdf.js.
import "./extrair-pdf-browser";
import { montarLinhas, palavraEm, type ItemDeTexto, type LinhaPosicionada, type Marca, type Retangulo } from "./cobertura";
import { pdfDeImagens } from "./pdfDeImagens";

const LADO_MAXIMO = 2200;
const ESCALA = 1.7;
const COR_DA_TARJA = "#18181b";
const PAGINAS_MAXIMAS = 25;

type Matriz = number[];
type Caixa = [number, number, number, number];

export interface HistoricoAberto {
  linhas: LinhaPosicionada[];
  paginas: number;
  desenhar(pagina: number, tarjas: Retangulo[]): Promise<HTMLCanvasElement>;
  /** Palavra sob o ponto, dado como fração da largura e da altura da página. */
  palavra(pagina: number, fx: number, fy: number): Marca | null;
  gerarPdf(telas: HTMLCanvasElement[]): Promise<Blob>;
  fechar(): void;
}

/**
 * Onde começa cada letra, medido com a fonte do próprio PDF. Se a soma não bate com a largura
 * que o PDF declara, a medida é tratada como estimativa e a tarja ganha folga.
 */
function medirAvancos(
  ctx: CanvasRenderingContext2D,
  str: string,
  familia: string,
  largura: number,
  corpo: number,
): Pick<ItemDeTexto, "avancos" | "impreciso"> {
  ctx.font = `100px ${familia}`;
  const total = ctx.measureText(str).width;
  if (!(total > 0)) return { impreciso: true };
  return {
    avancos: Array.from({ length: str.length + 1 }, (_, i) => ctx.measureText(str.slice(0, i)).width / total),
    impreciso: Math.abs((total * corpo) / 100 - largura) > largura * 0.01,
  };
}

/** Onde ficam as imagens da página. Brasão, assinatura e QR saem cobertos. */
function caixasDasImagens(ops: { fnArray: number[]; argsArray: unknown[] }, inicial: Matriz): Caixa[] {
  const { OPS, Util } = pdfjs;
  const caixas: Caixa[] = [];
  const pilha: Matriz[] = [];
  let atual = inicial;
  const guardar = (m: Matriz) => caixas.push(Util.getAxialAlignedBoundingBox([0, 0, 1, 1], m) as Caixa);
  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i] as never[];
    switch (fn) {
      case OPS.save:
        pilha.push(atual);
        break;
      case OPS.restore:
        atual = pilha.pop() ?? atual;
        break;
      case OPS.transform:
        atual = Util.transform(atual, args as unknown as Matriz);
        break;
      case OPS.paintFormXObjectBegin:
        pilha.push(atual);
        if (args[0]) atual = Util.transform(atual, args[0]);
        break;
      case OPS.paintFormXObjectEnd:
        atual = pilha.pop() ?? atual;
        break;
      case OPS.paintImageXObject:
      case OPS.paintInlineImageXObject:
      case OPS.paintImageMaskXObject:
        guardar(atual);
        break;
      case OPS.paintImageXObjectRepeat: {
        const [, sx, sy, posicoes] = args as unknown as [string, number, number, number[]];
        for (let k = 0; k < posicoes.length; k += 2) guardar(Util.transform(atual, [sx, 0, 0, sy, posicoes[k], posicoes[k + 1]]));
        break;
      }
      case OPS.paintImageMaskXObjectGroup:
      case OPS.paintImageMaskXObjectRepeat:
      case OPS.paintInlineImageXObjectGroup:
        // Conjunto de imagens que não sabemos localizar. Melhor recusar que deixar passar.
        throw new Error("Este PDF tem imagens que o Oásis não consegue cobrir. Gere o histórico de novo com Salvar como PDF.");
    }
  });
  return caixas;
}

function paraJpeg(tela: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolver, rejeitar) =>
    tela.toBlob(
      (b) => (b ? b.arrayBuffer().then((a) => resolver(new Uint8Array(a)), rejeitar) : rejeitar(new Error("Não deu para gerar a página coberta."))),
      "image/jpeg",
      0.75,
    ),
  );
}

export async function abrirHistorico(dados: ArrayBuffer): Promise<HistoricoAberto> {
  const doc = await pdfjs.getDocument({ data: dados }).promise;
  if (doc.numPages > PAGINAS_MAXIMAS) {
    void doc.destroy();
    throw new Error(`Este PDF tem ${doc.numPages} páginas. Um histórico tem menos de ${PAGINAS_MAXIMAS}.`);
  }
  const ctxMedida = document.createElement("canvas").getContext("2d")!;
  const linhas: LinhaPosicionada[] = [];
  const paginas: pdfjs.PDFPageProxy[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    paginas.push(pagina);
    // A leitura das operações carrega as fontes da página, que a medida das letras usa.
    await pagina.getOperatorList({ annotationMode: pdfjs.AnnotationMode.DISABLE });
    await document.fonts.ready;
    const conteudo = await pagina.getTextContent();
    const itens: ItemDeTexto[] = [];
    for (const it of conteudo.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      const [a, b, c, d, x, y] = it.transform as Matriz;
      itens.push({
        str: it.str,
        x,
        y,
        largura: it.width,
        altura: Math.hypot(c, d) || it.height,
        ...medirAvancos(
          ctxMedida,
          it.str,
          `"${it.fontName}", ${conteudo.styles[it.fontName]?.fontFamily ?? "sans-serif"}`,
          it.width,
          Math.hypot(a, b),
        ),
        girado: Math.abs(b) > 0.01,
      });
    }
    linhas.push(...montarLinhas(n, itens));
  }

  const vista = (n: number) => {
    const base = paginas[n - 1].getViewport({ scale: 1 });
    return paginas[n - 1].getViewport({ scale: Math.min(ESCALA, LADO_MAXIMO / Math.max(base.width, base.height)) });
  };

  return {
    linhas,
    paginas: doc.numPages,

    async desenhar(n, tarjas) {
      const viewport = vista(n);
      const tela = document.createElement("canvas");
      tela.width = Math.floor(viewport.width);
      tela.height = Math.floor(viewport.height);
      const ctx = tela.getContext("2d", { alpha: false })!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, tela.width, tela.height);
      // Anotação e campo de formulário não aparecem na leitura de texto, então não são desenhados.
      await paginas[n - 1].render({ canvasContext: ctx, viewport, annotationMode: pdfjs.AnnotationMode.DISABLE }).promise;
      const imagens = caixasDasImagens(await paginas[n - 1].getOperatorList({ annotationMode: pdfjs.AnnotationMode.DISABLE }), viewport.transform);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = COR_DA_TARJA;
      for (const [x0, y0, x1, y1] of imagens) ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (const t of tarjas) {
        const [ax, ay] = viewport.convertToViewportPoint(t.x, t.y);
        const [bx, by] = viewport.convertToViewportPoint(t.x + t.largura, t.y + t.altura);
        ctx.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
      }
      return tela;
    },

    palavra(n, fx, fy) {
      const v = vista(n);
      const [x, y] = v.convertToPdfPoint(fx * v.width, fy * v.height);
      return palavraEm(linhas, n, x, y);
    },

    async gerarPdf(telas) {
      const folhas = [];
      for (let i = 0; i < telas.length; i++) {
        const { width, height } = paginas[i].getViewport({ scale: 1 });
        folhas.push({
          jpeg: await paraJpeg(telas[i]),
          pixels: { largura: telas[i].width, altura: telas[i].height },
          pontos: { largura: width, altura: height },
        });
      }
      return new Blob([pdfDeImagens(folhas) as BlobPart], { type: "application/pdf" });
    },

    fechar: () => void doc.destroy(),
  };
}
