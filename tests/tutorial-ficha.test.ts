// Tutorial da ficha e das avaliações (TASK-100).
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ModalNovidades } from "../src/ui/telas/ModalNovidades";
import { TutorialFicha, passoDoGesto, telasDoTutorial } from "../src/ui/telas/TutorialFicha";

const ids = (comAvaliacao: boolean) => telasDoTutorial(comAvaliacao).map((t) => t.id);
const desenhar = (inicial: number, comAvaliacao = true) =>
  renderToStaticMarkup(createElement(TutorialFicha, { comAvaliacao, inicial, onFechar: () => undefined }));

describe("telas do tutorial", () => {
  it("tem as cinco telas aprovadas, nesta ordem", () => {
    expect(ids(true)).toEqual(["capa", "ficha", "ler", "avaliar", "reportar"]);
  });

  it("curso sem avaliação começa na ficha e não ouve falar dela", () => {
    expect(ids(false)).toEqual(["ficha", "reportar"]);
    expect(desenhar(0, false) + desenhar(1, false)).not.toMatch(/avalia/i);
  });

  it("ensina que a busca abre a ficha de qualquer matéria do curso, em todo curso", () => {
    for (const html of [desenhar(1), desenhar(0, false)]) {
      expect(html).toContain("qualquer matéria do curso");
      expect(html).toContain("lupa");
    }
  });

  it("a capa oferece seguir ou sair", () => {
    expect(desenhar(0)).toContain("Ver como funciona");
    expect(desenhar(0)).toContain("Agora não");
  });

  it("no meio tem as duas setas e Pular, e no fim tem Concluir", () => {
    const meio = desenhar(2);
    for (const t of ['aria-label="Tela anterior"', 'aria-label="Próxima tela"', "Pular", "Tela 3 de 5"]) expect(meio).toContain(t);
    const fim = desenhar(4);
    expect(fim).toContain("Concluir");
    expect(fim).not.toContain('aria-label="Próxima tela"');
  });

  it("diz quem pode avaliar e o que não é publicado", () => {
    const html = desenhar(3);
    expect(html).toContain("UTFPR");
    expect(html).toContain("não é publicado");
    expect(html).toContain("concluiu");
  });

  it("o desenho é só ilustração, sem botão falso para o teclado ou o leitor de tela", () => {
    for (let i = 0; i < 5; i++) {
      const desenho = desenhar(i).split('data-desenho="true"')[1].split("<h2")[0];
      expect(desenho).not.toMatch(/<(button|a|input)\b/);
    }
  });
});

describe("atalho para o menu do semestre", () => {
  const iAvaliar = ids(true).indexOf("avaliar");
  it("com histórico, o passo de avaliar leva ao menu", () => {
    const html = renderToStaticMarkup(
      createElement(TutorialFicha, {
        comAvaliacao: true,
        inicial: iAvaliar,
        onFechar: () => undefined,
        onAvaliarSemestre: () => undefined,
        rotuloSemestre: "2026.2",
      }),
    );
    expect(html).toContain("Avaliar meus professores de 2026.2");
  });
  it("sem histórico, o botão não aparece", () => {
    expect(desenhar(iAvaliar)).not.toContain("Avaliar meus professores");
  });
});

describe("gesto de deslizar", () => {
  it("para a esquerda avança, para a direita volta, e rolar não conta", () => {
    expect(passoDoGesto(-80, 10)).toBe(1);
    expect(passoDoGesto(80, 10)).toBe(-1);
    expect(passoDoGesto(-20, 0)).toBe(0);
    expect(passoDoGesto(-80, 120)).toBe(0);
  });
});

describe("como o tutorial aparece", () => {
  const app = readFileSync(new URL("../src/ui/App.tsx", import.meta.url), "utf8");

  it("abre sozinho no lugar das Novidades", () => {
    expect(app).toContain("if (checkinConcluido && !soOferta && !tutorialVisto && !retornoLogin) setTutorialAberto(true)");
    expect(app).not.toContain("if (checkinConcluido && !novidadesLidas) setModalNovidadesAberto(true)");
  });

  it("pode ser revisto pelas Novidades e por Como usar", () => {
    const html = renderToStaticMarkup(
      createElement(ModalNovidades, { aberto: true, onFechar: () => undefined, onVerTutorial: () => undefined }),
    );
    expect(html).toContain("Ver passo a passo");
    expect(app).toContain("<TelaComoUsar onVerTutorial=");
  });
});
