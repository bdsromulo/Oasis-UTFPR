import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CURSOS } from "../src/domain/dadosCurso";
import { descricaoDoCurso, hierarquiaDe } from "../src/domain/cursos";

// TASK-102. O setup global já carregou todas as matrizes. Aqui cada teste importa
// uma instância nova do módulo para ver o estado de antes do download.
async function moduloNovo() {
  vi.resetModules();
  return import("../src/domain/dadosCurso");
}

describe("matrizes sob demanda", () => {
  it("começa com a matriz vazia, mas com o número certo", async () => {
    const m = await moduloNovo();
    for (const c of m.CURSOS) {
      expect(c.matriz.disciplinas, c.id).toHaveLength(0);
      expect(m.matrizPronta(c), c.id).toBe(false);
    }
    expect(m.BSI.matriz.matriz).toBe(981);
    expect(m.ENG_COMP_962.matriz.matriz).toBe(962);
  });

  it("reconhece o curso do histórico antes de baixar qualquer matriz", async () => {
    // O check-in só precisa do número. Se ele dependesse da matriz inteira, o
    // histórico seria recusado como curso desconhecido no primeiro acesso.
    const m = await moduloNovo();
    expect(m.dadosDoCursoPorMatriz(844)?.id).toBe("eng-comp");
    expect(m.dadosDoCursoPorMatriz(976)?.id).toBe("design-976");
    expect(m.dadosDoCursoPorMatriz(123)).toBeNull();
  });

  it("preenche o objeto que o curso já tem, sem trocar a referência", async () => {
    const m = await moduloNovo();
    const antes = m.ENG_CONTROLE.matriz;
    await m.carregarMatrizDoCurso(m.ENG_CONTROLE);
    expect(m.ENG_CONTROLE.matriz).toBe(antes);
    expect(m.matrizPronta(m.ENG_CONTROLE)).toBe(true);
    expect(m.ENG_CONTROLE.matriz.disciplinas.length).toBeGreaterThan(0);
    expect(m.ENG_CONTROLE.matriz.cargas.soma).toBeGreaterThan(0);
    // só o curso pedido
    expect(m.matrizPronta(m.ENG_COMP)).toBe(false);
  });

  it("reaproveita o download em andamento", async () => {
    const m = await moduloNovo();
    const a = m.carregarMatrizDoCurso(m.DESIGN);
    const b = m.carregarMatrizDoCurso(m.DESIGN);
    expect(a).toBe(b);
    await a;
    expect(m.matrizPronta(m.DESIGN)).toBe(true);
  });

  it("depois de pronta, devolve uma promessa que o use() do React lê sem suspender", async () => {
    const m = await moduloNovo();
    await m.carregarMatrizDoCurso(m.BSI);
    const p = m.carregarMatrizDoCurso(m.BSI) as Promise<void> & { status?: string };
    expect(p.status).toBe("fulfilled");
  });

  it("conta o curso da Tier 3 como pronto, porque ele não tem matriz", async () => {
    const m = await moduloNovo();
    const { campusPorId } = await import("../src/domain/catalogo");
    const codigo = campusPorId("curitiba")!.cursos[0].codigo;
    const tier3 = m.dadosDoCurso(`curitiba-${codigo}`);
    expect(tier3.soOferta).toBe(true);
    expect(m.matrizPronta(tier3)).toBe(true);
  });

  it("cada carregador traz a matriz do próprio curso", async () => {
    const m = await moduloNovo();
    await m.carregarTodasMatrizes();
    const numeros = m.CURSOS.map((c) => c.matriz.matriz);
    expect(new Set(numeros).size).toBe(numeros.length);
    for (const c of m.CURSOS) expect(c.matriz.disciplinas.length, c.id).toBeGreaterThan(0);
  });

  it("deixa os JSON de matriz fora do módulo inicial", () => {
    for (const arquivo of ["../src/domain/dadosCurso.ts", "../src/domain/cursos.ts"]) {
      const fonte = readFileSync(new URL(arquivo, import.meta.url), "utf8");
      expect(fonte, arquivo).not.toMatch(/^import .* from "[^"]*matriz-\d+\.json";/m);
    }
  });

  it("a hierarquia escrita em cursos.ts continua igual à da matriz", () => {
    // cursos.ts traz o mapa já escrito para não importar a matriz. Se a matriz
    // mudar a legenda, este teste avisa.
    // Só os cursos que declaram hierarquia. Os outros nunca usaram o mapa.
    const declarados = CURSOS.filter((c) => descricaoDoCurso(c.matriz.matriz).hierarquia);
    expect(declarados.map((c) => c.matriz.matriz).sort()).toEqual([823, 968, 973, 978]);
    for (const c of declarados) {
      const escrita = descricaoDoCurso(c.matriz.matriz).hierarquia;
      expect(escrita, c.id).toEqual(hierarquiaDe(c.matriz.conjuntos));
    }
  });
});

describe("matriz que falha no download", () => {
  it("guarda a falha até o Tentar de novo, e então baixa outra vez", async () => {
    vi.resetModules();
    vi.doMock("../data/design/matriz-976.json", () => {
      throw new Error("sem rede");
    });
    const m = await import("../src/domain/dadosCurso");
    const primeira = m.carregarMatrizDoCurso(m.DESIGN);
    await expect(primeira).rejects.toThrow();
    // O React pede de novo a cada tentativa de desenhar. Tem de ser a mesma promessa.
    expect(m.carregarMatrizDoCurso(m.DESIGN)).toBe(primeira);
    vi.doUnmock("../data/design/matriz-976.json");
    m.esquecerFalhasDeMatriz();
    await m.carregarMatrizDoCurso(m.DESIGN);
    expect(m.matrizPronta(m.DESIGN)).toBe(true);
  });
});
