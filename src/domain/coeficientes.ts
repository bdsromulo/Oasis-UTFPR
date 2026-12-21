// Coeficientes de rendimento do Histórico Escolar (TASK-15).
//
// Os dois valores vêm prontos do PDF, com quatro casas e vírgula, e a tela
// mostra exatamente o que o Portal informa. Nada aqui recalcula coeficiente.
//
// A regra de que o normalizado ordena as vagas é o
// Art. 24 do Regulamento da Organização Didático-Pedagógica (Resolução COGEP nº
// 81/2019), registrado em docs/superpowers/plans/2026-12-10-roadmap-expansao.md §2.1.

/** "0,7943", como no Portal. Sem valor no PDF, travessão de célula vazia. */
export function formatarCoeficiente(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return "—";
  return valor.toFixed(4).replace(".", ",");
}

/** Dica do "?" ao lado do CR normalizado. */
export const DICA_CR_NORMALIZADO = "É o CR usado na prioridade de vagas da matrícula.";
