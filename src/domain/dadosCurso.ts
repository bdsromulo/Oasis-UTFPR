import type { Matriz, OfertaSemestre } from "./tipos";
import {
  chaveSemestre,
  ofertaReferenciaDoSemestre,
  SEMESTRE_PLANEJAMENTO,
} from "./semestres";
import { corrigirOferta } from "./motor/aulasOferta";
import { carregarSoOferta, cursoSoOferta, ofertasSoOfertaProntas } from "./cursosSoOferta";

/**
 * Reúne, por curso, a matriz e as ofertas de turma que a interface consome.
 *
 * Sem isto o App importava a matriz 981 e as turmas de BSI direto, no topo do
 * arquivo — o que amarrava toda a tela de Planejamento a um curso só.
 *
 * As matrizes também chegam por curso e sob demanda (TASK-102), por
 * `carregarMatrizDoCurso`. Até lá cada curso tem uma matriz vazia que já traz o
 * número certo, e é isso que o check-in usa para reconhecer o curso do
 * histórico. Com a matriz no JavaScript inicial, cada curso novo pesava uns
 * 6 KiB para todo aluno, inclusive para quem nunca abre aquele curso.
 * As ofertas de turma, que são a maior parte dos dados, chegam por
 * curso e sob demanda: ver `carregarOfertasDoCurso`. Até lá cada semestre do
 * curso aponta para uma oferta vazia, com as MESMAS chaves de semestre da
 * oferta real, para que a lista de períodos não mude quando os dados chegam.
 */

export interface DadosCurso {
  id: string;
  rotulo: string;
  rotuloCurto: string;
  /**
   * Curso da Tier 3 (TASK-96), que só tem a oferta de turmas. A matriz vem vazia, e a
   * tela não desenha nada que dependa dela.
   */
  soOferta?: boolean;
  matriz: Matriz;
  /** ofertas por semestre, da mais recente para a mais antiga */
  ofertas: Record<string, OfertaSemestre>;
  /**
   * Semestre aberto por padrão ao entrar no curso.
   *
   * É o de planejamento, não o corrente: quem abre o Oásis está montando a
   * grade do período que vem: a matrícula do corrente já passou, e a oferta
   * dele serve de consulta.
   */
  semestrePadrao: string;
  /**
   * Semestres sem PDF de Turmas Abertas publicado, que a plataforma projeta
   * sobre a oferta real de mesma paridade.
   *
   * Eles NÃO entram em `ofertas`: `oferta.semestre` significa "de onde estas
   * turmas vieram", e reescrevê-lo faria o Oásis afirmar que tem um quadro
   * oficial de 2027.1 que a UTFPR ainda não publicou — justamente o que a
   * etiqueta de provisoriedade precisa poder negar. A resolução acontece em
   * `ofertaDoSemestre`, em tempo de leitura.
   */
  semestresProjetados: string[];
}

/** Semestres com oferta versionada em `data/` para os cursos de engenharia e BSI. */
export const SEMESTRES_COM_OFERTA = ["2026-2", "2026-1", "2025-2"];

/**
 * Grupos de oferta: matrizes do mesmo curso leem a mesma lista de Turmas
 * Abertas, então compartilham o chunk e os mesmos objetos de oferta.
 */
type GrupoOferta = "bsi" | "eng-comp" | "eletronica" | "controle" | "mecatronica" | "design" | "design-grafico";

/**
 * Semestres de cada grupo. Design entrou depois e não tem 2025-2: o backup do
 * Grade na Hora daquele semestre não existe para o curso 213. Sem esta lista
 * própria, o placeholder de 2025-2 nunca seria substituído e o curso mostraria
 * um período vazio para sempre.
 */
const SEMESTRES_DO_GRUPO: Record<GrupoOferta, string[]> = {
  bsi: SEMESTRES_COM_OFERTA,
  "eng-comp": SEMESTRES_COM_OFERTA,
  eletronica: SEMESTRES_COM_OFERTA,
  controle: SEMESTRES_COM_OFERTA,
  mecatronica: SEMESTRES_COM_OFERTA,
  design: ["2026-2", "2026-1"],
  "design-grafico": SEMESTRES_COM_OFERTA,
};

const NOME_DO_GRUPO: Record<GrupoOferta, string> = {
  bsi: "SISTEMAS DE INFORMAÇÃO",
  "eng-comp": "ENG DE COMPUTAÇÃO",
  eletronica: "ENG ELETRÔNICA",
  controle: "ENG CONTROLE E AUTOMAÇÃO",
  mecatronica: "ENG MECATRÔNICA",
  design: "DESIGN",
  "design-grafico": "TECN DESIGN GRÁFICO",
};

