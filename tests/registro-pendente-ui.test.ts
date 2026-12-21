import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import matriz981Json from "../data/matriz-981.json";
import matriz968Json from "../data/eng-eletronica/matriz-968.json";
import { MARCACOES_VAZIAS, type MarcacoesRegistro } from "../src/domain/motor/componentesRegistro";
import { perfilComRegistros } from "../src/domain/motor/presuncao";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";
import { PainelRegistrosPendentes } from "../src/ui/telas/PainelRegistrosPendentes";
import { TelaSituacao } from "../src/ui/telas/Situacao";
import { ProvedorFicha } from "../src/ui/feedback/abrirFicha";

const situacao = (perfil: PerfilAluno, matriz: Matriz) =>
  renderToStaticMarkup(
    createElement(ProvedorFicha, {
      abrir: () => undefined,
      children: createElement(TelaSituacao, { perfil, matriz }),
    }),
  );

/**
 * Interface da TASK-64. Perfil fictício. O que importa aqui é que a declaração
 * do aluno aparece sempre com selo próprio, separada do que o Portal registrou.
 */

const m981 = matriz981Json as unknown as Matriz;
const m968 = matriz968Json as unknown as Matriz;

function perfilFicticio(matriz: Matriz, over: Partial<PerfilAluno> = {}): PerfilAluno {
  const ext = matriz.cargas.extensao;
  return {
    nome: "ALUNO FICTÍCIO",
    matricula: "0000000",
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
    extensao: ext > 0 ? { chTotal: ext, chCursada: 60, chFaltante: ext - 60 } : null,
    resumoGeral: {
      obrigatorias: { total: matriz.cargas.obrigatorias, aprovada: 0, faltante: matriz.cargas.obrigatorias },
      optativas: { total: matriz.cargas.optativas, aprovada: 0, faltante: matriz.cargas.optativas },
      eletivas: { total: matriz.cargas.eletiva, aprovada: 0, faltante: matriz.cargas.eletiva },
    },
    avisos: [],
    ...over,
  };
}

const painel = (perfil: PerfilAluno, matriz: Matriz, marcacoes: MarcacoesRegistro) =>
  renderToStaticMarkup(
    createElement(PainelRegistrosPendentes, { perfil, matriz, marcacoes, onMudar: () => undefined }),
  );

describe("painel do que aguarda registro", () => {
  it("lista estágios, complementares, provas do ENADE e extensão, tudo desmarcado", () => {
    const html = painel(perfilFicticio(m981), m981, MARCACOES_VAZIAS);
    for (const texto of ["ICSX51", "ICSX52", "ICSX50", "ENADEI", "ENADEC", "Extensão Universitária"]) {
      expect(html).toContain(texto);
    }
    expect(html).toContain("ENADE ingressante");
    expect(html).toContain("Sem carga horária");
    expect(html).toContain("60h de 330h registradas no histórico");
    expect(html).not.toContain("Concluído, aguardando registro");
    expect(html).not.toMatch(/checked=""/);
  });

  it("marca com selo próprio e conta no resumo", () => {
    const html = painel(perfilFicticio(m981), m981, {
      componentes: ["ICSX51"],
      extensao: { horas: 40, registradasAoDeclarar: 60 },
    });
    expect(html).toContain("2 itens concluídos, aguardando registro");
    expect(html.match(/Concluído, aguardando registro/g)?.length).toBe(2);
  });

  it("o que o histórico já registra aparece travado, sem selo", () => {
    const html = painel(perfilFicticio(m981, { aprovadas: new Set(["ICSX50"]) }), m981, {
      componentes: ["ICSX50"],
      extensao: null,
    });
    expect(html).toContain("Registrado no histórico");
    expect(html).toMatch(/disabled=""/);
    expect(html).not.toContain("Concluído, aguardando registro");
  });

  it("some quando não há nada a declarar", () => {
    const tudo = perfilFicticio(m968, {
      aprovadas: new Set(["ELS02", "ELS03", "ENADEI", "ENADEC"]),
      extensao: { chTotal: 465, chCursada: 465, chFaltante: 0 },
    });
    expect(painel(tudo, m968, MARCACOES_VAZIAS)).toBe("");
  });

  it("segue as regras de texto do projeto", () => {
    const html = painel(perfilFicticio(m981), m981, MARCACOES_VAZIAS);
    const texto = html.replace(/<[^>]+>/g, " ");
    expect(texto).not.toMatch(/[;—]/);
  });
});

describe("Minha Situação com declaração", () => {
  it("o estágio declarado leva o selo e conta como feito", () => {
    const real = perfilFicticio(m981);
    const derivado = perfilComRegistros(real, { componentes: ["ICSX51"], extensao: null }, m981)!;
    const html = situacao(derivado, m981);
    expect(html).toContain("Concluído, aguardando registro");
    expect(html).toContain("Estágio 1");
    expect(html).toContain("1 a fazer");
  });

  it("a extensão mostra as duas contas", () => {
    const real = perfilFicticio(m981);
    const derivado = perfilComRegistros(
      real,
      { componentes: [], extensao: { horas: 30, registradasAoDeclarar: 60 } },
      m981,
    )!;
    const html = situacao(derivado, m981);
    expect(html).toContain("60h registradas no histórico e");
    expect(html).toContain("30h declaradas por você");
  });
});
