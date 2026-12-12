// Prévia da grade do Simulador (TASK-87): o resumo de horários da legenda e a
// lista de professores de cada turma. Nomes fictícios.
import { describe, expect, it } from "vitest";
import type { DisciplinaOfertada, Horario, Turma } from "../src/domain/tipos";
import { professoresDaTurma, resumoHorarios } from "../src/ui/telas/ModalGradeProjetada";

function h(dia: number, turno: Horario["turno"], aula: number): Horario {
  return { dia, turno, aula, sala: null, sede: "Centro" };
}

function item(professores_raw: string, professores?: string[]) {
  const turma = {
    codigo: "S71",
    enquadramento: "",
    vagas_total: null,
    vagas_calouros: null,
    reserva: "",
    prioridade_cursos: [],
    horarios: [],
    professores,
    professores_raw,
    optativa_matrizes: [],
    optativa: false,
  } as Turma;
  return { disciplina: { codigo: "ICSX00" } as DisciplinaOfertada, turma };
}

describe("resumoHorarios", () => {
  it("agrupa por dia, em ordem de dia, turno e aula", () => {
    const horarios = [h(6, "M", 5), h(2, "T", 2), h(2, "T", 1), h(6, "M", 4), h(2, "M", 3)];
    expect(resumoHorarios(horarios)).toBe("Seg M3 T1 T2, Sex M4 M5");
  });

  it("devolve texto vazio para turma sem horário", () => {
    expect(resumoHorarios([])).toBe("");
  });

  it("não altera a lista recebida", () => {
    const horarios = [h(4, "N", 2), h(3, "N", 1)];
    resumoHorarios(horarios);
    expect(horarios.map((x) => x.dia)).toEqual([4, 3]);
  });
});

describe("professoresDaTurma", () => {
  it("separa os nomes pela vírgula da fonte", () => {
    expect(professoresDaTurma(item("Ana Souza, Bruno Lima"))).toBe("Ana Souza, Bruno Lima");
  });

  it("parte a dupla gravada sem vírgula quando os dois nomes estão no vocabulário", () => {
    expect(professoresDaTurma(item("Ana Souza Bruno Lima"), ["Ana Souza", "Bruno Lima"])).toBe(
      "Ana Souza, Bruno Lima",
    );
  });

  it("diz que o professor não foi informado quando a fonte vem vazia", () => {
    expect(professoresDaTurma(item(""))).toBe("Professor não informado");
  });
});
