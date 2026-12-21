// Pilha das camadas sobrepostas abertas (modais, gavetas, telas auxiliares).
//
// Existe porque a versão anterior perguntava ao navegador, via `history.state`,
// qual camada estava no topo. O WebKit não reflete o `pushState` na mesma
// volta do event loop. No iPhone, Chrome e Safari, a leitura devolvia a camada
// ANTERIOR, o código concluía que a entrada do histórico ainda era dela e
// chamava `history.back()`. O `popstate` resultante fechava a camada recém
// aberta. O menu sumia e a tela escolhida não aparecia.
//
// A ordem das camadas é informação nossa e fica aqui. A decisão fica igual em
// qualquer motor e nunca lê `history.state`. O histórico continua sendo usado
// para o que só ele faz, que é receber o botão voltar do Android.
//
// A pilha também é a única ouvinte do `popstate`. Quando ela mesma volta o
// histórico porque a camada de cima fechou pela interface, o `popstate` dessa
// volta chega depois e não pode fechar a camada de baixo. Com um ouvinte por
// camada, cada um recebia o evento e a de baixo, já no topo, fechava junto. Com
// um ouvinte só, a pilha conta as voltas que pediu e consome o `popstate` de
// cada uma sem fechar nada. O `popstate` que sobra é o voltar do Android e
// fecha só a camada do topo.

/** O que a pilha precisa do histórico do navegador. Injetado para poder testar. */
export interface AcoesHistorico {
  empilhar(id: string): void;
  /** Volta `passos` entradas de uma vez. O navegador entrega um `popstate` só. */
  voltar(passos: number): void;
  /** Registra o ouvinte do `popstate`. A pilha chama uma vez, na primeira abertura. */
  ouvirVoltar(aoVoltar: () => void): void;
}

export interface PilhaCamadas {
  /**
   * Empilha a camada e devolve a ficha desta abertura. `aoVoltar` é chamado
   * quando o voltar do Android fecha esta camada.
   */
  abrir(id: string, aoVoltar: () => void): number;
  /**
   * Fecha por ação da interface (botão X, Esc, troca de camada) ou pela
   * limpeza do efeito depois de um voltar do Android.
   *
   * A decisão sobre o histórico fica para uma microtarefa, depois do commit do
   * React. Quando uma camada fecha no mesmo commit em que OUTRA abre (o menu do
   * celular fechando e "Sobre" abrindo), a limpeza do menu roda antes do efeito
   * da tela nova. Decidindo na hora, a pilha ainda não conheceria a camada de
   * cima e desfaria uma entrada que passou a ser dela, que é o bug do iOS.
   *
   * Na microtarefa, só as camadas fechadas que estão no topo desfazem a entrada
   * delas, todas numa volta só. Uma camada fechada que ficou coberta por outra
   * aberta sai da pilha sem mexer no histórico.
   *
   * Recebe a ficha de `abrir`, e não o id. Assim a limpeza atrasada de uma
   * abertura antiga nunca remove uma abertura nova com o mesmo id.
   */
  fechar(ficha: number): void;
  /**
   * Se a abertura desta ficha é a camada de cima. Uma camada que já pediu para
   * fechar não conta. Serve para o Esc agir só na camada do topo.
   */
  ehTopo(ficha: number): boolean;
  /**
   * Roda `acao` quando o histórico já assentou. Sem decisão agendada e sem
   * volta pendente, roda na hora. Do contrário espera o `popstate` da volta
   * pedida pela pilha, porque o navegador restaura a rolagem da entrada
   * anterior ao entregá-lo e desfaria qualquer rolagem feita antes. Serve para
   * rolar a página logo depois de fechar uma camada.
   */
  depoisDoHistorico(acao: () => void): void;
  /** Só para teste e diagnóstico. */
  camadas(): string[];
}

interface Camada {
  id: string;
  ficha: number;
  aoVoltar: () => void;
  fechando: boolean;
}

export function criarPilhaCamadas(historico: AcoesHistorico): PilhaCamadas {
  const pilha: Camada[] = [];
  let proximaFicha = 1;
  let ouvindo = false;
  let decisaoAgendada = false;
  // Voltas pedidas pela própria pilha cujo `popstate` ainda não chegou.
  let voltasPendentes = 0;
  // Ações que esperam o histórico assentar (ver `depoisDoHistorico`).
  let aguardando: Array<() => void> = [];

  const assentado = () => !decisaoAgendada && voltasPendentes === 0;

  function soltarAguardando() {
    if (!assentado() || aguardando.length === 0) return;
    const acoes = aguardando;
    aguardando = [];
    acoes.forEach((acao) => acao());
  }

  function aoPopstate() {
    if (voltasPendentes > 0) {
      voltasPendentes--;
      soltarAguardando();
      return;
    }
    const topo = pilha.pop();
    topo?.aoVoltar();
  }

  function decidir() {
    decisaoAgendada = false;
    let passos = 0;
    while (pilha.length > 0 && pilha[pilha.length - 1].fechando) {
      pilha.pop();
      passos++;
    }
    for (let i = pilha.length - 1; i >= 0; i--) {
      if (pilha[i].fechando) pilha.splice(i, 1);
    }
    if (passos > 0) {
      voltasPendentes++;
      historico.voltar(passos);
    }
    soltarAguardando();
  }

  return {
    abrir(id, aoVoltar) {
      if (!ouvindo) {
        ouvindo = true;
        historico.ouvirVoltar(aoPopstate);
      }
      const ficha = proximaFicha++;
      pilha.push({ id, ficha, aoVoltar, fechando: false });
      historico.empilhar(id);
      return ficha;
    },
    fechar(ficha) {
      const camada = pilha.find((c) => c.ficha === ficha);
      if (!camada || camada.fechando) return;
      camada.fechando = true;
      if (!decisaoAgendada) {
        decisaoAgendada = true;
        queueMicrotask(decidir);
      }
    },
    ehTopo(ficha) {
      const abertas = pilha.filter((c) => !c.fechando);
      return abertas[abertas.length - 1]?.ficha === ficha;
    },
    depoisDoHistorico(acao) {
      aguardando.push(acao);
      soltarAguardando();
    },
    camadas() {
      return pilha.filter((c) => !c.fechando).map((c) => c.id);
    },
  };
}

/** Pilha da aplicação. Única por página, como o histórico do navegador. */
export const pilhaDeCamadas = criarPilhaCamadas({
  empilhar: (id) => window.history.pushState({ camada: id }, ""),
  voltar: (passos) => window.history.go(-passos),
  ouvirVoltar: (aoVoltar) => window.addEventListener("popstate", aoVoltar),
});
