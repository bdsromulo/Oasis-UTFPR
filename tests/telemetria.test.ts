import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  caminhoDaTela,
  criarTelemetria,
  medidasDeEntrada,
  telemetria,
  type ContadorGoat,
  type EstadoTela,
} from "../src/ui/telemetria";

/**
 * TASK-92. O endereço do site nunca muda ao trocar de tela, então o
 * GoatCounter só via "/". Estes testes fixam os caminhos virtuais enviados a
 * cada tela e a fila que espera o script do GoatCounter carregar.
 */

const base: EstadoTela = {
  checkinVisivel: false,
  comoUsarAberta: false,
  sobreAberta: false,
  giAberta: false,
  guia: null,
  aba: "situacao",
  abaSituacao: "painel",
  abaPlanejamento: "cursar",
};

describe("caminhoDaTela", () => {
  it("dá um caminho por aba da Situação", () => {
    expect(caminhoDaTela(base)).toBe("/situacao/painel");
    expect(caminhoDaTela({ ...base, abaSituacao: "catalogo" })).toBe("/situacao/catalogo");
    expect(caminhoDaTela({ ...base, abaSituacao: "trilhas" })).toBe("/situacao/trilhas");
  });

  it("dá um caminho por aba do Planejamento", () => {
    expect(caminhoDaTela({ ...base, aba: "planejamento" })).toBe("/planejamento/cursar");
    expect(caminhoDaTela({ ...base, aba: "planejamento", abaPlanejamento: "grade" })).toBe(
      "/planejamento/grade",
    );
  });

  it("dá caminho próprio ao Simulador e ao Match", () => {
    expect(caminhoDaTela({ ...base, aba: "simulador" })).toBe("/simulador");
    expect(caminhoDaTela({ ...base, aba: "match" })).toBe("/match");
  });

  it("mostra o check-in quando ele está visível", () => {
    expect(caminhoDaTela({ ...base, checkinVisivel: true })).toBe("/checkin");
  });

  it("mede o guia só pelo tipo, antes dos outros casos", () => {
    const tudo = { ...base, comoUsarAberta: true, sobreAberta: true, giAberta: true, checkinVisivel: true };
    expect(caminhoDaTela({ ...tudo, guia: "enade" })).toBe("/guia/enade");
  });

  it("segue a mesma precedência de telas cheias do App", () => {
    const tudo = { ...base, comoUsarAberta: true, sobreAberta: true, giAberta: true, checkinVisivel: true };
    expect(caminhoDaTela(tudo)).toBe("/como-usar");
    expect(caminhoDaTela({ ...tudo, comoUsarAberta: false })).toBe("/sobre");
    expect(caminhoDaTela({ ...tudo, comoUsarAberta: false, sobreAberta: false })).toBe(
      "/gestao-informacao",
    );
  });
});

describe("medidasDeEntrada", () => {
  it("não mede nada antes do check-in, mesmo com curso padrão", () => {
    expect(
      medidasDeEntrada({ temPerfil: false, checkinConcluido: false, cursoDoPerfil: null, cursoPreferido: "bsi-981" }),
    ).toEqual({ curso: null, entrada: null });
  });

  it("usa o curso escolhido no check-in do Modo Livre", () => {
    expect(
      medidasDeEntrada({ temPerfil: false, checkinConcluido: true, cursoDoPerfil: null, cursoPreferido: "eng-comp-962" }),
    ).toEqual({ curso: "eng-comp-962", entrada: "modo-livre" });
  });

  it("com histórico, o curso do PDF vence a preferência", () => {
    expect(
      medidasDeEntrada({ temPerfil: true, checkinConcluido: true, cursoDoPerfil: "bsi-806", cursoPreferido: "bsi-981" }),
    ).toEqual({ curso: "bsi-806", entrada: "historico" });
  });

  it("com histórico de matriz desconhecida, cai na preferência", () => {
    expect(
      medidasDeEntrada({ temPerfil: true, checkinConcluido: true, cursoDoPerfil: null, cursoPreferido: "bsi-981" }),
    ).toEqual({ curso: "bsi-981", entrada: "historico" });
  });
});

