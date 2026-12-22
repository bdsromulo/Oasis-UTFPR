// Envio de curso com endereço próprio, escolha do curso e histórico do jeito da pessoa (TASK-106).
import { existsSync, readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  DADOS_NAO_LIDOS,
  LIMITES_CURSO,
  avisoDeOutroCurso,
  enviarCurso,
  recusaDoHistoricoPronto,
  validarEnvioCurso,
  type EnvioCurso,
} from "../src/domain/feedback/envioCurso";
import { AvisoDeEnvio } from "../src/ui/feedback/AvisoDeEnvio";
import { PaginaDeEnvio } from "../src/ui/PaginaDeEnvio";
import { cursoDoLink, ehPaginaDeEnvio, linkDeEnvio } from "../src/ui/rotaDeEnvio";
import { linkDoPedido, TelaCompletar } from "../src/ui/telas/TelaCompletar";
import { TelaCheckin } from "../src/ui/telas/Checkin";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const ler = (c: string) => readFileSync(new URL(`../${c}`, import.meta.url), "utf8").replace(/\s+/g, " ");
const nada = () => undefined;
const pdf = (nome: string, bytes = 1000) => ({ nome, tipo: "application/pdf", bytes, base64: "AAAA" });
const envio = (extra: Partial<EnvioCurso> = {}): EnvioCurso => ({
  tipo: "curso", id: "id-1", ambiente: "sandbox", versao: "t",
  curso: { id: "curitiba-39", nome: "Tecnologia em Radiologia", campus: "Curitiba", codigo: "39" },
  matriz: pdf("matriz.pdf"), historico: null, dados: null, revisou: false, comoEsta: false,
  nome: null, agradecer: false, email: "aluna@alunos.utfpr.edu.br", isca: "", abertoEm: 0, enviadoEm: 10_000, ...extra,
});

describe("endereço próprio", () => {
  it("reconhece a página na raiz e na subpasta do sandbox", () => {
    expect(ehPaginaDeEnvio("/enviar-curso/", "/")).toBe(true);
    expect(ehPaginaDeEnvio("/enviar-curso", "/")).toBe(true);
    expect(ehPaginaDeEnvio("/oasisutfpr-sandbox/enviar-curso/", "/oasisutfpr-sandbox/")).toBe(true);
    for (const outro of ["/", "/privacidade/", "/enviar-curso/outra"]) expect(ehPaginaDeEnvio(outro, "/")).toBe(false);
  });

  it("o link pode levar o curso, e curso inexistente ou já completo é ignorado", () => {
    expect(linkDeEnvio("curitiba-39")).toMatch(/enviar-curso\/\?curso=curitiba-39$/);
    expect(cursoDoLink("?curso=curitiba-39")).toBe("curitiba-39");
    for (const s of ["", "?curso=", "?curso=nada-1", "?curso=curitiba-236", "?curso=%3Cscript%3E"]) expect(cursoDoLink(s)).toBeNull();
  });

  it("a página inicial leva ao envio", () => {
    const tela = html(createElement(TelaCheckin, {
      carregando: false, erro: null, onProcessarArquivo: nada, onAnalisarSavefile: nada as never,
      onConfirmarSavefile: nada, onContinuarSemRegistro: nada, onAbrirGestaoInformacao: nada,
    }));
    expect(tela).toMatch(/<a [^>]*href="[^"]*enviar-curso\/"[^>]*>(?:(?!<\/a>).)*Enviar meu curso/);
    expect(tela.match(/bg-utfpr-500/g)).toHaveLength(1);
  });

  it("a página tem volta para o início e o formulário inteiro", () => {
    const tela = html(createElement(PaginaDeEnvio, { cursoId: null, beta: false }));
    expect(tela).toContain("Voltar ao início");
    expect(tela).toContain("Escolher a matriz");
    expect(tela).not.toContain("Ambiente de testes");
    expect(html(createElement(PaginaDeEnvio, { cursoId: null, beta: true }))).toContain("Ambiente de testes");
  });

  it("entra no mapa do site", () => expect(ler("public/sitemap.xml")).toContain("https://oasisutfpr.com.br/enviar-curso/"));
});

