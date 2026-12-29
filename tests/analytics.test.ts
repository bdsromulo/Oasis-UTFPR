// Google Analytics com consentimento (TASK-112).
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { analytics, criarAnalytics, enderecoDaTela, traduzirEvento } from "../src/ui/analytics";
import { CartaoMedicao } from "../src/ui/telas/AvisoMedicao";

const ler = (c: string) => readFileSync(new URL(`../${c}`, import.meta.url), "utf8");

function ambiente(salvo: string | null = null, disponivel = true) {
  const comandos: unknown[][] = [];
  const reg = { salvo, cargas: 0, bloqueado: false, limpezas: 0 };
  const a = criarAnalytics({
    disponivel: () => disponivel,
    ler: () => reg.salvo,
    gravar: (e) => void (reg.salvo = e),
    carregar: () => {
      reg.cargas++;
      return (...args) => void comandos.push(args);
    },
    bloquear: (b) => void (reg.bloqueado = b),
    apagarCookies: () => void reg.limpezas++,
    busca: () => "",
  });
  const eventos = () => comandos.filter((c) => c[0] === "event").map((c) => c[1]);
  return { a, reg, comandos, eventos };
}

describe("consentimento", () => {
  it("não baixa nada do Google sem resposta ou com recusa", () => {
    for (const salvo of [null, "recusado", "lixo"]) {
      const { a, reg } = ambiente(salvo);
      a.tela("/checkin");
      a.evento("curso/bsi-981");
      expect(reg.cargas).toBe(0);
    }
  });

  it("não mede fora do site oficial, nem com aceite salvo", () => {
    const { a, reg } = ambiente("aceito", false);
    a.tela("/checkin");
    a.aceitar();
    expect(reg.cargas).toBe(0);
    expect(analytics.disponivel()).toBe(false);
  });

  it("ao aceitar, conta a tela aberta e o curso já escolhido", () => {
    const { a, reg, eventos } = ambiente();
    a.tela("/checkin");
    a.tela("/situacao/painel");
    a.evento("curso/bsi-981");
    a.evento("janela/novidades");
    a.aceitar();
    a.aceitar();
    expect(reg).toMatchObject({ salvo: "aceito", cargas: 1 });
    expect(eventos()).toEqual(["page_view", "curso_em_uso"]);
  });

  it("ao recusar depois, bloqueia o envio e apaga os cookies", () => {
    const { a, reg, eventos } = ambiente("aceito");
    a.tela("/match");
    a.recusar();
    a.tela("/simulador");
    expect(reg).toMatchObject({ salvo: "recusado", bloqueado: true, limpezas: 1 });
    expect(eventos()).toEqual(["page_view"]);
  });

  it("ao esquecer, volta a perguntar e não leva o curso para a próxima pessoa", () => {
    const { a, reg, eventos } = ambiente("aceito");
    a.tela("/match");
    a.evento("curso/bsi-981");
    a.esquecer();
    expect(a.escolha()).toBeNull();
    a.aceitar();
    expect(reg).toMatchObject({ cargas: 1, bloqueado: false });
    expect(eventos()).toEqual(["page_view", "curso_em_uso", "page_view"]);
  });
});

describe("o que é enviado", () => {
  it("desliga anúncios e a contagem automática de página", () => {
    const { a, comandos } = ambiente("aceito");
    a.tela("/match");
    expect(comandos[0]).toEqual(["consent", "default", {
      ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted",
    }]);
    expect(comandos[1][0]).toBe("set");
    expect(comandos[1][1]).toMatchObject({
      send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
    });
  });

  it("define tudo antes do js, senão o Google manda sozinho o endereço real da aba", () => {
    const { a, comandos } = ambiente("aceito");
    a.tela("/match");
    expect(comandos.slice(0, 5).map((c) => c[0])).toEqual(["consent", "set", "set", "js", "config"]);
    expect(comandos[2][1]).toMatchObject({ page_location: "https://oasisutfpr.com.br/match" });
  });

  it("do endereço real só passa a campanha", () => {
    expect(enderecoDaTela("/match", "?utm_source=insta&id_token=segredo&curso=x")).toBe(
      "https://oasisutfpr.com.br/match?utm_source=insta",
    );
    expect(enderecoDaTela("/match")).toBe("https://oasisutfpr.com.br/match");
  });

  it("separa o evento em nome e valor aceitos pelo Google", () => {
    expect(traduzirEvento("curso/bsi-981")).toEqual({ evento: "curso_em_uso", campo: "curso", valor: "bsi-981" });
    expect(traduzirEvento("entrada/historico")?.evento).toBe("forma_de_entrada");
    expect(traduzirEvento("janela/novidades")?.evento).toBe("abrir_janela");
    expect(traduzirEvento("outro/x")).toBeNull();
    expect(traduzirEvento("curso")).toBeNull();
  });
});

describe("ligação no site", () => {
  it("o aviso traz as duas respostas e a política", () => {
    const html = renderToStaticMarkup(createElement(CartaoMedicao, {
      acimaDaNavMobile: false, acimaDaBarraMobile: false, onAceitar() {}, onRecusar() {},
    }));
    for (const t of ["Aceitar", "Recusar", "Política de privacidade"]) expect(html).toContain(t);
  });

  it("aparece no App e pode ser mudado nas Configurações", () => {
    expect(ler("src/ui/App.tsx")).toContain("<AvisoMedicao");
    expect(ler("src/ui/telas/Configuracoes.tsx")).toContain("<OpcaoMedicao");
  });

  it("limpar os dados e trocar de usuário voltam a perguntar", () => {
    expect(ler("src/ui/App.tsx").match(/analytics\.esquecer\(\)/g)).toHaveLength(2);
  });

  it("a política conta do Google Analytics", () => {
    const pagina = ler("public/privacidade/index.html");
    for (const t of ["Google Analytics", "13 meses", "14 meses", "Configurações"]) expect(pagina).toContain(t);
  });
});
