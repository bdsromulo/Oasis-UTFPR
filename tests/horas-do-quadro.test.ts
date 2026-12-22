import { describe, expect, it } from "vitest";
import { descricaoDoCurso, linhagem } from "../src/domain/cursos";
import {
  blocoDaLinha,
  contaComoCumprida,
  copiarQuadro,
  moverExtensao,
  moverHoras,
  type Bloco,
  type QuadroDeHoras,
} from "../src/domain/motor/horasDoQuadro";
import { progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import type { Matriz, PerfilAluno, ResumoConjunto } from "../src/domain/tipos";
import { bsi, NOVE_MATRIZES, perfilBsi } from "./perfilDeAjuste";

/** Conta que move horas entre os blocos do Quadro Resumo (TASK-109). Perfis fictícios. */

const linha = (q: QuadroDeHoras, c: string) => q.resumoConjuntos.find((r) => r.conjunto === c)!;

const segundoEstrato: Bloco = { tipo: "conjunto", conjunto: 1159 };

/** Linha do Resumo Optativas pela fórmula do Portal, validada só quando completa. */
function linhaCom(matriz: Matriz, conjunto: string, cursada: number): ResumoConjunto {
  const { ch, nome } = matriz.conjuntos[conjunto];
  return {
    conjunto,
    nome,
    chObrigatoria: ch,
    chCursadaAprovada: cursada,
    chFaltante: Math.max(0, ch - cursada),
    chValidada: cursada >= ch ? ch : 0,
  };
}

/** Perfil da 981 com o 2º estrato e as optativas do Quadro Resumo nos valores pedidos. */
function comSegundoEstrato(cursada: number, aprovada: number): PerfilAluno {
  const base = perfilBsi();
  return perfilBsi({
    resumoConjuntos: [linhaCom(bsi, "1159", cursada), ...base.resumoConjuntos.slice(1)],
    resumoGeral: {
      ...base.resumoGeral!,
      optativas: { total: 840, aprovada, faltante: 840 - aprovada, cursada, aprovadaTotal: cursada },
    },
  });
}

describe("tirar de um bloco e pôr em outro", () => {
  it("tira de eletivas e põe no 2º estrato", () => {
    const q = copiarQuadro(perfilBsi());
    moverHoras(q, bsi, { tipo: "eletivas" }, -60);
    moverHoras(q, bsi, segundoEstrato, 60);
    expect(q.eletivas).toMatchObject({ chCursadaAprovada: 0, chValidada: 0, chFaltante: 105 });
    expect(q.resumoGeral!.eletivas).toEqual({ total: 105, aprovada: 0, faltante: 105, cursada: 0, aprovadaTotal: 0 });
    expect(linha(q, "1159")).toMatchObject({ chCursadaAprovada: 180, chFaltante: 180 });
    expect(q.resumoGeral!.optativas).toEqual({ total: 840, aprovada: 60, faltante: 780, cursada: 180, aprovadaTotal: 180 });
  });

  it("eletiva sobrando mantém o validado", () => {
    const base = perfilBsi();
    const q = copiarQuadro(
      perfilBsi({
        eletivas: { chTotal: 105, chCursadaAprovada: 195, chFaltante: 0, chValidada: 105 },
        resumoGeral: {
          ...base.resumoGeral!,
          eletivas: { total: 105, aprovada: 105, faltante: 0, cursada: 195, aprovadaTotal: 195 },
        },
      }),
    );
    moverHoras(q, bsi, { tipo: "eletivas" }, -60);
    expect(q.eletivas).toEqual({ chTotal: 105, chCursadaAprovada: 135, chFaltante: 0, chValidada: 105 });
    expect(q.resumoGeral!.eletivas).toEqual({ total: 105, aprovada: 105, faltante: 0, cursada: 135, aprovadaTotal: 135 });

    moverHoras(q, bsi, { tipo: "eletivas" }, -60);
    expect(q.eletivas).toEqual({ chTotal: 105, chCursadaAprovada: 75, chFaltante: 30, chValidada: 75 });
    expect(q.resumoGeral!.eletivas).toEqual({ total: 105, aprovada: 75, faltante: 30, cursada: 75, aprovadaTotal: 75 });
  });

  it("obrigatória que sai volta a faltar", () => {
    const q = copiarQuadro(perfilBsi());
    moverHoras(q, bsi, { tipo: "obrigatorias" }, -60);
    const { obrigatorias } = bsi.cargas;
    expect(q.resumoGeral!.obrigatorias).toEqual({
      total: obrigatorias,
      aprovada: 940,
      faltante: obrigatorias - 940,
      cursada: 940,
      aprovadaTotal: 940,
    });
  });

  it("extensão que sai volta a faltar e nunca fica negativa", () => {
    const q = copiarQuadro(perfilBsi({ extensao: { chTotal: 330, chCursada: 90, chFaltante: 240 } }));
    moverExtensao(q, -30);
    expect(q.extensao).toEqual({ chTotal: 330, chCursada: 60, chFaltante: 270 });
    moverExtensao(q, -90);
    expect(q.extensao).toEqual({ chTotal: 330, chCursada: 0, chFaltante: 330 });
  });
});

describe("conjunto que reabre", () => {
  it("conjunto que fica abaixo do exigido perde a validação e o agregador mantém", () => {
    const base = perfilBsi();
    const agregador: ResumoConjunto = { ...linha(base, "1160"), chCursadaAprovada: 90, chValidada: 90 };
    const q = copiarQuadro(
      perfilBsi({
        resumoConjuntos: [linhaCom(bsi, "1165", 90), agregador],
        resumoGeral: {
          ...base.resumoGeral!,
          optativas: { total: 840, aprovada: 90, faltante: 750, cursada: 90, aprovadaTotal: 90 },
        },
      }),
    );
    moverHoras(q, bsi, { tipo: "conjunto", conjunto: 1165 }, -45);
    expect(linha(q, "1165")).toMatchObject({ chCursadaAprovada: 45, chFaltante: 45, chValidada: 0 });
    expect(linha(q, "1160")).toMatchObject({ chCursadaAprovada: 45, chFaltante: "faltantes", chValidada: 90 });
    expect(q.resumoGeral!.optativas).toEqual({ total: 840, aprovada: 45, faltante: 795, cursada: 45, aprovadaTotal: 45 });
  });

  it("conjunto que continua completo mantém a validação e o total optativo", () => {
    const q = copiarQuadro(comSegundoEstrato(420, 360));
    moverHoras(q, bsi, segundoEstrato, -60);
    expect(linha(q, "1159")).toMatchObject({ chCursadaAprovada: 360, chFaltante: 0, chValidada: 360 });
    expect(q.resumoGeral!.optativas).toMatchObject({ aprovada: 360, faltante: 480, cursada: 360 });
  });

  it("o total optativo perde só o que passa a faltar no requisito", () => {
    const q = copiarQuadro(comSegundoEstrato(390, 360));
    moverHoras(q, bsi, segundoEstrato, -60);
    expect(linha(q, "1159")).toMatchObject({ chCursadaAprovada: 330, chFaltante: 30, chValidada: 0 });
    expect(q.resumoGeral!.optativas).toMatchObject({ aprovada: 330, faltante: 510, cursada: 330 });
  });

  it("o total optativo não fica negativo quando o Portal ainda não validou o conjunto", () => {
    const q = copiarQuadro(perfilBsi());
    moverHoras(q, bsi, segundoEstrato, -60);
    expect(linha(q, "1159")).toMatchObject({ chCursadaAprovada: 60, chFaltante: 300 });
    expect(q.resumoGeral!.optativas).toEqual({ total: 840, aprovada: 0, faltante: 840, cursada: 60, aprovadaTotal: 60 });
  });

  // Resumo Optativas não lido ou lido pela metade, comum em PDF por imagem.
  describe("sem a linha do requisito no histórico", () => {
    it("tirar do 2º estrato desce o total optativo e não cria a linha", () => {
      const q = copiarQuadro({ ...comSegundoEstrato(360, 360), resumoConjuntos: [] });
      moverHoras(q, bsi, segundoEstrato, -60);
      expect(q.resumoConjuntos).toEqual([]);
      expect(q.resumoGeral!.optativas).toEqual({ total: 840, aprovada: 300, faltante: 540, cursada: 300, aprovadaTotal: 300 });
    });

    it("mover para obrigatórias não aumenta o progresso do curso", () => {
      const perfil = { ...comSegundoEstrato(360, 360), resumoConjuntos: [] };
      const q = copiarQuadro(perfil);
      moverHoras(q, bsi, segundoEstrato, -60);
      moverHoras(q, bsi, { tipo: "obrigatorias" }, 60);
      expect(progressoGlobalDoCurso({ ...perfil, ...q }, bsi).cumprido).toBe(progressoGlobalDoCurso(perfil, bsi).cumprido);
    });

    it("trilha com linha própria e sem a do agregador também desce o total", () => {
      const q = copiarQuadro({ ...comSegundoEstrato(90, 90), resumoConjuntos: [linhaCom(bsi, "1165", 90)] });
      moverHoras(q, bsi, { tipo: "conjunto", conjunto: 1165 }, -45);
      expect(q.resumoConjuntos.map((l) => l.conjunto)).toEqual(["1165"]);
      expect(linha(q, "1165")).toMatchObject({ chCursadaAprovada: 45, chFaltante: 45, chValidada: 0 });
      expect(q.resumoGeral!.optativas).toEqual({ total: 840, aprovada: 45, faltante: 795, cursada: 45, aprovadaTotal: 45 });
    });
  });
});

describe("optativa de conjunto desconhecido", () => {
  it("mexe só no total optativo", () => {
    const perfil = comSegundoEstrato(360, 360);
    const q = copiarQuadro(perfil);
    moverHoras(q, bsi, { tipo: "optativas" }, -60);
    expect(q.resumoGeral!.optativas).toEqual({ total: 840, aprovada: 300, faltante: 540, cursada: 300, aprovadaTotal: 300 });
    expect(q.resumoConjuntos).toEqual(perfil.resumoConjuntos);
    expect(q.resumoGeral!.obrigatorias).toEqual(perfil.resumoGeral!.obrigatorias);
    expect(q.resumoGeral!.eletivas).toEqual(perfil.resumoGeral!.eletivas);
  });
});

describe("pool de eletivas declarada como conjunto", () => {
  it("o 1199 da 981 move eletivas e não toca nas optativas", () => {
    const perfil = perfilBsi();
    const q = copiarQuadro(perfil);
    moverHoras(q, bsi, { tipo: "conjunto", conjunto: 1199 }, 30);
    expect(q.eletivas).toEqual({ chTotal: 105, chCursadaAprovada: 90, chFaltante: 15, chValidada: 90 });
    expect(q.resumoGeral!.eletivas).toEqual({ total: 105, aprovada: 90, faltante: 15, cursada: 90, aprovadaTotal: 90 });
    expect(q.resumoGeral!.optativas).toEqual(perfil.resumoGeral!.optativas);
    expect(q.resumoConjuntos).toEqual(perfil.resumoConjuntos);
  });
});

describe("ida e volta", () => {
  // Vazio, com 30h por cumprir (60h passam do exigido) e completo.
  const pontos: [string, (ch: number) => number][] = [
    ["vazio", () => 0],
    ["quase completo", (ch) => Math.max(0, ch - 30)],
    ["completo", (ch) => ch],
  ];

  function perfilNoPonto(matriz: Matriz, cursada: (ch: number) => number): PerfilAluno {
    const { optativas } = matriz.cargas;
    const aprovada = cursada(optativas);
    const agregador = String(descricaoDoCurso(matriz).agregadorTrilhas);
    return perfilBsi({
      resumoConjuntos: Object.entries(matriz.conjuntos).map(([c, { ch }]) => {
        const l = linhaCom(matriz, c, cursada(ch));
        // O Portal escreve "Faltantes" na linha que valida em partes.
        return c === agregador ? { ...l, chFaltante: "faltantes" as const } : l;
      }),
      resumoGeral: {
        ...perfilBsi().resumoGeral!,
        optativas: { total: optativas, aprovada, faltante: optativas - aprovada, cursada: aprovada, aprovadaTotal: aprovada },
      },
    });
  }

  describe.each(pontos)("com o quadro %s", (_, cursada) => {
    it.each(NOVE_MATRIZES)("na %s devolve o quadro inicial em todo conjunto", (_, matriz) => {
      const inicial = copiarQuadro(perfilNoPonto(matriz, cursada));
      const curso = descricaoDoCurso(matriz);
      for (const conjunto of Object.keys(matriz.conjuntos)) {
        const q = structuredClone(inicial);
        const bloco: Bloco = { tipo: "conjunto", conjunto: Number(conjunto) };
        moverHoras(q, matriz, bloco, 60);
        if (matriz === bsi && conjunto === "1199") {
          expect(q.eletivas!.chCursadaAprovada).toBe(inicial.eletivas!.chCursadaAprovada + 60);
          expect(q.resumoConjuntos).toEqual(inicial.resumoConjuntos);
        } else {
          for (const c of linhagem(curso, Number(conjunto))) {
            expect(linha(q, String(c)).chCursadaAprovada).toBe(linha(inicial, String(c)).chCursadaAprovada + 60);
          }
        }
        moverHoras(q, matriz, bloco, -60);
        expect(q, `conjunto ${conjunto}`).toEqual(inicial);
      }
    });
  });

  it.each<Bloco>([{ tipo: "obrigatorias" }, { tipo: "eletivas" }, { tipo: "optativas" }])(
    "devolve o quadro inicial em $tipo",
    (bloco) => {
      const inicial = copiarQuadro(perfilBsi());
      const q = structuredClone(inicial);
      moverHoras(q, bsi, bloco, 60);
      expect(q).not.toEqual(inicial);
      moverHoras(q, bsi, bloco, -60);
      expect(q).toEqual(inicial);
    },
  );

  it("devolve a extensão inicial", () => {
    const q = copiarQuadro(perfilBsi());
    moverExtensao(q, 30);
    expect(q.extensao).toEqual({ chTotal: 330, chCursada: 30, chFaltante: 300 });
    moverExtensao(q, -30);
    expect(q.extensao).toEqual({ chTotal: 330, chCursada: 0, chFaltante: 330 });
  });
});

describe("cópia do quadro", () => {
  it("não altera o perfil recebido", () => {
    const perfil = perfilBsi();
    const antes = JSON.stringify(perfil);
    const q = copiarQuadro(perfil);
    moverHoras(q, bsi, { tipo: "obrigatorias" }, 60);
    moverHoras(q, bsi, { tipo: "eletivas" }, -60);
    moverHoras(q, bsi, segundoEstrato, 60);
    moverHoras(q, bsi, { tipo: "conjunto", conjunto: 1165 }, 45);
    moverExtensao(q, 30);
    expect(JSON.stringify(perfil)).toBe(antes);
  });

  it("aceita perfil sem Quadro Resumo, sem eletivas e sem extensão", () => {
    const q = copiarQuadro(perfilBsi({ resumoGeral: null, eletivas: null, extensao: null }));
    moverHoras(q, bsi, { tipo: "eletivas" }, 60);
    moverHoras(q, bsi, { tipo: "obrigatorias" }, 60);
    moverHoras(q, bsi, { tipo: "optativas" }, 60);
    moverHoras(q, bsi, segundoEstrato, 60);
    moverExtensao(q, 30);
    expect(q).toMatchObject({ resumoGeral: null, eletivas: null, extensao: null });
    expect(linha(q, "1159").chCursadaAprovada).toBe(180);
  });
});

describe("bloco de uma linha do histórico", () => {
  it.each([
    ["eletiva, mesmo que a matriz conheça o código", "IF69D", "eletiva", { tipo: "eletivas" }],
    ["obrigatória", "ICSE30", "obrigatoria", { tipo: "obrigatorias" }],
    ["optativa pelo código próprio", "ICSV30", "optativa", segundoEstrato],
    ["optativa pelo código equivalente", "IF69D", "optativa", segundoEstrato],
    ["optativa da pool de eletivas da matriz", "QB54B", "optativa", { tipo: "eletivas" }],
    ["optativa que a matriz não tem", "XXX999", "optativa", { tipo: "optativas" }],
    ["optativa que a matriz tem como obrigatória", "ICSE30", "optativa", { tipo: "optativas" }],
  ] as const)("%s", (_, codigo, origem, bloco) => {
    expect(blocoDaLinha(bsi, { codigo, origem })).toEqual(bloco);
  });
});

it("só aprovado, consignado e dispensado contam como cumprida", () => {
  const situacoes = ["aprovado", "consignado", "dispensado", "reprovado", "cancelado", "cursando"] as const;
  expect(situacoes.filter(contaComoCumprida)).toEqual(["aprovado", "consignado", "dispensado"]);
});
