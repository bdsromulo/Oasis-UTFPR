// O Portal pode registrar a mesma aprovação duas vezes: a disciplina cursada e a
// consignação automática dela sob um código equivalente do mesmo conjunto.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import matrizJson from "../data/matriz-981.json";
import { extrairLinhas } from "../src/domain/historico/extrair-linhas";
import { parseHistorico } from "../src/domain/historico/parser";
import { semAproveitamentoDuplicado } from "../src/domain/motor/aproveitamento";
import { cumpre } from "../src/domain/motor/elegiveis";
import { criarMapaIdentidade } from "../src/domain/motor/identidade";
import { montarPainel } from "../src/domain/motor/situacao";
import type { DisciplinaCursada, Matriz, PerfilAluno, ResumoConjunto } from "../src/domain/tipos";
import { noAcervo } from "./material";

const matriz = matrizJson as unknown as Matriz;

function cursada(codigo: string, extra: Partial<DisciplinaCursada> = {}): DisciplinaCursada {
  return {
    codigo, nome: "", situacao: "aprovado", origem: "optativa",
    media: 9.2, frequencia: 93.3, cht: 60, ano: 2026, semestre: 1, ...extra,
  };
}

function conjunto(codigo: string, exigida: number, cursadaAprovada: number, faltante: number | "faltantes", validada: number): ResumoConjunto {
  return { conjunto: codigo, nome: codigo, chObrigatoria: exigida, chCursadaAprovada: cursadaAprovada, chFaltante: faltante, chValidada: validada };
}

function perfilCom(cursadas: DisciplinaCursada[], conjuntos: ResumoConjunto[]): PerfilAluno {
  return {
    nome: "ALUNO FICTICIO", matricula: null, curso: "", matriz: 981, periodo: 8,
    coefAbsoluto: null, coefNormalizado: null, ingresso: null,
    cursadas, aprovadas: new Set(cursadas.filter((c) => c.situacao !== "reprovado").map((c) => c.codigo)),
    matriculadas: [], obrigatoriasFaltantes: [], dependencias: [],
    resumoConjuntos: conjuntos, eletivas: null, extensao: null,
    resumoGeral: {
      obrigatorias: { total: 2005, aprovada: 0, faltante: 2005 },
      optativas: { total: 840, cursada: 240, aprovada: 90, faltante: 750, aprovadaTotal: 180 },
      eletivas: { total: 105, aprovada: 0, faltante: 105 },
    },
    avisos: [],
  };
}

const COPIA = cursada("ICSB53", { situacao: "consignado", codigoOriginal: "ICSB56", semestre: 2 });

describe("aproveitamento duplicado", () => {
  const original = perfilCom(
    [COPIA, cursada("ICSB56", { situacao: "reprovado", media: 0.2 }), cursada("ICSB56"), cursada("ICSB60", { media: 8.5 })],
    [conjunto("1160", 345, 390, "faltantes", 180), conjunto("1165", 90, 180, 0, 90)],
  );

  it("fica só com a disciplina cursada e tira a carga repetida", () => {
    const p = semAproveitamentoDuplicado(original, matriz)!;
    expect(p.cursadas.map((c) => c.codigo)).toEqual(["ICSB56", "ICSB56", "ICSB60"]);
    expect(p.resumoConjuntos).toMatchObject([
      { chCursadaAprovada: 330, chFaltante: "faltantes", chValidada: 180 },
      { chCursadaAprovada: 120, chFaltante: 0, chValidada: 90 },
    ]);
    expect(p.resumoGeral?.optativas).toMatchObject({ cursada: 180, aprovada: 75, faltante: 765, aprovadaTotal: 120 });
    expect(montarPainel(p, matriz).blocoOptativo).toMatchObject({ exigido: 345, cumprido: 330 });
    // o equivalente continua cumprido: não volta como sugestão nem trava pré-requisito
    expect(cumpre("ICSB53", p, criarMapaIdentidade(matriz))).toBe(true);
    // o perfil lido do PDF não muda
    expect(original.cursadas).toHaveLength(4);
    expect(original.resumoConjuntos[1].chCursadaAprovada).toBe(180);
  });

  it("reabre a trilha que só fechava com a carga repetida", () => {
    const p = semAproveitamentoDuplicado(
      perfilCom([COPIA, cursada("ICSB56")], [conjunto("1160", 345, 120, "faltantes", 90), conjunto("1165", 90, 120, 0, 90)]),
      matriz,
    )!;
    expect(p.resumoConjuntos).toMatchObject([
      { chCursadaAprovada: 60 },
      { chCursadaAprovada: 60, chFaltante: 30, chValidada: 0 },
    ]);
    expect(p.resumoGeral?.optativas).toMatchObject({ aprovada: 30, faltante: 810 });
    expect(montarPainel(p, matriz).trilhasValidadas).toBe(0);
  });

  it("mantém a consignação quando a original não consta como aprovada", () => {
    const p = perfilCom([COPIA, cursada("ICSB56", { situacao: "reprovado" })], []);
    expect(semAproveitamentoDuplicado(p, matriz)).toBe(p);
  });

  it("não confunde o código que vazou da linha vizinha", () => {
    // o leitor às vezes pega a observação da linha ao lado, e a nota desmente a cópia
    const p = perfilCom([{ ...COPIA, media: 7 }, cursada("ICSB56")], []);
    expect(semAproveitamentoDuplicado(p, matriz)).toBe(p);
  });
});

const REAL = noAcervo("Material Referência BSI 981", "Histórico do Aluno - Rômulo BSI.pdf") ?? "";
describe.skipIf(!existsSync(REAL))("aproveitamento duplicado no histórico real", () => {
  it("ICSB56 conta uma vez na trilha Banco de Dados", async () => {
    const buf = readFileSync(REAL);
    const linhas = await extrairLinhas(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    const p = semAproveitamentoDuplicado(parseHistorico(linhas.map((l) => l.texto)), matriz)!;
    expect(p.cursadas.some((c) => c.codigo === "ICSB53")).toBe(false);
    expect(p.resumoConjuntos.find((r) => r.conjunto === "1165")?.chCursadaAprovada).toBe(120);
    const painel = montarPainel(p, matriz);
    expect(painel.blocoOptativo?.cumprido).toBe(330);
    expect(painel.trilhas.find((t) => t.conjunto === "1165")?.validado).toBe(true);
  });
});
