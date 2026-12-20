// Cartões que quebravam no celular (BUG-14). A conferência visual é no navegador, em 390px.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const ler = (c: string) => readFileSync(new URL(`../src/ui/${c}`, import.meta.url), "utf8");

it("no celular, os botões da turma ficam embaixo do texto", () => {
  expect(ler("telas/PossoCursar.tsx")).toContain("min-w-0 flex-1 basis-full cursor-pointer items-center gap-3 select-none sm:basis-0");
});

it("as opções de layout ficam uma por linha no celular", () => {
  const trecho = ler("telas/Configuracoes.tsx").split("Escolha como deseja visualizar")[1].split("Layout Oásis")[0];
  expect(trecho).toContain("grid-cols-1");
  expect(trecho).toContain("sm:grid-cols-2");
});

it("no Grade na Hora, o nome do professor tem a linha inteira no celular", () => {
  const fonte = ler("telas/LayoutGNH.tsx");
  expect(fonte).toContain("flex flex-wrap items-center gap-3 px-3.5 py-2.5 text-xs transition-colors cursor-pointer select-none sm:flex-nowrap");
  expect(fonte).toContain("ml-auto flex basis-full flex-wrap items-center gap-1.5 justify-end sm:basis-auto");
});
