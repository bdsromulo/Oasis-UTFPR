import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * No PDF largo de Turmas Abertas a coluna Prioridade vai até perto do horário.
 * Uma fronteira curta em `parse_turmas_pdf.py` mandava a última palavra do nome
 * do curso para a coluna de horário (regra R11 de `validate_turmas.py`).
 */
interface Turma {
  codigo: string;
  prioridade_cursos: { ordem: number; curso: string }[];
  horarios: { dia: number; turno: string; aula: number; sala: string | null }[];
  _hor_lixo?: string[];
}
interface Oferta {
  disciplinas: { codigo: string; turmas: Turma[] }[];
}

const CAMINHOS = globSync("data/**/turmas/*.json").map((c) => c.replaceAll("\\", "/"));
const NOMES_CORTADOS = ["Lic Fisica", "Lic Letras", "Educação"];

const ler = (caminho: string): Oferta => JSON.parse(readFileSync(caminho, "utf-8"));

const turmasDe = (caminho: string) =>
  ler(caminho).disciplinas.flatMap((d) =>
    d.turmas.map((turma) => ({ tag: `${d.codigo} ${turma.codigo}`, turma })),
  );

describe("fronteira entre Prioridade e Horário na oferta", () => {
  it("encontra as ofertas do repositório", () => {
    expect(CAMINHOS).toContain("data/turmas/2026-2.json");
  });

  it.each(CAMINHOS)("%s traz o nome inteiro dos cursos com prioridade", (caminho) => {
    const cortadas = turmasDe(caminho)
      .filter(({ turma }) => turma.prioridade_cursos.some((p) => NOMES_CORTADOS.includes(p.curso)))
      .map(({ tag }) => tag);
    expect(cortadas).toEqual([]);
  });

  it.each(CAMINHOS)("%s não tem sobra na coluna de horário", (caminho) => {
    const comSobra = turmasDe(caminho)
      .filter(({ turma }) => turma._hor_lixo)
      .map(({ tag }) => tag);
    expect(comSobra).toEqual([]);
  });

  it("MAT7GA S81 da BSI fica na sala CE-208", () => {
    const { turma } = turmasDe("data/turmas/2026-2.json").find(({ tag }) => tag === "MAT7GA S81")!;
    const horario = turma.horarios.find((h) => h.dia === 6 && h.turno === "T" && h.aula === 2);
    expect(horario?.sala).toBe("CE-208");
  });
});
