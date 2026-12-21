// Modalidade da aula, lida da sala impressa em Turmas Abertas (TASK-91).
//
// Regra definida pelo dono em 15/12/2026: a sala "D-PTO" é aula online. O
// horário existe e é fixo, mas não há sala física. A regra vale por horário, e
// não pela turma inteira. GEE74F S73, por exemplo, tem dois horários no CC-205
// e dois em D-PTO.
//
// O enquadramento da fonte não serve para isso. Em 2026/2 a maioria das turmas
// que só têm D-PTO vem rotulada "Presencial", inclusive IF69D S11, e a mesma
// GEE74F veio como turma híbrida em 2025/2 e como "Presencial" em 2026/1.
//
// O parser grava sede Centro nesses horários, porque a fonte não imprime o
// asterisco de sede. Quem compara sedes ou mostra o local precisa passar por
// aqui, e não ler `horario.sede` direto.
import type { Horario, Turma } from "../tipos";

export const SALA_ONLINE = "D-PTO";
export const ROTULO_ONLINE = "Online";

export type Modalidade = "presencial" | "online" | "hibrida" | "sem-horario";

export function horarioOnline(h: Pick<Horario, "sala">): boolean {
  return h.sala === SALA_ONLINE;
}

/** Sede da aula presencial, "Online" quando não há sala física, vazio em câmpus de uma sede só. */
export function localDoHorario(h: Pick<Horario, "sala" | "sede">): string {
  return horarioOnline(h) ? ROTULO_ONLINE : h.sede;
}

/** Sala para exibir: "Online" no lugar de D-PTO, `null` quando a fonte não imprime sala. */
export function salaVisivel(h: Pick<Horario, "sala">): string | null {
  if (horarioOnline(h)) return ROTULO_ONLINE;
  return h.sala ?? null;
}

/**
 * Modalidade da turma pela composição dos horários. Turma sem horário pode ser
 * assíncrona (EST70A) ou apenas não ter horário impresso (TCC, turma especial),
 * e só o cabeçalho da disciplina distingue os dois casos.
 */
export function modalidadeDaTurma(t: Pick<Turma, "horarios">): Modalidade {
  if (t.horarios.length === 0) return "sem-horario";
  const online = t.horarios.filter(horarioOnline).length;
  if (online === 0) return "presencial";
  if (online === t.horarios.length) return "online";
  return "hibrida";
}
