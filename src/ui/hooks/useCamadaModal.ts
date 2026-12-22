import { useEffect, useRef } from "react";
import { escDaCamada, useCamadaHistorico } from "./useCamadaHistorico";

/**
 * Comportamento comum de modal: o voltar do Android e o Esc fecham só a camada
 * que está por cima. Mesma assinatura de `useCamadaHistorico`.
 */
export function useCamadaModal(aberto: boolean, fechar: () => void, id: string): void {
  const ehTopo = useCamadaHistorico(aberto, fechar, id);
  const fecharRef = useRef(fechar);
  fecharRef.current = fechar;
  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => escDaCamada(e, ehTopo, () => fecharRef.current());
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto, ehTopo]);
}
