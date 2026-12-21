import "./comOfertas";
import { describe, expect, it } from "vitest";
import type { DadosCurso } from "../src/domain/dadosCurso";
import {
  BSI,
  BSI_806,
  ENG_COMP,
  ENG_COMP_962,
  ofertaDoSemestre,
} from "../src/domain/dadosCurso";
import { buscarOfertaParaPlanejamento, listarElegiveis } from "../src/domain/motor/elegiveis";
import {
  type FaseDaTurma,
  explicacaoInclusao,
  faseDoCodigo,
  resumoDeFase,
  soNaInclusao,
} from "../src/domain/motor/faseDaTurma";
import { itensDaSelecao, relatorioTexto } from "../src/domain/motor/grade";
import { criarMapaIdentidade } from "../src/domain/motor/identidade";
import type { DisciplinaMatriz, DisciplinaOfertada, Matriz } from "../src/domain/tipos";

/**
 * Regra do dono (20/12/2026). A fase depende só de o código estar escrito na
 * matriz, como disciplina ou na coluna Equivalentes. Equivalência da nossa
 * curadoria, convalidação e nome igual dizem como a matéria conta, e não quando
 * ela pode ser pedida.
 */
const SEM = "2026-2";
const oferta = (c: DadosCurso) => ofertaDoSemestre(c, SEM);

describe("fase pelo código", () => {
  const casos: [string, DadosCurso, FaseDaTurma][] = [
    ["IF69D", BSI_806, "matricula"],
    ["IF69D", ENG_COMP, "matricula"],
    ["IF69D", BSI, "inclusao"],
    ["IF69D", ENG_COMP_962, "inclusao"],
    ["ICSV30", BSI, "matricula"],
    ["ICSV30", ENG_COMP_962, "matricula"],
    ["EST70A", BSI, "matricula"],
    ["EST70B", BSI, "inclusao"],
    // TCC não tem aula nem vaga para sobrar, e fica sempre na matrícula
    ["CSX41", BSI, "matricula"],
    ["ICSX41", BSI, "matricula"],
    ["ICSX40", BSI, "matricula"],
    ["DIN83A", BSI, "inclusao"],
    ["MAT7C2", ENG_COMP_962, "matricula"],
    ["MAT7C2", ENG_COMP, "inclusao"],
    // código na matriz com turma fora da lista do curso também é matrícula
    ["QBI7CA", BSI, "matricula"],
  ];
  for (const [codigo, curso, fase] of casos) {
    it(`${codigo} na ${curso.matriz.matriz} é de ${fase}`, () => {
      expect(faseDoCodigo(curso.matriz, codigo)).toBe(fase);
    });
  }

  it("a matriz oficial vence quando o código também está na curadoria", () => {
    const m = {
      matriz: 1,
      disciplinas: [
        { codigo: "A", equivalentes: [{ codigo: "B", origem: "curadoria" }] },
        { codigo: "C", equivalentes: [{ codigo: "B" }] },
      ],
    } as unknown as Matriz;
    expect(faseDoCodigo(m, "B")).toBe("matricula");
  });

  it("nenhuma turma de TCC 2 da lista da 981 ganha a marca de inclusão", () => {
    const tcc2 = oferta(BSI).disciplinas.filter((d) => ["ICSX41", "CSX41"].includes(d.codigo));
    expect(tcc2.length).toBe(2);
    for (const disciplina of tcc2)
      for (const turma of disciplina.turmas) expect(soNaInclusao({ disciplina, turma }, BSI.matriz)).toBe(false);
  });

  it("a explicação cita o código e a matriz do aluno", () => {
    expect(explicacaoInclusao("IF69D", BSI.matriz)).toBe(
      "O código IF69D não está na matriz 981. A turma só pode ser pedida na inclusão, se sobrar vaga depois da matrícula.",
    );
  });
});

