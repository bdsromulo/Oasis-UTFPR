import { useEffect, useRef } from "react";
import { pilhaDeCamadas } from "./pilhaCamadas";

/**
 * Hook para interceptar o botão voltar do Android e usá-lo para fechar
 * camadas sobrepostas (como Modais, Drawers ou Telas Auxiliares) sem
 * sair da aplicação.
 *
 * Quem está no topo é decidido por `pilhaDeCamadas`, e não por `history.state`.
 * O motivo está documentado lá. O WebKit reflete o `pushState` só na volta
 * seguinte do event loop, e a leitura atrasada fazia o iPhone fechar a camada
 * recém aberta.
 *
 * A pilha é a única ouvinte do `popstate`. Ela distingue a volta que ela mesma
 * pediu do voltar do Android, e por isso fechar a camada de cima pela interface
 * não fecha mais a de baixo.
 *
 * @param aberto Se a camada está atualmente visível/aberta.
 * @param fechar Função para fechar a camada programaticamente.
 * @param id Identificador da camada. Pode repetir numa reabertura. A pilha
 *   distingue cada abertura pela ficha que `abrir` devolve.
 */
export function useCamadaHistorico(aberto: boolean, fechar: () => void, id: string) {
  const fecharRef = useRef(fechar);
  fecharRef.current = fechar;

  useEffect(() => {
    if (!aberto) return;

    const ficha = pilhaDeCamadas.abrir(id, () => fecharRef.current());

    // A pilha adia a decisão sobre o histórico para depois do commit. Quando
    // esta camada fecha no mesmo evento em que OUTRA abre (o menu do celular
    // fechando e "Sobre" abrindo), o React roda esta limpeza ANTES do efeito
    // da camada nova, e a pilha precisa conhecer a de cima antes de decidir.
    return () => pilhaDeCamadas.fechar(ficha);
  }, [aberto, id]);
}
