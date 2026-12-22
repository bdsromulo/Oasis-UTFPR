import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as cursos from "../src/domain/cursos";
import { TelaSobre } from "../src/ui/telas/TelaSobre";
import { renderToStaticMarkup } from "react-dom/server";

const fonte = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");

const matrizes = Object.values(cursos)
  .map((v) => (v as { matriz?: unknown })?.matriz)
  .filter((m): m is number => typeof m === "number");

const sobre = () =>
  renderToStaticMarkup(TelaSobre({ onAbrirGestaoInformacao: () => undefined }));

/** O trecho que lista as matrizes atendidas, em cada texto que promete isso. */
function trecho(caminho: string, de: string, ate: string) {
  const texto = fonte(caminho);
  const inicio = texto.indexOf(de);
  return texto.slice(inicio, texto.indexOf(ate, inicio + de.length));
}

describe("os textos citam todas as matrizes atendidas", () => {
  const listas = {
    "Como usar": trecho("src/ui/telas/TelaComoUsar.tsx", "Hoje o histórico identifica", "regra da matriz correta"),
    "Gestão da Informação": trecho("src/ui/telas/TelaGestaoInformacao.tsx", "Matrizes atendidas (", ")\","),
    README: trecho("README.md", "Hoje cobre", "preservando"),
  };

  it("encontra as nove matrizes registradas", () => {
    expect(matrizes).toHaveLength(9);
  });

  for (const [nome, lista] of Object.entries(listas)) {
    it(nome, () => {
      expect(matrizes.filter((m) => !new RegExp(`\\b${m}\\b`).test(lista))).toEqual([]);
    });
  }

  it("a contagem de Gestão da Informação acompanha", () => {
    expect(fonte("src/ui/telas/TelaGestaoInformacao.tsx")).toContain("Nove matrizes de seis cursos");
  });
});

describe("roadmap do Sobre no lançamento", () => {
  it("dá como entregue o que saiu do plano em dezembro de 2026", () => {
    const html = sobre();
    for (const t of ["Turmas de todos os cursos dos 13 câmpus", "Envio de curso pelo site", "Turma de outro curso na grade", "Componentes que aguardam registro", "Leitura de histórico sem texto"]) {
      const marco = html.slice(html.indexOf("<li", html.lastIndexOf("<li", html.indexOf(t))), html.indexOf(t));
      expect(html, t).toContain(t);
      expect(marco, t).not.toContain("Planejado");
    }
    for (const antigo of ["Todas as Turmas Abertas do Câmpus Curitiba", "Componentes cumpridos fora do histórico"]) expect(html).not.toContain(antigo);
  });

  it("não deixa nada marcado como em teste", () => {
    expect(sobre()).not.toContain("Em teste no beta");
    expect(sobre()).not.toContain("Design e redesign no site oficial");
  });

  it("dá a prévia de grade do Simulador como entregue", () => {
    expect(sobre()).toContain("Prévia da grade no Simulador");
    expect(sobre()).not.toContain("Grade e professores no Simulador");
  });

  it("mantém a escolha de professor no Simulador como planejada", () => {
    expect(sobre()).toContain("Escolher o professor no Simulador");
  });
});

describe("textos sem marca de formatação solta", () => {
  it("nenhuma tela mostra asteriscos de negrito", () => {
    const pasta = new URL("../src/ui/", import.meta.url);
    const soltos = readdirSync(pasta, { recursive: true, encoding: "utf8" })
      .filter((a) => a.endsWith(".tsx"))
      .filter((a) => {
        const semComentarios = readFileSync(new URL(a.replaceAll("\\", "/"), pasta), "utf8")
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/^\s*\/\/.*$/gm, "");
        return /\*\*[^*\n]*[A-Za-zÀ-ú][^*\n]*\*\*/.test(semComentarios);
      });
    expect(soltos).toEqual([]);
  });
});
