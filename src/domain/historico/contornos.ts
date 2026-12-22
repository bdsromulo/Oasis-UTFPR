// Leitura de letra desenhada (TASK-107). Módulo puro, sem pdf.js e sem DOM.
//
// O Microsoft Print to PDF não grava texto. Cada letra vira um desenho preenchido, com o mesmo
// contorno da fonte. A sequência de retas e curvas do contorno quase sempre identifica a letra,
// e as medidas dele dizem o tamanho e a linha de base. Nada aqui é estimado por pixels, então o
// resultado tem a mesma qualidade da camada de texto que falta no arquivo.
//
// O caminho de cada página:
//  1. `desenhosDaPagina` separa os contornos preenchidos;
//  2. `candidatas` compara cada desenho com `data/formas-letras.json`;
//  3. `reconhecer` resolve as formas ambíguas ("l" e borda de tabela, "h" e "n") pela vizinhança;
//  4. `trechosDosContornos` monta as palavras para o agrupamento em linhas de sempre.
import type { TrechoPosicionado } from "./extrair-linhas";

/** Códigos de operação do pdf.js usados aqui. Vêm de `pdfjs.OPS`. */
export interface CodigosPdf {
  save: number;
  restore: number;
  transform: number;
  paintFormXObjectBegin: number;
  paintFormXObjectEnd: number;
  paintImageXObject: number;
  paintInlineImageXObject: number;
  paintImageMaskXObject: number;
  constructPath: number;
  fill: number;
  eoFill: number;
  stroke: number;
  endPath: number;
  moveTo: number;
  lineTo: number;
  curveTo: number;
  curveTo2: number;
  curveTo3: number;
  closePath: number;
  rectangle: number;
}

export interface Operacoes {
  fnArray: number[];
  argsArray: unknown[];
}