const CARREGADORES: Record<GrupoOferta, () => Promise<Record<string, OfertaSemestre>>> = {
  bsi: () => import("./ofertas/bsi").then((m) => m.OFERTAS_BSI),
  "eng-comp": () => import("./ofertas/engComp").then((m) => m.OFERTAS_ENG_COMP),
  eletronica: () => import("./ofertas/eletronica").then((m) => m.OFERTAS_ELETRONICA),
  controle: () => import("./ofertas/controle").then((m) => m.OFERTAS_CONTROLE),
  mecatronica: () => import("./ofertasMecatronicaHistoricas").then((m) => m.OFERTAS_MECATRONICA_HISTORICAS),
  design: () => import("./ofertas/design").then((m) => m.OFERTAS_DESIGN),
  "design-grafico": () => import("./ofertas/designGrafico").then((m) => m.OFERTAS_DESIGN_GRAFICO),
};

/** Oferta vazia que segura o lugar de cada semestre até o chunk chegar. */
function ofertasEmCarregamento(grupo: GrupoOferta): Record<string, OfertaSemestre> {
  return Object.fromEntries(
    SEMESTRES_DO_GRUPO[grupo].map((semestre) => [
      semestre,
      {
        curso: NOME_DO_GRUPO[grupo],
        semestre,
        fonte: "Turmas em carregamento",
        disciplinas: [],
      } satisfies OfertaSemestre,
    ]),
  );
}

/**
 * Carregadores das matrizes, um chunk por arquivo. A chave é o id do curso. Curso
 * com matriz novo entra aqui e na lista `CURSOS`.
 */
const CARREGADORES_MATRIZ: Record<string, () => Promise<unknown>> = {
  "bsi-981": () => import("../../data/matriz-981.json"),
  "bsi-806": () => import("../../data/matriz-806.json"),
  "eng-comp": () => import("../../data/eng-comp/matriz-844.json"),
  "eng-comp-962": () => import("../../data/eng-comp/matriz-962.json"),
  "eng-eletronica-968": () => import("../../data/eng-eletronica/matriz-968.json"),
  "eng-controle-978": () => import("../../data/eng-controle/matriz-978.json"),
  "eng-mecatronica-973": () => import("../../data/eng-mecatronica/matriz-973.json"),
  "eng-mecatronica-823": () => import("../../data/eng-mecatronica/matriz-823.json"),
  "design-976": () => import("../../data/design/matriz-976.json"),
  "design-grafico-970": () => import("../../data/design-grafico/matriz-970.json"),
};

/**
 * Matriz vazia que segura o lugar até o chunk chegar. Traz só o número, que basta
 * para o check-in reconhecer o curso e para `descricaoDoCurso`.
 */
export function matrizVazia(numero: number): Matriz {
  return {
    matriz: numero,
    curso: "",
    campus: "",
    cargas: {
      obrigatorias: 0,
      optativas: 0,
      extensao: 0,
      eletiva: 0,
      soma: 0,
      soma_sem_ext: 0,
      chext_disc_obrigatorias: 0,
      chext_disc_optativas: 0,
      ch_total_ppc: 0,
    },
    conjuntos: {},
    eletiva: { ch: 0, periodo_inicial: 0, periodo_final: 0, prereq_periodo: 0 },
    disciplinas: [],
  };
}

/**
 * Promessa no formato que o `use()` do React 19 lê sem suspender: depois de
 * resolvida, ela carrega `status` e `value`. Sem isso a tela piscaria o estado
 * de carregamento a cada troca de curso, mesmo com a matriz já baixada.
 */
type PromessaMarcada<T> = Promise<T> & { status?: "fulfilled" | "rejected"; value?: T; reason?: unknown };

function marcar<T>(promessa: Promise<T>): PromessaMarcada<T> {
  const p = promessa as PromessaMarcada<T>;
  p.then(
    (valor) => {
      p.status = "fulfilled";
      p.value = valor;
    },
    (erro) => {
      p.status = "rejected";
      p.reason = erro;
    },
  );
  return p;
}

const matrizesProntas = new Set<string>();
const matrizesEmAndamento = new Map<string, PromessaMarcada<void>>();
const MATRIZ_PRONTA: PromessaMarcada<void> = Object.assign(Promise.resolve(), { status: "fulfilled" as const });

