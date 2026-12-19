import { describe, expect, it } from "vitest";
import { CURSOS, ENG_CONTROLE, ofertaDoSemestre } from "../src/domain/dadosCurso";
import { corrigirAulasNegativas } from "../src/domain/motor/aulasOferta";

/**
 * O PDF de Turmas Abertas 2026/2 de Controle e Automação imprime aulas
 * presenciais negativas em 9 disciplinas (regra R8 de `validate_turmas.py`).
 * A fonte subtrai as assíncronas de um total que já não as incluía. O JSON
 * guarda o valor publicado, e o app corrige na leitura.
 */
describe("aulas presenciais negativas na oferta", () => {
  it("soma as assíncronas de volta quando a fonte imprime negativo", () => {
    const d = { aulas_semanais_presenciais: -4, aulas_semanais_assincronas: 6 };
    corrigirAulasNegativas(d);
    expect(d).toEqual({ aulas_semanais_presenciais: 2, aulas_semanais_assincronas: 6 });
  });

  it("não mexe em valor positivo nem em zero", () => {
    const d = { aulas_semanais_presenciais: 0, aulas_semanais_assincronas: 4 };
    corrigirAulasNegativas(d);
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
