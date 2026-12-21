// Turmas de todos os cursos de um câmpus, para o modal "Turma de outro curso"
// (TASK-78, etapa 2 do desenho da fase da turma).
//
// O arquivo `turmas.json` de cada semestre sai de `tools/gerar_indice_campus.py`.
// Cada turma aparece uma vez, com os cursos em cuja relação de Turmas Abertas ela
// está. Ele tem cerca de 70 KB comprimido e só é baixado quando o modal abre.
//
// A fase da turma escolhida continua saindo de `faseDaTurma.ts`. Este módulo só
// diz de onde a turma veio e como ela entra na seleção.
import { CAMPI } from "../catalogo";
import type { DisciplinaOfertada, Horario, OfertaSemestre, SelecaoTurma, Turma } from "../tipos";

export interface TurmaDoCampus {
  codigo: string;
  enquadramento: string;
  vagas_total: number | null;
  horarios: Horario[];
  professores: string[];
  /** códigos dos cursos em cuja relação a turma aparece */
  relacoes: string[];
}

export interface DisciplinaDoCampus extends Omit<DisciplinaOfertada, "turmas"> {
  carga_horaria: number | null;
  turmas: TurmaDoCampus[];
}

export interface TurmasDoCampus {
  semestre: string;
  coletado_em: string;
  /** nome de cada código de curso, como o Portal escreve */
  cursos: Record<string, string>;
  disciplinas: DisciplinaDoCampus[];
}

const CARREGADORES = import.meta.glob<TurmasDoCampus>("../../../data/ofertas/*/*/turmas.json", {
  import: "default",
});

/** Carregador de cada câmpus e semestre, pela pasta em que o arquivo está. */
const POR_CAMPUS = new Map<string, Map<string, () => Promise<TurmasDoCampus>>>();
for (const [caminho, carregar] of Object.entries(CARREGADORES)) {
  const [campus, semestre] = caminho.split("/").slice(-3, -1);
  if (!POR_CAMPUS.has(campus)) POR_CAMPUS.set(campus, new Map());
  POR_CAMPUS.get(campus)!.set(semestre, carregar);
}

/** Câmpus com turmas coletadas, na ordem do catálogo, com os semestres do mais novo ao mais antigo. */
export const CAMPI_COM_TURMAS: { id: string; nome: string; semestres: string[] }[] = CAMPI.filter((c) =>
  POR_CAMPUS.has(c.id),
).map((c) => ({ id: c.id, nome: c.nome, semestres: [...POR_CAMPUS.get(c.id)!.keys()].sort().reverse() }));

function semAcento(texto: string): string {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

/** Id do câmpus a partir do nome que a matriz guarda ("Curitiba"). */
export function campusDoCurso(nome: string | null | undefined): string | null {
  const alvo = semAcento(nome ?? "");
  return CAMPI.find((c) => semAcento(c.nome) === alvo)?.id ?? null;
}

/**
 * Semestre cujas turmas servem para o semestre pedido. O próprio, se foi coletado.
 * Senão o mais novo de mesma paridade, como a oferta projetada do curso.
 */
export function semestreDaBase(campus: string, semestre: string): string | null {
  const semestres = CAMPI_COM_TURMAS.find((c) => c.id === campus)?.semestres ?? [];
  if (semestres.includes(semestre)) return semestre;
  const paridade = semestre.slice(-1);
  return semestres.find((s) => s.endsWith(paridade)) ?? semestres[0] ?? null;
}

const cache = new Map<string, Promise<TurmasDoCampus>>();

export function carregarTurmasDoCampus(campus: string, semestre: string): Promise<TurmasDoCampus> {
  const chave = `${campus}/${semestre}`;
  let promessa = cache.get(chave);
  if (!promessa) {
    const carregar = POR_CAMPUS.get(campus)?.get(semestre);
    promessa = carregar ? carregar() : Promise.reject(new Error(`Sem turmas de ${chave}`));
    // Falha de rede não pode ficar guardada, senão "Tentar de novo" nunca baixa.
    promessa.catch(() => cache.delete(chave));
    cache.set(chave, promessa);
  }
  return promessa;
}

/** A turma do câmpus no formato da oferta do curso, com os campos que a fonte não traz vazios. */
export function turmaDaOferta(t: TurmaDoCampus): Turma {
  return {
    codigo: t.codigo,
    enquadramento: t.enquadramento,
    vagas_total: t.vagas_total,
    vagas_calouros: null,
    reserva: "",
    prioridade_cursos: [],
    horarios: t.horarios,
    professores: t.professores,
    professores_raw: t.professores.join(", "),
    optativa_matrizes: [],
    optativa: false,
  };
}

/** Nomes dos cursos em que a turma aparece. */
export function nomesDasRelacoes(dados: TurmasDoCampus, t: TurmaDoCampus): string[] {
  return t.relacoes.map((c) => dados.cursos[c] ?? `Curso ${c}`);
}

/** A turma já está na relação do curso do aluno, com o mesmo código de disciplina. */
export function estaNaListaDoCurso(oferta: OfertaSemestre, codDisciplina: string, codTurma: string): boolean {
  return !!oferta.disciplinas.find((d) => d.codigo === codDisciplina)?.turmas.some((t) => t.codigo === codTurma);
}

/**
 * Seleção da turma escolhida no modal. Turma da lista do curso entra como seleção
 * comum. As outras levam os próprios dados, porque a oferta do curso não as tem.
 */
export function selecaoDaTurma(
  oferta: OfertaSemestre,
  dados: TurmasDoCampus,
  disciplina: DisciplinaDoCampus,
  turma: TurmaDoCampus,
  nomeCampus: string,
): SelecaoTurma {
  const base = { codDisciplina: disciplina.codigo, codTurma: turma.codigo };
  if (estaNaListaDoCurso(oferta, disciplina.codigo, turma.codigo)) return base;
  const { carga_horaria: _carga, turmas: _turmas, ...resto } = disciplina;
  const t = turmaDaOferta(turma);
  return {
    ...base,
    externa: {
      disciplina: { ...resto, turmas: [t] },
      turma: t,
      campus: nomeCampus,
      semestre: dados.semestre,
      relacoes: nomesDasRelacoes(dados, turma),
    },
  };
}
