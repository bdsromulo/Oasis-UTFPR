// Exibição das avaliações: nota geral, frases dos quesitos e polaridade das etiquetas (TASK-101).
import { describe, it, expect } from "vitest";
import { agregar } from "../src/domain/reviews/acervo";
import { POLARIDADE_TAG, TAGS } from "../src/domain/reviews/etiquetas";
import { REGUAS, fraseDoQuesito } from "../src/domain/reviews/reguas";
import type { Review } from "../src/domain/reviews/tipos";

function review(parcial: Partial<Review>): Review {
  return {
    id: Math.random().toString(36).slice(2),
    professorId: "fulano-de-tal",
    codigo: "ICSD20",
    semestre: "2025/2",
    situacao: "aprovado",
    autor: "Alguem Ficticio",
    personalidade: 4,
    didatica: 4,
    dificuldade: 3,
    cargaTrabalho: 3,
    avaliacao: "provas",
    comentario: "",
    ...parcial,
  };
}

describe("exibição das avaliações", () => {
  it("nota geral é a média de didática e relação com a turma", () => {
    const a = agregar([review({ personalidade: 5, didatica: 4, dificuldade: 1, cargaTrabalho: 1 })]);
    expect(a.notaGeral).toBe(4.5);
    expect(a.didatica).toBe(4);
    expect(a.poucasAvaliacoes).toBe(true);
  });
  it("dificuldade e carga não mexem na nota geral", () => {
    const leve = agregar([review({ personalidade: 4, didatica: 4, dificuldade: 1, cargaTrabalho: 1 })]);
    const pesada = agregar([review({ personalidade: 4, didatica: 4, dificuldade: 5, cargaTrabalho: 5 })]);
    expect(leve.notaGeral).toBe(pesada.notaGeral);
  });
  it("sem avaliações, não há nota geral nem médias", () => {
    const a = agregar([]);
    expect(a.notaGeral).toBeNull();
    expect(a.didatica).toBeNull();
  });
  it("toda etiqueta tem polaridade", () => {
    for (const t of TAGS) expect(POLARIDADE_TAG[t]).toMatch(/positiva|negativa|neutra/);
  });
  it("frase do degrau mais próximo", () => {
    expect(fraseDoQuesito("dificuldade", 2.7)).toBe("Moderada");
    expect(fraseDoQuesito("didatica", 4.6)).toBe("A aula basta");
  });
  it("rótulo novo", () => {
    expect(REGUAS.find((r) => r.campo === "personalidade")?.rotulo).toBe("Relação com a turma");
  });
});
