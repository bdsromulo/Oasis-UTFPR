/**
 * Desenha o histórico com as tarjas (TASK-106). Só roda no navegador e chega sob demanda.
 *
 * Cada página vira pixels num canvas e a tarja é pintada por cima. O PDF enviado sai desses
 * mesmos canvas, então a pessoa envia o que viu. O texto que ficou à mostra vai junto, invisível,
 * para o arquivo continuar selecionável (BUG-34). O texto coberto não vai.
 */
import { abrirPdf } from "./erro-do-pdf";
import * as pdfjs from "pdfjs-dist";
// Configura o worker do pdf.js.
import "./extrair-pdf-browser";
import {
  montarLinhas,
  palavraEm,
  type ItemDeTexto,
  type Letra,
  type LinhaPosicionada,
  type Marca,
  type Regua,
  type Retangulo,
} from "./cobertura";
import { trechosVisiveis, type TrechoDeTexto } from "./camadaDeTexto";
import { avancosExatos, type Glifo } from "./glifos";
import { pdfDeImagens } from "./pdfDeImagens";

const LADO_MAXIMO = 2200;
const ESCALA = 1.7;
const COR_DA_TARJA = "#18181b";
const PAGINAS_MAXIMAS = 25;

type Matriz = number[];
type Caixa = [number, number, number, number];

export interface HistoricoAberto {
  linhas: LinhaPosicionada[];
  /** Traços da tabela, que dizem onde uma matéria acaba e a outra começa. */
  reguas: Regua[];
  paginas: number;
  desenhar(pagina: number, tarjas: Retangulo[]): Promise<HTMLCanvasElement>;
  /** Palavra sob o ponto, dado como fração da largura e da altura da página. */
  palavra(pagina: number, fx: number, fy: number): Marca | null;
  /** `mascaras` são as que deram origem às tarjas das telas. */
  gerarPdf(telas: HTMLCanvasElement[], mascaras: boolean[][]): Promise<Blob>;
  fechar(): void;
}

/**
 * Plano B de avancosExatos. Mede com a fonte do próprio PDF. Se a soma não bate com a largura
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

type Operacoes = { fnArray: number[]; argsArray: unknown[] };

/** Percorre a página com a posição corrente em cada operação. */
function percorrer(
  ops: Operacoes,
  inicial: Matriz,
  visitar: (fn: number, args: never[], atual: Matriz, i: number) => void,
  estado?: { guardar: () => void; voltar: () => void },
) {
  const { OPS, Util } = pdfjs;
  const pilha: Matriz[] = [];
  let atual = inicial;
  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i] as never[];
    if (fn === OPS.save) {
      pilha.push(atual);
      estado?.guardar();
    } else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) {
      atual = pilha.pop() ?? atual;
      estado?.voltar();
    } else if (fn === OPS.transform) atual = Util.transform(atual, args as unknown as Matriz);
    else if (fn === OPS.paintFormXObjectBegin) {
      pilha.push(atual);
      estado?.guardar();
      if (args[0]) atual = Util.transform(atual, args[0]);
    } else visitar(fn, args, atual, i);
  });
}

