import "./comOfertas";
import { describe, expect, it } from "vitest";
import type { DisciplinaOfertada, Horario, Turma } from "../src/domain/tipos";
import {
  horarioOnline,
  localDoHorario,
  modalidadeDaTurma,
  salaVisivel,
} from "../src/domain/motor/modalidade";
import { detectarConflitos } from "../src/domain/motor/grade";
import { turmaViolaSedes } from "../src/domain/motor/grade-magica";
import { BSI, ofertaDoSemestre } from "../src/domain/dadosCurso";

/**
 * Regra de leitura de Turmas Abertas definida pelo dono em 15/12/2026: a sala
 * "D-PTO" é aula online. O horário existe, mas não há sala física, e a regra
 * vale por horário. Uma turma pode ter um dia em sala e outro em D-PTO.
 *
 * O parser grava sede Centro nesses horários, porque a fonte não imprime
 * asterisco. Sem esta regra a Sugestão de Grade descartava a turma online
 * quando o aluno desmarcava o Centro, e o detector acusava deslocamento entre
 * uma aula online e uma aula no Ecoville.
 */
function h(dia: number, turno: "M" | "T" | "N", aula: number, sala: string | null, sede: Horario["sede"] = "Centro"): Horario {
  return { dia, turno, aula, sala, sede };
}

function turma(codigo: string, horarios: Horario[]): Turma {
  return {
    codigo,
    enquadramento: "Presencial",
    vagas_total: 40,
    vagas_calouros: 0,
    reserva: "Aberta",
    prioridade_cursos: [],
    horarios,
    professores_raw: "",
    optativa_matrizes: [],
    optativa: false,
  };
}

function disciplina(codigo: string): DisciplinaOfertada {
  return {
    codigo,
    nome: codigo,
    aulas_semanais_presenciais: 2,
    aulas_semanais_assincronas: 0,
    horas_semestrais_extensionistas: 0,
    turmas: [],
  };
}

describe("sala D-PTO é aula online", () => {
  it("reconhece o horário online pela sala", () => {
    expect(horarioOnline(h(2, "N", 1, "D-PTO"))).toBe(true);
    expect(horarioOnline(h(2, "N", 1, "CB-105"))).toBe(false);
    expect(horarioOnline(h(2, "N", 1, null))).toBe(false);
  });

  it("mostra Online no lugar da sede e da sala", () => {
    expect(localDoHorario(h(2, "N", 1, "D-PTO"))).toBe("Online");
    expect(localDoHorario(h(2, "N", 1, "EL-208", "Ecoville"))).toBe("Ecoville");
    expect(salaVisivel(h(2, "N", 1, "D-PTO"))).toBe("Online");
    expect(salaVisivel(h(2, "N", 1, "CB-105"))).toBe("CB-105");
    expect(salaVisivel(h(2, "N", 1, null))).toBeNull();
  });

  it("deriva a modalidade da turma a partir dos horários", () => {
    expect(modalidadeDaTurma(turma("S71", [h(4, "M", 3, "CB-105"), h(4, "M", 4, "CB-105")]))).toBe("presencial");
    expect(modalidadeDaTurma(turma("S11", [h(2, "N", 1, "D-PTO"), h(2, "N", 2, "D-PTO")]))).toBe("online");
    // GEE74F S73: dois horários no CC-205 e dois em D-PTO
    expect(
      modalidadeDaTurma(
        turma("S73", [h(2, "T", 5, "CC-205"), h(2, "T", 6, "CC-205"), h(7, "M", 1, "D-PTO"), h(7, "M", 2, "D-PTO")]),
      ),
    ).toBe("hibrida");
    expect(modalidadeDaTurma(turma("S01", []))).toBe("sem-horario");
  });

  it("aula online não gera alerta de deslocamento entre sedes", () => {
    const online = { disciplina: disciplina("ICSE20"), turma: turma("S01", [h(2, "M", 2, "D-PTO"), h(2, "M", 3, "D-PTO")]) };
    const ecoville = { disciplina: disciplina("ELF52"), turma: turma("S11", [h(2, "M", 4, "EL-208", "Ecoville")]) };
    expect(detectarConflitos([online, ecoville])).toEqual([]);
  });

  it("aulas presenciais em sedes diferentes no mesmo turno continuam alertando", () => {
    const centro = { disciplina: disciplina("ICSE30"), turma: turma("S71", [h(2, "M", 2, "CB-105")]) };
    const ecoville = { disciplina: disciplina("ELF52"), turma: turma("S11", [h(2, "M", 4, "EL-208", "Ecoville")]) };
    expect(detectarConflitos([centro, ecoville]).map((c) => c.tipo)).toEqual(["sedes"]);
  });

  it("choque de horário vale também para aula online", () => {
    const online = { disciplina: disciplina("ICSE20"), turma: turma("S01", [h(2, "M", 2, "D-PTO")]) };
    const centro = { disciplina: disciplina("ICSE30"), turma: turma("S71", [h(2, "M", 2, "CB-105")]) };
    expect(detectarConflitos([online, centro]).map((c) => c.tipo)).toEqual(["choque"]);
  });

  it("o filtro de sedes da Sugestão de Grade ignora os horários online", () => {
    const soEcoville = { sedeCentro: false, sedeEcoville: true, sedeNeoville: false };
    expect(turmaViolaSedes(turma("S01", [h(2, "M", 2, "D-PTO")]), soEcoville)).toBe(false);
    expect(turmaViolaSedes(turma("S73", [h(2, "T", 5, "CC-205"), h(7, "M", 1, "D-PTO")]), soEcoville)).toBe(true);
    expect(turmaViolaSedes(turma("S71", [h(2, "M", 2, "CB-105")]), soEcoville)).toBe(true);
  });

  it("a oferta real da BSI em 2026/2 tem turma online e turma presencial da mesma matéria", () => {
    const icse20 = ofertaDoSemestre(BSI, "2026-2").disciplinas.find((d) => d.codigo === "ICSE20");
    const porTurma = Object.fromEntries((icse20?.turmas ?? []).map((t) => [t.codigo, modalidadeDaTurma(t)]));
    expect(porTurma.S01).toBe("online");
    expect(porTurma.S71).toBe("presencial");
  });
});