describe("escolha do curso", () => {
  it("quem já está num curso vê ele preenchido e pode trocar", () => {
    const tela = html(createElement(TelaCompletar, { cursoId: "curitiba-39" }));
    expect(tela).toContain("Você está enviando");
    expect(tela).toContain("Estou enviando outro curso");
    expect(tela).not.toContain("<select");
  });

  it("quem chega sem curso escolhe o câmpus e o curso", () => {
    const tela = html(createElement(TelaCompletar, { cursoId: null }));
    expect(tela.match(/<select/g)).toHaveLength(2);
    expect(tela).toContain("Escolha o câmpus");
    expect(tela).toContain("Escolha o curso");
    expect(tela).not.toContain("Estou enviando outro curso");
    expect(tela).toContain("responde no seu e-mail");
  });

  it("não envia sem curso", () => expect(validarEnvioCurso(envio({ curso: null }))).toEqual(["Escolha o câmpus e o curso."]));

  it("avisa quando o histórico é de outro curso, sem impedir o envio", () => {
    const c = envio().curso!;
    expect(avisoDeOutroCurso("39 - Tecnologia Em Radiologia", c)).toBeNull();
    expect(avisoDeOutroCurso("", c)).toBeNull();
    expect(avisoDeOutroCurso("236 - Sist De Informação", null)).toBeNull();
    expect(avisoDeOutroCurso("236 - Sist De Informação", c)).toMatch(/236 - Sist De Informação.*Tecnologia em Radiologia/);
  });

  it("o e-mail sem curso deixa os campos para a pessoa preencher", () => {
    const link = decodeURIComponent(linkDoPedido());
    expect(link).toContain("Curso:");
    expect(link).not.toMatch(/undefined|null|\(\)/);
  });
});

describe("histórico do jeito da pessoa", () => {
  const bytes = (t: string) => new TextEncoder().encode(t);

  it("aceita qualquer PDF até 5 MB e recusa o que o receptor não abre", () => {
    expect(recusaDoHistoricoPronto(bytes("%PDF-1.7 x"), 1000)).toBeNull();
    expect(recusaDoHistoricoPronto(bytes("PK zip"), 1000)).toMatch(/PDF/);
    expect(recusaDoHistoricoPronto(bytes("%PDF-1.7"), LIMITES_CURSO.bytesPorArquivo + 1)).toMatch(/5 MB/);
  });

  it("só segue com a autorização, e sem lista de matérias", () => {
    const pronto = { historico: pdf("historico.pdf"), comoEsta: true, dados: DADOS_NAO_LIDOS };
    expect(validarEnvioCurso(envio(pronto)).join()).toMatch(/autoriza/);
    expect(validarEnvioCurso(envio({ ...pronto, revisou: true }))).toEqual([]);
    expect(JSON.parse(DADOS_NAO_LIDOS)).not.toHaveProperty("cursadas");
  });

  it("o formulário oferece os dois caminhos e começa no que cobre", () => {
    const tela = html(createElement(TelaCompletar, { cursoId: "curitiba-39" }));
    expect(tela).toMatch(/<input[^>]*type="radio"[^>]*checked=""[^>]*value="cobrir"|<input[^>]*value="cobrir"[^>]*checked=""/);
    expect(tela).toContain("O Oásis cobre meus dados");
    expect(tela).toContain("Quero enviar do meu jeito");
  });

  it("a política e as regras explicam o arquivo que vai como está e o que chega por e-mail", () => {
    const politica = ler("public/privacidade/index.html");
    expect(politica).toContain("Se você enviar o PDF do seu jeito.");
    expect(politica).toContain("Se você enviar por e-mail.");
    expect(ler("src/ui/telas/TelaCompletar.tsx")).toContain("ele vai sem nenhuma mudança");
  });
});

describe("espera do envio", () => {
  it("mostra a etapa, o tempo e o pedido para não fechar", () => {
    const tela = html(createElement(AvisoDeEnvio, { etapa: "enviando" }));
    expect(tela).toContain("Enviando para o Oásis");
    expect(tela).toContain("Não feche esta página");
    expect(tela).toContain("0 s");
    expect(tela).toMatch(/class="[^"]*fixed/);
  });

  it("o símbolo de carregando continua com o ajuste de menos movimento", () => {
    const css = ler("src/index.css");
    const reduzido = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduzido).toMatch(/\.carregador-ponto \{[^}]*animation-iteration-count: infinite !important/);
  });

  it("aproveita a consulta feita antes e refaz a que falhou", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ ok: true, id: "id-1" })));
    await enviarCurso(envio(), "https://x", f as never, Promise.resolve("aberto"));
    expect(f).toHaveBeenCalledTimes(1);
    await enviarCurso(envio(), "https://x", f as never, Promise.resolve("falha"));
    expect(f).toHaveBeenCalledTimes(3);
  });
});

it("o build publica a página no endereço", () => {
  expect(ler("vite.config.ts")).toContain("enviar-curso/index.html");
  if (existsSync("dist/enviar-curso/index.html")) expect(ler("dist/enviar-curso/index.html")).toContain('id="root"');
});
