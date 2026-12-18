import { useCallback, useEffect, useRef } from "react";
import { pilhaDeCamadas } from "./pilhaCamadas";

/** O que `escDaCamada` precisa do evento de teclado. */
interface TeclaEsc {
  key: string;
  defaultPrevented: boolean;
  preventDefault(): void;
}

/**
 * Decide o Esc de uma camada. Fecha só quando a camada é o topo da pilha e
 * ninguém tratou o Esc antes, e marca o evento como tratado.
 *
 * As duas guardas são necessárias. Com duas camadas escutando o Esc na janela
 * (reporte geral e ficha por cima, por exemplo), o React pode aplicar o
 * fechamento da de cima entre um ouvinte e outro. Aí a de baixo já se vê no
 * topo, e só a marca no evento impede que ela feche junto.
 */
export function escDaCamada(e: TeclaEsc, ehTopo: () => boolean, fechar: () => void): void {
  if (e.key !== "Escape" || e.defaultPrevented || !ehTopo()) return;
  e.preventDefault();
  fechar();
}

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
 * @returns Função estável que diz se esta camada está no topo agora. Falsa
 *   enquanto a camada está fechada.
 */
export function useCamadaHistorico(aberto: boolean, fechar: () => void, id: string): () => boolean {
  const fecharRef = useRef(fechar);
  fecharRef.current = fechar;
  const fichaRef = useRef<number | null>(null);

  useEffect(() => {
    if (!aberto) return;

    const ficha = pilhaDeCamadas.abrir(id, () => fecharRef.current());
    fichaRef.current = ficha;

    // A pilha adia a decisão sobre o histórico para depois do commit. Quando
    // esta camada fecha no mesmo evento em que OUTRA abre (o menu do celular
    // fechando e "Sobre" abrindo), o React roda esta limpeza ANTES do efeito
    // da camada nova, e a pilha precisa conhecer a de cima antes de decidir.
    return () => {
      if (fichaRef.current === ficha) fichaRef.current = null;
      pilhaDeCamadas.fechar(ficha);
    };
  }, [aberto, id]);

  return useCallback(() => fichaRef.current !== null && pilhaDeCamadas.ehTopo(fichaRef.current), []);
}
