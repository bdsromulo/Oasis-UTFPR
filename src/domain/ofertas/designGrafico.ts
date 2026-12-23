import oferta20262Json from "../../../data/ofertas/curitiba/2026-2/217.json";
import oferta20261Json from "../../../data/ofertas/curitiba/2026-1/217.json";
import oferta20252Json from "../../../data/ofertas/curitiba/2025-2/217.json";
import type { OfertaSemestre } from "../tipos";

/**
 * Ofertas de Tecnologia em Design Gráfico (970), num chunk próprio. Só baixa
 * quando alguém usa o curso. Ver `carregarOfertasDoCurso`.
 *
 * Os três semestres vêm das Turmas Abertas do Portal coletadas para o Câmpus
 * Curitiba inteiro (TASK-80), e por isso não há cópia deles em `data/design-grafico/`.
 */
export const OFERTAS_DESIGN_GRAFICO: Record<string, OfertaSemestre> = {
  "2026-2": oferta20262Json as unknown as OfertaSemestre,
  "2026-1": oferta20261Json as unknown as OfertaSemestre,
  "2025-2": oferta20252Json as unknown as OfertaSemestre,
};
