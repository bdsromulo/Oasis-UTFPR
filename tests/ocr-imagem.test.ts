// O caminho inteiro do OCR, com o motor de verdade, sobre o histórico sintético desenhado em
// imagem (TASK-107).
import { createCanvas } from "@napi-rs/canvas";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createWorker, PSM } from "tesseract.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { agruparEmLinhas, extrairLinhas } from "../src/domain/historico/extrair-linhas";
import { LARGURA_DE_LEITURA, medirInclinacao, paraCinza, prepararPagina, type Cinza } from "../src/domain/historico/ocr/imagem";
import { conferirPorVoto, lerPagina, type PaginaLida } from "../src/domain/historico/ocr/leitor";
import type { PalavraLida } from "../src/domain/historico/ocr/montagem";
import { criarReparo } from "../src/domain/historico/ocr/reparo";
import { parseHistorico } from "../src/domain/historico/parser";
import * as pdfjs from "./pdfjs-node";

const PDF = "tests/fixtures/historico-sintetico.pdf";
const conhecidos = new Set((JSON.parse(readFileSync("data/codigos-conhecidos.json", "utf8")) as { codigos: string }).codigos.split(" "));
let motor: Awaited<ReturnType<typeof createWorker>>;

beforeAll(async () => {
  motor = await createWorker("por", 1, {
    langPath: resolve("node_modules/@tesseract.js-data/por/4.0.0_best_int"),
    cacheMethod: "none",
  });
  await motor.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, user_defined_dpi: "300" });
}, 60_000);
afterAll(() => motor?.terminate());

async function desenharPaginas(graus: number): Promise<{ cinza: Cinza; pontos: PaginaLida["pontos"] }[]> {
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(readFileSync(PDF)),
    // As fontes do PDF sintético não vêm embutidas.
    standardFontDataUrl: `${resolve("node_modules/pdfjs-dist/standard_fonts").replace(/\\/g, "/")}/`,
  }).promise;
  const saida = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const pagina = await doc.getPage(p);
    const { width, height } = pagina.getViewport({ scale: 1 });
    const viewport = pagina.getViewport({ scale: LARGURA_DE_LEITURA / width });
    const canvas = createCanvas(Math.floor(viewport.width), Math.floor(viewport.height));
    const c = canvas.getContext("2d");
    c.fillStyle = "#fff";
    c.fillRect(0, 0, canvas.width, canvas.height);
    await pagina.render({ canvasContext: c as never, viewport }).promise;
    let final = canvas;
    if (graus !== 0) {
      final = createCanvas(canvas.width, canvas.height);
      const g = final.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, final.width, final.height);
      g.translate(final.width / 2, final.height / 2);
      g.rotate((graus * Math.PI) / 180);
      g.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
    }
    const { data } = final.getContext("2d").getImageData(0, 0, final.width, final.height);
    saida.push({ cinza: paraCinza(data, final.width, final.height), pontos: { largura: width, altura: height } });
  }
  await doc.destroy();
  return saida;
}

describe("página em modo escuro", () => {
  it("inverte só a região escura e mantém a faixa de título", () => {
    const largura = 1200;
    const altura = 1200;
    const px = new Uint8Array(largura * altura).fill(255);
    const pintar = (y0: number, y1: number, x0: number, x1: number, v: number) => {
      for (let y = y0; y < y1; y++) px.fill(v, y * largura + x0, y * largura + x1);
    };
    // Um terço da página é escuro, com letra clara. O resto é branco, com letra preta.
    pintar(50, 450, 60, 1140, 60);
    pintar(200, 220, 300, 312, 230);
    pintar(800, 820, 300, 312, 20);
    const { imagem, escura } = prepararPagina({ largura, altura, px });
    expect(escura).toBe(true);
    const em = (x: number, y: number) => imagem.px[y * largura + x];
    expect(em(306, 210)).toBeLessThan(100);
    expect(em(600, 300)).toBeGreaterThan(220);
    expect(em(306, 810)).toBeLessThan(100);
    expect(em(600, 1000)).toBeGreaterThan(220);
  });
});

describe("OCR do histórico em imagem", () => {
  it("mede a página torta", async () => {
    const [{ cinza }] = await desenharPaginas(0.8);
    expect((medirInclinacao(cinza) * 180) / Math.PI).toBeCloseTo(0.8, 1);
  }, 60_000);

  it("chega às mesmas matérias da versão com texto", async () => {
    const ler = async (pgm: Uint8Array): Promise<PalavraLida[]> => {
      const { data } = await motor.recognize(Buffer.from(pgm), {}, { blocks: true, text: false });
      return (data.blocks ?? []).flatMap((b) =>
        b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((w) => ({ texto: w.text, confianca: w.confidence, ...w.bbox })))),
      );
    };
    const paginas: PaginaLida[] = [];
    for (const { cinza, pontos } of await desenharPaginas(0)) paginas.push(await lerPagina(cinza, pontos, ler));
    const { paginas: trechos, confirmados } = conferirPorVoto(paginas, conhecidos);
    const reparar = criarReparo(new Set([...conhecidos, ...confirmados]));
    const lidas = trechos.flatMap((t, i) => agruparEmLinhas(i + 1, t).map((l) => reparar(l.texto)));
    const certo = parseHistorico((await extrairLinhas(new Uint8Array(readFileSync(PDF)).buffer as ArrayBuffer)).map((l) => l.texto));
    const lido = parseHistorico(lidas);
    const resumo = (p: typeof certo) => p.cursadas.map((c) => [c.codigo, c.situacao, c.media, c.frequencia, c.cht, c.semestre, c.ano].join(" "));
    expect(resumo(lido)).toEqual(resumo(certo));
    expect(lido.matriz).toBe(certo.matriz);
  }, 120_000);
});
