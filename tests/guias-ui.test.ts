import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import geralJson from "../data/guias/geral.json";
import siJson from "../data/guias/sistemas-de-informacao.json";
import matriz981Json from "../data/matriz-981.json";
import matriz962Json from "../data/eng-comp/matriz-962.json";
import { progressoDoAluno, progressoDoGuia } from "../src/domain/guias/progresso";
import { resolverGuia } from "../src/domain/guias/resolver";
import type { ArquivoGuias, Contato, GuiaResolvido, TipoGuia } from "../src/domain/guias/tipos";
import { perfilComRegistros } from "../src/domain/motor/presuncao";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";
import { comandosDosGuias } from "../src/ui/comandos";
import { telaDoReporte, type TelaVisivel } from "../src/ui/feedback/abrirReporte";
import { ConteudoDoGuia } from "../src/ui/telas/TelaGuia";

/** Tela dos guias de horas (TASK-23). Perfil fictício. */

const m981 = matriz981Json as unknown as Matriz;
const m962 = matriz962Json as unknown as Matriz;

function perfilFicticio(matriz: Matriz, over: Partial<PerfilAluno> = {}): PerfilAluno {
  return {
    nome: "ALUNO FICTÍCIO",
    matricula: "7654321",
    curso: "curso fictício",
    matriz: matriz.matriz,
    periodo: 6,
    coefAbsoluto: null,
    coefNormalizado: null,
    ingresso: "2023/1",
    cursadas: [],
    aprovadas: new Set<string>(),
    matriculadas: [],
    obrigatoriasFaltantes: [],
    dependencias: [],
    resumoConjuntos: [],
    eletivas: null,
    extensao: null,
    resumoGeral: null,
    avisos: [],
    ...over,
  };
}

const fonte = { nome: "Página do curso", url: "https://www.utfpr.edu.br/x", consultadaEm: "2026-12-29" };

function guiaFicticio(tipo: TipoGuia, over: Partial<GuiaResolvido> = {}): GuiaResolvido {
  return {
    tipo,
    curso: "Sistemas de Informação",
    matriz: 981,
    oQueE: [],
    conta: [],
    naoConta: [],
    conversao: [],
    passos: [],
    erros: [],
    contatos: [],
    fontes: {},
    ...over,
  };
}

const enade981 = resolverGuia(
  geralJson as unknown as ArquivoGuias,
  siJson as unknown as ArquivoGuias,
  "enade",
  981,
  "2026-12-29",
);

const tela = (guia: GuiaResolvido, matriz: Matriz, perfil: PerfilAluno | null) =>
  renderToStaticMarkup(
    createElement(ConteudoDoGuia, {
      guia,
      matriz,
      progresso: progressoDoAluno(guia.tipo, perfil, matriz),
      onCopiarLink: () => undefined,
    }),
  );

const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("progresso do guia", () => {
  it("separa horas registradas das declaradas", () => {
    const perfil = perfilFicticio(m962, {
      extensao: { chTotal: 420, chCursada: 160, chFaltante: 260, chDeclarada: 40 },
    });
    expect(progressoDoGuia("extensao", perfil, m962)).toMatchObject({
      exigidas: 420,
      registradas: 120,
      declaradas: 40,
      faltam: 260,
      itens: [],
    });
  });

  it("faltam nunca fica negativo", () => {
    const perfil = perfilFicticio(m962, { extensao: { chTotal: 420, chCursada: 500, chFaltante: 0 } });
    expect(progressoDoGuia("extensao", perfil, m962).faltam).toBe(0);
  });

  it("estágio soma as horas da matriz", () => {
    const p = progressoDoGuia("estagio", perfilFicticio(m981), m981);
    expect(p).toMatchObject({ exigidas: 400, registradas: 0, declaradas: 0, faltam: 400 });
    expect(p.itens.map((i) => i.estado)).toEqual(["sem-registro", "sem-registro"]);
  });

  it("o item declarado não conta como registrado", () => {
    const derivado = perfilComRegistros(
      perfilFicticio(m981, { aprovadas: new Set(["ICSX52"]) }),
      { componentes: ["ICSX51"], extensao: null },
      m981,
    )!;
    const p = progressoDoGuia("estagio", derivado, m981);
    expect(p).toMatchObject({ registradas: 200, declaradas: 200, faltam: 0 });
    expect(p.itens.map((i) => [i.codigo, i.estado])).toEqual([
      ["ICSX51", "declarado"],
      ["ICSX52", "registrado"],
    ]);
  });

  it("sem perfil ou com perfil de outra matriz não há progresso", () => {
    expect(progressoDoAluno("estagio", null, m981)).toBeNull();
    expect(progressoDoAluno("estagio", perfilFicticio(m962), m981)).toBeNull();
    expect(progressoDoAluno("estagio", perfilFicticio(m981), m981)).not.toBeNull();
  });
});

