// Quais guias existem para cada matriz e o endereço de cada um. Fica sem os
// textos, para poder entrar no pacote inicial.
import type { TipoGuia } from "./tipos";

export const TITULO_GUIA: Record<TipoGuia, string> = {
  complementares: "Atividades Complementares",
  extensao: "Extensão",
  estagio: "Estágio",
  enade: "Enade",
};

export const GUIAS_POR_MATRIZ: Record<
  number,
  { arquivo: "sistemas-de-informacao" | "engenharia-de-computacao"; tipos: TipoGuia[] }
> = {
  981: { arquivo: "sistemas-de-informacao", tipos: ["complementares", "extensao", "estagio", "enade"] },
  806: { arquivo: "sistemas-de-informacao", tipos: ["complementares", "estagio", "enade"] },
  962: { arquivo: "engenharia-de-computacao", tipos: ["complementares", "extensao", "estagio", "enade"] },
  844: { arquivo: "engenharia-de-computacao", tipos: ["complementares", "estagio", "enade"] },
};

export function temGuia(tipo: TipoGuia, matriz: number): boolean {
  return GUIAS_POR_MATRIZ[matriz]?.tipos.includes(tipo) ?? false;
}

/** Guia pedido no endereço. Nulo quando o guia ou a matriz não existem. */
export function lerLinkDeGuia(search: string): { tipo: TipoGuia; matriz: number } | null {
  const parametros = new URLSearchParams(search);
  const tipo = parametros.get("guia") as TipoGuia;
  const matriz = Number(parametros.get("matriz"));
  return temGuia(tipo, matriz) ? { tipo, matriz } : null;
}

export function linkDeGuia(tipo: TipoGuia, matriz: number): string {
  return `${import.meta.env.BASE_URL}?guia=${tipo}&matriz=${matriz}`;
}
