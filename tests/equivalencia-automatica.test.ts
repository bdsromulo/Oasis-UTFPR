// Equivalência que vale sozinha: a coordenação credita a matéria na da matriz sem
// pedido do aluno, e o histórico demora a mostrar. Caso de origem: IF69D como
// ICSV30 (Processamento Digital de Imagens), dono, 22/12/2026.
import { describe, expect, it } from "vitest";
import { perfilComEquivalenciasAutomaticas } from "../src/domain/motor/equivalenciaAutomatica";
import { faseDoCodigo } from "../src/domain/motor/faseDaTurma";
import { criarMapaIdentidade } from "../src/domain/motor/identidade";
import type { DisciplinaCursada, PerfilAluno } from "../src/domain/tipos";
import { bsi, eng962, perfilBsi } from "./perfilDeAjuste";

const if69d = perfilBsi().cursadas[0];
const doConjunto = (p: PerfilAluno, conjunto: string) => p.resumoConjuntos.find((r) => r.conjunto === conjunto);

describe("IF69D aprovada como eletiva, sem a ICSV30 no histórico", () => {
  const antes = perfilBsi();
  const depois = perfilComEquivalenciasAutomaticas(antes, bsi)!;

  it("conta as 60h no 2º estrato", () => {
    expect(doConjunto(depois, "1159")).toMatchObject({ chCursadaAprovada: 180, chFaltante: 180 });
    expect(depois.resumoGeral!.optativas).toMatchObject({ aprovada: 60, faltante: 780 });
  });

  it("tira as 60h das eletivas", () => {
    expect(depois.eletivas).toMatchObject({ chCursadaAprovada: 0, chFaltante: 105, chValidada: 0 });
    expect(depois.resumoGeral!.eletivas).toMatchObject({ aprovada: 0, faltante: 105 });
  });

  it("a linha passa a ser a ICSV30, com o código cursado guardado", () => {
    expect(depois.cursadas).toEqual([
      expect.objectContaining({ codigo: "ICSV30", codigoOriginal: "IF69D", origem: "optativa", cht: 60 }),
    ]);
    expect(depois.aprovadas.has("ICSV30")).toBe(true);
    expect(depois.aprovadas.has("IF69D")).toBe(true);
  });

  it("não altera o perfil lido do PDF", () => {
    expect(antes).toEqual(perfilBsi());
  });

  it("aplicar de novo não soma outra vez", () => {
    expect(perfilComEquivalenciasAutomaticas(depois, bsi)).toBe(depois);
  });
});

describe("quando não há o que mudar", () => {
  const mesmo = (perfil: PerfilAluno) => expect(perfilComEquivalenciasAutomaticas(perfil, bsi)).toBe(perfil);
  const consignada: DisciplinaCursada = { ...if69d, codigo: "ICSV30", situacao: "consignado", origem: "optativa" };

  it("o histórico já traz a ICSV30", () => {
    mesmo(perfilBsi({ cursadas: [consignada, if69d], aprovadas: new Set(["ICSV30", "IF69D"]) }));
  });

  it("a IF69D foi reprovada", () => {
    mesmo(perfilBsi({ cursadas: [{ ...if69d, situacao: "reprovado" }], aprovadas: new Set() }));
  });

  it("o aluno não cursou a IF69D", () => {
    mesmo(perfilBsi({ cursadas: [], aprovadas: new Set() }));
  });

  it("sem histórico", () => {
    expect(perfilComEquivalenciasAutomaticas(null, bsi)).toBeNull();
  });
});

describe("Engenharia de Computação 962", () => {
  it("conta na trilha de Processamento Gráfico", () => {
    const perfil = perfilBsi({ matriz: 962, resumoConjuntos: [] });
    const depois = perfilComEquivalenciasAutomaticas(perfil, eng962)!;
    expect(doConjunto(depois, "1090")).toMatchObject({ chCursadaAprovada: 60 });
    expect(depois.cursadas[0]).toMatchObject({ codigo: "ICSV30", codigoOriginal: "IF69D" });
  });
});

describe("a turma IF69D", () => {
  it.each([
    [981, bsi],
    [962, eng962],
  ])("na matriz %i cumpre a ICSV30 e só entra na inclusão", (_, matriz) => {
    expect(criarMapaIdentidade(matriz).resolver("IF69D")).toBe("ICSV30");
    expect(faseDoCodigo(matriz, "IF69D")).toBe("inclusao");
  });
});
