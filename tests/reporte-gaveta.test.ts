import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BotaoIconeComDica } from "../src/ui/componentes";

// Gaveta do reporte geral no computador (pedido do dono em 21/12/2026). Ela é
// mais larga que a da ficha, não fecha com clique no fundo escuro e tem o X em
// vermelho. A ficha da matéria, que é consulta, continua como estava.

function fonte(caminho: string) {
  return readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
}

const ficha = fonte("src/ui/feedback/abrirFicha.tsx");
const reporte = fonte("src/ui/feedback/abrirReporte.tsx");

/** Trecho do componente, da declaração até a próxima função exportada. */
function trecho(codigo: string, inicio: string) {
  const i = codigo.indexOf(inicio);
  expect(i).toBeGreaterThan(-1);
  const fim = codigo.indexOf("\nexport ", i + inicio.length);
  return codigo.slice(i, fim === -1 ? undefined : fim);
}

describe("gaveta do reporte geral", () => {
  it("abre mais larga e sem fechar pelo clique fora", () => {
    expect(reporte).toContain('<PainelFicha rotulo="Reportar ou sugerir" largo fechaComCliqueFora={false}');
  });

  it("o painel só fecha pelo fundo quando a opção está ligada, e ela vem ligada por padrão", () => {
    const painel = trecho(ficha, "export function PainelFicha(");
    expect(painel).toContain("props.fechaComCliqueFora ?? true");
    expect(painel).toContain("if (fechaComCliqueFora && e.target === e.currentTarget) props.onFechar();");
    expect(painel).toContain('props.largo ? "lg:w-[36rem]" : "lg:w-[26rem]"');
  });

  it("a ficha da matéria continua estreita e fechando pelo clique fora", () => {
    const fichaSobDemanda = trecho(ficha, "export function FichaSobDemanda(");
    const abertura = fichaSobDemanda.slice(fichaSobDemanda.indexOf("<PainelFicha"));
    const tag = abertura.slice(0, abertura.indexOf(">"));
    expect(tag).not.toContain("largo");
    expect(tag).not.toContain("fechaComCliqueFora");
  });

  it("no celular a folha segue ocupando a largura inteira", () => {
    const painel = trecho(ficha, "export function PainelFicha(");
    expect(painel).toContain("w-full flex-col");
  });
});

describe("X do formulário de reporte", () => {
  it("o formulário usa o tom de fechar no X do cabeçalho", () => {
    expect(fonte("src/ui/feedback/FormularioReporte.tsx")).toContain(
      '<BotaoIconeComDica dica="Fechar" tom="fechar" onClick={props.onFechar}>',
    );
  });

  it("o tom de fechar é fundo vermelho com ícone preto, nos dois temas", () => {
    const html = renderToStaticMarkup(
      createElement(BotaoIconeComDica, { dica: "Fechar", tom: "fechar", onClick: () => {}, children: "x" }),
    );
    // Só o botão. A dica que aparece embaixo tem as cores próprias.
    const botao = html.slice(html.indexOf("<button"), html.indexOf("</button>"));
    expect(botao).toContain("bg-red-500");
    expect(botao).toContain("text-zinc-950");
    expect(botao).not.toContain("text-zinc-600");
    // Sem variante dark, o vermelho com preto vale no claro e no escuro.
    expect(botao).not.toMatch(/dark:(bg|text)-/);
    expect(botao).toContain('aria-label="Fechar"');
  });

  it("os outros botões de ícone seguem neutros", () => {
    const html = renderToStaticMarkup(
      createElement(BotaoIconeComDica, { dica: "Sobre o projeto", onClick: () => {}, children: "i" }),
    );
    expect(html).toContain("text-zinc-600");
    expect(html).not.toContain("bg-red-500");
  });
});
