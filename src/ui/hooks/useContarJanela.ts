import { useEffect } from "react";
import { telemetria } from "../telemetria";

/**
 * Conta `janela/<nome>` no GoatCounter cada vez que a janela abre (TASK-92).
 * Fechar não conta.
 */
export function useContarJanela(aberto: boolean, nome: string) {
  useEffect(() => {
    if (aberto) telemetria.evento(`janela/${nome}`);
  }, [aberto, nome]);
}
