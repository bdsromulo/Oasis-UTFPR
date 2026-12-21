import { describe, expect, it } from "vitest";
import { parseHistorico } from "../src/domain/historico/parser";
import { matriculasAtivas, matriculasReprovadas } from "../src/domain/motor/matriculas";
import { matriculadasPresumiveis } from "../src/domain/motor/presuncao";
import { SEMESTRE_CORRENTE } from "../src/domain/semestres";
import type { PerfilAluno } from "../src/domain/tipos";

/**
 * Matéria reprovada que continua em "Disciplinas Matriculadas".
 *
 * O Portal imprime a situação final na tabela quando a nota sai. Quem lê a
 * tabela sem olhar a situação dá a reprovada por cursada e presume a aprovação.
 */

const [ano, sem] = SEMESTRE_CORRENTE.split("-");

/** Aluno fictício, com as linhas no formato em que o Portal as imprime. */
const perfilCom = (...linhas: string[]): PerfilAluno =>
  parseHistorico([
    "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
    "Curso: 236 - Sist De Informação Período: 3",
    "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
    `Disciplinas Matriculadas - ${ano}/${sem}`,
    "Código Disciplina Turma Situação",
    ...linhas,
  ]);

const perfil = () =>
  perfilCom(
    "ICSO30 Sistemas Operacionais S73 Cursando",
    "ICSE30 Engenharia De Software S73 Reprovado Por Nota",
    "ICSR30 Redes De Computadores S73 Reprovado Por Frequência",
  );

describe("matéria reprovada na tabela de matriculadas", () => {
  it("reprovada não é ativa nem presumível", () => {
    const p = perfil();
    expect(matriculasAtivas(p).map((m) => m.codigo)).toEqual(["ICSO30"]);
    expect(matriculasReprovadas(p).map((m) => m.codigo)).toEqual(["ICSE30", "ICSR30"]);
    expect(matriculadasPresumiveis(p).map((m) => m.codigo)).toEqual(["ICSO30"]);
    expect(p.aprovadas.has("ICSE30")).toBe(false);
  });

  it("aceita a forma feminina", () => {
    const p = perfilCom("ICSE30 Engenharia De Software S73 Reprovada");
    expect(matriculasReprovadas(p).length).toBe(1);
  });
});
