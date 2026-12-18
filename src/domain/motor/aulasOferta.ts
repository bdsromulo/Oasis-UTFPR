import type { DisciplinaOfertada, OfertaSemestre } from "../tipos";

/**
 * Corrige as aulas presenciais negativas que a fonte publica.
 *
 * O PDF de Turmas Abertas 2026/2 de Controle e Automação imprime, em 9
 * disciplinas, algo como "-4 Aulas semanais presenciais, 6 Aulas semanais
 * assíncronas" (ELT74F). A fonte subtrai as aulas assíncronas de um total que,
 * nessas disciplinas, já não as incluía. Somar as assíncronas de volta dá o
 * número de horários impressos e fecha com a carga da matriz 978 nos 9 casos
 * (ELT74F fica com 2 presenciais e 6 assíncronas, 120h). O JSON guarda o valor
 * publicado (regra R8 de `tools/validate_turmas.py`), e a correção acontece
 * aqui, na leitura, para não sobrescrever a fonte.
 */
export function corrigirAulasNegativas(
  d: Pick<DisciplinaOfertada, "aulas_semanais_presenciais" | "aulas_semanais_assincronas">,
): void {
  const presenciais = d.aulas_semanais_presenciais ?? 0;
  if (presenciais >= 0) return;
  d.aulas_semanais_presenciais = Math.max(0, presenciais + (d.aulas_semanais_assincronas ?? 0));
}

/** Aplica `corrigirAulasNegativas` a todas as disciplinas de uma oferta. */
export function corrigirOferta(oferta: OfertaSemestre): OfertaSemestre {
  for (const d of oferta.disciplinas) corrigirAulasNegativas(d);
  return oferta;
}
