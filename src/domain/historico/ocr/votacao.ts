// Corrige algarismos e códigos pela repetição (TASK-107). Módulo puro.
//
// No mesmo documento, todo "6" tem o mesmo desenho. As letras parecidas formam um grupo, e cada
// palavra que o motor leu com segurança vota no grupo de cada letra dela. Um "6" lido como "5"
// numa célula perde para as dezenas de "6" lidos certo nas outras. Não depende da fonte.
import type { Componente, Trecho } from "./linhas";
import type { PalavraNaPagina } from "./montagem";

const COLUNAS = 9;
const LINHAS = 12;
/** Diferença média de tinta por quadro até a qual dois desenhos são a mesma letra. */
const MESMA_LETRA = 0.105;

/** Uma letra inteira, com o pingo ou o acento junto. */
interface Glifo {
  x0: number;
  x1: number;
  retrato: Float32Array;
  /** Largura sobre altura, altura e distância até a base, em relação à maior letra do trecho. */
  forma: [number, number, number];
}

interface Grupo {
  retrato: Float32Array;
  forma: [number, number, number];
  membros: number;
  votos: Map<string, number>;
}

function retratar(partes: Componente[], base: number, maior: number): Glifo {
  const x0 = Math.min(...partes.map((p) => p.x0));
  const x1 = Math.max(...partes.map((p) => p.x1));
  const y0 = Math.min(...partes.map((p) => p.y0));
  const y1 = Math.max(...partes.map((p) => p.y1));
  const largura = x1 - x0;
  const altura = y1 - y0;
  const retrato = new Float32Array(COLUNAS * LINHAS);
  for (const { corridas } of partes) {
    for (let i = 0; i < corridas.length; i += 3) {
      const de = ((corridas[i] - y0) * LINHAS) / altura;
      const ate = de + LINHAS / altura;
      for (let l = Math.floor(de); l < Math.min(LINHAS, ate); l++) {
        const alturaNoQuadro = Math.min(l + 1, ate) - Math.max(l, de);
        if (alturaNoQuadro <= 0) continue;
        const a = ((corridas[i + 1] - x0) * COLUNAS) / largura;
        const b = ((corridas[i + 2] - x0) * COLUNAS) / largura;
        for (let c = Math.floor(a); c < Math.min(COLUNAS, b); c++) {
          retrato[l * COLUNAS + c] += alturaNoQuadro * Math.max(0, Math.min(c + 1, b) - Math.max(c, a));
        }
      }
    }
  }
  return { x0, x1, retrato, forma: [largura / altura, altura / maior, (y1 - base) / maior] };
}

/** Letras do trecho, da esquerda para a direita. Partes uma sobre a outra são a mesma letra. */
function glifosDoTrecho(t: Trecho): Glifo[] {
  const partes = [...t.letras].sort((a, b) => a.x0 - b.x0);
  const juntas: Componente[][] = [];
  let fim = -Infinity;
  for (const p of partes) {
    const atual = juntas[juntas.length - 1];
    const comum = fim - p.x0;
    if (atual && comum > 0.5 * Math.min(p.x1 - p.x0, fim - Math.min(...atual.map((q) => q.x0)))) atual.push(p);
    else juntas.push([p]);
    fim = Math.max(...juntas[juntas.length - 1].map((q) => q.x1));
  }
  // Parêntese e "Q" passam da linha. A altura de referência vem de quem está apoiado na base.
  const apoiadas = partes.filter((p) => Math.abs(p.y1 - t.base) <= 2).map((p) => p.y1 - p.y0);
  const maior = Math.max(1, ...(apoiadas.length > 0 ? apoiadas : partes.map((p) => p.y1 - p.y0)));
  return juntas.map((g) => retratar(g, t.base, maior));
}

function distanciaEntre(a: Glifo | Grupo, b: Grupo, teto: number): number {
  const [la, ha, da] = a.forma;
  const [lb, hb, db] = b.forma;
  if (Math.abs(ha - hb) > 0.16 || Math.abs(da - db) > 0.14 || Math.abs(la - lb) > 0.13 + 0.12 * Math.max(la, lb)) return Infinity;
  let soma = 0;
  const limite = teto * a.retrato.length;
  for (let i = 0; i < a.retrato.length; i++) {
    soma += Math.abs(a.retrato[i] - b.retrato[i]);
    if (soma > limite) return Infinity;
  }
  return soma / a.retrato.length;
}

/** O que a votação concluiu sobre um trecho. */
export interface LeituraPorVoto {
  texto: string;
  /** Parcela dos votos que concordam com a letra menos segura. */
  acordo: number;
}

/** Zero e "O", um e "I" têm quase o mesmo desenho e caem no mesmo grupo. Quem decide é a forma da palavra. */
const GEMEAS: Record<string, string> = { "0": "O", O: "0", o: "0", l: "I1", I: "1", "1": "I" };
const PARCELA_MINIMA = 0.12;
/** Vão entre letras a partir do qual começa outra palavra, sobre o corpo. */
const ENTRE_PALAVRAS = 0.25;
const COMBINACOES = 400;

export class Votacao {
  private grupos: Grupo[] = [];
  private glifos = new Map<Trecho, { glifo: Glifo; grupo: Grupo }[]>();

