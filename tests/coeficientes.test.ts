// TASK-15: CR absoluto e normalizado com o mesmo peso, o valor do Portal e a dica
// de como cada um é calculado. Valores fictícios. A conferência com históricos
// reais foi feita fora do repositório, porque eles têm dados pessoais.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import matriz981Json from "../data/matriz-981.json";
import {
  EXPLICACAO_CR_ABSOLUTO,
  EXPLICACAO_CR_NORMALIZADO,
  formatarCoeficiente,
  ROTULO_CR_DA_MATRICULA,
} from "../src/domain/coeficientes";
import { parseHistorico } from "../src/domain/historico/parser";
import type { Matriz } from "../src/domain/tipos";
import { ProvedorFicha } from "../src/ui/feedback/abrirFicha";
import { TelaSituacao } from "../src/ui/telas/Situacao";

const matriz = matriz981Json as unknown as Matriz;

/** Cabeçalho de histórico fictício com os dois coeficientes como o Portal imprime. */
const perfilCom = (absoluto: string, normalizado: string) =>
  parseHistorico([
    "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
    "Curso: 236 - Sist De Informação Período: 5",
    "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
    `Coeficiente absoluto: ${absoluto}`,
    "Ingresso: 1/2024",
    `Coeficiente normalizado: ${normalizado}`,
  ]);

const situacao = (absoluto: string, normalizado: string) =>
  renderToStaticMarkup(
    createElement(ProvedorFicha, {
      abrir: () => undefined,
      children: createElement(TelaSituacao, { perfil: perfilCom(absoluto, normalizado), matriz }),
    }),
  );

describe("coeficientes de rendimento", () => {
  it("a tela mostra exatamente o texto do Portal, com vírgula e quatro casas", () => {
    for (const bruto of ["0,7583", "0,5653", "0,8600", "0,0000", "1,0000", "0,0005", "0,9999"]) {
      const p = perfilCom(bruto, bruto);
      expect(formatarCoeficiente(p.coefAbsoluto)).toBe(bruto);
      expect(formatarCoeficiente(p.coefNormalizado)).toBe(bruto);
    }
  });

  it("sem coeficiente no PDF, a célula fica vazia", () => {
    expect(formatarCoeficiente(null)).toBe("—");
    expect(formatarCoeficiente(undefined)).toBe("—");
  });

  it("os dois aparecem com o mesmo peso, sem amarelo no valor", () => {
    const html = situacao("0,7583", "0,5653");
    const valor = (v: string) => html.match(new RegExp(`<div class="([^"]*)">${v}</div>`))?.[1];
    expect(valor("0,7583")).toBeDefined();
    expect(valor("0,7583")).toBe(valor("0,5653"));
    expect(valor("0,7583")).not.toMatch(/utfpr/);
  });

  it("diz qual vale na matrícula e explica o cálculo dos dois", () => {
    const html = situacao("0,7583", "0,5653");
    expect(html).toContain(ROTULO_CR_DA_MATRICULA);
    // a dica fica no texto do botão para leitor de tela, além do balão
    expect(html).toContain(EXPLICACAO_CR_ABSOLUTO.replace(/&/g, "&amp;"));
    expect(html).toContain(EXPLICACAO_CR_NORMALIZADO.replace(/&/g, "&amp;"));
    expect(EXPLICACAO_CR_NORMALIZADO).toMatch(/ordena as vagas na matrícula/);
  });
});
