import { useSyncExternalStore } from "react";
import { analytics } from "../analytics";
import { Botao, LinkPrivacidade } from "../componentes";

function useEscolha() {
  return useSyncExternalStore(analytics.assinar, analytics.escolha, analytics.escolha);
}

/**
 * Pergunta do Google Analytics (TASK-112). Não bloqueia a tela, e as duas
 * respostas têm o mesmo peso visual, para a escolha ser livre.
 */
export function AvisoMedicao(props: { acimaDaNavMobile: boolean; acimaDaBarraMobile: boolean }) {
  const escolha = useEscolha();
  if (!analytics.disponivel() || escolha !== null) return null;
  return <CartaoMedicao {...props} onAceitar={analytics.aceitar} onRecusar={analytics.recusar} />;
}

export function CartaoMedicao(props: {
  acimaDaNavMobile: boolean;
  acimaDaBarraMobile: boolean;
  onAceitar: () => void;
  onRecusar: () => void;
}) {
  const altura = props.acimaDaBarraMobile
    ? "bottom-[calc(10rem+env(safe-area-inset-bottom))]"
    : props.acimaDaNavMobile
      ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"
      : "bottom-[calc(0.75rem+env(safe-area-inset-bottom))]";
  return (
    <section
      aria-labelledby="titulo-medicao"
      className={`fixed left-3 right-3 z-40 rounded-xl border border-zinc-200 bg-white p-4 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 sm:right-auto sm:max-w-sm lg:bottom-4 lg:left-4 ${altura}`}
    >
      <h2 id="titulo-medicao" className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        Podemos usar cookies de estatística?
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
        O Google Analytics nos mostra como o Oásis é usado. Histórico, notas e grades não são
        enviados. <LinkPrivacidade />
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Botao onClick={props.onRecusar}>Recusar</Botao>
        <Botao onClick={props.onAceitar}>Aceitar</Botao>
      </div>
    </section>
  );
}

/** Interruptor das Configurações, para mudar a resposta a qualquer momento. */
export function OpcaoMedicao() {
  const ligado = useEscolha() === "aceito";
  if (!analytics.disponivel()) return null;
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
      <div>
        <span className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Estatísticas com o Google Analytics
        </span>
        <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          Usa cookies para contar visitas e telas abertas. Ao desligar, o envio para e os cookies
          são apagados.
        </p>
      </div>
      <button
        type="button"
        aria-label="Estatísticas com o Google Analytics"
        aria-pressed={ligado}
        onClick={ligado ? analytics.recusar : analytics.aceitar}
        className="-my-2 inline-flex h-11 shrink-0 cursor-pointer items-center"
      >
        <span
          className={`relative inline-flex h-6 w-11 rounded-full border-2 border-transparent transition-colors ${
            ligado ? "bg-utfpr-500" : "bg-zinc-300 dark:bg-zinc-700"
          }`}
        >
          <span
            className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${ligado ? "translate-x-5" : ""}`}
          />
        </span>
      </button>
    </div>
  );
}