/** Contador e agenda manuais: o teste decide quando o script "chega". */
function ambiente() {
  const enviados: { path: string; event?: boolean }[] = [];
  const contador: ContadorGoat = { count: (v) => enviados.push(v) };
  let presente = false;
  const agenda: (() => void)[] = [];
  let agendamentos = 0;
  const t = criarTelemetria({
    obterContador: () => (presente ? contador : undefined),
    agendar: (fn) => {
      agendamentos++;
      agenda.push(fn);
    },
  });
  return {
    t,
    enviados,
    chegar: () => {
      presente = true;
    },
    rodarAgenda: () => {
      while (agenda.length) agenda.shift()!();
    },
    agendamentos: () => agendamentos,
  };
}

describe("criarTelemetria", () => {
  it("envia a tela com path e sem event", () => {
    const a = ambiente();
    a.chegar();
    a.t.tela("/simulador");
    expect(a.enviados).toEqual([{ path: "/simulador" }]);
  });

  it("envia evento com event true", () => {
    const a = ambiente();
    a.chegar();
    a.t.evento("curso/bsi-981");
    expect(a.enviados).toEqual([{ path: "curso/bsi-981", event: true }]);
  });

  it("ignora a mesma tela em seguida", () => {
    const a = ambiente();
    a.chegar();
    a.t.tela("/a");
    a.t.tela("/a");
    a.t.tela("/b");
    a.t.tela("/a");
    expect(a.enviados.map((v) => v.path)).toEqual(["/a", "/b", "/a"]);
  });

  it("guarda na fila até o script chegar", () => {
    const a = ambiente();
    a.t.tela("/a");
    a.t.evento("curso/x");
    expect(a.enviados).toEqual([]);
    expect(a.agendamentos()).toBe(1);
    a.chegar();
    a.rodarAgenda();
    expect(a.enviados.map((v) => v.path)).toEqual(["/a", "curso/x"]);
  });

  it("fila limitada a 20", () => {
    const a = ambiente();
    for (let i = 0; i < 25; i++) a.t.evento(`e${i}`);
    a.chegar();
    a.rodarAgenda();
    expect(a.enviados.map((v) => v.path)).toEqual(Array.from({ length: 20 }, (_, i) => `e${i + 5}`));
  });

  it("desiste depois de 40 tentativas sem quebrar", () => {
    const a = ambiente();
    a.t.tela("/a");
    expect(() => a.rodarAgenda()).not.toThrow();
    expect(a.agendamentos()).toBe(40);
    a.chegar();
    a.rodarAgenda();
    expect(a.enviados).toEqual([]);
  });

  it("script que chega depois da desistência ainda recebe envios novos", () => {
    const a = ambiente();
    a.t.tela("/a");
    a.rodarAgenda();
    a.chegar();
    a.t.tela("/match");
    expect(a.enviados).toEqual([{ path: "/match" }]);
    expect(a.agendamentos()).toBe(40);
  });

  it("depois de desistir, sem script, não agenda mais nada", () => {
    const a = ambiente();
    a.t.tela("/a");
    a.rodarAgenda();
    a.t.tela("/b");
    expect(a.agendamentos()).toBe(40);
  });
});

describe("instância real", () => {
  it("não quebra sem window", () => {
    expect(() => telemetria.tela("/x")).not.toThrow();
    expect(() => telemetria.evento("curso/x")).not.toThrow();
  });
});

function fonte(caminho: string): string {
  return readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
}

describe("ligação da medição nas telas", () => {
  it("o App envia a tela visível, o curso e a forma de entrada", () => {
    const app = fonte("src/ui/App.tsx");
    expect(app).toContain("caminhoDaTela(");
    expect(app).toContain("telemetria.tela(");
    expect(app).toContain("medidasDeEntrada(");
  });

  it("o App conta as janelas ao abrir", () => {
    const app = fonte("src/ui/App.tsx");
    expect(app).toContain('useContarJanela(modalConfigAberto, "configuracoes")');
    expect(app).toContain('useContarJanela(modalNovidadesAberto, "novidades")');
    expect(app).toContain('useContarJanela(modalGradeMagica, "grade-magica")');
  });

  it("a grade projetada conta ao abrir", () => {
    expect(fonte("src/ui/telas/ModalGradeProjetada.tsx")).toContain(
      'useContarJanela(aberto, "grade-projetada")',
    );
  });

  it("o Sobre diz o que passa a ser contado", () => {
    const sobre = fonte("src/ui/telas/TelaSobre.tsx");
    expect(sobre).toContain("sem identificar quem acessou");
    expect(sobre).not.toContain("O histórico, o perfil e as grades não fazem parte");
  });
});
