import { readFileSync } from "node:fs";
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ContextoReporte } from "../src/domain/feedback/contexto";
import { MARCA_SANDBOX, contextoComAmbiente } from "../src/domain/feedback/envio";
import { AvisoBeta, MAILTO_SANDBOX } from "../src/ui/telas/AvisoBeta";
import { PilulaFaleConosco } from "../src/ui/telas/Contato";

// Reporte do sandbox como canal próprio. A faixa de testes traz a mesma pílula
// do canto, e todo reporte feito no sandbox sai com a marca do ambiente.

function fonte(caminho: string) {
  // Sem CRLF, para o teste valer com qualquer configuração de fim de linha do Git.
  return readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
}

const CONTEXTO: ContextoReporte = {
  origem: "planejamento",
  cursoId: "si981",
  matriz: 981,
  materia: null,
  selecao: { Tela: "Planejamento", Semestre: "2027.1" },
  versao: "abc1234",
  geradoEm: "2026-12-21T12:00:00.000Z",
};

const PROPS_REPORTE = {
  contextoDaTela: (): ContextoReporte => {
    throw new Error("o contexto só é montado quando o formulário abre");
  },
  gerarSavefile: null,
  identidade: null,
};

/** Todos os elementos da árvore devolvida por um componente sem estado. */
function elementos(no: ReactNode): ReactElement[] {
  if (Array.isArray(no)) return no.flatMap(elementos);
  if (!isValidElement(no)) return [];
  const filhos = (no.props as { children?: ReactNode }).children;
  return [no, ...elementos(filhos)];
}

/** O botão da pílula, recortado do HTML, sem o contêiner de posição. */
function botao(html: string) {
  const inicio = html.indexOf("<button");
  return html.slice(inicio, html.indexOf("</button>", inicio) + "</button>".length);
}

describe("marca do ambiente de testes no reporte", () => {
  it("na produção o contexto sai igual, sem marca", () => {
    const saida = contextoComAmbiente(CONTEXTO, "producao");
    expect(saida).toBe(CONTEXTO);
    expect(Object.keys(saida.selecao)).not.toContain(MARCA_SANDBOX.chave);
  });

  it("no sandbox a marca entra primeiro na seleção, com a versão do site preservada", () => {
    const saida = contextoComAmbiente(CONTEXTO, "sandbox");
    expect(Object.entries(saida.selecao)[0]).toEqual([MARCA_SANDBOX.chave, MARCA_SANDBOX.valor]);
    expect(saida.selecao.Tela).toBe("Planejamento");
    expect(saida.versao).toBe("abc1234");
    // O contexto de quem abriu não muda. A tela pode reabrir o formulário com ele.
    expect(CONTEXTO.selecao).not.toHaveProperty(MARCA_SANDBOX.chave);
  });

  it("vale para todo reporte, porque o formulário aplica a marca no contexto que envia e mostra", () => {
    const form = fonte("src/ui/feedback/FormularioReporte.tsx");
    expect(form).toContain("contextoComAmbiente(props.contexto, ambienteAtual())");
    expect(form).toContain("ambiente: ambienteAtual()");
    expect(fonte("src/domain/feedback/envio.ts")).toContain('__OASIS_BETA__ ? "sandbox" : "producao"');
  });
});

describe("faixa de testes com o botão de reportar", () => {
  it("não aparece fora do sandbox", () => {
    expect(renderToStaticMarkup(createElement(AvisoBeta, { ...PROPS_REPORTE, beta: false }))).toBe("");
    // E o App só monta a faixa no build do sandbox, para ela sair do bundle da produção.
    expect(fonte("src/ui/App.tsx")).toMatch(/\{__OASIS_BETA__ && \(\s*<AvisoBeta\s/);
  });

  it("traz o mesmo botão da pílula do canto, sem montar o contexto antes do toque", () => {
    const faixa = renderToStaticMarkup(
      createElement(AvisoBeta, { ...PROPS_REPORTE, beta: true, receptorAtivo: true }),
    );
    const canto = renderToStaticMarkup(
      createElement(PilulaFaleConosco, { ...PROPS_REPORTE, receptorAtivo: true }),
    );
    expect(faixa).toContain("Ambiente de testes, não é o Oásis oficial");
    expect(botao(faixa)).toBe(botao(canto));
    expect(botao(faixa)).toContain('aria-label="Reportar ou sugerir"');
    expect(botao(faixa)).toContain('aria-haspopup="dialog"');
  });

  it("fica no fluxo da faixa, e não preso ao canto da tela", () => {
    const faixa = renderToStaticMarkup(
      createElement(AvisoBeta, { ...PROPS_REPORTE, beta: true, receptorAtivo: true }),
    );
    expect(faixa).not.toContain("fixed right-4");
    expect(faixa).not.toContain("safe-area-inset-bottom");
  });

  it("abre o mesmo formulário com o contexto da tela de quem a montou", () => {
    const contextoDaTela = () => CONTEXTO;
    const gerarSavefile = () => ({}) as never;
    const identidade = { nome: "Pessoa de Teste", matricula: null };
    const arvore = AvisoBeta({ contextoDaTela, gerarSavefile, identidade, beta: true });
    const pilulas = elementos(arvore).filter((e) => e.type === PilulaFaleConosco);
    expect(pilulas).toHaveLength(1);
    expect(pilulas[0].props).toMatchObject({ emLinha: true, contextoDaTela, gerarSavefile, identidade });

    // A pílula abre o formulário no toque: monta o contexto e põe o reporte geral na tela.
    const contato = fonte("src/ui/telas/Contato.tsx");
    expect(contato).toContain("onClick={() => setContexto(props.contextoDaTela())}");
    expect(contato).toContain("{contexto && (\n        <ReporteGeralSobDemanda");

    // O App passa à faixa o mesmo contexto da pílula do canto.
    const app = fonte("src/ui/App.tsx");
    const faixa = app.slice(app.indexOf("<AvisoBeta"), app.indexOf("/>", app.indexOf("<AvisoBeta")));
    expect(faixa).toContain("contextoDaTela={contextoDaTela}");
    expect(faixa).toContain("identidade={identidadeReporte}");
  });

  it("oferece o e-mail como outro jeito de avisar, com o sandbox no assunto, e nunca o telefone", () => {
    const faixa = renderToStaticMarkup(
      createElement(AvisoBeta, { ...PROPS_REPORTE, beta: true, receptorAtivo: true }),
    );
    expect(faixa).toContain("Reportar ou sugerir");
    expect(faixa).toContain(">oasisutfpr@gmail.com</a>");
    expect(faixa).toContain(`href="${MAILTO_SANDBOX}"`);
    expect(decodeURIComponent(MAILTO_SANDBOX)).toBe(
      "mailto:oasisutfpr@gmail.com?subject=Reporte do ambiente de testes do Oásis",
    );
    expect(faixa).not.toMatch(/telefone/i);
  });
});