/** Toda letra que a página desenha, na posição em que é desenhada. */
function glifosDaPagina(ops: Operacoes, unidadeDaFonte: (nome: string) => number): Glifo[] {
  const { OPS, Util } = pdfjs;
  const glifos: Glifo[] = [];
  let texto: Matriz = [1, 0, 0, 1, 0, 0];
  let [tamanho, entreLetras, entrePalavras, escala, entrelinha, elevacao] = [0, 0, 0, 1, 0, 0];
  let [x, y, linhaX, linhaY] = [0, 0, 0, 0];
  let unidade = 0.001;
  const mover = (dx: number, dy: number) => {
    x = linhaX += dx;
    y = linhaY += dy;
  };
  const guardados: number[][] = [];
  const escrever = (atual: Matriz, desenhos: (number | { width: number; unicode: string; isSpace: boolean })[]) => {
    const m = Util.transform(atual, texto) as Matriz;
    let dx = 0;
    for (const d of desenhos) {
      if (typeof d === "number") {
        dx -= (d * tamanho) / 1000;
        continue;
      }
      const corpo = d.width * tamanho * unidade;
      const [x0, y0] = Util.applyTransform([x + dx * escala, y + elevacao], m) as [number, number];
      const [x1] = Util.applyTransform([x + (dx + corpo) * escala, y + elevacao], m) as [number, number];
      // Texto espelhado ou girado fica com a medida estimada.
      if (x1 > x0 && Math.abs(m[1]) < 0.01) glifos.push({ texto: d.unicode, x0, x1, y: y0 });
      dx += corpo + entreLetras + (d.isSpace ? entrePalavras : 0);
    }
    x += dx * escala;
  };
  percorrer(ops, [1, 0, 0, 1, 0, 0], (fn, args, atual) => {
    const n = args as unknown as number[];
    switch (fn) {
      case OPS.beginText:
        texto = [1, 0, 0, 1, 0, 0];
        x = y = linhaX = linhaY = 0;
        break;
      case OPS.setTextMatrix:
        texto = [...n] as Matriz;
        x = y = linhaX = linhaY = 0;
        break;
      case OPS.setFont:
        tamanho = n[1];
        unidade = unidadeDaFonte(args[0]);
        break;
      case OPS.setCharSpacing:
        entreLetras = n[0];
        break;
      case OPS.setWordSpacing:
        entrePalavras = n[0];
        break;
      case OPS.setHScale:
        escala = n[0] / 100;
        break;
      case OPS.setLeading:
        entrelinha = -n[0];
        break;
      case OPS.setTextRise:
        elevacao = n[0];
        break;
      case OPS.setLeadingMoveText:
        entrelinha = n[1];
        mover(n[0], n[1]);
        break;
      case OPS.moveText:
        mover(n[0], n[1]);
        break;
      case OPS.nextLine:
        mover(0, entrelinha);
        break;
      case OPS.showText:
      case OPS.showSpacedText:
        escrever(atual, args[0]);
        break;
    }
  }, {
    guardar: () => guardados.push([tamanho, entreLetras, entrePalavras, escala, entrelinha, elevacao, unidade]),
    voltar: () => {
      const antes = guardados.pop();
      if (antes) [tamanho, entreLetras, entrePalavras, escala, entrelinha, elevacao, unidade] = antes;
    },
  });
  return glifos;
}

/** Mais alto que isto é caixa, e o limite são as bordas de cima e de baixo. */
const ESPESSURA_DE_TRACO = 2.5;

function reguasDaPagina(ops: Operacoes, pagina: number): Regua[] {
  const { OPS, Util } = pdfjs;
  const reguas: Regua[] = [];
  percorrer(ops, [1, 0, 0, 1, 0, 0], (fn, args, atual, i) => {
    // Caminho de recorte não é desenhado.
    if (fn !== OPS.constructPath || ops.fnArray[i + 1] === OPS.clip || ops.fnArray[i + 1] === OPS.eoClip) return;
    const guardar = (caixa: Caixa) => {
      const [x0, y0, x1, y1] = Util.getAxialAlignedBoundingBox(caixa, atual) as Caixa;
      if (x1 - x0 < 3) return;
      const alturas = y1 - y0 <= ESPESSURA_DE_TRACO ? [(y0 + y1) / 2] : [y0, y1];
      for (const y of alturas) reguas.push({ pagina, y, x0, x1 });
    };
    const [passos, numeros] = args as unknown as [number[], number[]];
    let k = 0;
    let px = 0;
    let py = 0;
    for (const passo of passos) {
      if (passo === OPS.rectangle) {
        const [x, y, l, a] = numeros.slice(k, k + 4);
        guardar([Math.min(x, x + l), Math.min(y, y + a), Math.max(x, x + l), Math.max(y, y + a)]);
        k += 4;
      } else if (passo === OPS.moveTo || passo === OPS.lineTo) {
        const [x, y] = numeros.slice(k, k + 2);
        if (passo === OPS.lineTo && Math.abs(y - py) < 0.01) guardar([Math.min(x, px), y, Math.max(x, px), y]);
        [px, py] = [x, y];
        k += 2;
      } else if (passo === OPS.curveTo) {
        [px, py] = numeros.slice(k + 4, k + 6);
        k += 6;
      } else if (passo === OPS.curveTo2 || passo === OPS.curveTo3) {
        [px, py] = numeros.slice(k + 2, k + 4);
        k += 4;
      }
    }
  });
  return reguas;
}