  private deTrecho(t: Trecho) {
    let lista = this.glifos.get(t);
    if (lista) return lista;
    lista = glifosDoTrecho(t).map((glifo) => {
      let melhor: Grupo | null = null;
      let menor = MESMA_LETRA;
      for (const g of this.grupos) {
        const d = distanciaEntre(glifo, g, menor);
        if (d < menor) {
          menor = d;
          melhor = g;
        }
      }
      if (!melhor) {
        melhor = { retrato: Float32Array.from(glifo.retrato), forma: [...glifo.forma], membros: 1, votos: new Map() };
        this.grupos.push(melhor);
      } else {
        // O retrato do grupo é a média dos primeiros membros.
        const n = Math.min(melhor.membros++, 40);
        for (let i = 0; i < glifo.retrato.length; i++) {
          melhor.retrato[i] += (glifo.retrato[i] - melhor.retrato[i]) / (n + 1);
        }
      }
      return { glifo, grupo: melhor };
    });
    this.glifos.set(t, lista);
    return lista;
  }

  /** A palavra vota quando tem tantas letras quanto desenhos no lugar em que foi lida. */
  votar(p: PalavraNaPagina): void {
    if (p.confianca < 60) return;
    const letras = [...p.texto.trim()];
    const daqui = this.deTrecho(p.trecho).filter(({ glifo }) => (glifo.x0 + glifo.x1) / 2 >= p.x0 - 1 && (glifo.x0 + glifo.x1) / 2 <= p.x1 + 1);
    if (letras.length === 0 || letras.length !== daqui.length) return;
    letras.forEach((letra, i) => {
      const { votos } = daqui[i].grupo;
      votos.set(letra, (votos.get(letra) ?? 0) + p.confianca / 100);
    });
  }

  /**
   * Palavras do trecho que o motor pulou, lidas pelos grupos. A palavra entra quando nenhuma letra
   * dela foi lida pelo motor e todas têm voto.
   */
  puladas(t: Trecho, lidas: PalavraNaPagina[]): { texto: string; x0: number; x1: number }[] {
    const palavras: { glifo: Glifo; grupo: Grupo }[][] = [];
    for (const g of this.deTrecho(t)) {
      const atual = palavras[palavras.length - 1];
      if (atual && g.glifo.x0 - atual[atual.length - 1].glifo.x1 <= t.corpo * ENTRE_PALAVRAS) atual.push(g);
      else palavras.push([g]);
    }
    const saida: { texto: string; x0: number; x1: number }[] = [];
    for (const p of palavras) {
      const x0 = p[0].glifo.x0;
      const x1 = p[p.length - 1].glifo.x1;
      // A caixa que o motor devolve erra alguns pixels para os lados.
      if (lidas.some((l) => Math.min(l.x1, x1) - Math.max(l.x0, x0) > 0)) continue;
      const votos = p.map(({ grupo }) => [...grupo.votos].sort((a, b) => b[1] - a[1])[0]);
      if (votos.some((v) => !v || v[1] < 0.6)) continue;
      const cru = votos.map(([letra]) => letra).join("");
      const texto = /\d/.test(cru) && /^[\dOo]+$/.test(cru) ? cru.replace(/[Oo]/g, "0") : cru;
      const vizinha = (l: PalavraNaPagina) => Math.max(l.x0 - x1, x0 - l.x1) < t.corpo * 0.6;
      const repetida = lidas.some((l) => vizinha(l) && (l.x1 <= x0 ? l.texto.endsWith(texto) : l.texto.startsWith(texto)));
      if (!repetida) saida.push({ texto, x0, x1 });
    }
    return saida;
  }

  /**
   * Leitura do trecho inteiro pelos grupos, entre as que `serve` aceita. `serve` devolve um peso,
   * zero para recusar. Nula quando nenhuma combinação serve ou alguma letra não teve voto.
   */
  ler(t: Trecho, serve: (texto: string) => number): LeituraPorVoto | null {
    let parciais = [{ texto: "", acordo: 1, produto: 1 }];
    for (const { grupo } of this.deTrecho(t)) {
      const total = [...grupo.votos.values()].reduce((s, n) => s + n, 0);
      if (total < 0.6) return null;
      const opcoes = new Map<string, number>();
      for (const [letra, n] of grupo.votos) {
        if (n / total < PARCELA_MINIMA) continue;
        opcoes.set(letra, n / total);
        for (const g of GEMEAS[letra] ?? "") if (!grupo.votos.has(g)) opcoes.set(g, (n / total) * 0.5);
      }
      parciais = parciais
        .flatMap((p) => [...opcoes].map(([l, n]) => ({ texto: p.texto + l, acordo: Math.min(p.acordo, n), produto: p.produto * n })))
        .sort((x, y) => y.produto - x.produto)
        .slice(0, COMBINACOES);
    }
    let melhor: LeituraPorVoto | null = null;
    let nota = 0;
    for (const { texto, acordo, produto } of parciais) {
      const n = texto ? produto * serve(texto) : 0;
      if (n > nota) {
        nota = n;
        melhor = { texto, acordo };
      }
    }
    return melhor;
  }
}