interface Caixa {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Um contorno fechado, em pontos do PDF. */
interface Contorno extends Caixa {
  tracos: string;
  cx: number;
  cy: number;
  inclinacao: number;
}

/** O que a página preenche de uma vez. Em geral, uma letra. */
export interface Desenho extends Caixa {
  tracos: string;
  contornos: Contorno[];
}

/** Medidas de uma letra, em frações do corpo da fonte. */
interface Forma extends Caixa {
  fonte: string;
  letra: string;
  avanco: number;
  contornos: number[][];
}

export type TabelaBruta = Record<string, Record<string, (string | number | number[])[]>>;
export type TabelaDeFormas = Map<string, Forma[]>;

/** Letra lida, com tamanho e posição em pontos. */
export interface Letra {
  texto: string;
  fonte: string;
  tamanho: number;
  /** Altura da linha de base. */
  base: number;
  /** Onde a letra começa, já contando a margem que a fonte deixa à esquerda. */
  x: number;
  avanco: number;
}

/** A impressora arredonda para 600 pontos por polegada, e isso dá 0,12pt. */
const PASSO = 0.12;
/** Maior diferença aceita entre uma medida do desenho e a da fonte, em pontos. */
const TOLERANCIA = 0.3;
const TAMANHO_MINIMO = 3;
const TAMANHO_MAXIMO = 30;
/** Quantas letras repetidas a impressora chega a juntar num desenho só, como "ll" e "--". */
const CONTORNOS_JUNTOS = 40;

export function prepararTabela(bruta: TabelaBruta): TabelaDeFormas {
  const tabela: TabelaDeFormas = new Map();
  for (const [fonte, letras] of Object.entries(bruta)) {
    for (const [letra, valores] of Object.entries(letras)) {
      const tracos = String(valores[0]).replace(/(\D)(\d+)/g, (_, traco: string, n: string) => traco.repeat(Number(n)));
      const contornos = (valores.slice(2) as number[][]).map((c) => c.map((v, i) => v / (i === 6 ? 10000 : 1000)));
      const forma: Forma = { fonte, letra, avanco: Number(valores[1]) / 1000, contornos, ...envolver(contornos.map(([x0, y0, x1, y1]) => ({ x0, y0, x1, y1 }))) };
      const iguais = tabela.get(tracos);
      if (iguais) iguais.push(forma);
      else tabela.set(tracos, [forma]);
    }
  }
  return tabela;
}

function envolver(caixas: Caixa[]): Caixa {
  return {
    x0: Math.min(...caixas.map((c) => c.x0)),
    y0: Math.min(...caixas.map((c) => c.y0)),
    x1: Math.max(...caixas.map((c) => c.x1)),
    y1: Math.max(...caixas.map((c) => c.y1)),
  };
}

function montarDesenho(contornos: Contorno[]): Desenho {
  return { contornos, tracos: contornos.map((c) => c.tracos).join(""), ...envolver(contornos) };
}

type Ponto = [number, number];

/** Caixa, centro de massa e inclinação de um polígono. Nulo quando ele não tem área. */
function medirContorno(pontos: Ponto[], tracos: string): Contorno | null {
  // Contas a partir do primeiro ponto, para não perder precisão longe da origem.
  const [ox, oy] = pontos[0];
  let [area, sx, sy, sxy] = [0, 0, 0, 0];
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pontos.length; i++) {
    const seguinte = pontos[(i + 1) % pontos.length];
    const [ax, ay] = [pontos[i][0] - ox, pontos[i][1] - oy];
    const [bx, by] = [seguinte[0] - ox, seguinte[1] - oy];
    const k = ax * by - bx * ay;
    area += k;
    sx += k * (ax + bx);
    sy += k * (ay + by);
    sxy += k * (ax * by + 2 * ax * ay + 2 * bx * by + bx * ay);
    x0 = Math.min(x0, ax);
    x1 = Math.max(x1, ax);
    y0 = Math.min(y0, ay);
    y1 = Math.max(y1, ay);
  }
  if (Math.abs(area) < 1e-6) return null;
  const cx = sx / (3 * area);
  const cy = sy / (3 * area);
  return {
    tracos,
    x0: x0 + ox, y0: y0 + oy, x1: x1 + ox, y1: y1 + oy,
    cx: cx + ox, cy: cy + oy,
    inclinacao: sxy / (12 * area) - cx * cy,
  };
}

type Matriz = [number, number, number, number, number, number];

function compor(m: Matriz, n: Matriz): Matriz {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

const PARTES_DA_CURVA = [0.25, 0.5, 0.75, 1];

function contornosDoCaminho(codigos: number[], coords: ArrayLike<number>, m: Matriz, OPS: CodigosPdf): Contorno[] {
  const saida: Contorno[] = [];
  let pontos: Ponto[] = [];
  let tracos = "";
  let k = 0;
  const proximo = (): Ponto => {
    const x = coords[k++];
    const y = coords[k++];
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  };
  const terminar = () => {
    const contorno = pontos.length > 2 ? medirContorno(pontos, tracos) : null;
    if (contorno) saida.push(contorno);
    pontos = [];
    tracos = "";
  };
  const curva = (a: Ponto, b: Ponto, fim: Ponto) => {
    const inicio = pontos[pontos.length - 1];
    if (!inicio) return;
    for (const t of PARTES_DA_CURVA) {
      const s = 1 - t;
      const em = (i: 0 | 1) => s * s * s * inicio[i] + 3 * s * s * t * a[i] + 3 * s * t * t * b[i] + t * t * t * fim[i];
      pontos.push([em(0), em(1)]);
    }
    tracos += "c";
  };
  for (const codigo of codigos) {
    if (codigo === OPS.moveTo) {
      terminar();
      pontos = [proximo()];
      tracos = "m";
    } else if (codigo === OPS.lineTo) {
      pontos.push(proximo());
      tracos += "l";
    } else if (codigo === OPS.curveTo) curva(proximo(), proximo(), proximo());
    else if (codigo === OPS.curveTo2) curva(pontos[pontos.length - 1], proximo(), proximo());
    else if (codigo === OPS.curveTo3) {
      const a = proximo();
      const fim = proximo();
      curva(a, fim, fim);
    } else if (codigo === OPS.rectangle) {
      // Fundo de célula e borda. Letra nunca sai como retângulo pronto.
      k += 4;
    } else if (codigo === OPS.closePath && pontos.length > 0) {
      const [a, b] = [pontos[0], pontos[pontos.length - 1]];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-3) tracos += "l";
      tracos += "h";
    }
  }
  terminar();
  return saida;
}

