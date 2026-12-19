// BUG-09: a grade expandida dizia o semestre da oferta-base e chamava matéria de aula.
import { describe, expect, it } from "vitest";
import type { ItemGrade } from "../src/domain/motor/grade";
import type { Horario } from "../src/domain/tipos";
import { contagemGradeExpandida, tituloGradeExpandida } from "../src/ui/MiniGrade";

const horario = (dia: number, aula: number) => ({ dia, turno: "M", aula, sala: null, sede: "Centro" }) as unknown as Horario;
const item = (horarios: Horario[]) => ({ disciplina: { codigo: "X" }, turma: { codigo: "S01", horarios } }) as unknown as ItemGrade;

describe("título da grade expandida", () => {
  it("mostra o semestre planejado, e não o da oferta usada como base", () => {
    expect(tituloGradeExpandida("2026-1", "2027-1", "A")).toBe("Grade Horária Completa · 2027.1 (Grade A)");
  });

  it("usa o semestre da oferta quando não há outro", () => {
    expect(tituloGradeExpandida("2026-2", undefined, "B")).toBe("Grade Horária Completa · 2026.2 (Grade B)");
  });
});

describe("contagem da grade expandida", () => {
  it("conta matérias e aulas separadamente", () => {
    const itens = [item([horario(2, 1), horario(2, 2)]), item([horario(3, 1)])];
    expect(contagemGradeExpandida(itens)).toBe("2 matérias · 3 aulas semanais");
  });

  it("usa o singular", () => {
    expect(contagemGradeExpandida([item([horario(2, 1)])])).toBe("1 matéria · 1 aula semanal");
  });

  it("matéria sem horário conta como matéria e não soma aula", () => {
    expect(contagemGradeExpandida([item([])])).toBe("1 matéria · 0 aulas semanais");
  });
});
