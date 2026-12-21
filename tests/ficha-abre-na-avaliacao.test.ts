import { describe, expect, it } from "vitest";
import { comecaAvaliando } from "../src/ui/feedback/FichaMateria";

describe("comecaAvaliando", () => {
  it("abre no formulário quando pedido e há alvo", () => {
    expect(comecaAvaliando(false, true, true)).toBe(true);
  });
  it("não abre sem alvo", () => {
    expect(comecaAvaliando(false, true, false)).toBe(false);
    expect(comecaAvaliando(true, true, false)).toBe(false);
  });
  it("volta do login abre no formulário", () => {
    expect(comecaAvaliando(true, false, true)).toBe(true);
  });
  it("sem pedido nem login abre na ficha", () => {
    expect(comecaAvaliando(false, false, true)).toBe(false);
  });
});