/** Tudo o que a página preenche, em pontos do PDF. */
export function desenhosDaPagina(ops: Operacoes, OPS: CodigosPdf): Desenho[] {
  const saida: Desenho[] = [];
  const pilha: Matriz[] = [];
  let atual: Matriz = [1, 0, 0, 1, 0, 0];
  let caminho: [number[], ArrayLike<number>] | null = null;
  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i] as never[];
    if (fn === OPS.save) pilha.push(atual);
    else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) atual = pilha.pop() ?? atual;
    else if (fn === OPS.transform) atual = compor(atual, args as unknown as Matriz);
    else if (fn === OPS.paintFormXObjectBegin) {
      pilha.push(atual);
      if (args[0]) atual = compor(atual, args[0]);
    } else if (fn === OPS.constructPath) caminho = [args[0], args[1]];
    else if (fn === OPS.fill || fn === OPS.eoFill) {
      const contornos = caminho ? contornosDoCaminho(caminho[0], caminho[1], atual, OPS) : [];
      if (contornos.length > 0) saida.push(montarDesenho(contornos));
      caminho = null;
    } else if (fn === OPS.stroke || fn === OPS.endPath) caminho = null;
  });
  return saida;
}

interface Candidata {
  forma: Forma;
  tamanho: number;
  /** Distância média entre desenho e forma, em passos da impressora. */
  distancia: number;
}

/** Letras cuja forma explica o desenho, da mais parecida para a menos. */
function candidatas(d: Desenho, tabela: TabelaDeFormas): Candidata[] {
  const largura = d.x1 - d.x0;
  const altura = d.y1 - d.y0;
  const saida: Candidata[] = [];
  for (const forma of tabela.get(d.tracos) ?? []) {
    const fl = forma.x1 - forma.x0;
    const fa = forma.y1 - forma.y0;
    const s = (largura * fl + altura * fa) / (fl * fl + fa * fa);
    if (s < TAMANHO_MINIMO || s > TAMANHO_MAXIMO) continue;
    const ox = (d.x0 + d.x1 - s * (forma.x0 + forma.x1)) / 2;
    const oy = (d.y0 + d.y1 - s * (forma.y0 + forma.y1)) / 2;
    let maior = 0;
    let soma = 0;
    d.contornos.forEach((c, i) => {
      const f = forma.contornos[i];
      const menorLado = Math.max(0.3, Math.min(c.x1 - c.x0, c.y1 - c.y0));
      const diferencas = [
        c.x0 - ox - s * f[0],
        c.y0 - oy - s * f[1],
        c.x1 - ox - s * f[2],
        c.y1 - oy - s * f[3],
        c.cx - ox - s * f[4],
        c.cy - oy - s * f[5],
        // A inclinação é uma área. Dividida pelo lado menor, volta a ser comprimento.
        (2 * (c.inclinacao - s * s * f[6])) / menorLado,
      ];
      for (const v of diferencas) {
        maior = Math.max(maior, Math.abs(v));
        soma += v * v;
      }
    });
    if (maior > TOLERANCIA) continue;
    saida.push({ forma, tamanho: s, distancia: Math.sqrt(soma / (d.contornos.length * 7)) / PASSO });
  }
  return saida.sort((a, b) => a.distancia - b.distancia);
}

