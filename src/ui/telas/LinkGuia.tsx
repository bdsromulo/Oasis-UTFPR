// Atalho "Como validar" ao lado de uma exigência que tem guia (TASK-23).
import type { ReactNode } from "react";
import { temGuia, TITULO_GUIA } from "../../domain/guias/indice";
import type { TipoGuia } from "../../domain/guias/tipos";

export type AbrirGuia = (tipo: TipoGuia, matriz: number) => void;

/** Nulo quando a matriz não tem o guia ou quando a tela não sabe abri-lo. */
export function LinkGuia(props: { tipo: TipoGuia; matriz: number; onAbrir?: AbrirGuia }): ReactNode {
  const { tipo, matriz, onAbrir } = props;
  if (!onAbrir || !temGuia(tipo, matriz)) return null;
  return (
    <button
      type="button"
      onClick={() => onAbrir(tipo, matriz)}
      aria-label={`Como validar ${TITULO_GUIA[tipo]}`}
      className="inline-flex min-h-11 cursor-pointer items-center text-xs font-medium text-zinc-700 underline underline-offset-4 transition-colors hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
    >
      Como validar
    </button>
  );
}
