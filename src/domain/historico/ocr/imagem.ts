// Preparo da imagem da página antes do OCR (TASK-107). Funções puras sobre tons de cinza.
//
// O motor lê bem texto preto em fundo branco e erra quando a borda da tabela encosta na letra.
// Aqui a página ganha contraste e perde a grade, e quem chama recebe as linhas verticais, que
// dizem onde uma célula acaba e a outra começa.

/** Imagem em tons de cinza. 0 é preto e 255 é branco. */
export interface Cinza {
  largura: number;
  altura: number;
  px: Uint8Array;
}

/** Trecho reto da grade, em pixels. */
export interface LinhaVertical {
  x: number;
  y0: number;
  y1: number;
}

export interface PaginaPreparada {
  imagem: Cinza;
  verticais: LinhaVertical[];
  escura: boolean;
}

/** Largura em que a página é desenhada. Dá a mesma altura de letra em A3 e em A4. */
export const LARGURA_DE_LEITURA = 3500;
/** Uma polegada do A3 deitado nessa largura. As medidas de grade usam esta régua. */
const POLEGADA = 300;
/** Acima disto, depois do contraste, é fundo. */
export const LIMITE_DE_TINTA = 200;
/** Escuro o bastante para ser letra ou traço, nunca fundo cinza. */
export const TINTA_ESCURA = 120;

export function paraCinza(rgba: ArrayLike<number>, largura: number, altura: number): Cinza {
  const px = new Uint8Array(largura * altura);
  for (let i = 0; i < px.length; i++) {
    px[i] = (299 * rgba[4 * i] + 587 * rgba[4 * i + 1] + 114 * rgba[4 * i + 2]) / 1000;
  }
  return { largura, altura, px };
}

/** Fundo de página em modo escuro. A sombra de uma foto não chega a tanto. */
const FUNDO_ESCURO = 110;
/** Altura mínima da região escura. Faixa de título é mais baixa do que isto. */
const ALTURA_ESCURA = 150;

/**
 * Histórico gerado em modo escuro. A decisão é por região, porque a última página costuma ser
 * escura só até onde vai o conteúdo. Num histórico claro a tinta não passa de 10% da linha.
 */
function inverterRegioesEscuras({ largura, altura, px }: Cinza): boolean {
  const escura = new Uint8Array(altura);
  const soma = new Uint32Array(altura + 1);
  for (let y = 0; y < altura; y++) {
    let n = 0;
    for (let i = y * largura; i < (y + 1) * largura; i++) if (px[i] < FUNDO_ESCURO) n++;
    escura[y] = n > largura * 0.4 ? 1 : 0;
    soma[y + 1] = soma[y] + escura[y];
  }
  // A maioria na vizinhança decide, para uma faixa clara não cortar a região ao meio.
  const meia = ALTURA_ESCURA >> 1;
  const daRegiao = (y: number) => {
    const de = Math.max(0, y - meia);
    const ate = Math.min(altura, y + meia);
    return (soma[ate] - soma[de]) * 2 > ate - de;
  };
  let inverteu = false;
  sequencias(altura, daRegiao, (de, ate) => {
    while (de < ate && !escura[de]) de++;
    while (ate > de && !escura[ate - 1]) ate--;
    while (de > 0 && escura[de - 1]) de--;
    while (ate < altura && escura[ate]) ate++;
    if (ate - de < ALTURA_ESCURA) return;
    inverteu = true;
    // A margem branca em volta do corpo escuro continua branca.
    for (let i = de * largura; i < ate * largura; i++) px[i] = px[i] >= 247 ? 255 : 255 - px[i];
  });
  return inverteu;
}

/** Lado do bloco em que o fundo é medido. Várias letras cabem nele, e a sombra da foto muda devagar. */
const BLOCO = 48;

/**
 * Leva o fundo de cada região para branco e a tinta para preto. O fundo cinza das células, a
 * sombra de uma foto e o texto cinza do Portal saem todos com o mesmo contraste.
 */
