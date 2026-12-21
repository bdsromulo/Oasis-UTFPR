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

/** Trecho que a pessoa cobriu com um toque. `linha` é o índice na lista do documento inteiro. */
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

/** O que fica à mostra no cabeçalho. Campo que não está aqui sai coberto. */
const PERMITIDO_NO_CABECALHO = new RegExp(
  [
    String.raw`Curso:.*?(?=\s+(?:Per[íi]odo|Turno|Ingresso|Coeficiente)|$)`,
    String.raw`Per[íi]odo:\s*\d{1,2}\b`,
    String.raw`Turno:\s*[^:]*?(?=\s+Matriz|$)`,
    String.raw`Matriz:.*?(?=\s+(?:Situa|Coeficiente)|$)`,
    String.raw`(?:Aluno|Identidade-UF|Nome Civil|Data Nascimento|Naturalidade|Nacionalidade|Coeficiente absoluto|Coeficiente normalizado|Ingresso|Data da colação|Situação):`,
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
  /(?<=\bCRN?\s*=).*/g,
  /\b\d{7,}\b/g,
  /(?<=valida[çc][ãa]o:?\s).*/gi,
  /\b[A-Z0-9]{4,}(?:-[A-Z0-9]{4,})+\b/g,
  /\b(?=[0-9a-f]*\d)[0-9a-f]{12,}\b/gi,
  // As duas somas do rodapé do cálculo, divididas uma pela outra, dão o CR.
  /(?<=Total de (?:Cr[ée]ditos|CCEs)\b).*/gi,
];

const SITUACAO_SENSIVEL = /Reprovad|Cancelad|Trancad|Desist|Sem\s+Conclus/i;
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

/** Índices das linhas que formam a matéria reprovada citada em `i`, em toda página que ela tocar. */
function linhasDaMateria(linhas: LinhaPosicionada[], principais: number[], i: number): number[] {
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

/** Uma máscara por linha, com `true` em cada caractere coberto. */
export function cobrirLinhas(linhas: LinhaPosicionada[], opcoes: OpcoesDeCobertura): boolean[][] {
  const mascaras = linhas.map((l) => new Array<boolean>(l.texto.length).fill(l.girada));
  const nome = primeiroGrupo(linhas, CAMPO_ALUNO);
  const pessoais = [
    nome,
    primeiroGrupo(linhas, /Aluno:\s*(\d+)/),
    primeiroGrupo(linhas, /Nome Civil:\s*(.+?)(?:\s+Identidade|\s*$)/),
    primeiroGrupo(linhas, /Identidade-UF:\s*([\w.-]+)/),
  ];
  const principais = linhas.flatMap((l, i) => (ehLinhaPrincipal(l.texto) ? [i] : []));

  // Da segunda página em diante o bloco vai do primeiro ao último campo achado nela.
  const blocos = new Map<number, { de: number; ate: number }>();
  linhas.forEach((l, i) => {
    if (!CAMPO_DE_CABECALHO.test(l.texto)) return;
    let ate = i;
    // Campo desconhecido logo abaixo do último conhecido também é do cabeçalho.
    while (linhas[ate + 1]?.pagina === l.pagina && /^[A-ZÀ-Ú][\wÀ-ú ]{2,40}:/.test(linhas[ate + 1].texto)) ate++;
    blocos.set(l.pagina, { de: blocos.get(l.pagina)?.de ?? i, ate });
  });

  let noCabecalho = true;
  let nasDependencias = false;
  linhas.forEach(({ texto }, i) => {
    const mascara = mascaras[i];
    const cobrir = (de: number, ate: number) => mascara.fill(true, de, ate);

    if (noCabecalho && FIM_DO_CABECALHO.test(texto)) noCabecalho = false;
    const bloco = blocos.get(linhas[i].pagina);
    if (noCabecalho || (bloco && i >= bloco.de && i <= bloco.ate)) {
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

    for (const termo of [...pessoais, ...opcoes.termos]) {
      for (const [de, ate] of ocorrencias(texto, termo)) cobrir(de, ate);
    }
  });

  linhas.forEach((l, i) => {
    if (!SITUACAO_SENSIVEL.test(l.texto)) return;
    for (const k of linhasDaMateria(linhas, principais, i)) mascaras[k].fill(true);
  });

  if (opcoes.identificar && nome !== "") {
    const i = linhas.findIndex((l) => CAMPO_ALUNO.test(l.texto));
    const inicio = linhas[i].texto.indexOf(nome);
    // O traço entre o RA e o nome também aparece, para a folga da tarja do RA não comer a primeira letra.
    const traco = /\s*-\s*$/.exec(linhas[i].texto.slice(0, inicio))?.[0].length ?? 0;
    if (!linhas[i].girada) mascaras[i].fill(false, inicio - traco, inicio + nome.length);
  }
  // As marcas vêm por último, para a pessoa poder cobrir até o que o resto deixou à mostra.
  for (const m of opcoes.marcas) mascaras[m.linha]?.fill(true, m.inicio, m.fim);
  if (opcoes.identificar) {
    for (const termo of opcoes.termos) {
      linhas.forEach((l, i) => ocorrencias(l.texto, termo).forEach(([de, ate]) => mascaras[i].fill(true, de, ate)));
    }
  }
  return mascaras;
}

export function textoVisivel(linha: LinhaPosicionada, mascara: boolean[]): string {
  return linha.texto.split("").map((c, i) => (mascara[i] ? "█" : c)).join("");
}

export function retangulosDaPagina(linhas: LinhaPosicionada[], mascaras: boolean[][], pagina: number): Retangulo[] {
  const saida: Retangulo[] = [];
  linhas.forEach((linha, i) => {
    if (linha.pagina !== pagina) return;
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
      if (!mascaras[i][k]) return fechar();
      if (!letra || linha.texto[k].trim() === "") return;
      const anterior = trecho.at(-1);
      // Vão de coluna. Uma tarja só cortaria a linha da matéria vizinha.
      if (anterior && letra.x - (anterior.x + anterior.largura) > letra.altura) fechar();
      trecho.push(letra);
    });
    fechar();
  });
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
  if (/\d,\d|\d\s*%|\bcrn?\s*=\s*[^█\s]/.test(texto)) motivos.push("Sobrou uma nota, frequência ou coeficiente.");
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
