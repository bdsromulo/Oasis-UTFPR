// De onde veio cada classificação de turma feita por regra (TASK-98).
//
// Pedido do dono em 19/12/2026: a etiqueta diz se a informação está escrita na
// fonte ou se o Oásis a deduziu, e com qual sinal, para quem for conferir saber
// onde olhar. O texto mora aqui para as telas não divergirem.
import { SALA_ONLINE } from "./modalidade";
import type { TipoSemHorario } from "./semHorario";

/**
 * A oferta nem sempre vem de Turmas Abertas. Semestres antigos de alguns cursos
 * saíram do backup do Grade na Hora, e a origem não pode citar a fonte errada.
 * `lugar` entra no meio da frase e `sujeito` a começa.
 */
export function fonteDaOferta(fonte?: string | null): { lugar: string; sujeito: string } {
  if (/turmas abertas/i.test(fonte ?? "")) return { lugar: "em Turmas Abertas", sujeito: "Turmas Abertas" };
  if (/grade na hora/i.test(fonte ?? "")) return { lugar: "no Grade na Hora", sujeito: "O Grade na Hora" };
  return { lugar: "na oferta", sujeito: "A oferta" };
}

export function origemOnline(fonte?: string | null): string {
  return `Deduzido pela sala, que consta como ${SALA_ONLINE} ${fonteDaOferta(fonte).lugar}.`;
}

export function origemSemHorario(tipo: TipoSemHorario, fonte?: string | null): string {
  const { lugar, sujeito } = fonteDaOferta(fonte);
  if (tipo === "assincrona") return `Consta ${lugar} como EaD, só com aulas assíncronas.`;
  if (tipo === "sem-aula-fixa") return `Deduzido por ser TCC ou estágio e estar sem horário ${lugar}.`;
  return `${sujeito} não traz horário para esta turma.`;
}
