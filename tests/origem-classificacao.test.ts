// TASK-98: toda etiqueta que sai de regra diz de onde veio.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  fonteDaOferta,
  origemOnline,
  origemSemHorario,
} from "../src/domain/motor/origemClassificacao";
import { EtiquetaOnline, EtiquetaSemHorario } from "../src/ui/componentes";

const PORTAL = "Turmas Abertas - Portal do Aluno";
const BACKUP = "Backup HTML do Grade na Hora (2025-2), atualizado em 04/08/2025";

describe("nome da fonte da oferta", () => {
  it("reconhece Turmas Abertas e o backup do Grade na Hora", () => {
    expect(fonteDaOferta(PORTAL).lugar).toBe("em Turmas Abertas");
    expect(fonteDaOferta(BACKUP).lugar).toBe("no Grade na Hora");
    expect(fonteDaOferta("Grade na Hora (backup) - atualizado 02/03/2026").lugar).toBe("no Grade na Hora");
  });

  it("não inventa fonte quando não reconhece", () => {
    expect(fonteDaOferta(undefined).lugar).toBe("na oferta");
    expect(fonteDaOferta("outra coisa").lugar).toBe("na oferta");
  });
});

describe("origem da classificação", () => {
  it("online diz que foi deduzido da sala D-PTO e cita a fonte", () => {
    expect(origemOnline(PORTAL)).toBe(
      "Deduzido pela sala, que consta como D-PTO em Turmas Abertas.",
    );
    expect(origemOnline(BACKUP)).toContain("D-PTO no Grade na Hora");
    expect(origemOnline()).toBe("Deduzido pela sala, que consta como D-PTO na oferta.");
  });

  it("assíncrona diz que consta na fonte", () => {
    expect(origemSemHorario("assincrona", PORTAL)).toBe(
      "Consta em Turmas Abertas como EaD, só com aulas assíncronas.",
    );
  });

  it("sem aula fixa diz que foi deduzido", () => {
    expect(origemSemHorario("sem-aula-fixa", PORTAL)).toMatch(/^Deduzido por ser TCC ou estágio/);
  });

  it("horário não informado diz que a fonte não traz o horário", () => {
    expect(origemSemHorario("nao-informado", PORTAL)).toBe(
      "Turmas Abertas não traz horário para esta turma.",
    );
    expect(origemSemHorario("nao-informado")).toBe("A oferta não traz horário para esta turma.");
  });
});

describe("etiqueta com origem", () => {
  it("é um botão, para abrir por toque e teclado, e traz a origem ao leitor de tela", () => {
    const online = renderToStaticMarkup(createElement(EtiquetaOnline, { fonte: PORTAL }));
    expect(online).toMatch(/^<button type="button"/);
    expect(online).toContain("Online");
    expect(online).toContain(origemOnline(PORTAL));

    const assincrona = renderToStaticMarkup(
      createElement(EtiquetaSemHorario, { tipo: "assincrona", fonte: PORTAL }),
    );
    expect(assincrona).toMatch(/^<button type="button"/);
    expect(assincrona).toContain("Não ocupa a grade");
    expect(assincrona).toContain(origemSemHorario("assincrona", PORTAL));
  });
});
