import { describe, expect, it } from "vitest";
import {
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
  it("prefere o semestre de mesma paridade", () => {
    expect(historicoDaMateria(RELATORIOS, "ICSB30", "2027-1")).toEqual({ semestre: "2023-1", turmas: 1, comVaga: 1, vagas: 14 });
    expect(historicoDaMateria(RELATORIOS, "ICSB30", "2027-2")).toEqual({ semestre: "2024-2", turmas: 3, comVaga: 2, vagas: 15 });
  });

  it("sem a paridade, usa o mais novo que tenha a matéria", () => {
    expect(historicoDaMateria(RELATORIOS, "ELEX10", "2027-1")?.semestre).toBe("2023-2");
  });

  it("ignora relatório do próprio semestre planejado ou posterior", () => {
    expect(historicoDaMateria(RELATORIOS, "ICSB30", "2024-2")?.semestre).toBe("2023-2");
    expect(historicoDaMateria(RELATORIOS, "ICSB30", "2023-1")).toBeNull();
  });

  it("matéria que não aparece em nenhum relatório fica sem histórico", () => {
    expect(historicoDaMateria(RELATORIOS, "XXX999", "2027-1")).toBeNull();
  });

  it("a frase diz o semestre e o que sobrou", () => {
    expect(textoDoHistorico({ semestre: "2024-2", turmas: 3, comVaga: 2, vagas: 15 })).toBe(
      "Em 2024.2, 2 de 3 turmas sobraram com vaga depois da matrícula, 15 vagas ao todo.",
    );
    expect(textoDoHistorico({ semestre: "2023-1", turmas: 1, comVaga: 1, vagas: 1 })).toBe(
      "Em 2023.1, a turma sobrou com 1 vaga depois da matrícula.",
    );
    expect(textoDoHistorico({ semestre: "2023-2", turmas: 2, comVaga: 0, vagas: 0 })).toBe(
      "Em 2023.2, nenhuma das 2 turmas sobrou com vaga depois da matrícula.",
    );
    expect(textoDoHistorico({ semestre: "2023-2", turmas: 1, comVaga: 0, vagas: 0 })).toBe(
      "Em 2023.2, a turma não sobrou com vaga depois da matrícula.",
    );
  });
});

describe("relatórios importados", () => {
  it("Curitiba tem 2024/2, 2023/2 e 2023/1, e 2026/2 ficou de fora", () => {
    expect(semestresComVagas("curitiba")).toEqual(["2024-2", "2023-2", "2023-1"]);
    expect(semestresComVagas("londrina")).toEqual([]);
  });

  it("os números de BSI batem com o relatório de 2024/2", async () => {
    const relatorios = await carregarVagasRestantes("curitiba");
    const r2024 = relatorios.find((r) => r.semestre === "2024-2")!;
    expect(r2024.fonte).toMatch(/^https:\/\/www\.utfpr\.edu\.br\/secretaria\/curitiba\//);
    expect(r2024.disciplinas.ICSB30.S71).toEqual([46, 46, 0]);
    expect(r2024.disciplinas.ICSA30.S01).toEqual([44, 44, 0]);
  });

  it("câmpus sem relatório devolve lista vazia", async () => {
    await expect(carregarVagasRestantes("londrina")).resolves.toEqual([]);
    await expect(carregarVagasRestantes(null)).resolves.toEqual([]);
  });
});
