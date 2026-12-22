// Bloco verde que confirma o envio de curso (TASK-106).
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConfirmacaoDeEnvio } from "../src/ui/feedback/ConfirmacaoDeEnvio";

describe("confirmação de envio", () => {
  it("avisa o leitor de tela e mostra o bloco verde com o texto e a ação", () => {
    const tela = renderToStaticMarkup(
      createElement(ConfirmacaoDeEnvio, { titulo: "Recebemos a matriz.", acao: createElement("button", null, "Enviar outro arquivo") }, "Sem prazo."),
    );
    expect(tela).toMatch(/^<div[^>]*role="status"[^>]*bg-emerald-700/);
    for (const parte of ["Recebemos a matriz.", "Sem prazo.", "Enviar outro arquivo", "confirmacao-volta", "confirmacao-check"]) {
      expect(tela).toContain(parte);
    }
  });

  it("com menos movimento, o círculo fica parado e o check só muda de opacidade", () => {
    const css = readFileSync("src/index.css", "utf8").replace(/\s+/g, " ");
    const reduzido = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduzido).toContain(".confirmacao-volta { animation: none !important; }");
    expect(reduzido).toMatch(/\.confirmacao-check \{ animation: confirmacao-surge /);
    expect(css).toContain("@keyframes confirmacao-surge { from { opacity: 0; } to { opacity: 1; } }");
  });
});
