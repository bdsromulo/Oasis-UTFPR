import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import geralJson from "../data/guias/geral.json";
import siJson from "../data/guias/sistemas-de-informacao.json";
import matriz981Json from "../data/matriz-981.json";
import matriz962Json from "../data/eng-comp/matriz-962.json";
import matriz968Json from "../data/eng-eletronica/matriz-968.json";
import { progressoDoAluno, progressoDoGuia } from "../src/domain/guias/progresso";
import { resolverGuia } from "../src/domain/guias/resolver";
import type { ArquivoGuias, Contato, GuiaResolvido, TipoGuia } from "../src/domain/guias/tipos";
import type { MarcacoesRegistro } from "../src/domain/motor/componentesRegistro";
import { perfilComPresuncao, perfilComRegistros } from "../src/domain/motor/presuncao";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";
import { comandosDosGuias } from "../src/ui/comandos";
import { telaDoReporte, type TelaVisivel } from "../src/ui/feedback/abrirReporte";
import { ProvedorFicha } from "../src/ui/feedback/abrirFicha";
import { LinkGuia } from "../src/ui/telas/LinkGuia";
import { PainelRegistrosPendentes } from "../src/ui/telas/PainelRegistrosPendentes";
import { TelaSituacao } from "../src/ui/telas/Situacao";
import { ConteudoDoGuia } from "../src/ui/telas/TelaGuia";

/** Tela dos guias de horas (TASK-23). Perfil fictício. */

const m981 = matriz981Json as unknown as Matriz;
const m962 = matriz962Json as unknown as Matriz;
const m968 = matriz968Json as unknown as Matriz;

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
      matrizDoAluno: perfil?.matriz ?? null,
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

  it("a exigência de extensão vem do histórico, e da matriz quando ele não a traz", () => {
    const com = (chTotal: number) =>
      progressoDoGuia("extensao", perfilFicticio(m981, { extensao: { chTotal, chCursada: 60, chFaltante: 0 } }), m981);
    expect(com(300)).toMatchObject({ exigidas: 300, faltam: 240 });
    expect(com(0).exigidas).toBe(m981.cargas.extensao);
    expect(progressoDoGuia("extensao", perfilFicticio(m981), m981).exigidas).toBe(m981.cargas.extensao);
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
        contatos: [{ funcao: "Extensão", fonte: "f", email: "x@utfpr.edu.br" }],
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
      "Erros comuns",
      "Matérias que dão extensão",
      "Fontes",
    ].map((t) => html.indexOf(`>${t}<`));
    expect(posicoes.every((p) => p >= 0)).toBe(true);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
  });

  it("cada grupo de passos tem subtítulo e numeração própria, na ordem da primeira aparição", () => {
    const passo = (texto: string, grupo?: string) => ({ texto, fonte: "f", ...(grupo ? { grupo } : {}) });
    const html = tela(
      guiaFicticio("estagio", {
        passos: [passo("p1", "Antes"), passo("p2", "Durante"), passo("p3", "Antes")],
      }),
      m981,
      null,
    );
    expect(html.match(/<ol/g)).toHaveLength(2);
    expect(texto(html)).toContain("Como validar Antes p1 p3 Durante p2");
    expect(html).toMatch(/<h4[^>]*>Antes<\/h4>/);
    const semGrupo = tela(guiaFicticio("estagio", { passos: [passo("p1"), passo("p2")] }), m981, null);
    expect(semGrupo.match(/<ol/g)).toHaveLength(1);
    expect(semGrupo).not.toContain("<h4");
  });

  it("avisa quando o guia é de outra matriz que a do aluno", () => {
    const guia = guiaFicticio("estagio", { matriz: 962 });
    expect(texto(tela(guia, m962, perfilFicticio(m981)))).toContain("Este guia é da matriz 962. A sua é a 981.");
    expect(texto(tela(guia, m962, perfilFicticio(m962)))).not.toContain("Este guia é da matriz");
    expect(texto(tela(guia, m962, null))).not.toContain("Este guia é da matriz");
  });

  it("o título recebe o foco por código e fica fora da ordem do Tab", () => {
    expect(tela(enade981, m981, null)).toMatch(/<h2[^>]*tabindex="-1"[^>]*>Enade</);
  });

  it("no Enade o e-mail da coordenação é para tirar dúvida, sem promessa de envio", () => {
    const html = tela(
      guiaFicticio("enade", { contatos: [{ funcao: "Coordenação", fonte: "f", email: "c@utfpr.edu.br" }] }),
      m981,
      null,
    );
    expect(html).toContain("Quem procurar");
    expect(html).toContain("mailto:c@utfpr.edu.br");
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

  it("sem e-mail não há link nem promessa de envio", () => {
    const html = comContatos([{ funcao: "Coordenação do curso", fonte: "f" }]);
    expect(html).not.toContain("mailto:");
    expect(html).toContain("Quem procurar");
    expect(html).not.toContain("Para quem enviar");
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
    expect(itens.map((c) => [c.grupo, c.rotulo])).toEqual([
      ["Ajuda", "Guia de Atividades Complementares"],
      ["Ajuda", "Guia de Extensão"],
      ["Ajuda", "Guia de Estágio"],
      ["Ajuda", "Guia de Enade"],
    ]);
    expect(itens[2].termos).toEqual(["horas", "certificado", "validar", "PRAE"]);
    itens[3].executar();
    expect(abertos).toEqual(["enade/981"]);
    expect(comandosDosGuias(968, () => undefined)).toEqual([]);
  });

  it("o reporte geral diz que o aluno estava no guia", () => {
    const t: TelaVisivel = {
      guia: { titulo: "Enade", matriz: 962 },
      dentroDaPlataforma: false,
      comoUsar: false,
      sobre: false,
      gestaoInformacao: false,
      aba: "planejamento",
      secaoSituacao: "painel",
      secaoPlanejamento: "cursar",
      semestre: "2027.1",
    };
    expect(telaDoReporte(t)).toEqual({ origem: "outra", selecao: { Tela: "Guia de Enade", "Matriz do guia": "962" } });
    expect(telaDoReporte({ ...t, guia: null }).selecao).toEqual({ Tela: "Início" });
  });
});

