// Turma sem horário na grade (TASK-91).
//
// Decisão do dono em 16/12/2026: turma sem horário em Turmas Abertas é matéria
// de verdade. Ela vale no histórico, não ocupa a grade e entra no planejamento
// como item à parte, somando carga e sem checagem de choque.
//
// O PDF de Turmas Abertas dá três sinais por turma: o enquadramento, o
// cabeçalho da disciplina (aulas semanais presenciais e assíncronas) e o
// horário. Com eles a turma sem horário cai em um de três subtipos, nomeados
// pelo dono em 17/12/2026.
//
// - Assíncrona: EaD, 0 aulas presenciais e aulas assíncronas acima de 0. É o
//   caso da EST70A (10 turmas em 2026/2) e da EST70B. Os dois sinais concordam
//   e o histórico marca a turma como tipo "S, sem horário".
// - Sem aula fixa: TCC e estágio. A Instrução Normativa COEAU-CT nº 1/2026
//   diz que o TCC de Elétrica e de Controle e Automação não tem ensalamento e
//   dispensa aula presencial. As aulas do cabeçalho do PDF não viram encontro
//   semanal. O nome "Horário a combinar" foi descartado por não ter apoio na
//   fonte.
// - Horário não informado: o resto. A fonte promete aula presencial e não diz
//   quando. ME79B S01 em 2026/2 é o único caso, e também não aparece no Mapa
//   de Professores do Portal. O horário pode sair depois e chocar com a grade.
//
// A pesquisa completa está em docs/pesquisa/revisao-classificacao-materias.md,
// pergunta 5.
import type { DisciplinaOfertada, Turma } from "../tipos";

export type TipoSemHorario = "assincrona" | "sem-aula-fixa" | "nao-informado";

export const ROTULO_SEM_HORARIO: Record<TipoSemHorario, string> = {
  assincrona: "Assíncrona",
  "sem-aula-fixa": "Sem aula fixa",
  "nao-informado": "Horário não informado",
};

/** Explicação curta, para dica e leitor de tela. */
export const EXPLICACAO_SEM_HORARIO: Record<TipoSemHorario, string> = {
  assincrona: "Aula a distância sem horário fixo. Não ocupa a grade e soma na carga do semestre.",
  "sem-aula-fixa": "Trabalho feito com o orientador, sem aula semanal. Não ocupa a grade e soma na carga do semestre.",
  "nao-informado": "O horário desta turma não foi publicado e pode chocar com a sua grade quando sair.",
};

/** Modelos da matriz que marcam TCC e estágio. Nem todo TCC vem assim, por isso o nome também conta. */
const MODELOS_SEM_AULA_FIXA = new Set(["Estágio", "Trabalho De Conclusão"]);

// "Metodologia Aplicada ao TCC" tem aula e fica de fora: o nome precisa
// começar por TCC ou Trabalho de Conclusão.
const NOME_SEM_AULA_FIXA = /^(trabalho de conclus|tcc\b)|est[aá]gio/i;

/** Disciplina de TCC ou estágio, pelo modelo da matriz quando houver e pelo nome. */
export function ehTccOuEstagio(nome: string, modeloMatriz?: string | null): boolean {
  if (modeloMatriz && MODELOS_SEM_AULA_FIXA.has(modeloMatriz)) return true;
  return NOME_SEM_AULA_FIXA.test(nome.trim());
}

/**
 * Subtipo da turma sem horário, ou `null` quando a turma tem horário.
 * `modeloMatriz` é o campo `modelo` da disciplina na matriz do aluno, se houver.
 */
export function tipoSemHorario(
  d: Pick<DisciplinaOfertada, "nome" | "aulas_semanais_presenciais" | "aulas_semanais_assincronas">,
  t: Pick<Turma, "horarios" | "enquadramento">,
  modeloMatriz?: string | null,
): TipoSemHorario | null {
  if (t.horarios.length > 0) return null;
  const ead = (t.enquadramento ?? "").trim().toLowerCase().startsWith("ead");
  const presenciais = d.aulas_semanais_presenciais;
  const assincronas = d.aulas_semanais_assincronas ?? 0;
  if (ead && presenciais === 0 && assincronas > 0) return "assincrona";
  if (ehTccOuEstagio(d.nome, modeloMatriz)) return "sem-aula-fixa";
  return "nao-informado";
}
