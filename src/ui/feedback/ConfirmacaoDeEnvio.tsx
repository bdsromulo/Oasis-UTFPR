// Confirmação de que o envio chegou (TASK-106). O bloco verde é pedido do dono, porque o texto
// solto passava despercebido. O círculo dá uma volta, se fecha e vira o check. O desenho fica em
// `.confirmacao-*`, no index.css, e só muda traço e opacidade.
import type { ReactNode, Ref } from "react";

export function ConfirmacaoDeEnvio(props: { ref?: Ref<HTMLDivElement>; titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return (
    <div
      ref={props.ref}
      tabIndex={-1}
      role="status"
      className="flex flex-col gap-4 rounded-xl bg-emerald-700 p-5 text-white sm:flex-row sm:items-center"
    >
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-14 w-14 shrink-0">
        <circle cx="24" cy="24" r="20" opacity="0.3" />
        <circle cx="24" cy="24" r="20" pathLength="1" transform="rotate(-90 24 24)" className="confirmacao-volta" />
        <polyline points="15 24.5 21.5 31 33.5 18" pathLength="1" className="confirmacao-check" />
      </svg>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-display text-lg font-bold">{props.titulo}</p>
        {props.children}
      </div>
      {props.acao}
    </div>
  );
}
