// TASK-21: o Oásis Match mostra a grade inteira do colega junto da sua.
import "./comOfertas";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BSI, ofertaDoSemestre } from "../src/domain/dadosCurso";
import { codificarGradeParaShare, decodificarGradeDeShare } from "../src/domain/social/compartilhamento";
import { compararGrades } from "../src/domain/social/gradeComparada";
import type { SelecaoTurma } from "../src/ui/App";
import { GradeComparadaDoMatch } from "../src/ui/telas/GradeComparada";
import { nomeLegivel } from "../src/ui/textos";

const oferta = ofertaDoSemestre(BSI, "2026-2");
const comHorario = oferta.disciplinas.filter((d) => d.turmas.some((t) => t.horarios.length > 0));
const sel = (i: number): SelecaoTurma => {
  const d = comHorario[i];
  return { codDisciplina: d.codigo, codTurma: d.turmas.find((t) => t.horarios.length > 0)!.codigo };
};
const turmaDe = (s: SelecaoTurma) =>
  oferta.disciplinas.find((d) => d.codigo === s.codDisciplina)!.turmas.find((t) => t.codigo === s.codTurma)!;

// eu: matérias 0 e 1. colega: matérias 1 (mesma turma) e 2.
const minha = [sel(0), sel(1)];
const doColega = [sel(1), sel(2)];
/** Código como o colega copiaria hoje, no formato v1 já em circulação. */
const codigo = codificarGradeParaShare(null, doColega, "Ana");
const payload = decodificarGradeDeShare(codigo)!;

describe("grade do colega no Match", () => {
  it("o código de hoje já basta, sem mudar o formato", () => {
    expect(payload.v).toBe(1);
    expect(payload.selecao).toEqual(doColega.map((s) => ({ d: s.codDisciplina, t: s.codTurma })));
  });

  it("cada aula vai para a casa certa, com o dono certo", () => {
    const g = compararGrades(oferta, minha, payload);
    const donoEm = (s: SelecaoTurma) =>
      turmaDe(s).horarios.map((h) =>
        g.casas.get(`${h.dia}${h.turno}${h.aula}`)!.find((a) => a.item.disciplina.codigo === s.codDisciplina)!.dono,
      );
    expect(new Set(donoEm(sel(0)))).toEqual(new Set(["voce"]));
    expect(new Set(donoEm(sel(1)))).toEqual(new Set(["juntos"]));
    expect(new Set(donoEm(sel(2)))).toEqual(new Set(["amigo"]));
    // a matéria em comum aparece uma vez só por casa
    const h = turmaDe(sel(1)).horarios[0];
    expect(g.casas.get(`${h.dia}${h.turno}${h.aula}`)!.filter((a) => a.item.disciplina.codigo === sel(1).codDisciplina)).toHaveLength(1);
    expect(g.amigoForaDaOferta).toEqual([]);
    expect(g.totalAmigo).toBe(2);
  });

  it("sem grade própria, mostra só a do colega", () => {
    const g = compararGrades(oferta, [], payload);
    const donos = new Set([...g.casas.values()].flat().map((a) => a.dono));
    expect(donos).toEqual(new Set(["amigo"]));
  });

  it("turma fora da oferta aberta é avisada, não some", () => {
    const outro = decodificarGradeDeShare(
      codificarGradeParaShare(null, [...doColega, { codDisciplina: "ZZZ99", codTurma: "S99" }], "Ana"),
    )!;
    const g = compararGrades(oferta, minha, outro);
    expect(g.amigoForaDaOferta).toEqual([{ codDisciplina: "ZZZ99", codTurma: "S99" }]);
    const html = renderToStaticMarkup(createElement(GradeComparadaDoMatch, { grade: g, amigoNome: "Ana" }));
    expect(html).toContain("1 de 3 turmas de Ana não estão na oferta");
    expect(html).toContain("ZZZ99 S99");
  });

  it("a tabela traz código, dono e nome de cada aula", () => {
    const g = compararGrades(oferta, minha, payload);
    const html = renderToStaticMarkup(createElement(GradeComparadaDoMatch, { grade: g, amigoNome: "Ana" }));
    expect(html).toContain("Grade de Ana junto da sua");
    expect(html).toContain("Juntos, na mesma turma");
    for (const [s, dono] of [[sel(0), "Você"], [sel(1), "Juntos"], [sel(2), "Ana"]] as const) {
      expect(html).toContain(`${s.codDisciplina}</span> · ${dono}`);
      const nome = nomeLegivel(oferta.disciplinas.find((d) => d.codigo === s.codDisciplina)!.nome);
      expect(html).toContain(`>${nome.replace(/&/g, "&amp;")}</div>`);
    }
    expect(html).toContain('role="region"');
  });
});
