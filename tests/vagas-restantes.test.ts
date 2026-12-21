import { describe, expect, it } from "vitest";
import {
  abriuVaga,
  carregarVagasRestantes,
  historicoDaMateria,
  semestresComVagas,
  textoDoHistorico,
  type VagasRestantesDoSemestre,
} from "../src/domain/ofertas/vagasRestantes";

/**
 * Histórico de vagas na inclusão. O dono pediu em 21/12/2026 que a matéria diga
 * se sobrou vaga depois da matrícula, no semestre correspondente quando houver.
 */
function relatorio(semestre: string, disciplinas: VagasRestantesDoSemestre["disciplinas"]): VagasRestantesDoSemestre {
  return { semestre, campus: "curitiba", fonte: "x", disciplinas };
}

const RELATORIOS = [
  relatorio("2023-1", { ICSB30: { S71: [44, 30, 14] } }),
  relatorio("2023-2", { ICSB30: { S71: [44, 44, 0] }, ELEX10: { S71: [44, 22, 0], S72: [0, 22, 0] } }),
  relatorio("2024-2", { ICSB30: { S71: [46, 46, 0], S72: [44, 30, 14], S73: [40, 39, 1] } }),
];

describe("histórico de vagas da matéria", () => {
  it("usa só o relatório mais recente anterior ao semestre planejado", () => {
    expect(historicoDaMateria(RELATORIOS, "ICSB30", "2027-1")).toEqual({ semestre: "2024-2", turmas: 3, comVaga: 2, vagas: 15 });
    expect(historicoDaMateria(RELATORIOS, "ICSB30", "2024-2")).toEqual({ semestre: "2023-2", turmas: 1, comVaga: 0, vagas: 0 });
  });

  it("matéria fora do último relatório fica sem registro, mesmo tendo aberto vaga antes", () => {
    const h = historicoDaMateria(RELATORIOS, "ELEX10", "2027-1");
    expect(h).toEqual({ semestre: "2024-2", turmas: 0, comVaga: 0, vagas: 0 });
    expect(abriuVaga(h)).toBe(false);
  });

  it("sem relatório anterior ao semestre planejado não há histórico", () => {
    expect(historicoDaMateria(RELATORIOS, "ICSB30", "2023-1")).toBeNull();
    expect(historicoDaMateria([], "ICSB30", "2027-1")).toBeNull();
    expect(abriuVaga(null)).toBe(false);
  });

  it("a frase diz o semestre e o que abriu", () => {
    expect(textoDoHistorico({ semestre: "2024-2", turmas: 3, comVaga: 2, vagas: 15 })).toBe(
      "Em 2024.2, 2 de 3 turmas abriram vagas na inclusão, 15 vagas ao todo.",
    );
    expect(textoDoHistorico({ semestre: "2024-2", turmas: 3, comVaga: 1, vagas: 4 })).toBe(
      "Em 2024.2, 1 de 3 turmas abriu vagas na inclusão, 4 vagas ao todo.",
    );
    expect(textoDoHistorico({ semestre: "2024-2", turmas: 1, comVaga: 1, vagas: 1 })).toBe(
      "Em 2024.2, a matéria abriu 1 vaga na inclusão.",
    );
  });

  it("sem vaga ou fora do relatório, a frase diz que não há registro", () => {
    const texto = "Não há registro de vagas desta matéria na inclusão (último semestre verificado 2024.2).";
    expect(textoDoHistorico({ semestre: "2024-2", turmas: 2, comVaga: 0, vagas: 0 })).toBe(texto);
    expect(textoDoHistorico({ semestre: "2024-2", turmas: 0, comVaga: 0, vagas: 0 })).toBe(texto);
  });
});

describe("relatórios importados", () => {
  it("Curitiba tem 2024/2, 2023/2 e 2023/1, e 2026/2 ficou de fora", () => {
    expect(semestresComVagas("curitiba")).toEqual(["2024-2", "2023-2", "2023-1"]);
    expect(semestresComVagas("londrina")).toEqual([]);
  });

  it("os números de BSI batem com o relatório de 2024/2", async () => {
    const relatorios = await carregarVagasRestantes("curitiba", "2027-1");
    expect(relatorios.map((r) => r.semestre)).toEqual(["2024-2"]);
    const r2024 = relatorios[0];
    expect(r2024.fonte).toMatch(/^https:\/\/www\.utfpr\.edu\.br\/secretaria\/curitiba\//);
    expect(r2024.disciplinas.ICSB30.S71).toEqual([46, 46, 0]);
    expect(r2024.disciplinas.ICSA30.S01).toEqual([44, 44, 0]);
  });

  it("carrega só o relatório mais recente anterior ao semestre planejado", async () => {
    const relatorios = await carregarVagasRestantes("curitiba", "2024-2");
    expect(relatorios.map((r) => r.semestre)).toEqual(["2023-2"]);
  });

  it("câmpus sem relatório devolve lista vazia", async () => {
    await expect(carregarVagasRestantes("londrina", "2027-1")).resolves.toEqual([]);
    await expect(carregarVagasRestantes(null, "2027-1")).resolves.toEqual([]);
    await expect(carregarVagasRestantes("curitiba", "2023-1")).resolves.toEqual([]);
  });
});
