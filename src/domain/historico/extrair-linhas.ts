// Extração de linhas de texto de um PDF (pdf.js), preservando a ordem visual.
// Agrupa itens por coordenada Y (com tolerância) e ordena por X — mesmo método
// dos parsers Python de tools/, portado para TypeScript.
//
import { abrirPdf } from "./erro-do-pdf";
import * as pdfjs from "pdfjs-dist";

export interface LinhaPdf {
  pagina: number;
  texto: string;
}

/**
 * Trecho de texto posicionado na página, em pontos PDF.
 *
 * `y` cresce para cima, como no PDF: é a linha de base do trecho. Quem produz
 * trechos por outro caminho (o OCR, em `ocr.ts`) converte para esta convenção
 * e reaproveita o mesmo agrupamento, para que o parser receba linhas idênticas
 * em forma, venha o texto da camada do PDF ou da imagem da página.
 */
export interface TrechoPosicionado {
  x: number;
  y: number;
  largura: number;
  str: string;
}

/**
 * Espaço horizontal, em pontos, a partir do qual dois trechos de texto contíguos
 * são considerados palavras separadas.
 *
 * Juntar tudo com espaço quebra PDFs que emitem o acento como item próprio: o
 * Histórico Escolar de Eng. de Computação sai como "Disciplinas Obrigat ó rias",
 * e nenhum rótulo de seção casa. Os de BSI não têm o problema porque gravam a
 * letra acentuada num item só — por isso o defeito passou despercebido.
 */
const LACUNA_DE_ESPACO = 0.6;

/** Distância vertical, em pontos, até a qual dois trechos estão na mesma linha. */
const TOLERANCIA_DE_LINHA = 2.5;

/** Junta os trechos de uma linha, inserindo espaço só onde havia lacuna. */
function juntarTrechos(itens: TrechoPosicionado[]): string {
  let texto = "";
  let fimAnterior: number | null = null;
  for (const item of itens) {
    if (fimAnterior !== null && item.x - fimAnterior > LACUNA_DE_ESPACO) texto += " ";
    texto += item.str;
    fimAnterior = item.x + item.largura;
  }
  return texto.replace(/\s+/g, " ").trim();
}

/** Agrupa os trechos de uma página em linhas, do topo para a base. */
export function agruparEmLinhas(
  pagina: number,
  trechos: TrechoPosicionado[],
  tolerancia = TOLERANCIA_DE_LINHA,
): LinhaPdf[] {
  const itens = trechos.filter((t) => t.str.trim());
  const linhas: LinhaPdf[] = [];
  itens.sort((a, b) => b.y - a.y || a.x - b.x);
  let atual: TrechoPosicionado[] = [];
  const fecha = () => {
    if (!atual.length) return;
    atual.sort((a, b) => a.x - b.x);
    linhas.push({ pagina, texto: juntarTrechos(atual) });
    atual = [];
  };
  for (const it of itens) {
    if (atual.length && Math.abs(atual[atual.length - 1].y - it.y) > tolerancia) fecha();
    atual.push(it);
  }
  fecha();
  return linhas;
}

export async function extrairLinhas(dados: ArrayBuffer): Promise<LinhaPdf[]> {
  const doc = await abrirPdf(pdfjs.getDocument({ data: dados }));
  const linhas: LinhaPdf[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const conteudo = await page.getTextContent();
    const itens: TrechoPosicionado[] = [];
    for (const it of conteudo.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      itens.push({
        x: it.transform[4],
        y: it.transform[5],
        largura: "width" in it && typeof it.width === "number" ? it.width : 0,
        str: it.str,
      });
    }
    linhas.push(...agruparEmLinhas(p, itens));
  }
  await doc.destroy();
  return linhas;
}
