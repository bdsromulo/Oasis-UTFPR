import { beforeAll, describe, expect, it } from "vitest";
import matriz970Json from "../data/design-grafico/matriz-970.json";
import { CURSOS_MAPEADOS } from "../src/domain/catalogo";
import { chextCreditavel, DESIGN_GRAFICO_970, descricaoDoCurso, ehGrupoOpcao } from "../src/domain/cursos";
import {
  carregarMatrizDoCurso,
  carregarOfertasDoCurso,
  DESIGN_GRAFICO,
  dadosDoCursoPorMatriz,
  semestresReaisDoCurso,
} from "../src/domain/dadosCurso";
import { listarElegiveis } from "../src/domain/motor/elegiveis";
import { montarPainel, progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import { simularFormatura } from "../src/domain/motor/simuladorFormatura";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";

/**
 * Rede de proteção de Tecnologia em Design Gráfico, matriz 970.
 *
 * A Consulta não tem camada de texto e a coluna de equivalência sai cortada (ver
 * `tools/validate_matriz_970.py`, A1 e A2). O aluno daqui é fictício.
 */
const matriz = matriz970Json as unknown as Matriz;

/** Fez os três primeiros períodos, menos o DIN83A. */
function perfil970(): PerfilAluno {
  const aprovadas = matriz.disciplinas
    .filter((d) => d.conjunto === null && d.periodo! <= 3 && d.codigo !== "DIN83A" && !d.codigo.startsWith("ENADE"))
    .map((d) => d.codigo);
  return {
    nome: "ALUNO FICTÍCIO",
    matricula: "0000000",
    curso: "217 - Tecn Design Gráfico",
    matriz: 970,
    periodo: 4,
    coefAbsoluto: 0.8,
    coefNormalizado: 0.7,
    ingresso: "1/2025",
    cursadas: [],
    aprovadas: new Set(aprovadas),
    matriculadas: [],
    obrigatoriasFaltantes: matriz.disciplinas
      .filter((d) => d.conjunto === null && !aprovadas.includes(d.codigo) && !d.codigo.startsWith("ENADE"))
      .map((d) => ({ periodo: d.periodo!, codigo: d.codigo, nome: d.nome })),
    dependencias: [],
    resumoConjuntos: [
      {
        conjunto: "1117",
        nome: "Unidades Curriculares Optativas",
        chObrigatoria: 45,
        chCursadaAprovada: 0,
        chFaltante: 45,
        chValidada: 0,
      },
    ],
    eletivas: null,
    extensao: { chTotal: 230, chCursada: 0, chFaltante: 230 },
    resumoGeral: {
      obrigatorias: { total: 1995, cursada: 930, aprovada: 930, faltante: 1065, aprovadaTotal: 930 },
      optativas: { total: 45, cursada: 0, aprovada: 0, faltante: 45, aprovadaTotal: 0 },
      eletivas: { total: 0, aprovada: 0, faltante: 0 },
    },
    avisos: [],
  };
}

beforeAll(async () => {
  await carregarMatrizDoCurso(DESIGN_GRAFICO);
  await carregarOfertasDoCurso(DESIGN_GRAFICO);
});

describe("matriz 970", () => {
  it("preserva os totais declarados no rodapé", () => {
    expect(matriz.matriz).toBe(970);
    expect(matriz.disciplinas).toHaveLength(57);
    expect(matriz.cargas).toMatchObject({
      obrigatorias: 1995,
      optativas: 45,
      extensao: 230,
      eletiva: 0,
      ch_total_ppc: 2270,
    });
    expect(
      matriz.disciplinas.filter((d) => d.conjunto === null).reduce((t, d) => t + d.horas.total, 0),
    ).toBe(1995);
  });

  it("completa as equivalências que saem cortadas no PDF", () => {
    const equivalentes = (codigo: string) =>
      matriz.disciplinas.find((d) => d.codigo === codigo)!.equivalentes.map((e) => e.codigo);
    expect(equivalentes("DIN81A")).toEqual(["DIN7GS"]);
    expect(equivalentes("DIN83A")).toEqual(["CSM44", "DI84D", "DIN7AG"]);
    expect(equivalentes("DIN84A")).toEqual(["DIN7AB"]);
  });
});

describe("curso de Design Gráfico", () => {
  it("é reconhecido pela matriz do histórico e pelo catálogo do câmpus", () => {
    expect(dadosDoCursoPorMatriz(970)?.id).toBe("design-grafico-970");
    expect(descricaoDoCurso(970)).toBe(DESIGN_GRAFICO_970);
    expect(CURSOS_MAPEADOS["curitiba-217"]).toBe("design-grafico");
    expect(semestresReaisDoCurso(DESIGN_GRAFICO)).toEqual(["2026-2", "2026-1", "2025-2"]);
    for (const oferta of Object.values(DESIGN_GRAFICO.ofertas)) {
      expect(oferta.disciplinas.length).toBeGreaterThan(30);
    }
  });

  it("trata o 1117 como grupo de escolha e não credita extensão em disciplina", () => {
    expect(ehGrupoOpcao(DESIGN_GRAFICO_970, 1117)).toBe(true);
    for (const d of matriz.disciplinas) expect(chextCreditavel(matriz, d), d.codigo).toBe(0);
  });

  it("monta o painel como o Quadro Resumo", () => {
    const painel = montarPainel(perfil970(), matriz);
    expect(painel.inconsistencias).toEqual([]);
    expect(painel.trilhas).toEqual([]);
    expect(painel.opcoes).toMatchObject({ exigido: 45, cumprido: 0 });
    expect(painel.extensao).toEqual({ exigido: 230, cumprido: 0 });
    expect(progressoGlobalDoCurso(perfil970(), matriz)).toMatchObject({ cumprido: 930, total: 2270 });
  });

  it("oferece o DIN83A que ficou para trás", () => {
    const codigos = listarElegiveis(perfil970(), matriz, DESIGN_GRAFICO.ofertas["2026-1"]).map((e) => e.oferta?.codigo);
    expect(codigos).toContain("DIN83A");
    expect(codigos).toContain("DIN84A");
    expect(codigos).not.toContain("DIN81A");
  });

  it("projeta a formatura com TCC em ordem e a optativa que falta", () => {
    const sim = simularFormatura(perfil970(), matriz, Object.values(DESIGN_GRAFICO.ofertas), {
      ritmo: 6,
      semestreInicial: "2027-1",
      horizonte: 20,
    });
    const semestreDe = (codigo: string) =>
      sim.semestres.findIndex((s) => s.disciplinas.some((d) => d.codigo === codigo));
    expect(sim.semestreFormatura).not.toBeNull();
    expect(semestreDe("DIN85D")).toBeGreaterThan(semestreDe("DIN84D"));
    expect(semestreDe("DIN86D")).toBeGreaterThan(semestreDe("DIN85D"));
    expect(sim.requisitos.find((r) => r.id === "opcoes")).toMatchObject({ exigido: 45 });
    expect(sim.pendencias.find((p) => p.tipo === "estagio")).toMatchObject({ codigo: "DIN80A", exigido: 360 });
    expect(sim.pendencias.find((p) => p.tipo === "extensao")).toMatchObject({ exigido: 230 });
  });
});
