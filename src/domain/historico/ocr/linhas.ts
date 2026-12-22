// Separa o texto da página em trechos, um por linha de cada célula (TASK-107). Módulo puro.
//
// As células do histórico têm duas ou três linhas quase encostadas, e o OCR da página inteira
// junta todas. Aqui cada letra é um componente de pixels ligados. As letras vizinhas formam um
// trecho, e só os pixels delas seguem para o motor.
import { LIMITE_DE_TINTA, TINTA_ESCURA, type Cinza, type LinhaVertical } from "./imagem";

/** Pixels ligados entre si. Em geral uma letra, um acento ou um ponto. */
export interface Componente {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Sequências horizontais, em trincas y, início e fim. */
  corridas: number[];
}

/** Texto de uma linha de uma célula. */
export interface Trecho {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  base: number;
  /** Tamanho da letra, em pixels. */
  corpo: number;
  letras: Componente[];
}

/** Trechos com a mesma linha de base, da esquerda para a direita. */
export interface LinhaDeTrechos {
  base: number;
  corpo: number;
  trechos: Trecho[];
}

function componentes({ largura, altura, px }: Cinza): Componente[] {
  const pai: number[] = [];
  const raiz = (i: number) => {
    while (pai[i] !== i) i = pai[i] = pai[pai[i]];
    return i;
  };
  const corridas: number[] = [];
  let anterior: number[] = [];
  for (let y = 0; y < altura; y++) {
    const atual: number[] = [];
    let k = 0;
    for (let x = 0; x < largura; x++) {
      if (px[y * largura + x] >= LIMITE_DE_TINTA) continue;
      const inicio = x;
      while (x < largura && px[y * largura + x] < LIMITE_DE_TINTA) x++;
      const id = pai.length;
      pai.push(id);
      corridas.push(y, inicio, x);
      atual.push(id);
      while (k < anterior.length && corridas[anterior[k] * 3 + 2] < inicio) k++;
      for (let j = k; j < anterior.length && corridas[anterior[j] * 3 + 1] <= x; j++) pai[raiz(id)] = raiz(anterior[j]);
    }
    anterior = atual;
  }
  const grupos = new Map<number, Componente>();
  for (let i = 0; i < pai.length; i++) {
    const r = raiz(i);
    const y = corridas[i * 3];
    const a = corridas[i * 3 + 1];
    const b = corridas[i * 3 + 2];
    const c = grupos.get(r);
    if (!c) grupos.set(r, { x0: a, y0: y, x1: b, y1: y + 1, corridas: [y, a, b] });
    else {
      c.x0 = Math.min(c.x0, a);
      c.x1 = Math.max(c.x1, b);
      c.y1 = y + 1;
      c.corridas.push(y, a, b);
    }
  }
  return [...grupos.values()];
}

function temMiolo({ largura, px }: Cinza, { corridas }: Componente): boolean {
  for (let i = 0; i < corridas.length; i += 3) {
    for (let x = corridas[i + 1]; x < corridas[i + 2]; x++) if (px[corridas[i] * largura + x] < TINTA_ESCURA) return true;
  }
  return false;
}

const mediana = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : 0);

/** Altura do "x" sobre a altura do corpo, na Verdana e na Arial. */
const X_SOBRE_CORPO = 0.54;

const distancia = (c: Componente, t: Trecho) => Math.max(t.x0 - c.x1, c.x0 - t.x1, 0);

/** Acima da linha, só até a altura do acento. Abaixo, só a cauda da vírgula e do parêntese. */
const cabeNoTrecho = (c: Componente, t: Trecho) =>
  t.base - t.corpo * 1.04 - c.y0 <= 2 && c.y1 - (t.base + t.corpo * 0.26) <= 2;

/** Pedaço do sublinhado de um link, que a vírgula cortou ao meio. */
const ehSublinhado = (c: Componente, t: Trecho) => c.y0 >= t.base && c.x1 - c.x0 > 3 * (c.y1 - c.y0);

/** Lado de uma célula baixa, curto demais para o apagador da grade. Do "l" o que muda é a base. */
function ladosDeCelula(todos: Componente[], corpo: number): Set<Componente> {
  const finos = todos.filter((c) => c.x1 - c.x0 <= Math.max(3, corpo * 0.12) && c.y1 - c.y0 > corpo * 0.95);
  return new Set(
    finos.filter((c) => {
      const h = c.y1 - c.y0;
      return !todos.some((o) => {
        if (o === c || o.x1 - o.x0 <= 4) return false;
        const vao = Math.max(o.x0 - c.x1, c.x0 - o.x1);
        return vao < h * 0.5 && Math.abs(o.y1 - c.y1) <= 2 && o.y1 - o.y0 > h * 0.5;
      });
    }),
  );
}