/** A matriz do curso já chegou? Curso da Tier 3 não tem matriz e conta como pronto. */
export function matrizPronta(c: DadosCurso): boolean {
  return !!c.soOferta || !CARREGADORES_MATRIZ[c.id] || matrizesProntas.has(c.id);
}

/**
 * Baixa a matriz do curso e preenche o objeto que ele já tem, sem trocar a
 * referência. Pedidos repetidos recebem a mesma promessa. Uma falha também fica
 * guardada até `esquecerFalhasDeMatriz`, porque o React pede a promessa de novo a
 * cada tentativa de desenhar a tela, e uma promessa nova por vez repetiria o
 * download sem parar.
 */
export function carregarMatrizDoCurso(c: DadosCurso): Promise<void> {
  // A mesma promessa do começo ao fim. O React compara a promessa que suspendeu a
  // tela com a que recebe quando tenta de novo, e reclama se elas forem diferentes.
  const pedida = matrizesEmAndamento.get(c.id);
  if (pedida) return pedida;
  if (matrizPronta(c)) return MATRIZ_PRONTA;
  const promessa = marcar(
    CARREGADORES_MATRIZ[c.id]()
      .then((m) => {
        const matriz = ((m as { default?: unknown }).default ?? m) as Matriz;
        if (matriz.matriz !== c.matriz.matriz) {
          throw new Error(`O chunk da matriz ${c.matriz.matriz} trouxe a matriz ${matriz.matriz}.`);
        }
        // Anomalia A1 da 968: ELTD12 e ELTD13 saem no PDF com CHEAD 60 e total 0.
        // A carga real é a CHEAD. O JSON guarda o publicado e a leitura corrige.
        for (const d of matriz.disciplinas) if (!d.horas.total && d.horas.chead) d.horas.total = d.horas.chead;
        Object.assign(c.matriz, matriz);
        matrizesProntas.add(c.id);
      })
  );
  matrizesEmAndamento.set(c.id, promessa);
  return promessa;
}

/** Descarta os downloads que falharam, para o "Tentar de novo" pedir outra vez. */
export function esquecerFalhasDeMatriz(): void {
  for (const [id, p] of matrizesEmAndamento) {
    if ((p as PromessaMarcada<void>).status === "rejected") matrizesEmAndamento.delete(id);
  }
}

/** Baixa as matrizes de todos os cursos. Usado pelos testes e pelos scripts. */
export async function carregarTodasMatrizes(): Promise<void> {
  await Promise.all(CURSOS.map(carregarMatrizDoCurso));
}

const grupoDoCurso = new Map<string, GrupoOferta>();
const prontos = new Set<GrupoOferta>();
const emAndamento = new Map<GrupoOferta, Promise<void>>();

function curso(dados: Omit<DadosCurso, "ofertas" | "semestrePadrao" | "semestresProjetados">, grupo: GrupoOferta): DadosCurso {
  grupoDoCurso.set(dados.id, grupo);
  return {
    ...dados,
    ofertas: ofertasEmCarregamento(grupo),
    semestrePadrao: SEMESTRE_PLANEJAMENTO,
    semestresProjetados: [SEMESTRE_PLANEJAMENTO],
  };
}

export const BSI = curso(
  {
    id: "bsi-981",
    rotulo: "Bacharelado em Sistemas de Informação",
    rotuloCurto: "BSI",
    matriz: matrizVazia(981),
  },
  "bsi",
);

// A BSI tem uma oferta só por semestre, publicada com os códigos da matriz nova.
// A 806 lê a mesma oferta pela camada de equivalências — 66 das 77 disciplinas
// ofertadas em 2026-1 resolvem para ela, 8 pelo código direto e 58 por
// equivalência. As 11 restantes existem apenas na 981, o que é esperado numa
// oferta compartilhada entre matrizes.
export const BSI_806 = curso(
  {
    id: "bsi-806",
    rotulo: "Bacharelado em Sistemas de Informação (806)",
    rotuloCurto: "BSI (806)",
    matriz: matrizVazia(806),
  },
  "bsi",
);

// Eng. Comp. tem uma única oferta de Turmas Abertas por semestre (curso "ENG DE
// COMPUTAÇÃO"); as matrizes 844 e 962 apenas a leem por códigos distintos. Por
// isso ambas apontam para o mesmo arquivo de turmas — que é o de Eng. Comp., e
// não o de BSI.
export const ENG_COMP = curso(
  {
    id: "eng-comp",
    rotulo: "Engenharia de Computação (844)",
    rotuloCurto: "Eng. Comp. (844)",
    matriz: matrizVazia(844),
  },
  "eng-comp",
);

