import { describe, expect, it } from "vitest";
import { BSI, ofertaDoSemestre } from "../src/domain/dadosCurso";
import { rotuloDoConjunto } from "../src/domain/cursos";
import { docentesDaTurma } from "../src/domain/reviews/professores";
import { rotuloSlotComSede } from "../src/domain/motor/grade";
import {
  montarContextoReporte,
  resumoDaMateria,
  turmasDaMateria,
} from "../src/domain/feedback/contexto";

const SEM = "2026-2";

describe("resumoDaMateria", () => {
  it("monta o resumo de uma matéria da matriz", () => {
    const d = BSI.matriz.disciplinas.find((x) => x.codigo === "ICSE40")!;
    const r = resumoDaMateria(BSI, "ICSE40", SEM)!;
    expect(r.naMatriz).toBe(true);
    expect(r.nome).toBe(d.nome);
    expect(r.periodo).toBe(3);
    expect(r.categoria).toBe(rotuloDoConjunto(BSI.matriz, d.conjunto));
    expect(r.cargaHoraria).toBe(d.horas.total);
    expect(r.prerequisitos).toEqual(d.prerequisitos);
    expect(r.equivalentes).toEqual(d.equivalentes.map((e) => e.codigo));
  });

  it("usa o nome da oferta para código fora da matriz", () => {
    // EST70B só aparece na oferta de 2026-2 da BSI 981.
    expect(BSI.matriz.disciplinas.some((x) => x.codigo === "EST70B")).toBe(false);
    const nomeOferta = ofertaDoSemestre(BSI, SEM).disciplinas.find((x) => x.codigo === "EST70B")!.nome;
    expect(resumoDaMateria(BSI, "EST70B", SEM)).toEqual({
      codigo: "EST70B",
      nome: nomeOferta,
      naMatriz: false,
      categoria: null,
      periodo: null,
      cargaHoraria: null,
      prerequisitos: [],
      equivalentes: [],
    });
  });

  it("devolve null para código que não existe em lugar nenhum", () => {
    expect(resumoDaMateria(BSI, "ZZZ999", SEM)).toBeNull();
  });
});

describe("turmasDaMateria", () => {
  it("devolve uma entrada por turma ofertada", () => {
    const of = ofertaDoSemestre(BSI, SEM).disciplinas.find((x) => x.codigo === "EST70A")!;
    const turmas = turmasDaMateria(BSI, "EST70A", SEM);
    expect(turmas).toHaveLength(of.turmas.length);
    of.turmas.forEach((t, i) => {
      expect(turmas[i].turma).toBe(t.codigo);
      expect(turmas[i].docentes).toEqual(docentesDaTurma(t));
      expect(turmas[i].horarios).toEqual(t.horarios.map(rotuloSlotComSede));
    });
  });

  it("devolve lista vazia sem oferta", () => {
    expect(turmasDaMateria(BSI, "ZZZ999", SEM)).toEqual([]);
  });
});

describe("montarContextoReporte", () => {
  const agora = new Date("2026-12-17T10:00:00Z");

  it("sem código deixa a matéria nula e copia a seleção", () => {
    const selecao = { turma: "S11" };
    const c = montarContextoReporte({ origem: "grade", curso: BSI, semestre: SEM, selecao, versao: "1.2.3", agora });
    expect(c.materia).toBeNull();
    expect(c.selecao).toEqual(selecao);
    expect(c.selecao).not.toBe(selecao);
    expect(c.origem).toBe("grade");
    expect(c.cursoId).toBe(BSI.id);
    expect(c.matriz).toBe(BSI.matriz.matriz);
    expect(c.versao).toBe("1.2.3");
    expect(c.geradoEm).toBe("2026-12-17T10:00:00.000Z");
  });

  it("com curso nulo deixa cursoId e matriz nulos", () => {
    const c = montarContextoReporte({ origem: "outra", curso: null, semestre: null, versao: "v", agora });
    expect(c.cursoId).toBeNull();
    expect(c.matriz).toBeNull();
    expect(c.materia).toBeNull();
    expect(c.selecao).toEqual({});
  });

  it("com código preenche a matéria", () => {
    const c = montarContextoReporte({ origem: "catalogo", curso: BSI, semestre: SEM, codigo: "ICSE40", versao: "v", agora });
    expect(c.materia?.codigo).toBe("ICSE40");
  });
});
