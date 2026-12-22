// Aviso fixo enquanto os arquivos seguem (TASK-106). Os segundos contam mesmo com as animações
// do sistema desligadas, para a pessoa ver que o envio continua.
import { useEffect, useState } from "react";
import { CarregadorPontos } from "../componentes";

export type EtapaDoEnvio = "preparando" | "enviando";

const TEXTO: Record<EtapaDoEnvio, string> = {
  preparando: "Preparando os arquivos",
  enviando: "Enviando para o Oásis",
};

export function AvisoDeEnvio(props: { etapa: EtapaDoEnvio }) {
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    const inicio = Date.now();
    const relogio = setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 500);
    // O navegador pergunta antes de fechar a página no meio do envio.
    const segurar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", segurar);
    return () => {
      clearInterval(relogio);
      window.removeEventListener("beforeunload", segurar);
    };
  }, []);
  return (
    <div className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-4 rounded-xl border border-zinc-300 bg-white p-4 text-sm text-zinc-700 shadow-lg lg:bottom-6 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
      <CarregadorPontos rotulo={TEXTO[props.etapa]} classe="text-zinc-900 dark:text-zinc-100" />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">{TEXTO[props.etapa]}</p>
        <p>Não feche esta página. Pode demorar um pouco.</p>
      </div>
      <span aria-hidden="true" className="shrink-0 text-base font-semibold text-zinc-900 dark:text-zinc-100">{segundos} s</span>
    </div>
  );
}
