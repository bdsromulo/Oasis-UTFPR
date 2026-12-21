import "./comOfertas";
import { describe, expect, it } from "vitest";
import { BSI, ENG_COMP_962, ofertaDoSemestre } from "../src/domain/dadosCurso";
import { faseDoCodigo, soNaInclusao } from "../src/domain/motor/faseDaTurma";
import { itensDaSelecao } from "../src/domain/motor/grade";
import {
  CAMPI_COM_TURMAS,
  campusDoCurso,
  carregarTurmasDoCampus,
  selecaoDaTurma,
  semestreDaBase,
  type TurmasDoCampus,
} from "../src/domain/ofertas/turmasDoCampus";
import type { Matriz } from "../src/domain/tipos";

/**
 * Etapa 2 da fase da turma (TASK-78 e TASK-79). O aluno acha no câmpus uma turma
 * que não está na lista do curso dele. A fase continua saindo só do código.
 */
const SEM = "2026-2";

async function turmasDe(semestre = SEM): Promise<TurmasDoCampus> {
  return carregarTurmasDoCampus("curitiba", semestre);
}

function achar(dados: TurmasDoCampus, codigo: string, turma?: string) {
  const disciplina = dados.disciplinas.find((d) => d.codigo === codigo)!;
  return { disciplina, turma: turma ? disciplina.turmas.find((t) => t.codigo === turma)! : disciplina.turmas[0] };
}

describe("base de turmas do câmpus", () => {
  it("Curitiba tem os quatro semestres coletados, do mais novo para o mais antigo", () => {
    const curitiba = CAMPI_COM_TURMAS.find((c) => c.id === "curitiba")!;
    expect(curitiba.nome).toBe("Curitiba");
    expect(curitiba.semestres).toEqual(["2026-2", "2026-1", "2025-2", "2025-1"]);
  });

  it("o câmpus do curso sai do nome que a matriz guarda", () => {
    expect(campusDoCurso("Curitiba")).toBe("curitiba");
    expect(campusDoCurso("Cornélio Procópio")).toBe("cornelio-procopio");
    expect(campusDoCurso("Atlântida")).toBeNull();
  });

  it("semestre projetado usa o mais novo de mesma paridade", () => {
    expect(semestreDaBase("curitiba", "2026-2")).toBe("2026-2");
    expect(semestreDaBase("curitiba", "2027-1")).toBe("2026-1");
    expect(semestreDaBase("curitiba", "2027-2")).toBe("2026-2");
    expect(semestreDaBase("apucarana", "2027-1")).toBe("2026-1");
    expect(semestreDaBase("atlantida", "2026-2")).toBeNull();
  });

  it("os 13 câmpus coletados da Tier 3 têm turmas para o modal", () => {
    expect(CAMPI_COM_TURMAS).toHaveLength(13);
    for (const c of CAMPI_COM_TURMAS) expect(c.semestres).toEqual(["2026-2", "2026-1", "2025-2", "2025-1"]);
  });

  it("a turma vem uma vez, com os cursos em que aparece", async () => {
    const dados = await turmasDe();
    const { turma } = achar(dados, "IF69D", "S11");
    expect(turma.relacoes).toContain("236");
    expect(dados.cursos["236"]).toMatch(/Sist De Informa/);
  });
});

describe("turma escolhida no modal", () => {
  it("IF69D S11 está na lista da BSI e entra como seleção comum, ainda de inclusão para a 981", async () => {
    const dados = await turmasDe();
    const oferta = ofertaDoSemestre(BSI, SEM);
    const { disciplina, turma } = achar(dados, "IF69D", "S11");
    const selecao = selecaoDaTurma(oferta, dados, disciplina, turma, "Curitiba");
    expect(selecao).toEqual({ codDisciplina: "IF69D", codTurma: "S11" });
    const [item] = itensDaSelecao(oferta, [selecao]);
    expect(soNaInclusao(item, BSI.matriz)).toBe(true);
  });

  it("MAT7C1 S41 fica fora da lista da Computação, viaja com os dados e é de matrícula na 962", async () => {
    const dados = await turmasDe();
    const oferta = ofertaDoSemestre(ENG_COMP_962, SEM);
    const { disciplina, turma } = achar(dados, "MAT7C1", "S41");
    expect(oferta.disciplinas.find((d) => d.codigo === "MAT7C1")?.turmas.some((t) => t.codigo === "S41")).toBeFalsy();
    const selecao = selecaoDaTurma(oferta, dados, disciplina, turma, "Curitiba");
    expect(selecao.externa?.campus).toBe("Curitiba");
    expect(selecao.externa?.semestre).toBe(SEM);
    expect(selecao.externa?.relacoes.length).toBeGreaterThan(0);
    const [item] = itensDaSelecao(oferta, [selecao]);
    expect(item.disciplina.codigo).toBe("MAT7C1");
    expect(item.turma.codigo).toBe("S41");
    expect(item.turma.horarios.length).toBeGreaterThan(0);
    expect(soNaInclusao(item, ENG_COMP_962.matriz)).toBe(false);
  });

  it("turma de código fora da matriz é de inclusão", async () => {
    const dados = await turmasDe();
    const oferta = ofertaDoSemestre(BSI, SEM);
    const { disciplina, turma } = achar(dados, "ARQ71A");
    const [item] = itensDaSelecao(oferta, [selecaoDaTurma(oferta, dados, disciplina, turma, "Curitiba")]);
    expect(soNaInclusao(item, BSI.matriz)).toBe(true);
  });

  it("a seleção externa volta igual depois de salva no navegador", async () => {
    const dados = await turmasDe();
    const oferta = ofertaDoSemestre(ENG_COMP_962, SEM);
    const { disciplina, turma } = achar(dados, "MAT7C1", "S41");
    const salva = JSON.parse(JSON.stringify([selecaoDaTurma(oferta, dados, disciplina, turma, "Curitiba")]));
    const antes = itensDaSelecao(oferta, [selecaoDaTurma(oferta, dados, disciplina, turma, "Curitiba")]);
    const depois = itensDaSelecao(oferta, salva);
    expect(depois.map((i) => [i.disciplina, i.turma])).toEqual(antes.map((i) => [i.disciplina, i.turma]));
  });

  it("a seleção externa continua na grade quando a oferta do curso muda de semestre", async () => {
    const dados = await turmasDe();
    const { disciplina, turma } = achar(dados, "MAT7C1", "S41");
    const selecao = selecaoDaTurma(ofertaDoSemestre(ENG_COMP_962, SEM), dados, disciplina, turma, "Curitiba");
    expect(itensDaSelecao(ofertaDoSemestre(ENG_COMP_962, "2026-1"), [selecao])).toHaveLength(1);
  });
});

describe("curso sem matriz", () => {
  it("matriz vazia não marca turma nenhuma como de inclusão", () => {
    const vazia = { matriz: 0, disciplinas: [] } as unknown as Matriz;
    expect(faseDoCodigo(vazia, "IF69D")).toBe("matricula");
  });
});
