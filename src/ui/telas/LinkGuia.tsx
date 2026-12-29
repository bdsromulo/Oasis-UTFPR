// Atalho para o guia ao lado de uma exigência que tem guia (TASK-23).
import type { ReactNode } from "react";
import { temGuia } from "../../domain/guias/indice";
import type { TipoGuia } from "../../domain/guias/tipos";

export type AbrirGuia = (tipo: TipoGuia, matriz: number) => void;

// O Enade não tem horas a validar.
const ROTULO: Record<TipoGuia, string> = {
  complementares: "Como validar as Atividades Complementares",
  extensao: "Como validar a extensão",
  estagio: "Como validar o estágio",
  enade: "Como funciona o Enade",
};

/** Nulo quando a matriz não tem o guia ou quando a tela não sabe abri-lo. */
export function LinkGuia(props: {
  tipo: TipoGuia;
  matriz: number;
  onAbrir?: AbrirGuia;
  /** no painel há um link por assunto, então o rótulo diz qual é e o texto fica junto do item de cima */
  noPainel?: boolean;
}): ReactNode {
  const { tipo, matriz, onAbrir, noPainel } = props;
  if (!onAbrir || !temGuia(tipo, matriz)) return null;
  const curto = tipo === "enade" ? "Como funciona" : "Como validar";
  return (
    <button
      type="button"
      onClick={() => onAbrir(tipo, matriz)}
      aria-label={ROTULO[tipo]}
      className={`inline-flex min-h-11 cursor-pointer text-xs font-medium text-zinc-700 underline underline-offset-4 transition-colors hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white ${
        noPainel ? "items-start px-2.5 pt-1.5" : "items-center"
      }`}
    >
      {noPainel ? ROTULO[tipo] : curto}
    </button>
  );
}