/** Desfaz a junção de letras repetidas ("ll", "--") no menor número de letras possível. */
function separarJuntas(d: Desenho, tabela: TabelaDeFormas): Desenho[] {
  const n = d.contornos.length;
  if (n < 2 || n > CONTORNOS_JUNTOS || candidatas(d, tabela).length > 0) return [d];
  const melhor: (Desenho[] | null)[] = [[], ...Array<null>(n).fill(null)];
  for (let fim = 1; fim <= n; fim++) {
    for (let inicio = Math.max(0, fim - 4); inicio < fim; inicio++) {
      const antes = melhor[inicio];
      const ate = melhor[fim];
      if (!antes || (ate && ate.length <= antes.length + 1)) continue;
      const parte = montarDesenho(d.contornos.slice(inicio, fim));
      if (candidatas(parte, tabela).length > 0) melhor[fim] = [...antes, parte];
    }
  }
  return melhor[n] ?? [d];
}

/** Contorno reto de quatro lados. Pode ser "l", "-" ou uma borda de tabela. */
const ehBarra = (d: Desenho) => /^(mllllh)+$/.test(d.tracos);
const soUmaLetra = (c: Candidata[]) => c.length > 0 && c.every((x) => x.forma.letra === c[0].forma.letra);

export interface PaginaReconhecida {
  letras: Letra[];
  /** Desenhos com cara de letra que ficaram sem leitura. */
  semLeitura: number;
}

export function reconhecer(desenhos: Desenho[], tabela: TabelaDeFormas): PaginaReconhecida {
  const partes = desenhos.flatMap((d) => separarJuntas(d, tabela));
  const opcoes = partes.map((d) => candidatas(d, tabela));
  const lidas: (Letra | null)[] = partes.map(() => null);
  const fixar = (i: number, { forma }: Candidata, s: number) => {
    const d = partes[i];
    lidas[i] = {
      texto: forma.letra,
      fonte: forma.fonte,
      tamanho: s,
      base: (d.y0 + d.y1 - s * (forma.y0 + forma.y1)) / 2,
      x: (d.x0 + d.x1 - s * (forma.x0 + forma.x1)) / 2,
      avanco: forma.avanco * s,
    };
  };

  // Primeiro as letras de forma única. Elas dão o tamanho e a linha de base da vizinhança.
  partes.forEach((d, i) => {
    if (soUmaLetra(opcoes[i]) && d.y1 - d.y0 > 2 && !ehBarra(d)) fixar(i, opcoes[i][0], opcoes[i][0].tamanho);
  });

  // Depois as ambíguas, comparadas com as letras já lidas em volta. Quem é lida ajuda a próxima.
  const VOLTAS = [
    { alcance: 4, vao: 1 },
    { alcance: 4, vao: 1 },
    { alcance: 4, vao: 1 },
    { alcance: 12, vao: 6 },
    { alcance: 12, vao: 6 },
    { alcance: 12, vao: 6 },
  ];
  for (const { alcance, vao } of VOLTAS) {
    partes.forEach((d, i) => {
      if (lidas[i] || opcoes[i].length === 0) return;
      let melhor: { opcao: Candidata; tamanho: number } | null = null;
      let menorCusto = 9;
      for (let k = 1; k <= alcance; k++) {
        for (const vizinha of [lidas[i - k], lidas[i + k]]) {
          if (!vizinha) continue;
          const s = vizinha.tamanho;
          if (Math.max(vizinha.x - d.x1, d.x0 - (vizinha.x + vizinha.avanco)) > s * vao) continue;
          if (d.y0 > vizinha.base + s * 1.1 || d.y1 < vizinha.base - s * 0.4) continue;
          for (const opcao of opcoes[i]) {
            const f = opcao.forma;
            const desvio =
              Math.abs(d.y0 - vizinha.base - s * f.y0) +
              Math.abs(d.y1 - vizinha.base - s * f.y1) +
              Math.abs(d.x1 - d.x0 - s * (f.x1 - f.x0));
            const custo = desvio / PASSO + opcao.distancia + (f.fonte === vizinha.fonte ? 0 : 1) + k * 0.1;
            if (custo < menorCusto) {
              menorCusto = custo;
              melhor = { opcao, tamanho: s };
            }
          }
        }
      }
      if (melhor) fixar(i, melhor.opcao, melhor.tamanho);
    });
  }

  // Número sozinho na célula não tem vizinha. Vale o tamanho de letra mais usado que o explica.
  const contagem = new Map<number, number>();
  for (const l of lidas) {
    if (l) contagem.set(Math.round(l.tamanho * 4) / 4, (contagem.get(Math.round(l.tamanho * 4) / 4) ?? 0) + 1);
  }
  const tamanhos = [...contagem].filter(([, n]) => n >= 15).sort((a, b) => b[1] - a[1]).map(([t]) => t);
  partes.forEach((d, i) => {
    if (lidas[i] || ehBarra(d)) return;
    for (const t of tamanhos) {
      const possiveis = opcoes[i].filter((c) => Math.abs(c.tamanho - t) < 0.3);
      if (soUmaLetra(possiveis)) return fixar(i, possiveis[0], possiveis[0].tamanho);
    }
  });

  const letras = lidas.filter((l) => l !== null);
  const semLeitura = partes.filter((d, i) => {
    const altura = d.y1 - d.y0;
    return !lidas[i] && !ehBarra(d) && altura > 1.5 && altura < 15 && d.x1 - d.x0 < 15;
  }).length;
  return { letras, semLeitura };
}

