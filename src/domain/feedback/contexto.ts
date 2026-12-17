import { rotuloDoConjunto } from "../cursos";
import { ofertaDoSemestre, type DadosCurso } from "../dadosCurso";
import { rotuloSlotComSede } from "../motor/grade";
import { docentesDaTurma } from "../reviews/professores";

export type TelaOrigem =
  | "catalogo"
  | "fluxograma"
  | "materias-abertas"
  | "grade"
  | "situacao"
  | "simulador"
  | "planejamento"
  | "outra";

export interface ResumoMateria {
  codigo: string;
  /** nome cru da matriz ou da oferta */
  nome: string;
  naMatriz: boolean;
  /** rotuloDoConjunto, nulo fora da matriz */
  categoria: string | null;
  periodo: number | null;
  /** horas.total */
  cargaHoraria: number | null;
  prerequisitos: string[];
  equivalentes: string[];
}

export interface TurmaDaFicha {
  turma: string;
  docentes: string[];
  horarios: string[];
}

export interface ContextoReporte {
  origem: TelaOrigem;
  cursoId: string | null;
  matriz: number | null;
  materia: ResumoMateria | null;
  selecao: Record<string, string>;
  versao: string;
  /** ISO */
  geradoEm: string;
}

function disciplinaDaOferta(curso: DadosCurso, codigo: string, semestre: string) {
  return ofertaDoSemestre(curso, semestre).disciplinas.find((d) => d.codigo === codigo);
}

export function resumoDaMateria(
  curso: DadosCurso,
  codigo: string,
  semestre: string,
): ResumoMateria | null {
  const daMatriz = curso.matriz.disciplinas.find((d) => d.codigo === codigo);
  if (daMatriz) {
    return {
      codigo,
      nome: daMatriz.nome,
      naMatriz: true,
      categoria: rotuloDoConjunto(curso.matriz, daMatriz.conjunto),
      periodo: daMatriz.periodo,
      cargaHoraria: daMatriz.horas.total,
      prerequisitos: [...daMatriz.prerequisitos],
      equivalentes: daMatriz.equivalentes.map((e) => e.codigo),
    };
  }
  const daOferta = disciplinaDaOferta(curso, codigo, semestre);
  if (!daOferta) return null;
  return {
    codigo,
    nome: daOferta.nome,
    naMatriz: false,
    categoria: null,
    periodo: null,
    cargaHoraria: null,
    prerequisitos: [],
    equivalentes: [],
  };
}

export function turmasDaMateria(
  curso: DadosCurso,
  codigo: string,
  semestre: string,
): TurmaDaFicha[] {
  const disciplina = disciplinaDaOferta(curso, codigo, semestre);
  if (!disciplina) return [];
  return disciplina.turmas.map((t) => ({
    turma: t.codigo,
    docentes: docentesDaTurma(t),
    horarios: t.horarios.map(rotuloSlotComSede),
  }));
}

/**
 * Não recebe perfil de propósito: nada do histórico do aluno entra no contexto.
 */
export function montarContextoReporte(args: {
  origem: TelaOrigem;
  curso: DadosCurso | null;
  semestre: string | null;
  codigo?: string;
  selecao?: Record<string, string>;
  versao: string;
  agora: Date;
}): ContextoReporte {
  const { origem, curso, semestre, codigo, selecao, versao, agora } = args;
  const materia =
    curso && semestre && codigo ? resumoDaMateria(curso, codigo, semestre) : null;
  return {
    origem,
    cursoId: curso?.id ?? null,
    matriz: curso?.matriz.matriz ?? null,
    materia,
    selecao: { ...(selecao ?? {}) },
    versao,
    geradoEm: agora.toISOString(),
  };
}
