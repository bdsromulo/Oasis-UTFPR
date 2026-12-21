// A grade do colega ao lado da sua, no Oásis Match (TASK-21).
//
// O código de match leva só os pares matéria e turma, sem semestre nem curso. As
// turmas são lidas na oferta que quem compara tem aberta, como o percentual de
// compatibilidade já fazia. A turma que não está nessa oferta não some: vai para
// `amigoForaDaOferta`, para a tela avisar em vez de mostrar uma grade incompleta
// como se fosse a inteira.
import { itensDaSelecao, type ItemGrade } from "../motor/grade";
import type { OfertaSemestre } from "../tipos";
import type { SelecaoTurma } from "../../ui/App";
import type { OasisSharePayload } from "./compartilhamento";

/** Quem ocupa uma casa da grade. "juntos" é a mesma matéria na mesma turma. */
export type DonoDaAula = "voce" | "amigo" | "juntos";

export interface AulaComparada {
  dono: DonoDaAula;
  item: ItemGrade;
}

export interface GradeComparada {
  /** Chave "dia turno aula", como "2M3". */
  casas: Map<string, AulaComparada[]>;
  /** Turnos com alguma aula, na ordem do dia. */
  turnos: ("M" | "T" | "N")[];
  /** Dias com alguma aula, de 2 (segunda) a 7 (sábado). */
  dias: number[];
  /** Turmas do colega sem horário fixo, como EaD assíncrona e TCC. */
  amigoSemHorario: ItemGrade[];
  /** Turmas do colega que a oferta aberta não tem. */
  amigoForaDaOferta: { codDisciplina: string; codTurma: string }[];
  /** Quantas turmas o código do colega traz. */
  totalAmigo: number;
}

const mesmaTurma = (a: ItemGrade, b: ItemGrade) =>
  a.disciplina.codigo === b.disciplina.codigo && a.turma.codigo === b.turma.codigo;

export function compararGrades(
  oferta: OfertaSemestre,
  minhaSelecao: SelecaoTurma[],
  amigo: OasisSharePayload,
): GradeComparada {
  const meus = itensDaSelecao(oferta, minhaSelecao);
  const amigoForaDaOferta: GradeComparada["amigoForaDaOferta"] = [];
  const deles: ItemGrade[] = [];
  for (const s of amigo.selecao) {
    const selecao = { codDisciplina: s.d, codTurma: s.t };
    const achados = itensDaSelecao(oferta, [selecao]);
    if (achados.length === 0) amigoForaDaOferta.push(selecao);
    deles.push(...achados);
  }

  const casas = new Map<string, AulaComparada[]>();
  const turnos = new Set<string>();
  const dias = new Set<number>();
  const marcar = (item: ItemGrade, dono: DonoDaAula) => {
    for (const h of item.turma.horarios) {
      const chave = `${h.dia}${h.turno}${h.aula}`;
      const lista = casas.get(chave) ?? [];
      // a mesma aula pode vir repetida na fonte, com duas salas
      if (!lista.some((a) => a.dono === dono && mesmaTurma(a.item, item))) lista.push({ dono, item });
      casas.set(chave, lista);
      turnos.add(h.turno);
      dias.add(h.dia);
    }
  };

  for (const item of meus) marcar(item, deles.some((d) => mesmaTurma(d, item)) ? "juntos" : "voce");
  for (const item of deles) if (!meus.some((m) => mesmaTurma(m, item))) marcar(item, "amigo");

  return {
    casas,
    turnos: (["M", "T", "N"] as const).filter((t) => turnos.has(t)),
    dias: [...dias].sort((a, b) => a - b),
    amigoSemHorario: deles.filter((i) => i.turma.horarios.length === 0),
    amigoForaDaOferta,
    totalAmigo: amigo.selecao.length,
  };
}