/** Junta as letras em palavras, na mesma convenção da camada de texto. */
export function trechosDosContornos(letras: Letra[]): TrechoPosicionado[] {
  const saida: TrechoPosicionado[] = [];
  let palavra: Letra[] = [];
  const terminar = () => {
    if (palavra.length === 0) return;
    const ultima = palavra[palavra.length - 1];
    const bases = palavra.map((l) => l.base).sort((a, b) => a - b);
    saida.push({
      x: palavra[0].x,
      y: bases[bases.length >> 1],
      largura: ultima.x + ultima.avanco - palavra[0].x,
      str: palavra.map((l) => l.texto).join(""),
    });
    palavra = [];
  };
  for (const letra of letras) {
    const ultima = palavra[palavra.length - 1];
    // O espaço da Verdana mede 35% do corpo. Abaixo de 16% é só arredondamento.
    if (ultima && (Math.abs(letra.base - ultima.base) > 0.5 || Math.abs(letra.x - ultima.x - ultima.avanco) > ultima.tamanho * 0.16)) {
      terminar();
    }
    palavra.push(letra);
  }
  terminar();
  return saida;
}

/**
 * Escala em que a imagem da página sai pixel a pixel, ou nula quando nenhuma imagem cobre a
 * largura. O pdf.js amplia imagem sem suavizar, e a letra serrilhada piora a leitura.
 */
export function escalaDaImagem({ fnArray, argsArray }: Operacoes, OPS: CodigosPdf, largura: number): number | null {
  const pilha: Matriz[] = [];
  let atual: Matriz = [1, 0, 0, 1, 0, 0];
  let escala: number | null = null;
  fnArray.forEach((fn, i) => {
    const args = (argsArray[i] ?? []) as unknown[];
    if (fn === OPS.save) pilha.push(atual);
    else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) atual = pilha.pop() ?? atual;
    else if (fn === OPS.transform) atual = compor(atual, args as unknown as Matriz);
    else if (fn === OPS.paintFormXObjectBegin) {
      pilha.push(atual);
      if (args[0]) atual = compor(atual, args[0] as Matriz);
    } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageMaskXObject) {
      const pixels = typeof args[1] === "number" ? args[1] : (args[0] as { width?: number } | undefined)?.width;
      const pontos = Math.hypot(atual[0], atual[1]);
      if (pixels && pontos > largura * 0.6) escala = Math.max(escala ?? 0, pixels / pontos);
    }
  });
  return escala;
}
