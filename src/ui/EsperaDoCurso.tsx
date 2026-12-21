import { Component, type ReactNode } from "react";
import { esquecerFalhasDeMatriz } from "../domain/dadosCurso";
import { Botao, CarregadorPontos } from "./componentes";

/**
 * O que aparece enquanto a matriz do curso chega (TASK-102). É um chunk pequeno,
 * então na maior parte das vezes a espera nem chega a ser vista.
 */
export function CarregandoCurso() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
      <CarregadorPontos rotulo="Carregando o curso" />
    </div>
  );
}

interface EstadoFalha {
  falhou: boolean;
}

/**
 * Sem rede no meio do download da matriz, a tela diz o que houve e oferece tentar
 * de novo, em vez de ficar em branco. Tentar de novo descarta o download que
 * falhou e remonta o App, que pede a matriz outra vez.
 */
export class FalhaAoCarregarCurso extends Component<{ children: ReactNode }, EstadoFalha> {
  state: EstadoFalha = { falhou: false };

  static getDerivedStateFromError(): EstadoFalha {
    return { falhou: true };
  }

  render() {
    if (!this.state.falhou) return this.props.children;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-50 px-6 text-center dark:bg-zinc-950">
        <p className="max-w-sm text-sm text-zinc-700 dark:text-zinc-300">
          Não conseguimos carregar os dados do curso. Confira a conexão e tente de novo.
        </p>
        <Botao variante="escuro" onClick={() => {
            esquecerFalhasDeMatriz();
            this.setState({ falhou: false });
          }}>
          Tentar de novo
        </Botao>
      </div>
    );
  }
}
