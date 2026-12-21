import { rotuloDoConjunto } from "../cursos";
import { ofertaDoSemestre, semestresReaisDoCurso, type DadosCurso } from "../dadosCurso";
import { cargaPelasAulas } from "../motor/aulasOferta";
import { rotuloSlotComSede } from "../motor/grade";
import { criarMapaIdentidade, type MapaIdentidade } from "../motor/identidade";
import type { Matriz } from "../tipos";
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
  /** código sob o qual a turma foi aberta, só quando difere do canônico da matriz */
  codigoOferta?: string;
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

// Memo por referência da matriz. O mapa é caro de montar e a matriz é um objeto estável.
const MAPAS = new WeakMap<Matriz, MapaIdentidade>();

function mapaDa(matriz: Matriz): MapaIdentidade {
  let mapa = MAPAS.get(matriz);
  if (!mapa) {
    mapa = criarMapaIdentidade(matriz);
    MAPAS.set(matriz, mapa);
  }
  return mapa;
}

export function resumoDaMateria(
  curso: DadosCurso,
  codigo: string,
  semestre: string,
): ResumoMateria | null {
  const canonico = mapaDa(curso.matriz).resolver(codigo);
  const daMatriz = curso.matriz.disciplinas.find((d) => d.codigo === canonico);
  if (daMatriz) {
    return {
      codigo: canonico,
      nome: daMatriz.nome,
      naMatriz: true,
      categoria: rotuloDoConjunto(curso.matriz, daMatriz.conjunto),
      periodo: daMatriz.periodo,
      cargaHoraria: daMatriz.horas.total,
      prerequisitos: [...daMatriz.prerequisitos],
      equivalentes: daMatriz.equivalentes.map((e) => e.codigo),
    };
  }
  const daOferta =
    ofertaDoSemestre(curso, semestre).disciplinas.find((d) => d.codigo === codigo) ??
    // Na Tier 3 não há matriz para dizer o nome, então vale o de qualquer semestre.
    (curso.soOferta
      ? semestresReaisDoCurso(curso)
          .flatMap((s) => curso.ofertas[s].disciplinas)
          .find((d) => d.codigo === codigo)
      : undefined);
  if (!daOferta) return null;
  return {
    codigo,
    nome: daOferta.nome,
    naMatriz: false,
    categoria: null,
    periodo: null,
    cargaHoraria: curso.soOferta ? cargaPelasAulas(daOferta) : null,
    prerequisitos: [],
    equivalentes: [],
  };
}

export function turmasDaMateria(
  curso: DadosCurso,
  codigo: string,
  semestre: string,
): TurmaDaFicha[] {
  const mapa = mapaDa(curso.matriz);
  const canonico = mapa.resolver(codigo);
  const turmas: TurmaDaFicha[] = [];
  const vistas = new Set<string>();
  for (const d of ofertaDoSemestre(curso, semestre).disciplinas) {
    if (d.codigo !== codigo && d.codigo !== canonico && !mapa.mesmaExigencia(d.codigo, canonico)) continue;
    for (const t of d.turmas) {
      const chave = `${d.codigo}/${t.codigo}`;
      if (vistas.has(chave)) continue;
      vistas.add(chave);
      turmas.push({
        turma: t.codigo,
        docentes: docentesDaTurma(t),
        horarios: t.horarios.map(rotuloSlotComSede),
        ...(d.codigo !== canonico ? { codigoOferta: d.codigo } : {}),
      });
    }
  }
  return turmas;
}

/**
 * Não recebe perfil de propósito. Nada do histórico do aluno entra no contexto.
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
    // Curso da Tier 3 tem a matriz vazia, de número 0.
    matriz: curso?.matriz.matriz || null,
    materia,
    selecao: { ...(selecao ?? {}) },
    versao,
    geradoEm: agora.toISOString(),
  };
}
