import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { criarPilhaCamadas } from "../src/ui/hooks/pilhaCamadas";
import { escDaCamada } from "../src/ui/hooks/useCamadaHistorico";

/**
 * Regressão do bug de iOS.
 *
 * No iPhone, tocar em "Configurações", "Como usar" ou "Sobre" dentro do menu do
 * celular fechava o menu e não abria nada. A troca de camada acontece num commit
 * só. O menu fecha e a tela nova abre. A versão anterior perguntava ao
 * navegador, via `history.state`, quem estava no topo. O WebKit não reflete o
 * `pushState` na mesma volta do event loop, então a resposta era a camada
 * ANTERIOR, o código dava `history.back()` e o `popstate` derrubava a tela recém
 * aberta.
 *
 * O caso que fixa isso é o "fechar camada coberta". Fechar uma camada que já não
 * é o topo NÃO pode mexer no histórico.
 *
 * Os testes de comportamento usam um histórico falso. Ele registra as chamadas e
 * entrega o `popstate` quando o teste manda, como o navegador faria depois de um
 * `history.go` ou do botão voltar do Android.
 */

function historicoFalso() {
  const chamadas: string[] = [];
  let ouvinte: (() => void) | null = null;
  const pilha = criarPilhaCamadas({
    empilhar: (id) => chamadas.push(`empilhar:${id}`),
    voltar: (passos) => chamadas.push(`voltar:${passos}`),
    ouvirVoltar: (aoVoltar) => {
      if (ouvinte) throw new Error("a pilha registrou dois ouvintes de popstate");
      ouvinte = aoVoltar;
    },
  });
  /** Entrega um `popstate`. Vale para a volta pedida pela pilha e para o voltar do Android. */
  function popstate() {
    ouvinte?.();
  }
  const voltas = () => chamadas.filter((c) => c.startsWith("voltar"));
  return { pilha, chamadas, popstate, voltas };
}

/** Deixa rodar as microtarefas, onde a pilha decide o que fazer com o histórico. */
const depoisDoCommit = () => new Promise<void>((r) => setTimeout(r, 0));

/** Camada que anota quando o voltar do Android a fechou. */
function camada(nome: string, fechadas: string[]) {
  return () => {
    fechadas.push(nome);
  };
}