function normalizarContraste({ largura, altura, px }: Cinza): void {
  const colunas = Math.ceil(largura / BLOCO);
  const linhas = Math.ceil(altura / BLOCO);
  const fundo = new Float32Array(colunas * linhas);
  const histograma = new Uint32Array(256);
  for (let l = 0; l < linhas; l++) {
    for (let c = 0; c < colunas; c++) {
      histograma.fill(0);
      let total = 0;
      for (let y = l * BLOCO; y < Math.min(altura, (l + 1) * BLOCO); y++) {
        for (let x = c * BLOCO; x < Math.min(largura, (c + 1) * BLOCO); x++) {
          histograma[px[y * largura + x]]++;
          total++;
        }
      }
      // O fundo ocupa a maior parte do bloco. O percentil 70 ignora a tinta e o ruído claro.
      let soma = 0;
      let v = 255;
      while (v > 0 && soma + histograma[v] < total * 0.3) soma += histograma[v--];
      fundo[l * colunas + c] = Math.max(v, 60);
    }
  }
  // Bloco quase todo escuro é faixa ou figura. Sem isto, o ruído dele viraria letra.
  const papel = [...fundo].sort((a, b) => a - b)[fundo.length >> 1];
  for (let l = 0; l < linhas; l++) {
    for (let c = 0; c < colunas; c++) {
      if (fundo[l * colunas + c] >= papel * 0.6) continue;
      for (let y = l * BLOCO; y < Math.min(altura, (l + 1) * BLOCO); y++) {
        px.fill(255, y * largura + c * BLOCO, y * largura + Math.min(largura, (c + 1) * BLOCO));
      }
      fundo[l * colunas + c] = 255;
    }
  }
  // Tinta de referência é o décimo mais escuro do que não é fundo, na página inteira.
  histograma.fill(0);
  let tinta = 0;
  const relativo = (x: number, y: number) => {
    const c = Math.min(colunas - 1, Math.floor(x / BLOCO));
    const l = Math.min(linhas - 1, Math.floor(y / BLOCO));
    return Math.min(255, (px[y * largura + x] * 255) / fundo[l * colunas + c]);
  };
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const v = relativo(x, y);
      px[y * largura + x] = v;
      if (v < 190) {
        histograma[v | 0]++;
        tinta++;
      }
    }
  }
  let preto = 0;
  for (let soma = histograma[0]; preto < 180 && soma < tinta * 0.35; ) soma += histograma[++preto];
  const branco = 238;
  for (let i = 0; i < px.length; i++) {
    px[i] = Math.max(0, Math.min(255, ((px[i] - preto) * 255) / (branco - preto)));
  }
}

/** Percorre as sequências de tinta de uma linha ou coluna da imagem. */
function sequencias(n: number, tem: (i: number) => boolean, visitar: (de: number, ate: number) => void) {
  let inicio = -1;
  for (let i = 0; i <= n; i++) {
    const t = i < n && tem(i);
    if (t && inicio < 0) inicio = i;
    else if (!t && inicio >= 0) {
      visitar(inicio, i);
      inicio = -1;
    }
  }
}

/**
 * Apaga a grade da tabela. Linha de grade é uma sequência reta bem mais longa do que qualquer
 * traço de letra e com poucos pixels de espessura. O sublinhado dos links sai junto, e isso
 * ajuda, porque ele encosta na base das letras.
 */
function apagarLinhas({ largura, altura, px }: Cinza, limites: number[], minH: number): LinhaVertical[] {
  const minV = Math.round(POLEGADA * 0.17);
  const espessura = Math.max(3, Math.round(POLEGADA * 0.024));
  const apagar = new Uint8Array(px.length);
  const deCima = new Uint8Array(px.length);
  // A segunda passada só vê tinta escura. Sem ela, a linha preta encostada numa faixa cinza
  // parece grossa demais para ser grade.
  for (const limite of limites) {
    const tinta = (i: number) => px[i] < limite;
    const horizontal = new Uint8Array(px.length);
    const vertical = new Uint8Array(px.length);
    for (let y = 0; y < altura; y++) {
      sequencias(largura, (x) => tinta(y * largura + x), (a, b) => {
        if (b - a >= minH) horizontal.fill(1, y * largura + a, y * largura + b);
      });
    }
    for (let x = 0; x < largura; x++) {
      sequencias(altura, (y) => tinta(y * largura + x), (a, b) => {
        if (b - a >= minV) for (let y = a; y < b; y++) vertical[y * largura + x] = 1;
      });
    }
    // Marca espessa é figura ou fundo, e o que está dentro dela não pode sumir.
    for (let x = 0; x < largura; x++) {
      sequencias(altura, (y) => horizontal[y * largura + x] === 1, (a, b) => {
        if (b - a <= espessura) for (let y = a; y < b; y++) apagar[y * largura + x] = 1;
      });
    }
    for (let y = 0; y < altura; y++) {
      sequencias(largura, (x) => vertical[y * largura + x] === 1, (a, b) => {
        if (b - a <= espessura) deCima.fill(1, y * largura + a, y * largura + b);
      });
    }
  }
  const colunas = new Map<number, LinhaVertical[]>();
  for (let y = 0; y < altura; y++) {
    sequencias(largura, (x) => deCima[y * largura + x] === 1, (a, b) => {
      apagar.fill(1, y * largura + a, y * largura + b);
      const x = (a + b) >> 1;
      // Junta com a linha que vinha descendo na mesma coluna, com folga de dois pixels.
      for (let dx = -2; dx <= 2; dx++) {
        const lista = colunas.get(x + dx);
        const aberta = lista?.[lista.length - 1];
        if (aberta && aberta.y1 >= y - 3) {
          aberta.y1 = y + 1;
          return;
        }
      }
      const nova = { x, y0: y, y1: y + 1 };
      const lista = colunas.get(x);
      if (lista) lista.push(nova);
      else colunas.set(x, [nova]);
    });
  }
  for (let i = 0; i < px.length; i++) if (apagar[i]) px[i] = 255;
  return [...colunas.values()].flat().filter((l) => l.y1 - l.y0 >= minV / 2);
}

