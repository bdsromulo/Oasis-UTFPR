import "./comOfertas";
import { describe, expect, it } from "vitest";
import { BSI, ENG_COMP, ofertaDoSemestre } from "../src/domain/dadosCurso";
import { rotuloDoConjunto } from "../src/domain/cursos";
import { docentesDaTurma } from "../src/domain/reviews/professores";
import { criarMapaIdentidade } from "../src/domain/motor/identidade";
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

  it("usa o nome da oferta para código fora da matriz e sem equivalente", () => {
    // MAT7FZ só aparece na oferta de 2026-2 da Eng. Comp. 844, sem equivalência declarada.
    const mapa = criarMapaIdentidade(ENG_COMP.matriz);
    expect(ENG_COMP.matriz.disciplinas.some((x) => x.codigo === "MAT7FZ")).toBe(false);
    expect(mapa.resolver("MAT7FZ")).toBe("MAT7FZ");
    const nomeOferta = ofertaDoSemestre(ENG_COMP, SEM).disciplinas.find((x) => x.codigo === "MAT7FZ")!.nome;
    expect(resumoDaMateria(ENG_COMP, "MAT7FZ", SEM)).toEqual({
      codigo: "MAT7FZ",
      nome: nomeOferta,
      naMatriz: false,
      categoria: null,
      periodo: null,
      cargaHoraria: null,
      prerequisitos: [],
      equivalentes: [],
    });
  });

  it("código de oferta equivalente de uma matéria da matriz vira o canônico", () => {
    // EST70B é equivalente de EST70C na matriz 981.
    const r = resumoDaMateria(BSI, "EST70B", SEM)!;
    expect(r.naMatriz).toBe(true);
    expect(r.codigo).toBe("EST70C");
  });

  it("devolve null para código que não existe em lugar nenhum", () => {
    expect(resumoDaMateria(BSI, "ZZZ999", SEM)).toBeNull();
  });
});

describe("turmasDaMateria", () => {
  it("devolve uma entrada por turma ofertada", () => {
    // ICSG20 não tem equivalentes, então vale só o código exato.
    const of = ofertaDoSemestre(BSI, SEM).disciplinas.find((x) => x.codigo === "ICSG20")!;
    const turmas = turmasDaMateria(BSI, "ICSG20", SEM);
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

// Caso real da Eng. Comp. 844. A matriz tem CSD20 e a oferta de 2026-2 abre a turma como ICSD20.
describe("ficha com código equivalente (Eng. Comp. 844)", () => {
  const canonico = "CSD20";
  const equivalente = "ICSD20";

  it("os dados reais têm o par esperado", () => {
    const d = ENG_COMP.matriz.disciplinas.find((x) => x.codigo === canonico)!;
    expect(d.equivalentes.map((e) => e.codigo)).toContain(equivalente);
    const cods = ofertaDoSemestre(ENG_COMP, SEM).disciplinas.map((x) => x.codigo);
    expect(cods).toContain(equivalente);
    expect(cods).not.toContain(canonico);
  });

  it("abrir pelo código da matriz mostra as turmas do equivalente com codigoOferta", () => {
    const of = ofertaDoSemestre(ENG_COMP, SEM).disciplinas.find((x) => x.codigo === equivalente)!;
    const turmas = turmasDaMateria(ENG_COMP, canonico, SEM);
    expect(turmas).toHaveLength(of.turmas.length);
    expect(turmas.length).toBeGreaterThan(0);
    for (const t of turmas) expect(t.codigoOferta).toBe(equivalente);
  });

  it("abrir pelo código da oferta resolve para o canônico na matriz", () => {
    const r = resumoDaMateria(ENG_COMP, equivalente, SEM)!;
    expect(r.naMatriz).toBe(true);
    expect(r.codigo).toBe(canonico);
    expect(r.periodo).not.toBeNull();
  });

  it("abrir pelo código da oferta também devolve as turmas, com codigoOferta", () => {
    const turmas = turmasDaMateria(ENG_COMP, equivalente, SEM);
    expect(turmas.length).toBeGreaterThan(0);
    for (const t of turmas) expect(t.codigoOferta).toBe(equivalente);
  });

  it("sem equivalente ofertado, codigoOferta fica ausente", () => {
    const turmas = turmasDaMateria(BSI, "ICSG20", SEM);
    expect(turmas.length).toBeGreaterThan(0);
    for (const t of turmas) expect(t.codigoOferta).toBeUndefined();
  });

  it("junta as turmas do próprio código e dos equivalentes sem duplicar", () => {
    // EST70C (4 turmas), EST70A (10) e EST70B (2) são a mesma exigência na 981.
    const a = turmasDaMateria(BSI, "EST70C", SEM);
    const b = turmasDaMateria(BSI, "EST70B", SEM);
    expect(a).toHaveLength(16);
    expect(b).toEqual(a);
    expect(a.filter((t) => t.codigoOferta === undefined)).toHaveLength(4);
    expect(a.filter((t) => t.codigoOferta === "EST70A")).toHaveLength(10);
    expect(a.filter((t) => t.codigoOferta === "EST70B")).toHaveLength(2);
  });
});
