// Espera e falha do guia, usadas enquanto chega o chunk da tela e enquanto
// chegam os dados dela.
import { Botao, CarregadorPontos } from "../componentes";
import { IconWarning } from "../icons";

export function EsperaDoGuia() {
  return (
    <p className="flex items-center gap-3 py-8 text-sm text-zinc-600 dark:text-zinc-300">
      <CarregadorPontos rotulo="Carregando o guia" classe="text-zinc-500 dark:text-zinc-400" />
      <span>Carregando o guia</span>
    </p>
  );
}

export function FalhaDoGuia(props: { onTentarDeNovo: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 py-4 text-sm text-zinc-700 dark:text-zinc-300">
      <p role="alert" className="flex items-start gap-2">
        <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <span>Não deu para carregar o guia. Confira a conexão.</span>
      </p>
      <Botao variante="sutil" classe="min-h-11" onClick={props.onTentarDeNovo}>
        Tentar de novo
      </Botao>
    </div>
  );
}