describe("tela do guia", () => {
  it("Enade não tem horas nem cobra", () => {
    const html = tela(enade981, m981, perfilFicticio(m981));
    expect(html).toContain("Sem registro no histórico");
    expect(html).toContain("Enade ingressante");
    expect(texto(html)).not.toMatch(/a fazer|faltam|\d+h\b|ENADE/);
  });

  it("Enade registrado e declarado aparecem com o estado", () => {
    const derivado = perfilComRegistros(
      perfilFicticio(m981, { aprovadas: new Set(["ENADEI"]) }),
      { componentes: ["ENADEC"], extensao: null },
      m981,
    )!;
    const html = tela(enade981, m981, derivado);
    expect(html).toContain("Registrado no histórico");
    expect(html).toContain("Concluído, aguardando registro");
    expect(html).not.toContain("Sem registro no histórico");
  });

  it("mostra registradas, declaradas e o que falta", () => {
    const perfil = perfilFicticio(m962, {
      extensao: { chTotal: 420, chCursada: 160, chFaltante: 260, chDeclarada: 40 },
    });
    const html = texto(tela(guiaFicticio("extensao", { matriz: 962 }), m962, perfil));
    expect(html).toContain("120 / 420h registradas");
    expect(html).toContain("40h declaradas por você");
    expect(html).toContain("faltam 260h");
  });

  it("sem progresso, nenhuma linha de horas aparece", () => {
    const html = texto(tela(guiaFicticio("estagio"), m981, null));
    expect(html).not.toMatch(/registradas|faltam|declaradas|Sem registro/);
  });

  it("seção vazia não é desenhada", () => {
    const html = tela(guiaFicticio("estagio"), m981, null);
    expect(html).not.toMatch(/O que é|O que conta|O que não conta|Como validar|Para quem enviar|Erros comuns|Fontes/);
    expect(html).not.toContain("Matérias que dão extensão");
  });

  it("segue a ordem das seções do desenho", () => {
    const regra = (t: string) => [{ texto: t, fonte: "f" }];
    const html = tela(
      guiaFicticio("extensao", {
        oQueE: regra("a"),
        conta: regra("b"),
        naoConta: regra("c"),
        conversao: regra("d"),
        passos: regra("e"),
        erros: regra("f"),
        contatos: [{ funcao: "Extensão", fonte: "f" }],
        fontes: { f: fonte },
      }),
      m981,
      null,
    );
    const posicoes = [
      "O que é",
      "O que conta",
      "O que não conta",
      "Conversão em horas",
      "Como validar",
      "Para quem enviar",
      "Matérias que dão extensão",
      "Erros comuns",
      "Fontes",
    ].map((t) => html.indexOf(`>${t}<`));
    expect(posicoes.every((p) => p >= 0)).toBe(true);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
  });

  it("regra a confirmar leva a etiqueta", () => {
    const sem = tela(guiaFicticio("estagio", { passos: [{ texto: "x", fonte: "f" }] }), m981, null);
    const com = tela(guiaFicticio("estagio", { passos: [{ texto: "x", fonte: "f", confirmar: true }] }), m981, null);
    expect(sem).not.toContain("Falta confirmar com o curso");
    expect(com).toContain("Falta confirmar com o curso");
  });

  const comContatos = (contatos: Contato[]) => tela(guiaFicticio("estagio", { contatos }), m981, perfilFicticio(m981));
  const links = (html: string) => html.match(/<a [^>]*href="mailto:[^>]*>/g) ?? [];

  it("um contato com e-mail é o único botão amarelo", () => {
    const html = comContatos([
      { funcao: "Estágio", fonte: "f", email: "estagio@utfpr.edu.br" },
      { funcao: "Coordenação", fonte: "f" },
    ]);
    expect(links(html)).toHaveLength(1);
    expect(links(html)[0]).toContain("bg-utfpr-500");
    expect(html.match(/bg-utfpr-500/g)).toHaveLength(1);
    expect(html).toContain("estagio@utfpr.edu.br");
  });

  it("dois contatos geram dois links neutros", () => {
    const html = comContatos([
      { funcao: "Estágio, nomes de A a L", fonte: "f", email: "a@utfpr.edu.br" },
      { funcao: "Estágio, nomes de M a Z", fonte: "f", email: "m@utfpr.edu.br" },
    ]);
    expect(links(html)).toHaveLength(2);
    expect(html).not.toContain("bg-utfpr-500");
  });

  it("sem e-mail não há link", () => {
    expect(comContatos([{ funcao: "Coordenação do curso", fonte: "f" }])).not.toContain("mailto:");
  });

  it("o mailto leva só destinatário e assunto", () => {
    const html = comContatos([{ funcao: "Estágio", fonte: "f", email: "estagio@utfpr.edu.br" }]);
    const href = /href="(mailto:[^"]*)"/.exec(html)![1].replace(/&amp;/g, "&");
    const url = new URL(href);
    expect(url.pathname).toBe("estagio@utfpr.edu.br");
    expect([...url.searchParams.keys()]).toEqual(["subject"]);
    expect(url.searchParams.get("subject")).toBe("Estágio, Sistemas de Informação, matriz 981");
    expect(decodeURIComponent(href)).not.toMatch(/FICTÍCIO|7654321/);
  });

  it("cada fonte aparece com nome, link e data da consulta", () => {
    const html = tela(
      guiaFicticio("estagio", {
        fontes: { a: fonte, b: { ...fonte, nome: "Norma", url: "https://sei.utfpr.edu.br/y" } },
      }),
      m981,
      null,
    );
    expect(html).toMatch(/href="https:\/\/www\.utfpr\.edu\.br\/x"[^>]*>Página do curso</);
    expect(html).toMatch(/href="https:\/\/sei\.utfpr\.edu\.br\/y"[^>]*>Norma</);
    expect(texto(html).match(/consultado em 29\/12\/2026/g)).toHaveLength(2);
  });

  it("separa as matérias extensionistas em obrigatórias e optativas", () => {
    const html = tela(guiaFicticio("extensao"), m981, null);
    const obrigatorias = html.indexOf(">Obrigatórias<");
    const optativas = html.indexOf(">Optativas<");
    expect(obrigatorias).toBeGreaterThan(0);
    expect(optativas).toBeGreaterThan(obrigatorias);
    expect(html.indexOf("ICSX20")).toBeGreaterThan(obrigatorias);
    expect(html.indexOf("ICSX20")).toBeLessThan(optativas);
    expect(html.indexOf("ICSHX0")).toBeGreaterThan(optativas);
    // matéria sem extensão fica de fora
    expect(html).not.toContain("ICSO30");
  });

  it("segue as regras de texto do projeto", () => {
    const html = texto(tela(enade981, m981, perfilFicticio(m981)));
    expect(html).not.toMatch(/[;—]/);
  });
});