/** Onde ficam as imagens da página. Brasão, assinatura e QR saem cobertos. */
function caixasDasImagens(ops: Operacoes, inicial: Matriz): Caixa[] {
  const { OPS, Util } = pdfjs;
  const caixas: Caixa[] = [];
  const guardar = (m: Matriz) => caixas.push(Util.getAxialAlignedBoundingBox([0, 0, 1, 1], m) as Caixa);
  percorrer(ops, inicial, (fn, args, atual) => {
    switch (fn) {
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

/**
 * Diferença de brilho, de 0 a 255, que separa uma letra desenhada de uma área lisa. É baixa porque
 * letra fina em corpo pequeno sai clara. Não olha a cor do fundo, já que há histórico em modo escuro.
 */
const CONTRASTE_MINIMO = 12;

/** Diz se a letra aparece no desenho pronto. Sob tarja ou caixa a área é lisa. */
function leitorDeLetras(tela: HTMLCanvasElement, viewport: pdfjs.PageViewport): (l: Letra) => boolean {
  const { width, height } = tela;
  const { data } = tela.getContext("2d")!.getImageData(0, 0, width, height);
  return (l) => {
    const [ax, ay] = viewport.convertToViewportPoint(l.x, l.y + l.altura * 0.05);
    const [bx, by] = viewport.convertToViewportPoint(l.x + l.largura, l.y + l.altura * 0.65);
    const [x0, x1] = [Math.max(0, Math.floor(ax)), Math.min(width, Math.ceil(bx))];
    const [y0, y1] = [Math.max(0, Math.floor(by)), Math.min(height, Math.ceil(ay))];
    let [menor, maior] = [255, 0];
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = (y * width + x) * 4;
        const brilho = data[p] * 0.3 + data[p + 1] * 0.59 + data[p + 2] * 0.11;
        menor = Math.min(menor, brilho);
        maior = Math.max(maior, brilho);
      }
    }
    return maior - menor >= CONTRASTE_MINIMO;
  };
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
  const doc = await abrirPdf(pdfjs.getDocument({ data: dados }));
  if (doc.numPages > PAGINAS_MAXIMAS) {
    void doc.destroy();
    throw new Error(`Este PDF tem ${doc.numPages} páginas. Um histórico tem menos de ${PAGINAS_MAXIMAS}.`);
  }
  const ctxMedida = document.createElement("canvas").getContext("2d")!;
  const linhas: LinhaPosicionada[] = [];
  const reguas: Regua[] = [];
  const paginas: pdfjs.PDFPageProxy[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    paginas.push(pagina);
    // A leitura das operações carrega as fontes da página, que a medida das letras usa.
    const ops = await pagina.getOperatorList({ annotationMode: pdfjs.AnnotationMode.DISABLE });
    reguas.push(...reguasDaPagina(ops, n));
    const glifos = glifosDaPagina(ops, (nome) => {
      const fonte = pagina.commonObjs.has(nome) ? (pagina.commonObjs.get(nome) as { fontMatrix?: number[] }) : null;
      return fonte?.fontMatrix?.[0] ?? 0.001;
    });
    await document.fonts.ready;
    const conteudo = await pagina.getTextContent();
    const medir = (str: string, x: number, y: number, largura: number) => {
      const avancos = avancosExatos(str, x, y, largura, glifos);
      return avancos && { avancos };
    };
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
        ...(medir(it.str, x, y, it.width) ?? medirAvancos(
          ctxMedida,
          it.str,
          `"${it.fontName}", ${conteudo.styles[it.fontName]?.fontFamily ?? "sans-serif"}`,
          it.width,
          Math.hypot(a, b),
        )),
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
    reguas,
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

    async gerarPdf(telas, mascaras) {
      const textosDaPagina = (i: number): TrechoDeTexto[] => {
        // Em página girada a posição do texto não acompanha a imagem. Ela segue só como imagem.
        if (paginas[i].rotate % 360 !== 0) return [];
        // O PDF novo começa em zero, e a folha original pode ter outra origem.
        const [origemX, origemY] = paginas[i].view;
        return trechosVisiveis(linhas, mascaras, i + 1, leitorDeLetras(telas[i], vista(i + 1)))
          .map((t) => ({ ...t, x: t.x - origemX, y: t.y - origemY }));
      };
      const folhas = [];
      for (let i = 0; i < telas.length; i++) {
        const { width, height } = paginas[i].getViewport({ scale: 1 });
        folhas.push({
          jpeg: await paraJpeg(telas[i]),
          pixels: { largura: telas[i].width, altura: telas[i].height },
          pontos: { largura: width, altura: height },
          textos: textosDaPagina(i),
        });
      }
      return new Blob([pdfDeImagens(folhas) as BlobPart], { type: "application/pdf" });
    },

    fechar: () => void doc.destroy(),
  };
}
