// O que cobrir no histórico antes de ele sair do aparelho (TASK-106). Módulo puro, sem pdf.js.
//
// A regra é fechada. No cabeçalho tudo nasce coberto e só passa o que está na lista de
// permitidos. No resto do documento a cobertura procura o que identifica a pessoa e o que
// mostra desempenho. Quem desenha as tarjas é cobrir-pdf-browser.ts.
import type { PerfilAluno } from "../tipos";
import { RE_NUCLEO, RE_NUCLEO_ELETIVA } from "./parser";

export interface ItemDeTexto {
  str: string;
  x: number;
  y: number;
  largura: number;
  altura: number;
  /** Onde cada letra começa, como fração da largura, com o fim no último valor. Sem isso, letras iguais. */
  avancos?: number[];
  /** A medida das letras é estimada. Só as pontas do trecho são exatas. */
  impreciso?: boolean;
  girado?: boolean;
}

export interface Letra {
  x: number;
  y: number;
  largura: number;
  altura: number;
  /** Quanto a tarja passa da letra de cada lado, em alturas de letra. */
  folga: [antes: number, depois: number];
}

export interface LinhaPosicionada {
  pagina: number;
  y: number;
  texto: string;
  /** Uma por caractere de `texto`. Nulo no espaço que o leitor inseriu entre dois trechos. */
  letras: (Letra | null)[];
  girada: boolean;
}

/** Trecho que a pessoa censurou com um toque. `linha` é o índice na lista do documento inteiro. */
export interface Marca {
  linha: number;
  inicio: number;
  fim: number;
}

export interface OpcoesDeCobertura {
  /** Mostra o nome do campo Aluno. O resto continua coberto. */
  identificar: boolean;
  termos: string[];
  marcas: Marca[];
}