/** Quase papel. Pega o halo que sobra da linha apagada. */
const LIMITE_DO_HALO = 245;

function apagarGrade(imagem: Cinza): LinhaVertical[] {
  const minH = Math.round(POLEGADA * 0.2);
  const verticais = apagarLinhas(imagem, [LIMITE_DE_TINTA, TINTA_ESCURA], minH);
  // Em imagem de baixa resolução a linha tem um halo dos dois lados. O que sobra dele é fino e
  // comprido, e bastaria para engolir a primeira letra da célula ou juntar duas linhas.
  apagarLinhas(imagem, [LIMITE_DO_HALO], minH * 2);
  return verticais;
}

/** Inclinação da página em radianos, positiva quando as linhas descem para a direita. */
export function medirInclinacao({ largura, altura, px }: Cinza): number {
  const xs: number[] = [];
  const ys: number[] = [];
  // Toda altura entra na amostra. Pular linha faria o ângulo zero parecer o mais nítido.
  for (let y = 0; y < altura; y++) {
    for (let x = (y * 7) % 23; x < largura; x += 23) {
      if (px[y * largura + x] < TINTA_ESCURA) {
        xs.push(x - largura / 2);
        ys.push(y);
      }
    }
  }
  if (xs.length < 500) return 0;
  const margem = Math.ceil(largura * 0.03);
  const linhas = new Uint32Array(altura + 2 * margem);
  // No ângulo certo a tinta se concentra em poucas alturas, e a soma dos quadrados sobe.
  const nitidez = (angulo: number) => {
    linhas.fill(0);
    const t = Math.tan(angulo);
    for (let i = 0; i < xs.length; i++) linhas[Math.round(ys[i] - xs[i] * t) + margem]++;
    let soma = 0;
    for (const n of linhas) soma += n * n;
    return soma;
  };
  const GRAU = Math.PI / 180;
  let melhor = 0;
  let nota = nitidez(0);
  for (const [raio, passo] of [[3, 0.2], [0.2, 0.04], [0.04, 0.01]]) {
    const centro = melhor;
    for (let g = -raio; g <= raio + 1e-9; g += passo) {
      const n = nitidez(centro + g * GRAU);
      if (n > nota) {
        nota = n;
        melhor = centro + g * GRAU;
      }
    }
  }
  return melhor;
}

function endireitar({ largura, altura, px }: Cinza, angulo: number): Cinza {
  const saida = new Uint8Array(px.length).fill(255);
  const cos = Math.cos(angulo);
  const sen = Math.sin(angulo);
  const cx = largura / 2;
  const cy = altura / 2;
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const ox = cx + (x - cx) * cos - (y - cy) * sen;
      const oy = cy + (x - cx) * sen + (y - cy) * cos;
      const ix = Math.floor(ox);
      const iy = Math.floor(oy);
      if (ix < 0 || iy < 0 || ix >= largura - 1 || iy >= altura - 1) continue;
      const fx = ox - ix;
      const fy = oy - iy;
      const i = iy * largura + ix;
      saida[y * largura + x] =
        (px[i] * (1 - fx) + px[i + 1] * fx) * (1 - fy) + (px[i + largura] * (1 - fx) + px[i + largura + 1] * fx) * fy;
    }
  }
  return { largura, altura, px: saida };
}

/** Menor inclinação que vale corrigir. Abaixo dela a linha inteira varia um ou dois pixels. */
const INCLINACAO_MINIMA = 0.0006;

export function prepararPagina(original: Cinza): PaginaPreparada {
  const escura = inverterRegioesEscuras(original);
  normalizarContraste(original);
  const angulo = medirInclinacao(original);
  const imagem = Math.abs(angulo) > INCLINACAO_MINIMA ? endireitar(original, angulo) : original;
  const verticais = apagarGrade(imagem);
  return { imagem, verticais, escura };
}