export function separarLinhas(imagem: Cinza, verticais: LinhaVertical[]): LinhaDeTrechos[] {
  const achados = componentes(imagem).filter((c) => {
    const area = c.corridas.length / 3;
    // Pedaço de fundo cinza não tem miolo escuro. Acento fino pode ser claro, por isso o tamanho.
    if (area >= 12 && !temMiolo(imagem, c)) return false;
    // Logotipo, brasão e resto de moldura.
    return c.y1 - c.y0 <= 110 && c.x1 - c.x0 <= 400 && (area >= 3 || c.x1 - c.x0 >= 3);
  });
  // As minúsculas sem haste são as mais baixas e as mais comuns. A mediana subiria com os números.
  const alturas = achados.map((c) => c.y1 - c.y0).filter((h) => h >= 9).sort((a, b) => a - b);
  const corpo = alturas.length > 0 ? alturas[Math.floor(alturas.length * 0.3)] / X_SOBRE_CORPO : 28;
  const lados = ladosDeCelula(achados, corpo);
  const todos = achados.filter((c) => !lados.has(c));
  const ehGrande = (c: Componente) => c.y1 - c.y0 >= corpo * 0.36;
  const grandes = todos.filter(ehGrande).sort((a, b) => a.x0 - b.x0);
  const pequenos = todos.filter((c) => !ehGrande(c));

  // Índice por faixa de altura, para achar vizinho sem comparar todo mundo com todo mundo.
  const FAIXA = 64;
  const barras = new Map<number, LinhaVertical[]>();
  const doLado = [...lados].map((c) => ({ x: (c.x0 + c.x1) >> 1, y0: c.y0, y1: c.y1 }));
  for (const v of [...verticais, ...doLado]) {
    for (let f = Math.floor(v.y0 / FAIXA); f <= Math.floor(v.y1 / FAIXA); f++) barras.set(f, [...(barras.get(f) ?? []), v]);
  }
  const temBarra = (x0: number, x1: number, y: number) =>
    (barras.get(Math.floor(y / FAIXA)) ?? []).some((v) => v.x >= x0 - 1 && v.x <= x1 + 1 && v.y0 <= y && v.y1 >= y);

  interface EmMontagem {
    letras: Componente[];
    x1: number;
    y0: number;
    y1: number;
  }
  const montados: EmMontagem[] = [];
  const abertos = new Map<number, EmMontagem[]>();
  for (const c of grandes) {
    const h = c.y1 - c.y0;
    const meio = (c.y0 + c.y1) / 2;
    let melhor: EmMontagem | null = null;
    let menor = Infinity;
    for (const f of [Math.floor(c.y0 / FAIXA), Math.floor(c.y1 / FAIXA)]) {
      for (const t of abertos.get(f) ?? []) {
        // A última letra sozinha pode ser um "p" ou um "l". Três dão a faixa real da linha.
        const fim = t.letras.slice(-3);
        const y0 = Math.min(...fim.map((l) => l.y0));
        const y1 = Math.max(...fim.map((l) => l.y1));
        const comum = Math.min(y1, c.y1) - Math.max(y0, c.y0);
        const vao = c.x0 - t.x1;
        if (comum < 0.62 * Math.min(h, y1 - y0) || vao > Math.max(h, y1 - y0) * 0.95 || vao < -h) continue;
        if (temBarra(t.x1, c.x0, meio)) continue;
        const custo = Math.max(0, vao) + (h + y1 - y0 - 2 * comum);
        if (custo < menor) {
          menor = custo;
          melhor = t;
        }
      }
    }
    if (melhor) {
      melhor.letras.push(c);
      melhor.x1 = Math.max(melhor.x1, c.x1);
      melhor.y0 = Math.min(melhor.y0, c.y0);
      melhor.y1 = Math.max(melhor.y1, c.y1);
    } else {
      melhor = { letras: [c], x1: c.x1, y0: c.y0, y1: c.y1 };
      montados.push(melhor);
    }
    for (let f = Math.floor(melhor.y0 / FAIXA); f <= Math.floor(melhor.y1 / FAIXA); f++) {
      const lista = abertos.get(f);
      if (!lista) abertos.set(f, [melhor]);
      else if (!lista.includes(melhor)) lista.push(melhor);
    }
  }

  const trechos: Trecho[] = montados.map(({ letras }) => {
    const altura = mediana(letras.map((l) => l.y1 - l.y0));
    // Num trecho de letras maiúsculas ou números, a mediana já é a altura da maiúscula.
    const maior = Math.max(...letras.map((l) => l.y1 - l.y0));
    return {
      x0: Math.min(...letras.map((l) => l.x0)),
      x1: Math.max(...letras.map((l) => l.x1)),
      y0: Math.min(...letras.map((l) => l.y0)),
      y1: Math.max(...letras.map((l) => l.y1)),
      base: mediana(letras.map((l) => l.y1)),
      corpo: Math.max(altura, maior * 0.75) / 0.73,
      letras: [...letras],
    };
  });

  // Vírgula em negrito, barra e parêntese têm altura de letra e outra base. Sozinhos, abririam
  // uma linha só deles. Voltam a ser sinais soltos e procuram o trecho em volta.
  const firmes: Trecho[] = [];
  const sinais: Componente[] = [...pequenos];
  montados.forEach(({ letras }, i) => {
    const t = trechos[i];
    const sozinho = letras.length === 1 && trechos.some((o, k) => k !== i && montados[k].letras.length > 1 && cabeNoTrecho(letras[0], o) && Math.abs(o.base - t.base) > corpo * 0.06 && distancia(letras[0], o) < corpo * 0.8);
    if (sozinho) sinais.push(letras[0]);
    else firmes.push(t);
  });

  // Acento, pingo, vírgula e hífen vão para o trecho em volta deles.
  const porFaixa = new Map<number, Trecho[]>();
  for (const t of firmes) {
    for (let f = Math.floor((t.y0 - corpo) / FAIXA); f <= Math.floor((t.y1 + corpo) / FAIXA); f++) {
      porFaixa.set(f, [...(porFaixa.get(f) ?? []), t]);
    }
  }
  const soltos: Trecho[] = [];
  for (const c of sinais) {
    const cy = (c.y0 + c.y1) / 2;
    let dono: Trecho | null = null;
    let menor = Infinity;
    for (const t of porFaixa.get(Math.floor(cy / FAIXA)) ?? []) {
      const dx = distancia(c, t);
      if (dx > t.corpo * 0.8 || (dx > 0 && temBarra(Math.min(t.x1, c.x1), Math.max(t.x0, c.x0), cy))) continue;
      if (!cabeNoTrecho(c, t)) continue;
      const custo = dx + Math.abs(cy - (t.base - t.corpo * 0.4)) * 0.5;
      if (custo < menor) {
        menor = custo;
        dono = t;
      }
    }
    if (dono && ehSublinhado(c, dono)) continue;
    if (!dono) {
      // Sinal sozinho na célula, como o asterisco da nota de matéria sem nota.
      if (c.y1 - c.y0 >= corpo * 0.15 || c.x1 - c.x0 >= corpo * 0.25) {
        soltos.push({ x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1, base: NaN, corpo, letras: [c] });
      }
      continue;
    }
    dono.letras.push(c);
    dono.x0 = Math.min(dono.x0, c.x0);
    dono.x1 = Math.max(dono.x1, c.x1);
    dono.y0 = Math.min(dono.y0, c.y0);
    dono.y1 = Math.max(dono.y1, c.y1);
  }

  const linhas: LinhaDeTrechos[] = [];
  for (const t of [...firmes].sort((a, b) => a.base - b.base)) {
    const ultima = linhas[linhas.length - 1];
    const linha = ultima && t.base - ultima.base <= corpo * 0.12 ? ultima : undefined;
    if (linha) linha.trechos.push(t);
    else linhas.push({ base: t.base, corpo: t.corpo, trechos: [t] });
  }
  for (const s of soltos) {
    const meio = (s.y0 + s.y1) / 2;
    const linha = linhas
      .filter((l) => meio < l.base + 2 && meio > l.base - l.corpo)
      .sort((a, b) => b.trechos.length - a.trechos.length)[0];
    if (linha) linha.trechos.push({ ...s, base: linha.base });
  }
  for (const l of linhas) {
    l.trechos.sort((a, b) => a.x0 - b.x0);
    l.corpo = mediana(l.trechos.map((t) => t.corpo));
  }
  return linhas;
}