export const ENG_COMP_962 = curso(
  {
    id: "eng-comp-962",
    rotulo: "Engenharia de Computação (962)",
    rotuloCurto: "Eng. Comp. (962)",
    matriz: matrizVazia(962),
  },
  "eng-comp",
);

// Eng. Eletrônica tem PDF de Turmas Abertas próprio (curso "ENG ELETRÔNICA"),
// separado do de Eng. Comp. 2026-2 vem do PDF oficial do Portal; 2026-1 e
// 2025-2 vêm do backup do Grade na Hora, que é a fonte das ofertas passadas.
// As duas paridades importam: o Simulador de Formatura espelha cada semestre
// futuro na oferta real de mesma paridade, e sem 2026-1 os semestres ímpares
// eram projetados sobre a oferta de um semestre par.
export const ENG_ELETRONICA = curso(
  {
    id: "eng-eletronica-968",
    rotulo: "Engenharia Eletrônica (968)",
    rotuloCurto: "Eng. Eletrônica",
    matriz: matrizVazia(968),
  },
  "eletronica",
);

// Controle e Automação tem oferta própria do Portal. 2026-2 é a fonte oficial
// vigente; as duas ofertas anteriores vêm dos backups HTML do Grade na Hora e
// preservam as duas paridades usadas pelo Simulador de Formatura.
export const ENG_CONTROLE = curso(
  {
    id: "eng-controle-978",
    rotulo: "Engenharia de Controle e Automação (978)",
    rotuloCurto: "Eng. Controle",
    matriz: matrizVazia(978),
  },
  "controle",
);

// Mecatrônica tem uma das maiores ofertas do Portal. As matrizes 823 e 973
// pertencem ao mesmo curso e consultam a mesma lista de Turmas Abertas. O
// casamento dos códigos atuais com a grade antiga acontece pelas 264
// equivalências publicadas na própria matriz 823.
export const ENG_MECATRONICA = curso(
  {
    id: "eng-mecatronica-973",
    rotulo: "Engenharia Mecatrônica (973)",
    rotuloCurto: "Eng. Mecatrônica",
    matriz: matrizVazia(973),
  },
  "mecatronica",
);

export const ENG_MECATRONICA_823 = curso(
  {
    id: "eng-mecatronica-823",
    rotulo: "Engenharia Mecatrônica (823)",
    rotuloCurto: "Eng. Mecatrônica (823)",
    matriz: matrizVazia(823),
  },
  "mecatronica",
);

// Design tem uma oferta própria do Portal (curso "DESIGN"), lida pela matriz 976.
// 2026-2 vem do PDF oficial e 2026-1 do backup do Grade na Hora.
export const DESIGN = curso(
  {
    id: "design-976",
    rotulo: "Bacharelado em Design (976)",
    rotuloCurto: "Design",
    matriz: matrizVazia(976),
  },
  "design",
);

// Tecnologia em Design Gráfico (curso 217) tem oferta própria do Portal, a mesma
// coletada para o câmpus inteiro.
export const DESIGN_GRAFICO = curso(
  {
    id: "design-grafico-970",
    rotulo: "Tecnologia em Design Gráfico (970)",
    rotuloCurto: "Design Gráfico",
    matriz: matrizVazia(970),
  },
  "design-grafico",
);

function carregarGrupo(grupo: GrupoOferta): Promise<void> {
  if (prontos.has(grupo)) return Promise.resolve();
  const andamento = emAndamento.get(grupo);
  if (andamento) return andamento;
  const promessa = CARREGADORES[grupo]()
    .then((ofertas) => {
      // A fonte desconta as aulas assíncronas em dobro em várias disciplinas (R8).
      for (const oferta of Object.values(ofertas)) corrigirOferta(oferta);
      // Muta o objeto que os cursos já têm, em vez de trocar a referência:
      // quem guardou `curso.ofertas` passa a ver os dados reais.
      for (const c of CURSOS) {
        if (grupoDoCurso.get(c.id) === grupo) Object.assign(c.ofertas, ofertas);
      }
      prontos.add(grupo);
    })
    .finally(() => emAndamento.delete(grupo));
  emAndamento.set(grupo, promessa);
  return promessa;
}

/** Baixa as ofertas do curso (e das outras matrizes do mesmo curso). */
export function carregarOfertasDoCurso(c: DadosCurso): Promise<void> {
  if (c.soOferta) return carregarSoOferta(c);
  const grupo = grupoDoCurso.get(c.id);
  return grupo ? carregarGrupo(grupo) : Promise.resolve();
}