describe("fase não mexe no crédito", () => {
  it("IF69D segue contando como Processamento Digital de Imagens na 981", () => {
    const e = listarElegiveis(null, BSI.matriz, oferta(BSI)).find((x) => x.disciplina.codigo === "IF69D")!;
    const pdi = BSI.matriz.disciplinas.find((d) => d.codigo === "ICSV30")!;
    expect(e.categoria).toBe("2º estrato");
    expect(e.disciplina.horas.total).toBe(pdi.horas.total);
    expect(soNaInclusao({ disciplina: e.oferta!, turma: e.oferta!.turmas[0] }, BSI.matriz)).toBe(true);
  });

  it("todas as turmas de Cálculo 2 da lista da 962 são de matrícula", () => {
    const d = oferta(ENG_COMP_962).disciplinas.find((x) => x.codigo === "MAT7C2")!;
    expect(d.turmas.length).toBeGreaterThan(5);
    expect(d.turmas.some((t) => soNaInclusao({ disciplina: d, turma: t }, ENG_COMP_962.matriz))).toBe(false);
  });
});

describe("itens da grade", () => {
  const selecao = [
    { codDisciplina: "ICSB30", codTurma: oferta(BSI).disciplinas.find((d) => d.codigo === "ICSB30")!.turmas[0].codigo },
    { codDisciplina: "IF69D", codTurma: "S11" },
    { codDisciplina: "EST70B", codTurma: "S01" },
  ];

  it("grade salva sem a marca ganha a fase na leitura, com turma sem horário", () => {
    const itens = itensDaSelecao(oferta(BSI), selecao);
    expect(itens.map((i) => soNaInclusao(i, BSI.matriz))).toEqual([false, true, true]);
  });

  it("turma agrupada vale pelo código real dela", () => {
    const [item] = itensDaSelecao(oferta(BSI), [{ codDisciplina: "ICSV30", codTurma: "S11 (IF69D)" }]);
    expect(soNaInclusao(item, BSI.matriz)).toBe(true);
    expect(soNaInclusao(item, BSI_806.matriz)).toBe(false);
  });

  it("sem matriz nada é marcado", () => {
    const itens = itensDaSelecao(oferta(BSI), selecao);
    expect(itens.some((i) => soNaInclusao(i, null))).toBe(false);
    expect(resumoDeFase(itens, null).inclusao).toBe(0);
  });

  it("o resumo conta as duas fases e a carga que sobra sem a inclusão", () => {
    const itens = itensDaSelecao(oferta(BSI), selecao);
    const carga = BSI.matriz.disciplinas.find((d) => d.codigo === "ICSB30")!.horas.total;
    expect(resumoDeFase(itens, BSI.matriz)).toEqual({ matricula: 1, inclusao: 2, cargaSemInclusao: carga });
  });

  it("o texto copiado para a matrícula separa o que é só da inclusão", () => {
    const itens = itensDaSelecao(oferta(BSI), selecao);
    expect(relatorioTexto(itens, BSI.matriz)).toBe(
      `ICSB30 — ${selecao[0].codTurma}\n\nSó na inclusão\nIF69D — S11\nEST70B — S01`,
    );
    expect(relatorioTexto(itens)).not.toContain("inclusão");
  });
});

describe("linha da matéria com códigos das duas fases", () => {
  it("fica com o código de matrícula, mesmo que outro tenha o nome igual", () => {
    const d = {
      codigo: "NOVA",
      nome: "Redes",
      equivalentes: [{ codigo: "DECLARADA", cht: 60, grupo: null }],
    } as unknown as DisciplinaMatriz;
    const matriz = { matriz: 1, disciplinas: [d] } as unknown as Matriz;
    const of = (codigo: string, nome: string) =>
      [codigo, { codigo, nome, turmas: [{ codigo: "S1", horarios: [] }] } as unknown as DisciplinaOfertada] as const;
    const ofertadas = new Map([of("OUTRA", "Redes"), of("DECLARADA", "Redes 1")]);
    expect(buscarOfertaParaPlanejamento(d, ofertadas, criarMapaIdentidade(matriz))?.codigo).toBe("DECLARADA");
  });
});
