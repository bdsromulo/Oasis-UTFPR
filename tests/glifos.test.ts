// Posição exata das letras para a tarja do histórico (TASK-106).
import { describe, expect, it } from "vitest";
import { cobrirLinhas, montarLinhas, retangulosDaPagina } from "../src/domain/historico/cobertura";
import { avancosExatos, type Glifo } from "../src/domain/historico/glifos";

const letras = (texto: string, x: number, y = 10): Glifo[] => [...texto].map((c, i) => ({ texto: c, x0: x + i * 5, x1: x + (i + 1) * 5, y }));

describe("avancosExatos", () => {
  it("acha o vão real quando duas colunas vêm num trecho só", () => {
    const a = avancosExatos("100,0 1", 0, 10, 60, [...letras("100,0", 0), ...letras("1", 55)])!;
    expect(a).toHaveLength(8);
    expect(a[4] * 60).toBeCloseTo(20);
    expect(a[5] * 60).toBeCloseTo(25);
    expect(a[6] * 60).toBeCloseTo(55);
    expect(a[7]).toBeCloseTo(1);
  });

  it("divide a ligadura e ignora desenhos de outras linhas", () => {
    const a = avancosExatos("fim", 0, 10, 15, [{ texto: "ﬁ", x0: 0, x1: 10, y: 10 }, ...letras("m", 10), ...letras("x", 0, 40)])!;
    expect(a.map((v) => v * 15)).toEqual([0, 5, 10, 15].map((v) => expect.closeTo(v)));
  });

  it("desiste quando o desenho e o texto não batem", () => {
    expect(avancosExatos("abc", 0, 10, 15, letras("abd", 0))).toBeNull();
    expect(avancosExatos("abc", 0, 10, 15, letras("ab", 0))).toBeNull();
    // Letra mais larga que o declarado é sinal de escala errada.
    expect(avancosExatos("abc", 0, 10, 12, letras("abc", 0))).toBeNull();
    expect(avancosExatos("abc", 0, 10, 0, letras("abc", 0))).toBeNull();
  });

  it("deixa a tarja da frequência longe do semestre", () => {
    const str = "100,0 1";
    const avancos = avancosExatos(str, 0, 10, 40, [...letras("100,0", 0), ...letras("1", 35)])!;
    const linhas = [
      ...montarLinhas(1, [{ str: "Disciplinas Obrigatórias Cursadas", x: 0, y: 90, largura: 100, altura: 8 }]),
      ...montarLinhas(1, [{ str, x: 0, y: 10, largura: 40, altura: 8, avancos }]),
    ];
    const [r] = retangulosDaPagina(linhas, cobrirLinhas(linhas, { identificar: false, termos: [], marcas: [] }), 1);
    expect(r.x + r.largura).toBeGreaterThan(25);
    expect(r.x + r.largura).toBeLessThan(30);
  });
});
