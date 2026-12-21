import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import matrizJson from "../data/matriz-981.json";
import { parseHistorico } from "../src/domain/historico/parser";
import { perfilComPresuncao } from "../src/domain/motor/presuncao";
import { SEMESTRE_CORRENTE } from "../src/domain/semestres";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";
import { PainelAprovacaoPresumida } from "../src/ui/telas/PainelAprovacaoPresumida";

/** Quadro de matérias pendentes: só o que ainda falta sair no histórico. */

const matriz = matrizJson as unknown as Matriz;
const [ano, sem] = SEMESTRE_CORRENTE.split("-");

const cabecalho = [
  "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
  "Curso: 236 - Sist De Informação Período: 5",
  "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
  `Disciplinas Matriculadas - ${ano}/${sem}`,
  "Código Disciplina Turma Situação",
];

const perfilDe = (linhas: string[]): PerfilAluno => parseHistorico([...cabecalho, ...linhas]);

const perfilSoAprovadas = perfilDe([
  "GEE7E1 Fundamentos De Empreendedorismo S73 Aprovado Por Nota/Frequência",
]);
const perfilMisto = perfilDe([
  "GEE7E1 Fundamentos De Empreendedorismo S73 Aprovado Por Nota/Frequência",
  "ICSO30 Sistemas Operacionais S73 Cursando",
  "ICSE30 Engenharia De Software S73 Reprovado Por Nota",
]);
const perfilTrocaDeTurma = perfilDe([
  "ICSO30 Sistemas Operacionais S71 Cancelado",
  "ICSO30 Sistemas Operacionais S73 Cursando",
]);

const quadro = (p: PerfilAluno, presumidas: string[], compacto = false) =>
  renderToStaticMarkup(
    createElement(PainelAprovacaoPresumida, {
      perfil: p,
      matriz,
      presumidas,
      onMudar: () => undefined,
      compacto,
    }),
  );

describe("quadro de matérias pendentes", () => {
  it("sem pendente, o quadro não aparece", () => {
    expect(quadro(perfilSoAprovadas, [])).toBe("");
  });

  it("mostra só as pendentes e recolhe as aprovadas", () => {
    const html = quadro(perfilMisto, ["ICSO30"]);
    expect(html).toContain("Matérias pendentes");
    expect(html).toContain("1 de 3 pendentes");
    expect(html).toContain("Ver as 1 já aprovadas no histórico");
    expect(html).toContain("Reprovada");
    expect(html).not.toContain("Matérias em curso");
  });

  it("a aprovada fica dentro do bloco recolhido", () => {
    const html = quadro(perfilMisto, ["ICSO30"]);
    const recolhido = html.match(/<details[^>]*>(?:(?!<\/details>).)*<\/details>/)![0];
    expect(recolhido).toContain("GEE7E1");
    expect(recolhido).not.toContain("ICSO30");
  });

  it("troca de turma não conta duas vezes", () => {
    expect(quadro(perfilTrocaDeTurma, [])).toContain("1 de 1 pendentes");
  });

  it("o contador é o mesmo com nenhuma ou com todas marcadas", () => {
    for (const compacto of [false, true]) {
      expect(quadro(perfilMisto, [], compacto)).toContain("1 de 3 pendentes");
      expect(quadro(perfilMisto, ["ICSO30"], compacto)).toContain("1 de 3 pendentes");
    }
  });

  it("na versão compacta, a mesma regra", () => {
    expect(quadro(perfilSoAprovadas, [], true)).toBe("");
    expect(quadro(perfilMisto, ["ICSO30"], true)).toContain("1 de 3 pendentes");
  });

  it("o contador fica neutro mesmo com tudo marcado", () => {
    // "N de M pendentes" conta o que falta, e verde sugeriria tudo resolvido
    for (const compacto of [false, true]) {
      const html = quadro(perfilMisto, ["ICSO30"], compacto);
      expect(html).not.toMatch(/emerald[^"]*"[^>]*>\s*1 de 3 pendentes/);
      // a moldura do quadro não é verde, só as linhas marcadas
      expect(html).not.toMatch(/^<(details|div)[^>]*emerald/);
    }
    expect(quadro(perfilMisto, ["ICSO30"])).toMatch(/bg-zinc-100[^"]*"[^>]*>1 de 3 pendentes/);
  });

  it("o resumo das aprovadas tem alvo de toque de 44px", () => {
    const html = quadro(perfilMisto, []);
    expect(html).toMatch(/<summary[^>]*min-h-11[^>]*>Ver as 1 já aprovadas no histórico/);
  });

  it("lista guardada antiga com matéria hoje reprovada não conta como aprovada", () => {
    // a lista de presumidas foi gravada quando ICSE30 ainda estava em curso
    const presumido = perfilComPresuncao(perfilMisto, ["ICSO30", "ICSE30"], matriz)!;
    expect(presumido.aprovadas.has("ICSE30")).toBe(false);
    expect(presumido.cursadas.some((c) => c.codigo === "ICSE30" && c.presumida)).toBe(false);
    expect(presumido.aprovadas.has("ICSO30")).toBe(true);
  });
});
