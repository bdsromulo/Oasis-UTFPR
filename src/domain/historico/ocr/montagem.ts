// Remonta as linhas da página numa imagem limpa para o motor (TASK-107). Módulo puro.
//
// Cada linha da montagem tem só os pixels dos próprios trechos, na mesma altura de letra, com um
// espaço comum entre as células. O motor vê texto corrido em vez de tabela. A posição de cada
// trecho fica guardada, para a palavra lida voltar ao lugar de origem.
import type { Cinza } from "./imagem";
import type { LinhaDeTrechos, Trecho } from "./linhas";

/** Altura do corpo da letra na montagem. O modelo foi treinado com letras perto disso. */
const CORPO = 44;
const ENTRE_TRECHOS = 34;
const ENTRE_LINHAS = 26;
const MARGEM = 24;
const ALTURA_MAXIMA = 2600;
const LARGURA_MAXIMA = 9000;

interface Colado {
  trecho: Trecho;
  linha: number;
  escala: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface Montagem {
  imagem: Cinza;
  colados: Colado[];
}

/** Recorta o trecho ampliado, com interpolação, copiando só os pixels dele. */
function ampliar(origem: Cinza, t: Trecho, escala: number): Cinza {
  const largura = t.x1 - t.x0 + 4;
  const altura = t.y1 - t.y0 + 4;
  const solto = new Uint8Array(largura * altura).fill(255);
  const corridas = t.letras.flatMap((l) => l.corridas);
  for (let i = 0; i < corridas.length; i += 3) {
    const y = corridas[i];
    // Um pixel a mais em volta traz a borda suave da letra.
    for (let dy = -1; dy <= 1; dy++) {
      if (y + dy < 0 || y + dy >= origem.altura) continue;
      for (let x = Math.max(0, corridas[i + 1] - 1); x < Math.min(origem.largura, corridas[i + 2] + 1); x++) {
        const v = origem.px[(y + dy) * origem.largura + x];
        if (dy !== 0 && v < 128) continue;
        const k = (y + dy - t.y0 + 2) * largura + (x - t.x0 + 2);
        if (k >= 0 && k < solto.length) solto[k] = Math.min(solto[k], v);
      }
    }
  }
  const saida: Cinza = { largura: Math.ceil(largura * escala), altura: Math.ceil(altura * escala), px: new Uint8Array(0) };
  saida.px = new Uint8Array(saida.largura * saida.altura);
  for (let y = 0; y < saida.altura; y++) {
    const fy = Math.min(altura - 1, Math.max(0, (y + 0.5) / escala - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(altura - 1, y0 + 1);
    for (let x = 0; x < saida.largura; x++) {
      const fx = Math.min(largura - 1, Math.max(0, (x + 0.5) / escala - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(largura - 1, x0 + 1);
      const a = solto[y0 * largura + x0] * (1 - fx + x0) + solto[y0 * largura + x1] * (fx - x0);
      const b = solto[y1 * largura + x0] * (1 - fx + x0) + solto[y1 * largura + x1] * (fx - x0);
      saida.px[y * saida.largura + x] = a * (1 - fy + y0) + b * (fy - y0);
    }
  }
  return saida;
}

export function montar(origem: Cinza, linhas: LinhaDeTrechos[]): Montagem[] {
  const saida: Montagem[] = [];
  let pronta: { imagem: Cinza; colado: Colado }[] = [];
  let y = MARGEM;
  const terminar = () => {
    if (pronta.length === 0) return;
    const largura = Math.max(...pronta.map((p) => p.colado.x1)) + MARGEM;
    const altura = y + MARGEM;
    const px = new Uint8Array(largura * altura).fill(255);
    for (const { imagem, colado } of pronta) {
      for (let l = 0; l < imagem.altura; l++) {
        px.set(imagem.px.subarray(l * imagem.largura, (l + 1) * imagem.largura), (colado.y0 + l) * largura + colado.x0);
      }
    }
    saida.push({ imagem: { largura, altura, px }, colados: pronta.map((p) => p.colado) });
    pronta = [];
    y = MARGEM;
  };
  linhas.forEach((linha, n) => {
    if (y > ALTURA_MAXIMA) terminar();
    const escala = Math.min(4, Math.max(0.5, CORPO / linha.corpo));
    const pedacos = linha.trechos.map((t) => ({ t, imagem: ampliar(origem, t, escala) }));
    const acima = Math.max(...pedacos.map(({ t }) => (linha.base - t.y0 + 2) * escala));
    let x = MARGEM;
    let fim = y;
    for (const { t, imagem } of pedacos) {
      // Página suja junta muito trecho na mesma altura, e o motor tem limite de largura.
      if (x > MARGEM && x + imagem.largura > LARGURA_MAXIMA) {
        y = fim + ENTRE_LINHAS;
        x = MARGEM;
      }
      const topo = Math.max(0, Math.round(y + acima - (linha.base - t.y0 + 2) * escala));
      pronta.push({ imagem, colado: { trecho: t, linha: n, escala, x0: x, x1: x + imagem.largura, y0: topo, y1: topo + imagem.altura } });
      x += imagem.largura + ENTRE_TRECHOS;
      fim = Math.max(fim, topo + imagem.altura);
    }
    y = fim + ENTRE_LINHAS;
  });
  terminar();
  return saida;
}

/** Imagem no formato PGM, que o motor lê sem precisar de canvas nem de compressão. */
export function paraPgm({ largura, altura, px }: Cinza): Uint8Array {
  const cabecalho = new TextEncoder().encode(`P5\n${largura} ${altura}\n255\n`);
  const saida = new Uint8Array(cabecalho.length + px.length);
  saida.set(cabecalho);
  saida.set(px, cabecalho.length);
  return saida;
}

/** Palavra que o motor leu, em pixels da montagem. */
export interface PalavraLida {
  texto: string;
  confianca: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Palavra de volta à página, em pixels dela. */
export interface PalavraNaPagina {
  texto: string;
  confianca: number;
  x0: number;
  x1: number;
  base: number;
  linha: number;
  trecho: Trecho;
}

export function devolverPalavras({ colados }: Montagem, palavras: PalavraLida[]): PalavraNaPagina[] {
  const saida: PalavraNaPagina[] = [];
  for (const p of palavras) {
    const cx = (p.x0 + p.x1) / 2;
    const cy = (p.y0 + p.y1) / 2;
    const dono = colados
      .filter((c) => cy > c.y0 - 12 && cy < c.y1 + 12)
      .map((c) => ({ c, d: Math.max(c.x0 - cx, cx - c.x1, 0) + Math.abs((c.y0 + c.y1) / 2 - cy) * 0.2 }))
      .sort((a, b) => a.d - b.d)[0]?.c;
    if (!dono) continue;
    const t = dono.trecho;
    const paraX = (x: number) => Math.min(t.x1, Math.max(t.x0, t.x0 - 2 + (x - dono.x0) / dono.escala));
    saida.push({ texto: p.texto, confianca: p.confianca, x0: paraX(p.x0), x1: paraX(p.x1), base: t.base, linha: dono.linha, trecho: t });
  }
  return saida;
}