describe("importar, sair e limpar com o guia aberto", () => {
  const app = readFileSync(new URL("../src/ui/App.tsx", import.meta.url), "utf8");
  it.each(["confirmarNovoPerfil", "confirmarSavefile", "handleLimparDados", "zerarSessao", "entrarSoComGrade"])(
    "%s fecha o guia",
    (nome) => {
      const inicio = app.indexOf(`  function ${nome}(`);
      expect(inicio).toBeGreaterThan(0);
      const corpo = app.slice(inicio, app.indexOf("\n  }", inicio));
      expect(corpo).toContain("setPerfil(");
      expect(corpo).toContain("setGuiaAberto(null)");
    },
  );

  it("histórico de curso não mapeado também fecha o guia", () => {
    const abertura = app.indexOf("setNaoMapeado({");
    expect(abertura).toBeGreaterThan(0);
    expect(app.slice(app.lastIndexOf("catch (e)", abertura), abertura)).toContain("setGuiaAberto(null)");
  });

  it("nenhuma outra função troca o perfil", () => {
    expect(app.match(/\bsetPerfil\(/g)).toHaveLength(5);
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

const situacao = (matriz: Matriz, perfil = perfilFicticio(matriz), perfilDoGuia = perfil) =>
  renderToStaticMarkup(
    createElement(ProvedorFicha, {
      abrir: () => undefined,
      children: createElement(TelaSituacao, { perfil, perfilDoGuia, matriz, onAbrirGuia: () => undefined }),
    }),
  );

/** O `<li>` da lista cujo texto começa pelo título. */
const linha = (html: string, titulo: string) =>
  texto(html.split("<li").find((li) => texto(`<li${li}`).trim().startsWith(titulo)) ?? "").trim();

/** Nenhum botão pode abrir dentro de outro. */
function semBotaoAninhado(html: string) {
  let abertos = 0;
  for (const [marca] of html.matchAll(/<button[ >]|<\/button>/g)) {
    abertos += marca.startsWith("</") ? -1 : 1;
    expect(abertos).toBeLessThanOrEqual(1);
  }
}

describe("link para o guia", () => {
  it("chama o guia do tipo e da matriz", () => {
    const abertos: string[] = [];
    const botao = LinkGuia({ tipo: "enade", matriz: 981, onAbrir: (t, m) => abertos.push(`${t}/${m}`) });
    (botao as { props: { onClick: () => void } }).props.onClick();
    expect(abertos).toEqual(["enade/981"]);
  });

  it("some sem guia ou sem quem abrir", () => {
    expect(LinkGuia({ tipo: "enade", matriz: 968, onAbrir: () => undefined })).toBeNull();
    expect(LinkGuia({ tipo: "enade", matriz: 981 })).toBeNull();
  });
});

describe("Minha Situação com guia", () => {
  it("a linha de Complementares aparece com o índice real", () => {
    for (const matriz of [m981, m962]) {
      const html = situacao(matriz);
      expect(linha(html, "Atividades Complementares")).toContain("a fazer");
      expect(linha(html, "Atividades Complementares")).toContain("Como validar");
    }
  });

  it("a linha do Enade traz o link e não é botão", () => {
    const html = situacao(m981);
    expect(html).toContain('aria-label="Como funciona o Enade"');
    expect(linha(html, "Enade")).toContain("sem registro no histórico");
    expect(linha(html, "Enade")).not.toMatch(/a fazer|ENADE/);
    expect(linha(html, "Enade")).toContain("Como funciona");
    expect(linha(html, "Enade")).not.toContain("Como validar");
    expect(html).toContain("As linhas de matérias abrem a lista");
    semBotaoAninhado(html);
  });

  it("o Enade diz o que está registrado, declarado ou faltando", () => {
    const registrado = perfilFicticio(m981, { aprovadas: new Set(["ENADEI"]) });
    expect(linha(situacao(m981, registrado), "Enade")).toContain(
      "Enade ingressante registrado e Enade concluinte sem registro",
    );
    // A coluna da direita não pode negar a linha inteira quando só uma prova falta.
    expect(linha(situacao(m981, registrado), "Enade")).toContain("1 de 2");
    expect(linha(situacao(m981, registrado), "Enade")).not.toContain("sem registro no histórico");
    const soDeclarado = perfilComRegistros(perfilFicticio(m981), { componentes: ["ENADEI"], extensao: null }, m981)!;
    expect(linha(situacao(m981, soDeclarado), "Enade")).toContain("1 de 2");
    const todos = perfilFicticio(m981, { aprovadas: new Set(["ENADEI", "ENADEC"]) });
    expect(linha(situacao(m981, todos), "Enade")).toContain("concluído");
    const declarado = perfilComRegistros(registrado, { componentes: ["ENADEC"], extensao: null }, m981)!;
    expect(linha(situacao(m981, declarado), "Enade")).toContain("Concluído, aguardando registro");
  });

  it("matéria presumida aprovada não vira registro nas linhas com guia", () => {
    const presumido = perfilFicticio(m981, { aprovadas: new Set(["ICSX50", "ENADEI", "ENADEC"]) });
    const html = situacao(m981, presumido, perfilFicticio(m981));
    expect(linha(html, "Atividades Complementares")).toContain("a fazer");
    expect(linha(html, "Enade")).toContain("sem registro no histórico");
  });

  it("Complementares mostra a fazer, concluído ou aguardando registro", () => {
    expect(linha(situacao(m981), "Atividades Complementares")).toContain("a fazer");
    const feito = perfilFicticio(m981, { aprovadas: new Set(["ICSX50"]) });
    expect(linha(situacao(m981, feito), "Atividades Complementares")).toContain("concluído");
    const declarado = perfilComRegistros(
      perfilFicticio(m981),
      { componentes: ["ICSX50"], extensao: null },
      m981,
    )!;
    const html = situacao(m981, declarado);
    expect(linha(html, "Atividades Complementares")).toContain("Concluído, aguardando registro");
    expect(html).toContain('aria-label="Como validar as Atividades Complementares"');
    semBotaoAninhado(html);
  });

  it("Extensão e Estágio ganham o link quando têm guia", () => {
    const perfil = perfilFicticio(m981, { extensao: { chTotal: 300, chCursada: 0, chFaltante: 300 } });
    const html = situacao(m981, perfil);
    expect(linha(html, "Extensão Universitária")).toContain("Como validar");
    expect(linha(html, "Estágio Curricular")).toContain("Como validar");
    semBotaoAninhado(html);
  });

  it("curso sem guia não ganha link nem linhas", () => {
    const html = situacao(m968);
    expect(html).not.toContain("Como validar");
    expect(linha(html, "Enade")).toBe("");
    expect(linha(html, "Atividades Complementares")).toBe("");
    expect(html).toContain("Cada linha abre a lista de matérias");
  });
});

/**
 * O mesmo aluno nas três telas. A Minha Situação conta a matéria em curso como
 * aprovada, e o painel e o guia ficam no que está registrado.
 */
describe("o mesmo aluno na Minha Situação, no painel e no guia", () => {
  const SEM_MARCACAO: MarcacoesRegistro = { componentes: [], extensao: null };
  const emCurso = (codigo: string, nome: string) => ({ codigo, nome, turma: "S01", situacao: "Cursando" });

  function telas(real: PerfilAluno, tipo: TipoGuia, marcacoes = SEM_MARCACAO) {
    const presumido = perfilComPresuncao(real, real.matriculadas.map((m) => m.codigo), m981);
    const doGuia = perfilComRegistros(real, marcacoes, m981)!;
    return {
      situacao: situacao(m981, perfilComRegistros(presumido, marcacoes, m981)!, doGuia),
      painel: texto(
        renderToStaticMarkup(
          createElement(PainelRegistrosPendentes, { perfil: real, matriz: m981, marcacoes, onMudar: () => undefined }),
        ),
      ),
      guia: texto(tela(guiaFicticio(tipo), m981, doGuia)),
    };
  }

  const comExtensao = (over: Partial<PerfilAluno> = {}) =>
    perfilFicticio(m981, {
      extensao: { chTotal: 330, chCursada: 60, chFaltante: 270 },
      matriculadas: [emCurso("ICSX20", "Trabalho De Integração 1")],
      ...over,
    });

  it("extensão com ICSX20 em curso", () => {
    const t = telas(comExtensao(), "extensao");
    const naLinha = linha(t.situacao, "Extensão Universitária");
    expect(naLinha).toContain("120 / 330h");
    expect(naLinha).toContain("60h registradas no histórico e 60h de matéria em curso");
    expect(naLinha).not.toContain("aguardando registro");
    expect(t.painel).toContain("60h de 330h registradas no histórico");
    expect(t.guia).toContain("60 / 330h registradas");
    expect(t.guia).toContain("Matéria em curso ainda não entra nesta conta.");
  });

  it("extensão com matéria em curso e horas declaradas separa as três parcelas", () => {
    const t = telas(comExtensao(), "extensao", {
      componentes: [],
      extensao: { horas: 40, registradasAoDeclarar: 60 },
    });
    expect(linha(t.situacao, "Extensão Universitária")).toContain(
      "60h registradas no histórico, 60h de matéria em curso e 40h declaradas por você",
    );
    expect(t.guia).toContain("60 / 330h registradas");
    expect(t.guia).toContain("40h declaradas por você");
  });

  it("matéria em curso que não muda a conta não gera aviso", () => {
    const semExtensao = comExtensao({ matriculadas: [emCurso("ICSF20", "Matéria sem extensão")] });
    const completo = comExtensao({ extensao: { chTotal: 330, chCursada: 330, chFaltante: 0 } });
    const cancelada = comExtensao({
      matriculadas: [{ ...emCurso("ICSX20", "Trabalho De Integração 1"), situacao: "Cancelado" }],
    });
    for (const perfil of [semExtensao, completo, cancelada]) {
      expect(telas(perfil, "extensao").guia).not.toContain("em curso");
    }
    expect(linha(telas(semExtensao, "extensao").situacao, "Extensão Universitária")).toContain(
      "Atividades extensionistas registradas no histórico",
    );
  });

  it("estágio com ICSX51 em curso", () => {
    const real = perfilFicticio(m981, { matriculadas: [emCurso("ICSX51", "Estágio 1")] });
    const t = telas(real, "estagio");
    const naLinha = linha(t.situacao, "Estágio Curricular");
    expect(naLinha).toContain("1 de 2");
    expect(naLinha).toContain("Estágio 1 em curso, contado como feito");
    expect(t.painel).not.toContain("Registrado no histórico");
    expect(t.guia).toContain("0 / 400h registradas");
    expect(t.guia).toContain("Matéria em curso ainda não entra nesta conta.");
    // o estágio parado não gera o aviso, e o já registrado também não
    expect(telas(perfilFicticio(m981), "estagio").guia).not.toContain("em curso");
    const feito = perfilFicticio(m981, { aprovadas: new Set(["ICSX51"]), matriculadas: real.matriculadas });
    expect(telas(feito, "estagio").guia).not.toContain("em curso");
    expect(linha(telas(feito, "estagio").situacao, "Estágio Curricular")).toContain("obrigatórios para concluir");
  });

  it("curso sem guia mantém o rodapé do estágio", () => {
    const estagio = m968.disciplinas.find((d) => /est[áa]gio/i.test(d.nome) && d.conjunto === null)!;
    const real = perfilFicticio(m968, { matriculadas: [emCurso(estagio.codigo, estagio.nome)] });
    const html = situacao(m968, perfilComPresuncao(real, [estagio.codigo], m968)!, real);
    expect(linha(html, "Estágio Curricular")).toContain("obrigatórios para concluir o curso");
    expect(linha(html, "Estágio Curricular")).not.toContain("em curso");
  });
});

describe("registros pendentes com guia", () => {
  const painel = (matriz: Matriz) =>
    renderToStaticMarkup(
      createElement(PainelRegistrosPendentes, {
        perfil: perfilFicticio(matriz),
        matriz,
        marcacoes: { componentes: [], extensao: null },
        onMudar: () => undefined,
        onAbrirGuia: () => undefined,
      }),
    );
  it("um link por tipo, com o assunto no rótulo e fora da caixa de marcar", () => {
    const html = painel(m981);
    const botoes = (html.match(/<button[\s\S]*?<\/button>/g) ?? []).map((b) => texto(b).trim());
    expect(botoes).toEqual([
      "Como validar o estágio",
      "Como validar as Atividades Complementares",
      "Como funciona o Enade",
      "Como validar a extensão",
    ]);
    for (const rotulo of html.match(/<label[\s\S]*?<\/label>/g)!) expect(rotulo).not.toContain("<button");
  });

  it("curso sem guia fica sem link", () => {
    expect(painel(m968)).not.toContain("<button");
  });

  it("o App entrega o atalho às três telas, e o Simulador repassa ao painel", () => {
    const ler = (c: string) => readFileSync(new URL(`../src/ui/${c}`, import.meta.url), "utf8");
    expect(ler("App.tsx").match(/onAbrirGuia=\{abrirGuia\}/g)).toHaveLength(3);
    // As linhas com guia leem o histórico sem as matérias presumidas do planejamento.
    expect(ler("App.tsx")).toMatch(/<TelaSituacao[^>]*perfilDoGuia=\{perfilDoGuia\}/);
    expect(ler("telas/TelaSimuladorFormatura.tsx")).toContain("onAbrirGuia={props.onAbrirGuia}");
  });
});
