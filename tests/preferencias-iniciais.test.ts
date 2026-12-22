// BUG-15: com a matriz sob demanda (TASK-102), o React descarta a primeira montagem do
// App enquanto a matriz não chega e inicia o estado de novo. A leitura das preferências
// gravava a marca da virada nessa primeira passada, e a segunda deixava o aluno em 2026.2.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SEMESTRE_CORRENTE, SEMESTRE_PLANEJAMENTO } from "../src/domain/semestres";
import { CHAVE_PREFS, CHAVE_VIRADA, cursoSalvoExiste, lerPreferencias, salvarPreferencias } from "../src/ui/preferenciasIniciais";

function memoria(inicial: Record<string, string> = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    dados,
    getItem: (c: string) => dados.get(c) ?? null,
    setItem: (c: string, v: string) => void dados.set(c, v),
  };
}
const salvas = (semestreAtivo?: string) =>
  JSON.stringify({ tema: "claro", layout: "oasis", curso: "bsi-981", semestreAtivo });

describe("semestre de abertura", () => {
  it("quem chega pela primeira vez abre no semestre de planejamento", () => {
    expect(lerPreferencias(memoria()).semestreAtivo).toBe(SEMESTRE_PLANEJAMENTO);
  });

  it("quem ficou no semestre anterior vai para o planejamento, mesmo se a montagem for refeita", () => {
    const m = memoria({ [CHAVE_PREFS]: salvas(SEMESTRE_CORRENTE) });
    lerPreferencias(m); // montagem descartada enquanto a matriz baixa
    expect(lerPreferencias(m).semestreAtivo).toBe(SEMESTRE_PLANEJAMENTO);
  });

  it("preferência antiga sem semestre abre no planejamento e mantém o resto", () => {
    const p = lerPreferencias(memoria({ [CHAVE_PREFS]: salvas() }));
    expect(p).toMatchObject({ semestreAtivo: SEMESTRE_PLANEJAMENTO, tema: "claro", curso: "bsi-981" });
  });

  it("quem escolhe o semestre corrente depois da virada continua nele", () => {
    const m = memoria();
    salvarPreferencias(m, { ...lerPreferencias(m), semestreAtivo: SEMESTRE_CORRENTE });
    expect(m.dados.get(CHAVE_VIRADA)).toBe("true");
    expect(lerPreferencias(m).semestreAtivo).toBe(SEMESTRE_CORRENTE);
  });

  it("semestre mais antigo, escolhido de propósito, não muda", () => {
    expect(lerPreferencias(memoria({ [CHAVE_PREFS]: salvas("2025-2") })).semestreAtivo).toBe("2025-2");
  });

  it("preferência ilegível cai no padrão", () => {
    expect(lerPreferencias(memoria({ [CHAVE_PREFS]: "{" })).semestreAtivo).toBe(SEMESTRE_PLANEJAMENTO);
  });

  it("nenhum estado inicial do App grava no navegador", () => {
    const app = readFileSync("src/ui/App.tsx", "utf8");
    const iniciais = app.match(/useState(?:<[^(]*>)?\(\(\) => \{[\s\S]*?\n {2}\}\);/g) ?? [];
    expect(iniciais.filter((t) => /\.(setItem|removeItem)\(/.test(t))).toEqual([]);
  });
});

describe("curso salvo que saiu do catálogo", () => {
  const com = (curso?: string) => cursoSalvoExiste({ tema: "sistema", layout: "oasis", curso });

  it("pede a escolha de novo, em vez de abrir outro curso no lugar", () => {
    expect(com("curitiba-34")).toBe(false);
  });

  it("mantém quem está num curso que existe ou nunca escolheu", () => {
    expect(com("curitiba-39")).toBe(true);
    expect(com("bsi-981")).toBe(true);
    expect(com()).toBe(true);
  });
});