describe("caminhos até o guia", () => {
  it("o menu de comandos lista um item por guia da matriz", () => {
    const abertos: string[] = [];
    const itens = comandosDosGuias(981, (tipo, matriz) => abertos.push(`${tipo}/${matriz}`));
    expect(itens.map((c) => [c.grupo, c.rotulo])).toEqual([["Ajuda", "Guia de Enade"]]);
    expect(itens[0].termos).toEqual(["horas", "certificado", "validar"]);
    itens[0].executar();
    expect(abertos).toEqual(["enade/981"]);
    expect(comandosDosGuias(968, () => undefined)).toEqual([]);
  });

  it("o reporte geral diz que o aluno estava no guia", () => {
    const t: TelaVisivel = {
      guia: "Enade",
      dentroDaPlataforma: false,
      comoUsar: false,
      sobre: false,
      gestaoInformacao: false,
      aba: "planejamento",
      secaoSituacao: "painel",
      secaoPlanejamento: "cursar",
      semestre: "2027.1",
    };
    expect(telaDoReporte(t)).toEqual({ origem: "outra", selecao: { Tela: "Guia de Enade" } });
    expect(telaDoReporte({ ...t, guia: null }).selecao).toEqual({ Tela: "Início" });
  });
});

// O guia tem precedência no App. Quem abre outra tela de material precisa fechá-lo.
describe("o guia e as outras telas de material no App", () => {
  const app = readFileSync(new URL("../src/ui/App.tsx", import.meta.url), "utf8");

  it("todo ponto que abre Como usar ou Sobre também fecha o guia", () => {
    const aberturas = [...app.matchAll(/set(?:ComoUsar|Sobre)Aberta\(true\)/g)];
    expect(aberturas.length).toBeGreaterThanOrEqual(6);
    for (const a of aberturas) {
      // o corpo da função que faz a abertura, da seta até a chamada
      expect(app.slice(app.lastIndexOf("=>", a.index), a.index)).toContain("setGuiaAberto(null)");
    }
  });

  it("toda condição que exclui Como usar também exclui o guia", () => {
    const condicoes = app.match(/(?:!\w+\s*&&\s*)*!comoUsarAberta(?:\s*&&\s*!\w+)*/g) ?? [];
    expect(condicoes.length).toBeGreaterThanOrEqual(4);
    for (const c of condicoes) expect(c).toContain("!guiaAberto");
  });
});
