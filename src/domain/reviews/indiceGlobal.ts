// Índice global das avaliações (TASK-103).
//
// O roster de docentes é global (§6.10) e o nome de uma matéria avaliada pode
// estar só na matriz ou na oferta de outro curso. Antes, o App baixava em segundo
// plano as ofertas e as matrizes de todos os cursos com matriz para responder a
// essas duas perguntas. Com todos os cursos da UTFPR, seriam dezenas de megabytes
// por aluno. Este índice guarda só as respostas, gerado a partir dos dados
// versionados por `scripts/gerar-indice-global.ts`, e `tests/indice-global.test.ts`
// falha se ele ficar diferente do que os dados geram.
import { CURSOS, type DadosCurso } from "../dadosCurso";
import { rosterDeUnidades, unidadesDasOfertas, type Roster, type UnidadeIndexada } from "./professores";

export interface IndiceGlobal {
  /** Unidades docentes de todos os cursos com matriz. */
  unidades: UnidadeIndexada[];
  /** Nome público de cada código, das matrizes primeiro e das ofertas depois. */
  nomes: Record<string, string>;
  /** Códigos com alguma turma versionada que traz professor. */
  comDocente: string[];
}

/** As duas perguntas que a coleta de avaliações faz sobre todos os cursos. */
export interface ConsultaGlobal {
  nome(codigo: string): string | undefined;
  temDocente(codigos: readonly string[]): boolean;
}

/** Gera o índice a partir dos cursos, com matrizes e ofertas já carregadas. */
export function construirIndiceGlobal(cursos: DadosCurso[]): IndiceGlobal {
  const nomes = new Map<string, string>();
  for (const curso of cursos) {
    for (const d of curso.matriz.disciplinas) if (!nomes.has(d.codigo)) nomes.set(d.codigo, d.nome);
  }
  const comDocente = new Set<string>();
  for (const curso of cursos) {
    for (const oferta of Object.values(curso.ofertas)) {
      for (const d of oferta.disciplinas) {
        if (!nomes.has(d.codigo)) nomes.set(d.codigo, d.nome);
        const temProfessor = d.turmas.some(
          (t) => !!t.professores_raw?.trim() || !!t.professores?.some((nome) => nome.trim()),
        );
        if (temProfessor) comDocente.add(d.codigo);
      }
    }
  }
  return {
    unidades: unidadesDasOfertas(cursos),
    nomes: Object.fromEntries([...nomes].sort(([a], [b]) => a.localeCompare(b))),
    comDocente: [...comDocente].sort(),
  };
}

export function rosterDoIndice(indice: IndiceGlobal): Roster {
  return rosterDeUnidades(indice.unidades);
}

export function consultaDoIndice(indice: IndiceGlobal): ConsultaGlobal {
  const comDocente = new Set(indice.comDocente);
  return {
    nome: (codigo) => indice.nomes[codigo],
    temDocente: (codigos) => codigos.some((c) => comDocente.has(c)),
  };
}

let carregado: IndiceGlobal | null = null;
let consultaCarregada: ConsultaGlobal | null = null;
let rosterCarregado: Roster | null = null;
let emAndamento: Promise<IndiceGlobal> | null = null;

/** Baixa o índice uma vez por visita. Uma falha de rede pode ser tentada de novo. */
export function carregarIndiceGlobal(): Promise<IndiceGlobal> {
  if (carregado) return Promise.resolve(carregado);
  emAndamento ??= import("../../../data/indice-global.json")
    .then((m) => {
      carregado = (m as { default?: unknown }).default as IndiceGlobal;
      consultaCarregada = consultaDoIndice(carregado);
      return carregado;
    })
    .finally(() => {
      emAndamento = null;
    });
  return emAndamento;
}

/** Roster de todos os cursos, se o índice já chegou. Evita piscar a lista de professores. */
export function rosterGlobalPronto(): Roster | null {
  if (!rosterCarregado && carregado) rosterCarregado = rosterDoIndice(carregado);
  return rosterCarregado;
}

/** Roster de todos os cursos, a partir do índice. */
export async function carregarRosterGlobal(): Promise<Roster> {
  if (!rosterCarregado) rosterCarregado = rosterDoIndice(await carregarIndiceGlobal());
  return rosterCarregado;
}

/**
 * O que a coleta usa para olhar todos os cursos durante o desenho da tela. Com o
 * índice baixado, a resposta é completa. Antes dele, valem os cursos carregados
 * até ali, como era antes do índice existir.
 */
export function fonteGlobal(): ConsultaGlobal | DadosCurso[] {
  return consultaCarregada ?? CURSOS;
}
