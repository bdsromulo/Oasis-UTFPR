import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BotaoIconeComDica } from "../src/ui/componentes";

// Gaveta do reporte no computador (pedido do dono em 21/12/2026). Ela é mais
// larga que a da ficha, não fecha com clique no fundo escuro e tem o X em
// vermelho. Vale para o reporte geral e para o aberto pela ficha da matéria. A
// ficha em si, que é consulta, continua estreita e fechando pelo clique fora.

function fonte(caminho: string) {
  // Sem CRLF, para o teste valer com qualquer configuração de fim de linha do Git.
  return readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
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

  it("a ficha da matéria é estreita e fecha pelo clique fora, até abrir o reporte", () => {
    const fichaSobDemanda = trecho(ficha, "export function FichaSobDemanda(");
    expect(fichaSobDemanda).toContain("const [reportando, setReportando] = useState(false);");
    const abertura = fichaSobDemanda.slice(fichaSobDemanda.indexOf("<PainelFicha"));
    const tag = abertura.slice(0, abertura.indexOf(">\n"));
    expect(tag).toContain("largo={reportando}");
    expect(tag).toContain("fechaComCliqueFora={!reportando}");
    expect(fichaSobDemanda).toContain("aoMudarReporte={setReportando}");
  });

  it("a ficha avisa a gaveta quando entra e quando sai do formulário de reporte", () => {
    const fichaMateria = fonte("src/ui/feedback/FichaMateria.tsx");
    expect(fichaMateria).toContain("aoMudarReporte?: (reportando: boolean) => void;");
    expect(fichaMateria).toMatch(/useEffect\(\(\) => \{\s*aoMudarReporte\?\.\(reportando\);\s*\}, \[reportando, aoMudarReporte\]\);/);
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
