import { describe, expect, it } from "vitest";
import matrizJson from "../data/matriz-981.json";
import { descricaoDoCurso } from "../src/domain/cursos";
import { progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import type { Matriz, PerfilAluno, ResumoConjunto } from "../src/domain/tipos";

/**
 * Régua única do "quanto do curso já foi feito".
 *
 * Antes desta função, "Minha situação" e o "Simulador de Formatura" respondiam à
 * mesma pergunta com contas diferentes — 48% contra 54% no mesmo histórico. O
 * simulador somava o `exigido` de cada categoria (3280h, o `cargas.soma`) contra
 * as 3220h do `ch_total_ppc`, e ainda somava a extensão como bloco próprio, sendo
 * que essas horas já vêm embutidas no CHEXT das disciplinas contadas em
 * obrigatórias e optativas.
 *
 * Estes testes fixam a régua oficial: o Quadro Resumo do histórico sobre o
 * `ch_total_ppc` da matriz. Desde 12/2026 as optativas contam por conjunto, até a
 * carga de cada um, e a extensão que o PPC soma por fora das disciplinas entra
 * como parcela própria (ver `progressoGlobalDoCurso`).
 */

const matriz = matrizJson as unknown as Matriz;

function conjunto(cod: string, nome: string, exigido: number, cursado: number): ResumoConjunto {
  return {
    conjunto: cod,
    nome,
    chObrigatoria: exigido,
    chCursadaAprovada: cursado,
    chFaltante: Math.max(0, exigido - cursado),
    chValidada: cursado >= exigido ? exigido : 0,
  };
}

/** Mesmo perfil sintético de `regressao-bsi.test.ts`, onde o desvio foi flagrado. */
function perfilCompleto(): PerfilAluno {
  return {
    nome: "FULANO DE TAL",
    matricula: "0000000",
    curso: "BSI",
    matriz: 981,
    periodo: 6,
    coefAbsoluto: 0.8,
    coefNormalizado: 0.75,
    ingresso: "2023/1",
    cursadas: [],
    aprovadas: new Set<string>(),
    matriculadas: [],
    obrigatoriasFaltantes: [],
    dependencias: [],
    resumoConjuntos: [
      conjunto("1159", "Segundo Estrato", 360, 225),
      conjunto("1161", "Optativas Do Ciclo De Humanidades", 135, 45),
      conjunto("1160", "Terceiro Estrato - Trilhas Em Computação", 345, 225),
    ],
    eletivas: { chCursadaAprovada: 60, chFaltante: 45, chValidada: 60, chTotal: 105 },
    extensao: { chTotal: 330, chCursada: 90, chFaltante: 240 },
    resumoGeral: {
      obrigatorias: { total: 2005, aprovada: 1200, faltante: 805 },
      optativas: { total: 840, aprovada: 285, faltante: 555 },
      eletivas: { total: 105, aprovada: 60, faltante: 45 },
    },
    avisos: [],
  } as unknown as PerfilAluno;
}

describe("progresso global do curso", () => {
  it("usa o Quadro Resumo sobre o ch_total_ppc, com as optativas por conjunto", () => {
    const p = progressoGlobalDoCurso(perfilCompleto(), matriz);
    // 1200 obrigatórias + 495 optativas (225 + 45 + 225, cada conjunto até a
    // própria carga, acima das 285h validadas) + 60 eletivas + 30h de extensão
    expect(p.cumprido).toBe(1785);
    expect(p.total).toBe(3220); // ch_total_ppc, não o cargas.soma de 3280
    expect(p.percentual).toBe(55);
  });

  it("nunca conta as optativas abaixo do que o Portal já validou", () => {
    const perfil = perfilCompleto();
    perfil.resumoGeral!.optativas.aprovada = 700;
    expect(progressoGlobalDoCurso(perfil, matriz).cumprido).toBe(1200 + 700 + 60 + 30);
  });

  it("soma só a extensão que o PPC declara por fora das disciplinas", () => {
    // 981: CHTOTALPPC = SomaCHSemExt + (330 - 60). As 60h das obrigatórias já
    // estão nas horas de disciplina, e só as 270h restantes entram como parcela.
    const comExtensao = (chCursada: number) =>
      progressoGlobalDoCurso(
        { ...perfilCompleto(), extensao: { chTotal: 330, chCursada, chFaltante: 330 - chCursada } } as PerfilAluno,
        matriz,
      ).cumprido;
    expect(comExtensao(0)).toBe(1755);
    expect(comExtensao(60)).toBe(1755);
    expect(comExtensao(90)).toBe(1785);
    expect(comExtensao(330)).toBe(1755 + 270);
    expect(comExtensao(500)).toBe(1755 + 270);
  });

  it("cai para a soma das cursadas quando o histórico não traz Quadro Resumo", () => {
    const perfil = {
      ...perfilCompleto(),
      resumoGeral: null,
      cursadas: [
        { codigo: "A", situacao: "aprovado", cht: 60 },
        { codigo: "B", situacao: "dispensado", cht: 30 },
        { codigo: "C", situacao: "reprovado", cht: 90 },
      ],
    } as unknown as PerfilAluno;
    const p = progressoGlobalDoCurso(perfil, matriz);
    expect(p.cumprido).toBe(90); // reprovada não conta
  });

  it("nunca passa de 100%", () => {
    const perfil = perfilCompleto();
    perfil.resumoGeral!.obrigatorias.aprovada = 99999;
    const p = progressoGlobalDoCurso(perfil, matriz);
    expect(p.cumprido).toBe(3220);
    expect(p.percentual).toBe(100);
  });

  it("devolve zero sem perfil", () => {
    const p = progressoGlobalDoCurso(null, matriz);
    expect(p.cumprido).toBe(0);
    expect(p.percentual).toBe(0);
    expect(p.total).toBe(3220);
  });
});

/**
 * Com o curso inteiro cumprido, a régua fecha exatamente o `ch_total_ppc`.
 *
 * O perfil sintético não tem nenhum conjunto validado pelo Portal (coluna
 * "validada" zerada), que é o caso de quem ainda não fechou um conjunto. Se a
 * régua dependesse dessa coluna, ou ignorasse a extensão somada por fora, alguma
 * matriz ficaria abaixo de 100%.
 */
describe("o curso inteiro cumprido fecha 100% em toda matriz", () => {
  const matrizes = import.meta.glob(["../data/matriz-*.json", "../data/*/matriz-*.json"], {
    eager: true,
    import: "default",
  }) as Record<string, Matriz>;

  it("cobre as dez matrizes", () => {
    expect(Object.values(matrizes).map((m) => m.matriz).sort()).toEqual(
      [806, 823, 844, 962, 968, 970, 973, 976, 978, 981],
    );
  });

  for (const [arquivo, m] of Object.entries(matrizes)) {
    it(`matriz ${m.matriz}`, () => {
      const curso = descricaoDoCurso(m);
      const conjuntos = [
        ...curso.categorias.filter((c) => c.id !== "eletivas").map((c) => c.conjunto),
        ...(curso.gruposOpcao ?? []),
        ...(curso.agregadorTrilhas !== null ? [curso.agregadorTrilhas] : []),
      ];
      const perfil = {
        ...perfilCompleto(),
        matriz: m.matriz,
        resumoConjuntos: conjuntos.map((c) => {
          const ch = m.conjuntos[String(c)].ch;
          return { conjunto: String(c), nome: "", chObrigatoria: ch, chCursadaAprovada: ch, chFaltante: 0, chValidada: 0 };
        }),
        eletivas: null,
        extensao: { chTotal: m.cargas.extensao, chCursada: m.cargas.extensao, chFaltante: 0 },
        resumoGeral: {
          obrigatorias: { total: m.cargas.obrigatorias, aprovada: m.cargas.obrigatorias, faltante: 0 },
          optativas: { total: m.cargas.optativas, aprovada: 0, faltante: m.cargas.optativas, aprovadaTotal: m.cargas.optativas },
          eletivas: { total: m.cargas.eletiva, aprovada: m.cargas.eletiva, faltante: 0 },
        },
      } as unknown as PerfilAluno;
      const p = progressoGlobalDoCurso(perfil, m);
      expect(p.cumprido, arquivo).toBe(m.cargas.ch_total_ppc);
      expect(p.percentual, arquivo).toBe(100);
    });
  }
});
