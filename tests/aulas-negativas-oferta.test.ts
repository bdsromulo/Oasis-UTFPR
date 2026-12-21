import "./comOfertas";
import { describe, expect, it } from "vitest";
import type { Turma } from "../src/domain/tipos";
import { CURSOS, ENG_CONTROLE, ofertaDoSemestre } from "../src/domain/dadosCurso";
import { cargaPelasAulas, corrigirAulas } from "../src/domain/motor/aulasOferta";
import { obterCargaHoraria } from "../src/domain/motor/progressoGrade";

/**
 * O PDF de Turmas Abertas 2026/2 de Controle e Automação imprime aulas
 * presenciais negativas em 9 disciplinas (regra R8 de `validate_turmas.py`).
 * A fonte subtrai as assíncronas de um total que já não as incluía. O JSON
 * guarda o valor publicado, e o app corrige na leitura.
 */
describe("aulas presenciais negativas na oferta", () => {
  it("soma as assíncronas de volta quando a fonte imprime negativo", () => {
    const d = { aulas_semanais_presenciais: -4, aulas_semanais_assincronas: 6, turmas: [] };
    corrigirAulas(d);
    expect(d).toMatchObject({ aulas_semanais_presenciais: 2, aulas_semanais_assincronas: 6 });
  });

  it("não mexe em valor positivo nem em zero", () => {
    const d = { aulas_semanais_presenciais: 0, aulas_semanais_assincronas: 4, turmas: [] };
    corrigirAulas(d);
    expect(d.aulas_semanais_presenciais).toBe(0);
  });

  it("a oferta carregada fecha com a carga da matriz 978", () => {
    const of = ofertaDoSemestre(ENG_CONTROLE, "2026-2");
    for (const cod of ["ELT74F", "ELT76F", "ELT78B", "ELT77F", "ELT7DC"]) {
      const d = of.disciplinas.find((x) => x.codigo === cod)!;
      const m = ENG_CONTROLE.matriz.disciplinas.find((x) => x.codigo === cod)!;
      expect(d.aulas_semanais_presenciais).toBeGreaterThan(0);
      expect(((d.aulas_semanais_presenciais ?? 0) + (d.aulas_semanais_assincronas ?? 0)) * 15).toBe(m.horas.total);
    }
  });

  it("nenhuma oferta carregada tem aula negativa", () => {
    for (const c of CURSOS) {
      for (const of of Object.values(c.ofertas)) {
        for (const d of of.disciplinas) {
          expect(d.aulas_semanais_presenciais ?? 0, `${c.id} ${of.semestre} ${d.codigo}`).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});

/**
 * Em muitas disciplinas o Portal desconta as assíncronas duas vezes sem chegar a
 * número negativo. O sinal é a turma ter tantos horários quanto a soma publicada.
 */
describe("assíncronas descontadas em dobro", () => {
  const turma = (n: number, sala = "CB-101") =>
    ({
      horarios: Array.from({ length: n }, (_, i) => ({ dia: 2, turno: "N", aula: i + 1, sala, sede: "Centro" })),
    }) as unknown as Turma;
  const disc = (p: number, a: number, turmas: Turma[]) => ({
    aulas_semanais_presenciais: p,
    aulas_semanais_assincronas: a,
    turmas,
  });

  it("repõe as presenciais quando os horários batem com a soma", () => {
    const d = disc(2, 1, [turma(3)]);
    corrigirAulas(d);
    expect(d.aulas_semanais_presenciais).toBe(3);
    expect(cargaPelasAulas(d)).toBe(60);
  });

  it("não mexe quando os horários batem com as presenciais", () => {
    const d = disc(2, 2, [turma(2)]);
    corrigirAulas(d);
    expect(d.aulas_semanais_presenciais).toBe(2);
  });

  it("usa a turma com menos horários e ignora turma só online", () => {
    const d = disc(2, 1, [turma(2, "D-PTO"), turma(6), turma(3)]);
    corrigirAulas(d);
    expect(d.aulas_semanais_presenciais).toBe(3);
  });

  it("corrigir duas vezes dá o mesmo resultado", () => {
    const d = disc(2, 1, [turma(3)]);
    corrigirAulas(d);
    corrigirAulas(d);
    expect(d.aulas_semanais_presenciais).toBe(3);
  });

  it("toda disciplina com assíncrona fecha com a carga da matriz do curso", () => {
    const erradas: string[] = [];
    let conferidas = 0;
    for (const c of CURSOS) {
      for (const of of Object.values(c.ofertas)) {
        for (const d of of.disciplinas) {
          if (!d.aulas_semanais_assincronas) continue;
          const m = c.matriz.disciplinas.find((x) => x.codigo === d.codigo);
          if (!m?.horas.total) continue;
          conferidas++;
          const horas = cargaPelasAulas(d);
          if (Math.round(horas ?? 0) !== m.horas.total) erradas.push(`${c.id} ${of.semestre} ${d.codigo} ${horas} ${m.horas.total}`);
        }
      }
    }
    expect(conferidas).toBeGreaterThan(40);
    expect(erradas).toEqual([]);
  });

  it("EaD fora da matriz não ganha 4 aulas presenciais que não existem", () => {
    expect(obterCargaHoraria(disc(0, 4, []))).toBe(60);
  });

  it("sem aulas no cabeçalho, a carga é desconhecida e o padrão continua 60h", () => {
    expect(cargaPelasAulas(disc(0, 0, []))).toBeNull();
    expect(obterCargaHoraria(disc(0, 0, []))).toBe(60);
  });
});
