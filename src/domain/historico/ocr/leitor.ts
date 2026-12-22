// Lê as páginas de imagem com um motor de OCR qualquer (TASK-107). Módulo puro.
//
// O motor lê cada página uma vez, remontada em linhas limpas. Depois a votação entre letras
// iguais confere número, código e turma, porque é neles que um erro muda nota ou carga horária
// sem ninguém perceber.
import type { TrechoPosicionado } from "../extrair-linhas";
import { prepararPagina, type Cinza } from "./imagem";
import { separarLinhas, type LinhaDeTrechos, type Trecho } from "./linhas";
import { devolverPalavras, montar, paraPgm, type PalavraLida, type PalavraNaPagina } from "./montagem";
import { RE_RUIDO } from "./reparo";
import { Votacao } from "./votacao";

export type Motor = (pgm: Uint8Array) => Promise<PalavraLida[]>;

const CONFIANCA_MINIMA = 25;
const RE_CELULA = /^(?:\d{1,3}|\d{1,3},\d|20\d{2}|\d{1,2}\.\d{3}|\*)$/;
const RE_TURMA = /^[A-Z]\d{2}$/;
const RE_CODIGO = /^[A-Z]{2,5}\d[A-Z0-9]{0,3}$/;
/** Célula curta sem palavra comum. Nela a votação pode mais do que o motor. */
const ehCelulaCurta = (t: string) => t.length <= 8 && !/[a-zà-ú]{2}/.test(t);

export interface PaginaLida {
  /** Tamanho da página, em pontos do PDF. */
  pontos: { largura: number; altura: number };
  larguraPx: number;
  linhas: LinhaDeTrechos[];
  palavras: PalavraNaPagina[];
}

export async function lerPagina(cinza: Cinza, pontos: PaginaLida["pontos"], motor: Motor): Promise<PaginaLida> {
  const { imagem, verticais } = prepararPagina(cinza);
  const linhas = separarLinhas(imagem, verticais);
  const montagens = montar(imagem, linhas);
  const partes = await Promise.all(montagens.map(async (m) => devolverPalavras(m, await motor(paraPgm(m.imagem)))));
  return { pontos, larguraPx: imagem.largura, linhas, palavras: partes.flat() };
}

/** Asterisco da matéria sem nota. O motor costuma descartar, e a forma dele não engana. */
function ehAsterisco(t: Trecho, linha: LinhaDeTrechos): boolean {
  if (t.letras.length !== 1) return false;
  const largura = (t.x1 - t.x0) / linha.corpo;
  const altura = (t.y1 - t.y0) / linha.corpo;
  const proporcao = largura / altura;
  return altura > 0.3 && altura < 0.56 && proporcao > 0.8 && proporcao < 1.3 && linha.base - t.y1 > linha.corpo * 0.15;
}

export interface DocumentoLido {
  /** Trechos de cada página, prontos para o agrupamento em linhas. */
  paginas: TrechoPosicionado[][];
  /**
   * Códigos que o motor leu com confiança e a votação confirmou. Valem mesmo fora da lista de
   * conhecidos, porque curso novo tem código que o Oásis nunca viu.
   */
  confirmados: string[];
}

const CONFIANCA_DO_CODIGO = 80;
const ACORDO_DO_CODIGO = 0.8;

export function conferirPorVoto(paginas: PaginaLida[], conhecidos: ReadonlySet<string>): DocumentoLido {
  const serve = (t: string) => {
    if (RE_CELULA.test(t) || RE_TURMA.test(t)) return 1;
    if (!RE_CODIGO.test(t) || t.length < 5) return 0;
    return conhecidos.has(t) ? 1 : 0.02;
  };
  const votacao = new Votacao();
  const confirmados = new Set<string>();
  for (const { palavras } of paginas) for (const p of palavras) votacao.votar(p);
  const saida = paginas.map(({ pontos, larguraPx, linhas, palavras }) => {
    const porTrecho = new Map<Trecho, PalavraNaPagina[]>();
    for (const p of palavras) {
      const texto = p.texto.trim();
      if (p.confianca < CONFIANCA_MINIMA || RE_RUIDO.test(texto)) continue;
      const lista = porTrecho.get(p.trecho);
      if (lista) lista.push({ ...p, texto });
      else porTrecho.set(p.trecho, [{ ...p, texto }]);
    }
    for (const [n, linha] of linhas.entries()) {
      for (const t of linha.trechos) {
        const lidas = porTrecho.get(t) ?? [];
        const lido = lidas.map((p) => p.texto).join("");
        if ((t.x1 - t.x0) / t.corpo > 6.5 || !ehCelulaCurta(lido)) continue;
        const trocar = (texto: string) =>
          porTrecho.set(t, [{ texto, confianca: 99, x0: t.x0, x1: t.x1, base: t.base, linha: n, trecho: t }]);
        if (ehAsterisco(t, linha)) {
          trocar("*");
          continue;
        }
        const boa = serve(lido) > 0;
        const voto = votacao.ler(t, serve);
        if (
          voto?.texto === lido && RE_CODIGO.test(lido) && lido.length >= 5 &&
          voto.acordo >= ACORDO_DO_CODIGO && lidas.every((p) => p.confianca >= CONFIANCA_DO_CODIGO)
        ) {
          confirmados.add(lido);
        }
        if (voto && voto.texto !== lido && (!boa || serve(voto.texto) > serve(lido) || voto.acordo > 0.6)) trocar(voto.texto);
      }
    }
    for (const [n, linha] of linhas.entries()) {
      for (const t of linha.trechos) {
        const lidas = porTrecho.get(t) ?? [];
        const novas = votacao.puladas(t, lidas).filter((p) => !RE_RUIDO.test(p.texto));
        if (novas.length > 0) {
          porTrecho.set(t, [...lidas, ...novas.map((p) => ({ ...p, confianca: 50, base: t.base, linha: n, trecho: t }))]);
        }
      }
    }
    const escala = pontos.largura / larguraPx;
    return [...porTrecho.values()].flat().map((p) => ({
      x: p.x0 * escala,
      // A base vem dos pixels da linha inteira, igual para todas as palavras dela.
      y: pontos.altura - p.base * escala,
      // Largura zero faz o agrupamento pôr espaço entre as palavras. O motor já as separou.
      largura: 0,
      str: p.texto.replace(/^[—–]$/, "-"),
    }));
  });
  return { paginas: saida, confirmados: [...confirmados] };
}