/** Em pontos do PDF, com o y crescendo para cima. */
export interface Retangulo {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

/** Traço horizontal desenhado no PDF. São eles que separam uma matéria da outra na tabela. */
export interface Regua {
  pagina: number;
  y: number;
  x0: number;
  x1: number;
}

/** Em alturas de letra. A maior cobre o erro de medir com outra fonte. */
const FOLGA = 0.12;
const FOLGA_IMPRECISA = 0.8;

/** Mesmas tolerâncias de extrair-linhas.ts, para o texto daqui servir ao parser. */
const LACUNA_DE_ESPACO = 0.6;
const TOLERANCIA_DE_LINHA = 2.5;

export function montarLinhas(pagina: number, itens: ItemDeTexto[]): LinhaPosicionada[] {
  const ordenados = itens.filter((i) => i.str.trim() !== "").sort((a, b) => b.y - a.y || a.x - b.x);
  const grupos: ItemDeTexto[][] = [];
  for (const item of ordenados) {
    const atual = grupos.at(-1);
    if (atual && Math.abs(atual[atual.length - 1].y - item.y) <= TOLERANCIA_DE_LINHA) atual.push(item);
    else grupos.push([item]);
  }
  return grupos.map((grupo) => {
    grupo.sort((a, b) => a.x - b.x);
    let texto = "";
    const letras: (Letra | null)[] = [];
    let fimAnterior: number | null = null;
    for (const item of grupo) {
      if (fimAnterior !== null && item.x - fimAnterior > LACUNA_DE_ESPACO) {
        texto += " ";
        letras.push(null);
      }
      const n = item.str.length;
      for (let i = 0; i < n; i++) {
        const de = item.avancos?.[i] ?? i / n;
        const ate = item.avancos?.[i + 1] ?? (i + 1) / n;
        letras.push({
          x: item.x + de * item.largura,
          y: item.y,
          largura: (ate - de) * item.largura,
          altura: item.altura,
          folga: [item.impreciso && i > 0 ? FOLGA_IMPRECISA : FOLGA, item.impreciso && i < n - 1 ? FOLGA_IMPRECISA : FOLGA],
        });
      }
      texto += item.str;
      fimAnterior = item.x + item.largura;
    }
    return { pagina, y: grupo[0].y, texto, letras, girada: grupo.some((i) => i.girado) };
  });
}

const FIM_DO_CABECALHO = /Disciplinas\s+(?:Obrigat|Optativ)|Quadro\s+Resumo|Cursadas/i;

/** Campos que só existem no cabeçalho. O Portal repete o bloco em toda página. */
const CAMPO_DE_CABECALHO =
  /Aluno:\s*\d|Identidade-UF:|Nome Civil:|Data Nascimento:|Naturalidade:|Nacionalidade:|Coeficiente (?:absoluto|normalizado):|Ingresso:|Fundamentação Legal:/i;

/** O que fica à mostra no cabeçalho. O resto sai coberto, com o rótulo junto. */
const PERMITIDO_NO_CABECALHO = new RegExp(
  [
    String.raw`Curso:.*?(?=\s+(?:Per[íi]odo|Turno|Ingresso|Coeficiente)|$)`,
    String.raw`Matriz:.*?(?=\s+(?:Situa|Coeficiente)|$)`,
  ].join("|"),
  "g",
);

/** Nota, frequência e CR. Ponto com três casas é milhar de carga horária e fica. */
const NUMERO_QUEBRADO = /-?\d+,\d+|\d+\.(?!\d{3}(?!\d))\d+|\d+\s*%/g;
const DATA = /\b\d{1,2}\/\d{1,2}\/\d{2,4}(?:,?\s*(?:-\s*)?\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)?/gi;
const ENDERECO = /(?:https?:|www\.).*/gi;

const COBERTOS_SEMPRE = [
  NUMERO_QUEBRADO,
  DATA,
  ENDERECO,
  /\b\d{1,2}:\d{2}(?::\d{2})?\b/g,
  // A fórmula do coeficiente traz as somas que dão o resultado.
  /(?<=\bCRN?\s*=)[^A-Za-zÀ-ú]*\d.*/g,
  /\b\d{7,}\b/g,
  /(?<=valida[çc][ãa]o:?\s).*/gi,
  /\b[A-Z0-9]{4,}(?:-[A-Z0-9]{4,})+\b/g,
  /\b(?=[0-9a-f]*\d)[0-9a-f]{12,}\b/gi,
  // As duas somas do rodapé do cálculo, divididas uma pela outra, dão o CR.
  /(?<=Total de (?:Cr[ée]ditos|CCEs)\b).*/gi,
];

const SITUACAO_SENSIVEL = /Reprovad|Cancelad|Trancad|Desist|Sem\s+Conclus/i;
/** No plural é texto explicativo. A situação de uma matéria vem no singular. */
const EXPLICACAO = /(?:Reprovad|Cancelad|Trancad)[ao]s\b/i;
const TITULO_OU_LEGENDA =
  /^(?:\(\d+\)|\*|Disciplinas |Resumo |Detalh|Quadro |Exame |Dependências|Histórico |Cód\.|Código |Per\.|Período|Totais|Total )/i;
const LINHA_DE_MATRICULA = /^[A-Z]{1,6}\d[A-Z0-9]{1,5}\s.*\s[A-Z]\d{2}\b/;

function ehLinhaPrincipal(texto: string): boolean {
  const t = texto.replace(/\s+/g, " ").trim();
  return RE_NUCLEO.test(t) || RE_NUCLEO_ELETIVA.test(t) || LINHA_DE_MATRICULA.test(t) || /\s[12]\s+20\d{2}\b/.test(t);
}

const semAcento = (t: string) =>
  [...t].map((c) => (c.length === 1 ? c.normalize("NFD")[0].toLowerCase() : c)).join("");

function escapar(t: string): string {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Procura o termo sem ligar para acento, caixa e quantidade de espaços. */
function ocorrencias(texto: string, termo: string): [number, number][] {
  const limpo = semAcento(termo).trim();
  if (limpo === "") return [];
  const busca = new RegExp(limpo.split(/\s+/).map(escapar).join("\\s+"), "g");
  return [...semAcento(texto).matchAll(busca)].map((m) => [m.index, m.index + m[0].length]);
}

function primeiroGrupo(linhas: LinhaPosicionada[], regra: RegExp): string {
  for (const l of linhas) {
    const m = regra.exec(l.texto);
    if (m?.[1].trim()) return m[1].trim();
  }
  return "";
}

const CAMPO_ALUNO = /Aluno:\s*\d+\s*-\s*(.+?)(?:\s+Identidade|\s+Nome Civil|\s*$)/;

/**
 * Linhas da matéria reprovada citada em `i` quando a tabela não ajuda. Vai até encostar nas
 * matérias vizinhas, então cobre a mais.
 */
function linhasPorProximidade(linhas: LinhaPosicionada[], principais: number[], i: number): number[] {
  const { pagina, y } = linhas[i];
  const donos = new Set<number>();
  if (principais.includes(i)) donos.add(i);
  else {
    // A situação é a primeira linha da célula, então a principal é a próxima, na página ou na seguinte.
    const proxima = principais.find((p) => p > i);
    if (proxima !== undefined && linhas[proxima].pagina - pagina <= 1) donos.add(proxima);
    const naPagina = principais.filter((p) => linhas[p].pagina === pagina);
    const perto = naPagina.sort((a, b) => Math.abs(linhas[a].y - y) - Math.abs(linhas[b].y - y))[0];
    if (perto !== undefined && (donos.size === 0 || Math.abs(linhas[perto].y - y) < Math.abs(linhas[proxima!].y - y))) {
      donos.add(perto);
    }
  }
  const cobertas = new Set<number>([i]);
  for (const dono of donos) {
    cobertas.add(dono);
    for (const passo of [-1, 1]) {
      for (let k = dono + passo; k >= 0 && k < linhas.length; k += passo) {
        if (principais.includes(k) || TITULO_OU_LEGENDA.test(linhas[k].texto) || linhas[k].pagina !== linhas[dono].pagina) break;
        cobertas.add(k);
      }
    }
  }
  return [...cobertas];
}

/** Um traço da tabela só vale como limite se cruzar quase toda a largura dela. */
const LARGURA_DE_LIMITE = 0.8;

const meio = (l: { y: number; altura: number }) => l.y + l.altura * 0.35;

function alcance(letras: (Letra | null)[]): [number, number] {
  let de = Infinity;
  let ate = -Infinity;
  for (const l of letras) {
    if (!l) continue;
    de = Math.min(de, l.x);
    ate = Math.max(ate, l.x + l.largura);
  }
  return [de, ate];
}

/** Alturas em que um traço, inteiro ou em pedaços, cruza de `de` até `ate`. */
function limites(reguas: Regua[], pagina: number, de: number, ate: number): number[] {
  const daPagina = reguas.filter((r) => r.pagina === pagina && r.x1 > de && r.x0 < ate).sort((a, b) => a.y - b.y);
  const saida: number[] = [];
  for (let i = 0; i < daPagina.length; ) {
    let f = i;
    while (f < daPagina.length && daPagina[f].y - daPagina[i].y <= 1.5) f++;
    const pedacos = daPagina.slice(i, f).sort((a, b) => a.x0 - b.x0);
    let soma = 0;
    let fim = de;
    for (const p of pedacos) {
      soma += Math.max(0, Math.min(p.x1, ate) - Math.max(p.x0, fim));
      fim = Math.max(fim, p.x1);
    }
    if (soma >= (ate - de) * LARGURA_DE_LIMITE) saida.push((daPagina[i].y + daPagina[f - 1].y) / 2);
    i = f;
  }
  return saida;
}

interface Faixa {
  pagina: number;
  de: number;
  ate: number;
}

/** Linha da tabela em que está a linha de texto `i`, ou nulo quando os traços não a delimitam. */
function faixaDaTabela(linhas: LinhaPosicionada[], principais: number[], reguas: Regua[], i: number): Faixa | null {
  const { pagina, y } = linhas[i];
  const letra = linhas[i].letras.find((l) => l !== null);
  const perto = principais
    .filter((p) => linhas[p].pagina === pagina)
    .sort((a, b) => Math.abs(linhas[a].y - y) - Math.abs(linhas[b].y - y))[0];
  if (!letra || perto === undefined) return null;
  const [de, ate] = alcance([...linhas[i].letras, ...linhas[perto].letras]);
  const alturas = limites(reguas, pagina, de, ate);
  const abaixo = alturas.filter((a) => a < meio(letra)).at(-1);
  const acima = alturas.find((a) => a > meio(letra));
  return abaixo === undefined || acima === undefined ? null : { pagina, de: abaixo, ate: acima };
}

const naFaixa = (f: Faixa, pagina: number, l: Letra) => pagina === f.pagina && meio(l) > f.de && meio(l) < f.ate;

/** Índices das linhas de texto que tocam a faixa. */
function linhasNaFaixa(linhas: LinhaPosicionada[], f: Faixa): number[] {
  return linhas.flatMap((l, i) => (l.letras.some((c) => c && naFaixa(f, l.pagina, c)) ? [i] : []));
}

/** O que o navegador imprime no pé de cada folha. */
const RODAPE = /https?:|www\.|^\s*\d+\s*\/\s*\d+\s*$/i;

interface Reprovacao {
  linhas: number[];
  /** Com a faixa, só as letras dentro dela são cobertas. Sem ela, as linhas inteiras. */
  faixa: Faixa | null;
}

/** O que cobrir por causa de cada linha que cita reprovação, cancelamento ou trancamento. */
function reprovacoes(linhas: LinhaPosicionada[], reguas: Regua[]): Reprovacao[] {
  const principais = linhas.flatMap((l, i) => (ehLinhaPrincipal(l.texto) ? [i] : []));
  const saida: Reprovacao[] = [];
  linhas.forEach((l, i) => {
    if (!SITUACAO_SENSIVEL.test(l.texto)) return;
    const faixa = faixaDaTabela(linhas, principais, reguas, i);
    if (faixa) {
      const dentro = linhasNaFaixa(linhas, faixa);
      const donas = dentro.filter((k) => principais.includes(k)).length;
      // Sem linha principal e com texto embaixo, é legenda ou matéria que o leitor não reconhece. A faixa basta.
      const temAbaixo = linhas.some((o, k) => k > i && o.pagina === l.pagina && !dentro.includes(k) && !RODAPE.test(o.texto));
      if (donas === 1 || (donas === 0 && temAbaixo)) return void saida.push({ linhas: dentro, faixa });
      // A última da página pode ser o começo de uma matéria que continua na seguinte.
      const proxima = principais.find((p) => p > i);
      if (donas === 0 && proxima !== undefined && linhas[proxima].pagina === l.pagina + 1) {
        const outra = faixaDaTabela(linhas, principais, reguas, proxima);
        const deLa = outra ? linhasNaFaixa(linhas, outra) : [];
        if (outra && deLa.filter((k) => principais.includes(k)).length === 1) {
          return void saida.push({ linhas: dentro, faixa }, { linhas: deLa, faixa: outra });
        }
      }
    }
    saida.push({ linhas: EXPLICACAO.test(l.texto) ? [i] : linhasPorProximidade(linhas, principais, i), faixa: null });
  });
  return saida;
}

/** Da segunda página em diante o bloco vai do primeiro ao último campo achado nela. */
function linhasDoCabecalho(linhas: LinhaPosicionada[]): Set<number> {
  const blocos = new Map<number, { de: number; ate: number }>();
  linhas.forEach((l, i) => {
    if (!CAMPO_DE_CABECALHO.test(l.texto)) return;
    let ate = i;
    // Campo desconhecido logo abaixo do último conhecido também é do cabeçalho.
    while (linhas[ate + 1]?.pagina === l.pagina && /^[A-ZÀ-Ú][\wÀ-ú ]{2,40}:/.test(linhas[ate + 1].texto)) ate++;
    blocos.set(l.pagina, { de: blocos.get(l.pagina)?.de ?? i, ate });
  });
  const saida = new Set<number>();
  const fim = linhas.findIndex((l) => FIM_DO_CABECALHO.test(l.texto));
  for (let i = 0; i < (fim < 0 ? linhas.length : fim); i++) saida.add(i);
  for (const { de, ate } of blocos.values()) for (let i = de; i <= ate; i++) saida.add(i);
  return saida;
}

export interface GrupoDeTarjas {
  linhas: number[];
  /** Até onde a tarja pode esticar na horizontal. */
  de: number;
  ate: number;
}

/** Linhas cujas tarjas viram blocos grandes, o cabeçalho de cada página e cada reprovação. */
export function gruposDeTarja(linhas: LinhaPosicionada[], reguas: Regua[]): GrupoDeTarjas[] {
  const cabecalhos = new Map<number, number[]>();
  for (const i of linhasDoCabecalho(linhas)) {
    const p = linhas[i].pagina;
    cabecalhos.set(p, [...(cabecalhos.get(p) ?? []), i]);
  }
  const comFaixa = reprovacoes(linhas, reguas).filter((r) => r.faixa).map((r) => r.linhas);
  return [...cabecalhos.values(), ...comFaixa].map((indices) => {
    let [de, ate] = alcance(indices.flatMap((i) => linhas[i].letras));
    const alturas = indices.map((i) => linhas[i].y);
    const [baixo, alto] = [Math.min(...alturas), Math.max(...alturas)];
    // A borda da tabela, quando há uma, dá a largura toda.
    for (const r of reguas) {
      if (r.pagina !== linhas[indices[0]].pagina || r.y < baixo - 15 || r.y > alto + 15 || r.x1 < de || r.x0 > ate) continue;
      de = Math.min(de, r.x0);
      ate = Math.max(ate, r.x1);
    }
    return { linhas: indices, de, ate };
  });
}

/** Código de matéria. Fora de Curitiba chega a 11 caracteres. O traço liga o código ao nome nas eletivas. */
const CODIGO_DE_MATERIA = /\b(?=[A-Z]+\d)[A-Z][A-Z0-9]{3,10}\b(?:\s*-(?=\s|$))?/g;
/** Carga, período, semestre, ano, trilha. Número longo, de processo ou documento, fica de fora. */
const NUMERO_CURTO = /(?<!\S)(?:\d{1,4}|\d{1,3}\.\d{3})(?!\S)/g;
const SITUACAO_BOA =
  /(?:Aprovad|Dispensad|Matriculad|Cursando|Consigna|Convalida|Cr[ée]dito\s+Consignad)[^\s]*(?:\s+(?:Por|Em)\b)?(?:\s+Nota\S*|\s+Exame\s+De\s+Sufici[êe]ncia)?|Nota\/Frequ[êe]ncia|\[disciplina\b/gi;
/** Linha de tabela que o leitor usa inteira. Trilha, resumo, matéria em curso e matéria que falta. */
const LINHA_DE_DADOS = /^\s*(?:\d{3,4}\s+\S|(?:\d{1,2}\s+)?[A-Z]+\d[A-Z0-9]*\s|Eletiva\s+\d|CH(?:T|EXT)\b)/;
/** Palavras dos títulos de tabela do Portal. Nenhuma identifica a pessoa. */
const TITULO_DE_COLUNA =
  /(?<![\p{L}])(?:CH|CHS|CHT|CHEXT|CCE|Nome\s+do\s+Conjunto|Conjuntos?|Subáreas?|Optativas?|Obrigat[óo]rias?|Eletivas?|Disciplinas?|Atividades?|Componentes|Curriculares|Extens[ãa]o|Extensionistas?|Equivalentes?|Per[íi]odos?|inicial|final|Semestre|Ano|Matriz|Cód(?:igo)?|Faltantes?|Cursadas?|Validadas?|Cumprid[oa]|Integralizada|Carga|Hor[áa]ria|Total|Situa[çc][ãa]o)(?![\p{L}])/giu;
const SEMESTRE_E_ANO = /\s[12]\s+20\d{2}\b/;

/** Onde acaba a parte de uma linha principal que o Oásis lê. Depois dela vêm situação e professor. */
function fimDosDados(texto: string): number {
  if (LINHA_DE_MATRICULA.test(texto)) return texto.length;
  const m = RE_NUCLEO.exec(texto) ?? RE_NUCLEO_ELETIVA.exec(texto) ?? SEMESTRE_E_ANO.exec(texto);
  return m ? m.index + m[0].length : 0;
}

/**
 * O que a pessoa não consegue cobrir, porque sem isso o histórico não serve para conferir o curso.
 * Curso, matriz, títulos, trilhas, matérias, carga, semestre, situação e resumos. Professor e texto
 * solto ficam livres. Quem chama decide o que o Oásis cobre sozinho, que vale mais que esta regra.
 */
function essenciais(linhas: LinhaPosicionada[], reguas: Regua[]): boolean[][] {
  const cabecalho = linhasDoCabecalho(linhas);
  const saida = linhas.map((l, i) => {
    const mascara = new Array<boolean>(l.texto.length).fill(false);
    if (l.girada) return mascara;
    const guardar = (regra: RegExp) => {
      for (const m of l.texto.matchAll(regra)) mascara.fill(true, m.index, m.index + m[0].length);
    };
    if (cabecalho.has(i)) {
      guardar(PERMITIDO_NO_CABECALHO);
      return mascara;
    }
    const fim = fimDosDados(l.texto);
    // Com semestre e ano na linha, o que vem depois deles é situação e professor.
    if (TITULO_OU_LEGENDA.test(l.texto) || (fim === 0 && LINHA_DE_DADOS.test(l.texto))) mascara.fill(true);
    mascara.fill(true, 0, fim);
    if (RE_NUCLEO_ELETIVA.test(l.texto)) guardar(/\b(?:Sim|Não)\s*$/g);
    for (const regra of [CODIGO_DE_MATERIA, NUMERO_CURTO, SITUACAO_BOA, TITULO_DE_COLUNA]) guardar(regra);
    // O espaço entre dois dados também fica, para o texto continuar separado.
    for (const m of l.texto.matchAll(/\s+/g)) {
      const depois = m.index + m[0].length;
      if (mascara[m.index - 1] && mascara[depois]) mascara.fill(true, m.index, depois);
    }
    return mascara;
  });
  // O nome da matéria pode ocupar várias linhas da célula. Fica à esquerda do ano, e o professor à direita.
  const principais = linhas.flatMap((l, i) => (!cabecalho.has(i) && ehLinhaPrincipal(l.texto) ? [i] : []));
  for (const p of principais) {
    const faixa = faixaDaTabela(linhas, principais, reguas, p);
    const fim = fimDosDados(linhas[p].texto);
    if (!faixa || fim === 0) continue;
    const [, limite] = alcance(linhas[p].letras.slice(0, fim));
    for (const k of linhasNaFaixa(linhas, faixa)) {
      linhas[k].letras.forEach((c, j) => {
        if (c && naFaixa(faixa, linhas[k].pagina, c) && c.x + c.largura <= limite + 1) saida[k][j] = true;
      });
    }
  }
  return saida;
}

/** Uma máscara por linha, com `true` em cada caractere coberto. */
export function cobrirLinhas(linhas: LinhaPosicionada[], opcoes: OpcoesDeCobertura, reguas: Regua[] = []): boolean[][] {
  const mascaras = linhas.map((l) => new Array<boolean>(l.texto.length).fill(l.girada));
  const nome = primeiroGrupo(linhas, CAMPO_ALUNO);
  const pessoais = [
    nome,
    primeiroGrupo(linhas, /Aluno:\s*(\d+)/),
    primeiroGrupo(linhas, /Nome Civil:\s*(.+?)(?:\s+Identidade|\s*$)/),
    primeiroGrupo(linhas, /Identidade-UF:\s*([\w.-]+)/),
  ];
  const cabecalho = linhasDoCabecalho(linhas);

  let nasDependencias = false;
  linhas.forEach(({ texto }, i) => {
    const mascara = mascaras[i];
    const cobrir = (de: number, ate: number) => mascara.fill(true, de, ate);

    if (cabecalho.has(i)) {
      cobrir(0, texto.length);
      if (!linhas[i].girada) {
        for (const m of texto.matchAll(PERMITIDO_NO_CABECALHO)) mascara.fill(false, m.index, m.index + m[0].length);
      }
    }

    if (/^Dependências/.test(texto)) nasDependencias = true;
    else if (nasDependencias && /^(?:Disciplinas|Exame|Detalh|Quadro|Histórico|Resumo)\s/i.test(texto)) nasDependencias = false;
    else if (nasDependencias) cobrir(0, texto.length);

    for (const regra of COBERTOS_SEMPRE) {
      for (const m of texto.matchAll(regra)) cobrir(m.index, m.index + m[0].length);
    }
    // Cursada menos aprovada dá as horas reprovadas.
    const resumo = /^((?:CHT|CHEXT)\D*?\s[\d.]+\s+)([\d.]+)(?:\s+[\d.]+){2,}\s*$/.exec(texto);
    if (resumo) cobrir(resumo[1].length, resumo[1].length + resumo[2].length);

    for (const termo of pessoais) {
      for (const [de, ate] of ocorrencias(texto, termo)) cobrir(de, ate);
    }
  });

  for (const { linhas: atingidas, faixa } of reprovacoes(linhas, reguas)) {
    for (const k of atingidas) {
      const { letras, pagina } = linhas[k];
      letras.forEach((l, c) => {
        // O espaço inserido entre dois trechos acompanha a letra de antes.
        if (!faixa || (l ? naFaixa(faixa, pagina, l) : mascaras[k][c - 1])) mascaras[k][c] = true;
      });
    }
  }

  if (opcoes.identificar && nome !== "") {
    const i = linhas.findIndex((l) => CAMPO_ALUNO.test(l.texto));
    const inicio = linhas[i].texto.indexOf(nome);
    // O traço entre o RA e o nome também aparece, para a folga da tarja do RA não comer a primeira letra.
    const traco = /\s*-\s*$/.exec(linhas[i].texto.slice(0, inicio))?.[0].length ?? 0;
    if (!linhas[i].girada) {
      mascaras[i].fill(false, inicio - traco, inicio + nome.length);
    }
  }
  // As escolhas da pessoa vêm por último e não alcançam os dados do curso.
  if (opcoes.marcas.length + opcoes.termos.length > 0) {
    const fixos = essenciais(linhas, reguas);
    const cobrir = (i: number, de: number, ate: number) => {
      for (let k = de; k < ate; k++) if (!fixos[i][k]) mascaras[i][k] = true;
    };
    for (const m of opcoes.marcas) if (linhas[m.linha]) cobrir(m.linha, m.inicio, Math.min(m.fim, linhas[m.linha].texto.length));
    for (const termo of opcoes.termos) {
      linhas.forEach((l, i) => ocorrencias(l.texto, termo).forEach(([de, ate]) => cobrir(i, de, ate)));
    }
  }
  return mascaras;
}

const mesmaMarca = (a: Marca, b: Marca) => a.linha === b.linha && a.inicio === b.inicio && a.fim === b.fim;

const cobertos = (mascaras: boolean[][]) => mascaras.reduce((soma, m) => soma + m.filter(Boolean).length, 0);

export type AvisoDoToque = "essencial" | "automatica" | "descoberta";

/** O que muda quando a pessoa toca numa palavra, ou o motivo de não mudar nada. */
export function resolverToque(
  linhas: LinhaPosicionada[],
  opcoes: OpcoesDeCobertura,
  marca: Marca,
  modo: "censurar" | "remover",
  reguas: Regua[] = [],
): { opcoes: OpcoesDeCobertura } | { aviso: AvisoDoToque } | null {
  const mascaras = cobrirLinhas(linhas, opcoes, reguas);
  const trecho = (m: boolean[][]) => m[marca.linha].slice(marca.inicio, marca.fim);
  if (modo === "censurar") {
    if (trecho(mascaras).every(Boolean)) return null;
    const novas = { ...opcoes, marcas: [...opcoes.marcas, marca] };
    return cobertos(cobrirLinhas(linhas, novas, reguas)) > cobertos(mascaras) ? { opcoes: novas } : { aviso: "essencial" };
  }
  if (!trecho(mascaras).some(Boolean)) return { aviso: "descoberta" };
  const { texto } = linhas[marca.linha];
  const novas = {
    ...opcoes,
    marcas: opcoes.marcas.filter((m) => !mesmaMarca(m, marca)),
    termos: opcoes.termos.filter((t) => !ocorrencias(texto, t).some(([de, ate]) => de < marca.fim && ate > marca.inicio)),
  };
  return cobertos(cobrirLinhas(linhas, novas, reguas)) < cobertos(mascaras) ? { opcoes: novas } : { aviso: "automatica" };
}

/** O que acontece ao pedir para cobrir um texto no documento todo. */
export function resultadoDoTermo(
  linhas: LinhaPosicionada[],
  opcoes: OpcoesDeCobertura,
  termo: string,
  reguas: Regua[] = [],
): "cobriu" | "essencial" | "ausente" {
  const antes = cobrirLinhas(linhas, opcoes, reguas);
  const depois = cobrirLinhas(linhas, { ...opcoes, termos: [...opcoes.termos, termo] }, reguas);
  if (cobertos(depois) > cobertos(antes)) return "cobriu";
  const aMostra = linhas.some((l, i) => ocorrencias(l.texto, termo).some(([de, ate]) => !antes[i].slice(de, ate).every(Boolean)));
  return aMostra ? "essencial" : "ausente";
}

export function textoVisivel(linha: LinhaPosicionada, mascara: boolean[]): string {
  return linha.texto.split("").map((c, i) => (mascara[i] ? "█" : c)).join("");
}

/**
 * Estica cada tarja do grupo até a borda da tabela ou até a letra à mostra mais próxima, e junta
 * as que ficaram com a mesma largura. O bloco grande também esconde o tamanho do que está embaixo.
 */
function juntarTarjas(tarjas: Retangulo[], visiveis: Letra[], de: number, ate: number): Retangulo[] {
  const naAltura = (l: Letra, r: Retangulo) => l.y + l.altura * 0.7 > r.y && l.y < r.y + r.altura;
  const saida: Retangulo[] = [];
  for (const t of [...tarjas].sort((a, b) => b.y - a.y || a.x - b.x)) {
    let x0 = Math.min(de, t.x);
    let x1 = Math.max(ate, t.x + t.largura);
    for (const l of visiveis) {
      if (!naAltura(l, t)) continue;
      const folga = l.altura * 0.3;
      if (l.x + l.largura / 2 < t.x + t.largura / 2) x0 = Math.min(t.x, Math.max(x0, l.x + l.largura + folga));
      else x1 = Math.max(t.x + t.largura, Math.min(x1, l.x - folga));
    }
    const larga = { ...t, x: x0, largura: x1 - x0 };
    const mesma = saida.find((s) => {
      if (Math.abs(s.x - x0) > 1 || Math.abs(s.x + s.largura - x1) > 1) return false;
      const junta = { ...larga, y: Math.min(s.y, t.y), altura: Math.max(s.y + s.altura, t.y + t.altura) - Math.min(s.y, t.y) };
      return !visiveis.some((l) => naAltura(l, junta) && l.x + l.largura > x0 && l.x < x1);
    });
    if (!mesma) {
      saida.push(larga);
      continue;
    }
    const topo = Math.max(mesma.y + mesma.altura, t.y + t.altura);
    mesma.y = Math.min(mesma.y, t.y);
    mesma.altura = topo - mesma.y;
  }
  return saida;
}

export function retangulosDaPagina(
  linhas: LinhaPosicionada[],
  mascaras: boolean[][],
  pagina: number,
  grupos: GrupoDeTarjas[] = [],
): Retangulo[] {
  const porLinha = new Map<number, Retangulo[]>();
  linhas.forEach((linha, i) => {
    if (linha.pagina === pagina) porLinha.set(i, tarjasDaLinha(linha, mascaras[i]));
  });
  const daPagina = [...porLinha.keys()];
  const saida: Retangulo[] = [];
  for (const grupo of grupos) {
    const daqui = grupo.linhas.filter((i) => porLinha.has(i));
    if (daqui.length === 0) continue;
    const tarjas = daqui.flatMap((i) => porLinha.get(i)!);
    const altura: [number, number] = [Math.min(...tarjas.map((t) => t.y)), Math.max(...tarjas.map((t) => t.y + t.altura))];
    const visiveis = daPagina.flatMap((i) =>
      linhas[i].letras.filter(
        (l, k): l is Letra => l !== null && !mascaras[i][k] && linhas[i].texto[k].trim() !== "" && l.y + l.altura > altura[0] && l.y < altura[1],
      ),
    );
    saida.push(...juntarTarjas(tarjas, visiveis, grupo.de, grupo.ate));
    for (const i of daqui) porLinha.delete(i);
  }
  return [...saida, ...[...porLinha.values()].flat()];
}

function tarjasDaLinha(linha: LinhaPosicionada, mascara: boolean[]): Retangulo[] {
  const saida: Retangulo[] = [];
  let trecho: Letra[] = [];
  const fechar = () => {
    if (trecho.length === 0) return;
    const alto = Math.max(...trecho.map((l) => l.altura));
    const x0 = Math.min(...trecho.map((l) => l.x - l.folga[0] * (l === trecho[0] ? l.altura : 0)));
    const x1 = Math.max(...trecho.map((l) => l.x + l.largura + l.folga[1] * (l === trecho.at(-1) ? l.altura : 0)));
    const y0 = Math.min(...trecho.map((l) => l.y)) - alto * 0.3;
    const y1 = Math.max(...trecho.map((l) => l.y)) + alto;
    saida.push({ x: x0, y: y0, largura: x1 - x0, altura: y1 - y0 });
    trecho = [];
  };
  linha.letras.forEach((letra, k) => {
    if (!mascara[k]) return fechar();
    if (!letra || linha.texto[k].trim() === "") return;
    const anterior = trecho.at(-1);
    // Vão de coluna. Uma tarja só cortaria a linha da matéria vizinha.
    if (anterior && letra.x - (anterior.x + anterior.largura) > letra.altura) fechar();
    trecho.push(letra);
  });
  fechar();
  return saida;
}

/** Palavra no ponto tocado, em pontos do PDF. */
export function palavraEm(linhas: LinhaPosicionada[], pagina: number, x: number, y: number): Marca | null {
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    if (l.pagina !== pagina) continue;
    const k = l.letras.findIndex(
      (c) => c && x >= c.x - 1 && x <= c.x + c.largura + 1 && y >= c.y - c.altura * 0.4 && y <= c.y + c.altura * 1.1,
    );
    if (k < 0 || l.texto[k].trim() === "") continue;
    let inicio = k;
    let fim = k + 1;
    while (inicio > 0 && l.texto[inicio - 1].trim() !== "") inicio--;
    while (fim < l.texto.length && l.texto[fim].trim() !== "") fim++;
    return { linha: i, inicio, fim };
  }
  return null;
}

/**
 * Segunda conferência, com o que o parser leu do original e não com as regras acima.
 * Lista vazia libera o envio.
 */
export function conferirCobertura(visiveis: string[], perfil: PerfilAluno, identificar: boolean): string[] {
  const motivos: string[] = [];
  const texto = semAcento(visiveis.join("\n").replace(/[^\S\n]+/g, " "));
  const nome = semAcento(perfil.nome).replace(/\s+/g, " ").trim();
  const vezes = nome === "" ? 0 : texto.split(nome).length - 1;
  if (nome === "" || vezes > (identificar ? 1 : 0)) motivos.push("O nome ainda aparece.");
  if (!perfil.matricula || texto.includes(perfil.matricula)) motivos.push("O RA ainda aparece.");
  if (/\d,\d|\d\s*%|\bcrn?\s*=[^a-z█\n]*\d/.test(texto)) motivos.push("Sobrou uma nota, frequência ou coeficiente.");
  if (/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(texto)) motivos.push("Sobrou uma data.");
  if (/https?:|www\./.test(texto)) motivos.push("Sobrou o endereço da página de onde o PDF saiu.");
  // O valor de um campo pessoal precisa estar coberto. Campo vazio é seguido de outro rótulo.
  if (/(?:aluno|identidade-uf|nome civil|data nascimento|naturalidade|nacionalidade|ingresso|coeficiente (?:absoluto|normalizado)):[ ]*(?![\w -]+:)[^\s█]/.test(texto)) {
    motivos.push("Sobrou um dado pessoal do cabeçalho.");
  }
  // Eletiva validada nunca é reprovação, e o parser às vezes lhe dá a situação da linha de baixo.
  const reprovadas = perfil.cursadas.filter(
    (c) => !c.validado && (c.situacao === "reprovado" || c.situacao === "cancelado"),
  );
  const porLinha = texto.split("\n");
  const sobrou = reprovadas.some((c) =>
    porLinha.some(
      (l, i) =>
        [c.codigo, c.codigoOriginal].some((cod) => cod && l.includes(cod.toLowerCase())) &&
        new RegExp(`\\s${c.semestre}\\s*${c.ano}\\b`).test(l) &&
        // Situação boa à mostra logo acima. A reprovação teria essa linha coberta.
        !/credito consignado|aprovado por/.test(porLinha[i - 1] ?? ""),
    ),
  );
  if (sobrou || /reprovad/.test(texto)) motivos.push("Sobrou uma reprovação.");
  return motivos;
}
