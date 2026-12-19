// Ajustes pedidos pelo dono no primeiro reporte real (TASK-94): a explicação da
// cópia aparece antes da escolha, e a confirmação do envio vem num aviso.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ContextoReporte } from "../src/domain/feedback/contexto";
import type { SavefileOasis } from "../src/domain/savefile";
import FormularioReporte from "../src/ui/feedback/FormularioReporte";
import { avisarReporteRecebido } from "../src/ui/toasts/avisos";
import type { ApiToasts } from "../src/ui/toasts/contexto";
import type { PedidoToast } from "../src/ui/toasts/pilha";

const contexto = {
  origem: "situacao", cursoId: "bsi-981", matriz: 981, materia: null, selecao: {}, versao: "teste",
} as unknown as ContextoReporte;

const desenhar = (gerarSavefile: (() => SavefileOasis) | null) =>
  renderToStaticMarkup(
    createElement(FormularioReporte, {
      contexto, gerarSavefile, identidade: null, onEnviado: () => {}, onFechar: () => {},
    }),
  );

describe("cópia do Oásis no reporte", () => {
  it("explica o que a cópia leva antes de a pessoa marcar, ligada à caixa", () => {
    const html = desenhar(() => ({}) as SavefileOasis);
    const caixa = /<input[^>]*type="checkbox"[^>]*>/.exec(html)![0];
    expect(caixa).not.toContain("checked");
    const id = /aria-describedby="([^"]+)"/.exec(caixa)?.[1];
    expect(id).toBeTruthy();
    expect(html.split(`id="${id}"`)[1]).toMatch(/^[^>]*>A cópia leva suas matérias e semestres\./);
  });

  it("não fala da cópia quando ela não pode ser gerada", () => {
    expect(desenhar(null)).not.toContain("A cópia leva");
  });
});

describe("confirmação do envio", () => {
  it("publica um aviso de sucesso que some sozinho", () => {
    const pedidos: PedidoToast[] = [];
    avisarReporteRecebido({ publicar: (p: PedidoToast) => pedidos.push(p) } as unknown as ApiToasts);
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toMatchObject({ tom: "ok", titulo: "Reporte recebido", descricao: "Obrigado por avisar." });
    expect(pedidos[0].duracaoMs).not.toBe(0);
  });

  it("não guarda mais uma tela de sucesso dentro do painel", () => {
    const form = readFileSync(new URL("../src/ui/feedback/FormularioReporte.tsx", import.meta.url), "utf8");
    expect(form).not.toContain('"enviado"');
  });
});