describe("pilha de camadas", () => {
  it("abre e fecha uma camada sozinha, desfazendo a entrada", async () => {
    const { pilha, chamadas } = historicoFalso();
    const t = pilha.abrir("modal", () => {});
    expect(pilha.camadas()).toEqual(["modal"]);
    pilha.fechar(t);
    await depoisDoCommit();
    expect(pilha.camadas()).toEqual([]);
    expect(chamadas).toEqual(["empilhar:modal", "voltar:1"]);
  });

  it("não volta ao fechar camada que já foi coberta por outra", async () => {
    const { pilha, voltas } = historicoFalso();
    const menu = pilha.abrir("menuMobile", () => {});
    pilha.abrir("sobre", () => {});
    pilha.fechar(menu);
    await depoisDoCommit();

    expect(pilha.camadas(), "a camada de cima continua aberta").toEqual(["sobre"]);
    expect(voltas(), "voltar aqui derrubaria a tela recém aberta, que é o bug do iOS").toEqual([]);
  });

  it("não volta quando o menu fecha antes da tela nova abrir, no mesmo commit", async () => {
    // É a ordem real do React. A limpeza do menu roda antes do efeito da tela nova.
    const { pilha, voltas } = historicoFalso();
    const menu = pilha.abrir("menuMobile", () => {});
    await depoisDoCommit();
    pilha.fechar(menu);
    pilha.abrir("sobre", () => {});
    await depoisDoCommit();

    expect(pilha.camadas()).toEqual(["sobre"]);
    expect(voltas(), "voltar aqui derrubaria a tela recém aberta, que é o bug do iOS").toEqual([]);
  });

  it("depois disso, fechar a de cima ainda desfaz a entrada dela", async () => {
    const { pilha, voltas } = historicoFalso();
    const menu = pilha.abrir("menuMobile", () => {});
    const sobre = pilha.abrir("sobre", () => {});
    pilha.fechar(menu);
    await depoisDoCommit();
    pilha.fechar(sobre);
    await depoisDoCommit();
    expect(pilha.camadas()).toEqual([]);
    expect(voltas()).toEqual(["voltar:1"]);
  });

  it("diz qual abertura está no topo, pela ficha", () => {
    const { pilha } = historicoFalso();
    const menu = pilha.abrir("menuMobile", () => {});
    const sobre = pilha.abrir("sobre", () => {});
    expect(pilha.ehTopo(sobre)).toBe(true);
    expect(pilha.ehTopo(menu)).toBe(false);
  });

  it("a camada de baixo volta ao topo quando a de cima fecha", async () => {
    const { pilha } = historicoFalso();
    const reporte = pilha.abrir("reporteGeral", () => {});
    const ficha = pilha.abrir("fichaMateria", () => {});
    pilha.fechar(ficha);
    expect(pilha.ehTopo(ficha), "a camada que fecha já não é topo").toBe(false);
    await depoisDoCommit();
    expect(pilha.ehTopo(reporte)).toBe(true);
  });

  it("abertura antiga com o mesmo id não é topo", async () => {
    // Remontagem com o mesmo id. Só a abertura nova responde ao Esc.
    const { pilha } = historicoFalso();
    const antiga = pilha.abrir("ficha", () => {});
    pilha.fechar(antiga);
    const nova = pilha.abrir("ficha", () => {});
    await depoisDoCommit();
    expect(pilha.ehTopo(antiga)).toBe(false);
    expect(pilha.ehTopo(nova)).toBe(true);
  });

  it("saída por popstate não pede voltar de novo", async () => {
    const fechadas: string[] = [];
    const { pilha, popstate, voltas } = historicoFalso();
    const t = pilha.abrir("modal", camada("modal", fechadas));
    // o botão voltar do Android já consumiu a entrada
    popstate();
    expect(fechadas).toEqual(["modal"]);
    expect(pilha.camadas()).toEqual([]);
    // o efeito do React ainda vai rodar a limpeza, e ela não pode voltar de novo
    pilha.fechar(t);
    await depoisDoCommit();
    expect(voltas()).toEqual([]);
  });

  it("ignora o fechamento de camada que não está aberta", async () => {
    const { pilha, chamadas } = historicoFalso();
    pilha.fechar(12345);
    await depoisDoCommit();
    expect(chamadas).toEqual([]);
  });

  it("popstate sem camada aberta não faz nada", () => {
    const { pilha, popstate, chamadas } = historicoFalso();
    const t = pilha.abrir("modal", () => {});
    popstate();
    popstate();
    pilha.fechar(t);
    expect(pilha.camadas()).toEqual([]);
    expect(chamadas).toEqual(["empilhar:modal"]);
  });

  it("fechar a de cima pela interface mantém a de baixo aberta", async () => {
    // A gaveta da mini grade do celular com a ficha da matéria aberta por cima.
    const fechadas: string[] = [];
    const { pilha, popstate, voltas } = historicoFalso();
    pilha.abrir("gaveta", camada("gaveta", fechadas));
    const ficha = pilha.abrir("ficha", camada("ficha", fechadas));

    // X, Esc ou botão da ficha
    pilha.fechar(ficha);
    await depoisDoCommit();
    expect(voltas()).toEqual(["voltar:1"]);

    // o navegador entrega o popstate da volta pedida pela própria pilha
    popstate();
    expect(fechadas, "a volta da ficha não fecha a gaveta").toEqual([]);
    expect(pilha.camadas()).toEqual(["gaveta"]);

    // e o voltar seguinte, de verdade, fecha a gaveta
    popstate();
    expect(fechadas).toEqual(["gaveta"]);
    expect(pilha.camadas()).toEqual([]);
  });

  it("o voltar do Android fecha só a camada do topo", () => {
    const fechadas: string[] = [];
    const { pilha, popstate, voltas } = historicoFalso();
    pilha.abrir("gaveta", camada("gaveta", fechadas));
    pilha.abrir("ficha", camada("ficha", fechadas));

    popstate();
    expect(fechadas).toEqual(["ficha"]);
    expect(pilha.camadas()).toEqual(["gaveta"]);
    expect(voltas()).toEqual([]);
  });

  it("um único ouvinte de popstate atende todas as camadas", () => {
    // O histórico falso lança erro se a pilha registrar um segundo ouvinte.
    const { pilha } = historicoFalso();
    pilha.abrir("a", () => {});
    pilha.abrir("b", () => {});
    pilha.abrir("c", () => {});
    expect(pilha.camadas()).toEqual(["a", "b", "c"]);
  });

  it("reabrir o mesmo id logo depois de fechar mantém a camada nova", async () => {
    // Remontagem com outra `key` e o mesmo id, ou o StrictMode repetindo o efeito.
    const fechadas: string[] = [];
    const { pilha, popstate, voltas } = historicoFalso();
    const antiga = pilha.abrir("ficha", camada("ficha antiga", fechadas));
    await depoisDoCommit();
    pilha.fechar(antiga);
    const nova = pilha.abrir("ficha", camada("ficha nova", fechadas));
    await depoisDoCommit();

    expect(pilha.camadas(), "a limpeza da antiga não remove a nova").toEqual(["ficha"]);
    expect(voltas(), "voltar aqui fecharia a ficha nova").toEqual([]);

    // a camada que ficou é a nova, e o voltar do Android chama o fechar dela
    popstate();
    expect(fechadas).toEqual(["ficha nova"]);

    // a limpeza dela não volta de novo
    pilha.fechar(nova);
    await depoisDoCommit();
    expect(voltas()).toEqual([]);
  });

  it("duas camadas do topo fechando juntas desfazem as duas entradas numa volta só", async () => {
    // A ficha fecha com o formulário aberto (clique fora, no computador). Duas
    // chamadas seguidas de `history.back()` podem virar uma só no navegador.
    for (const ordem of [
      ["formulario", "ficha"],
      ["ficha", "formulario"],
    ]) {
      const fechadas: string[] = [];
      const { pilha, popstate, voltas } = historicoFalso();
      pilha.abrir("gaveta", camada("gaveta", fechadas));
      const tokens: Record<string, number> = {};
      tokens.ficha = pilha.abrir("ficha", camada("ficha", fechadas));
      tokens.formulario = pilha.abrir("formulario", camada("formulario", fechadas));

      for (const nome of ordem) pilha.fechar(tokens[nome]);
      await depoisDoCommit();
      expect(voltas(), `ordem ${ordem.join(", ")}`).toEqual(["voltar:2"]);

      popstate();
      expect(fechadas, `ordem ${ordem.join(", ")}`).toEqual([]);
      expect(pilha.camadas()).toEqual(["gaveta"]);
    }
  });
});