/** As ofertas reais do curso já chegaram? Antes disso todas estão vazias. */
export function ofertasProntas(c: DadosCurso): boolean {
  if (c.soOferta) return ofertasSoOfertaProntas(c);
  const grupo = grupoDoCurso.get(c.id);
  return grupo ? prontos.has(grupo) : true;
}

/**
 * Baixa as ofertas de todos os cursos. O roster de docentes das avaliações é
 * global (§6.10), e a ingestão e os testes precisam de tudo carregado.
 */
export async function carregarTodasOfertas(): Promise<void> {
  await Promise.all((Object.keys(CARREGADORES) as GrupoOferta[]).map(carregarGrupo));
}

/** Mantido para quem já chamava o carregador antigo só de Mecatrônica. */
export function carregarOfertasHistoricasMecatronica(): Promise<void> {
  return carregarGrupo("mecatronica");
}

/**
 * Todos os cursos cobertos. Exportado porque o roster de docentes das avaliações
 * é global — ele varre as ofertas de todos os cursos, não só o do aluno (§6.10),
 * e manter uma segunda lista lá dentro daria drift assim que um curso novo entrar.
 */
export const CURSOS = [
  BSI,
  BSI_806,
  ENG_COMP,
  ENG_COMP_962,
  ENG_ELETRONICA,
  ENG_CONTROLE,
  ENG_MECATRONICA,
  ENG_MECATRONICA_823,
  DESIGN,
  DESIGN_GRAFICO,
];

/**
 * Semestres com oferta real declarados para o curso, antes mesmo de o chunk
 * chegar. É a lista que o chunk precisa trazer, chave por chave.
 */
export function semestresComOfertaDoCurso(c: DadosCurso): string[] {
  const grupo = grupoDoCurso.get(c.id);
  return grupo ? SEMESTRES_DO_GRUPO[grupo] : SEMESTRES_COM_OFERTA;
}

/**
 * Dados do curso escolhido no check-in, com a BSI como padrão. Os cursos da Tier 3
 * ficam fora de `CURSOS`, que é a lista dos que têm matriz.
 */
export function dadosDoCurso(id: string | undefined | null): DadosCurso {
  return CURSOS.find((c) => c.id === id) ?? cursoSoOferta(id) ?? BSI;
}

/** Curso coberto correspondente à matriz detectada no histórico. */
export function dadosDoCursoPorMatriz(matriz: number | null | undefined): DadosCurso | null {
  if (matriz === null || matriz === undefined) return null;
  return CURSOS.find((c) => c.matriz.matriz === matriz) ?? null;
}

/**
 * Semestres navegáveis, do mais recente para o mais antigo: os projetados vêm
 * junto dos que têm oferta própria, porque para quem planeja os dois são
 * períodos possíveis. "2027-1" ordena naturalmente acima de "2026-2".
 */
export function semestresDoCurso(curso: DadosCurso): string[] {
  return [...new Set([...curso.semestresProjetados, ...Object.keys(curso.ofertas)])]
    .sort()
    .reverse();
}

/**
 * Só os semestres com PDF publicado. É o conjunto que `oferta.semestre` pode
 * legitimamente assumir, e a base do espelho de paridade.
 */
export function semestresReaisDoCurso(curso: DadosCurso): string[] {
  return Object.keys(curso.ofertas).sort().reverse();
}

/**
 * Oferta a exibir para um semestre: a própria, quando existe; senão a real de
 * mesma paridade. Resolver aqui, e não guardar uma cópia em `ofertas`, é o que
 * mantém Mecatrônica correta — as ofertas dela chegam por chunk assíncrono, e
 * um espelho materializado na carga do módulo nasceria do placeholder vazio.
 */
export function ofertaDoSemestre(curso: DadosCurso, semestre: string): OfertaSemestre {
  const alvo = chaveSemestre(semestre);
  const conhecidas = semestresReaisDoCurso(curso).map((s) => curso.ofertas[s]);
  return (
    curso.ofertas[alvo] ??
    ofertaReferenciaDoSemestre(alvo, conhecidas) ??
    // Último recurso: a oferta mais recente que existir. Não pode se apoiar em
    // `semestrePadrao`, que é o semestre de planejamento e por definição não tem
    // entrada própria — e um curso pode ter só uma paridade disponível, como
    // Mecatrônica nos instantes antes de o chunk de ofertas chegar.
    conhecidas[0]
  );
}
