import { beforeAll, describe, expect, it } from "vitest";
import { CURSOS, carregarTodasMatrizes, carregarTodasOfertas, DESIGN_GRAFICO } from "../src/domain/dadosCurso";
import { criarAlvoAvaliacao } from "../src/domain/reviews/alvos";
import type { DisciplinaCursada } from "../src/domain/tipos";

beforeAll(async () => {
  await Promise.all([carregarTodasMatrizes(), carregarTodasOfertas()]);
});

// O Portal imprime o nome da matéria e o do docente no mesmo parágrafo, e o fim de um
// nome longo cai na frente do outro. Os docentes daqui são fictícios.
function docentes(codigo: string, professores: string[]): string[] | undefined {
  const cursada: DisciplinaCursada = {
    codigo,
    nome: "",
    cht: 45,
    media: 8,
    frequencia: 100,
    ano: 2025,
    semestre: 1,
    situacao: "aprovado",
    origem: "obrigatoria",
    professores,
  };
  return criarAlvoAvaliacao(cursada, DESIGN_GRAFICO.matriz, CURSOS)?.professoresHistorico;
}

describe("docente lido do histórico", () => {
  it("perde o fim do nome da matéria que veio na frente", () => {
    expect(docentes("DIN81A", ["Design Gráfico Maria Da Silva"])).toEqual(["Maria Da Silva"]);
    expect(docentes("DIN81D", ["GEOMÉTRICO Maria Da Silva", "Ana Souza"])).toEqual(["Maria Da Silva", "Ana Souza"]);
  });

  it("troca o I maiúsculo no meio da palavra, erro da leitura por contorno", () => {
    expect(docentes("DIN81A", ["Maria Da Silva FiIho"])).toEqual(["Maria Da Silva Filho"]);
  });

  it("não mexe em nome inteiro nem deixa o docente sem sobrenome", () => {
    expect(docentes("DIN81A", ["Maria Da Silva"])).toEqual(["Maria Da Silva"]);
    expect(docentes("DIN81A", ["Gráfico Silva"])).toEqual(["Gráfico Silva"]);
  });
});