describe("Esc com camadas empilhadas", () => {
  /** Evento de teclado mínimo, com o preventDefault que os tratadores usam. */
  function teclaEsc() {
    return {
      key: "Escape",
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
  }

  // O reporte geral aberto e a ficha aberta por cima pelo Ctrl+K. Os dois
  // escutam o Esc na janela. O React pode aplicar o fechamento da ficha entre
  // um ouvinte e outro (atualização discreta numa microtarefa), e então a
  // pilha já mostra o reporte no topo quando o segundo ouvinte roda.
  for (const ordem of [
    ["reporte", "ficha"],
    ["ficha", "reporte"],
  ] as const) {
    it(`fecha só a camada do topo, com os ouvintes na ordem ${ordem.join(", ")}`, async () => {
      const { pilha } = historicoFalso();
      const fichas = {
        reporte: pilha.abrir("reporteGeral", () => {}),
        ficha: pilha.abrir("fichaMateria", () => {}),
      };
      const fechadas: string[] = [];
      const ouvintes = {
        reporte: (e: ReturnType<typeof teclaEsc>) =>
          escDaCamada(e, () => pilha.ehTopo(fichas.reporte), () => {
            fechadas.push("reporte");
            pilha.fechar(fichas.reporte);
          }),
        ficha: (e: ReturnType<typeof teclaEsc>) =>
          escDaCamada(e, () => pilha.ehTopo(fichas.ficha), () => {
            fechadas.push("ficha");
            pilha.fechar(fichas.ficha);
          }),
      };

      const e = teclaEsc();
      ouvintes[ordem[0]](e);
      await depoisDoCommit();
      ouvintes[ordem[1]](e);
      await depoisDoCommit();

      expect(fechadas).toEqual(["ficha"]);
      expect(pilha.camadas()).toEqual(["reporteGeral"]);
    });
  }

  it("ignora outra tecla e o Esc que alguém já tratou", () => {
    const fechadas: string[] = [];
    const fechar = () => fechadas.push("x");
    escDaCamada({ key: "Enter", defaultPrevented: false, preventDefault() {} }, () => true, fechar);
    escDaCamada({ key: "Escape", defaultPrevented: true, preventDefault() {} }, () => true, fechar);
    expect(fechadas).toEqual([]);
  });
});

describe("histórico só pela pilha", () => {
  const RAIZ_SRC = fileURLToPath(new URL("../src", import.meta.url));
  function arquivosSrc(dir = RAIZ_SRC): string[] {
    return readdirSync(dir).flatMap((nome) => {
      const caminho = join(dir, nome);
      if (statSync(caminho).isDirectory()) return arquivosSrc(caminho);
      return /\.tsx?$/.test(nome) ? [caminho] : [];
    });
  }

  it("nenhum outro módulo volta o histórico nem escuta o popstate", () => {
    // A pilha conta as voltas que pediu para consumir o popstate de cada uma.
    // Um history.back() por fora seria tratado como voltar do Android, e um
    // segundo ouvinte de popstate voltaria a fechar a camada de baixo.
    const fora = arquivosSrc()
      .filter((arq) => !arq.endsWith(`hooks${sep}pilhaCamadas.ts`))
      .filter((arq) => /history\.(back|go|forward)\b|["']popstate["']/.test(readFileSync(arq, "utf8")));
    expect(fora).toEqual([]);
  });
});

describe("depoisDoHistorico", () => {
  it("roda na hora quando não há nada pendente", () => {
    const { pilha } = historicoFalso();
    const rodou: string[] = [];
    pilha.depoisDoHistorico(() => rodou.push("a"));
    expect(rodou).toEqual(["a"]);
  });

  it("espera o popstate da volta pedida pela pilha e roda logo depois dele", async () => {
    const { pilha, popstate, voltas } = historicoFalso();
    const rodou: string[] = [];
    const ficha = pilha.abrir("tutorial", () => undefined);
    pilha.fechar(ficha);
    // Decisão ainda agendada: a ação espera.
    pilha.depoisDoHistorico(() => rodou.push("a"));
    expect(rodou).toEqual([]);
    await depoisDoCommit();
    expect(voltas()).toEqual(["voltar:1"]);
    expect(rodou).toEqual([]);
    popstate();
    expect(rodou).toEqual(["a"]);
  });

  it("com a volta já pedida, também espera o popstate", async () => {
    const { pilha, popstate } = historicoFalso();
    const rodou: string[] = [];
    pilha.fechar(pilha.abrir("x", () => undefined));
    await depoisDoCommit();
    pilha.depoisDoHistorico(() => rodou.push("b"));
    expect(rodou).toEqual([]);
    popstate();
    expect(rodou).toEqual(["b"]);
  });

  it("roda logo depois da decisão quando ela não gera volta", async () => {
    const { pilha } = historicoFalso();
    const rodou: string[] = [];
    const baixo = pilha.abrir("baixo", () => undefined);
    pilha.abrir("cima", () => undefined);
    pilha.fechar(baixo);
    pilha.depoisDoHistorico(() => rodou.push("c"));
    expect(rodou).toEqual([]);
    await depoisDoCommit();
    expect(rodou).toEqual(["c"]);
  });
});
