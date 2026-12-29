// A tela do guia chega por chunk próprio. Fica no JS inicial só a espera, no
// molde da ficha da matéria, para a falha de rede ter "Tentar de novo".
import type { ComponentProps } from "react";
import { Botao, CarregadorPontos } from "../componentes";
import { useModuloSobDemanda, type CacheDeModulo } from "../feedback/abrirFicha";
import type { TelaGuia } from "./TelaGuia";

type Props = ComponentProps<typeof TelaGuia>;

const carregar = () => import("./TelaGuia").then((m) => ({ default: m.TelaGuia }));

const cache: CacheDeModulo<Props> = { componente: null };

export function GuiaSobDemanda(props: Props) {
  const { Componente: Tela, falhou, tentarDeNovo } = useModuloSobDemanda(carregar, cache);
  if (Tela) return <Tela {...props} />;
  if (falhou) {
    return (
      <div className="flex flex-col items-start gap-3 py-4 text-sm text-zinc-700 dark:text-zinc-300">
        <p role="alert">Não deu para abrir o guia. Confira a conexão.</p>
        <Botao variante="sutil" classe="min-h-11" onClick={tentarDeNovo}>
          Tentar de novo
        </Botao>
      </div>
    );
  }
  return (
    <p className="flex items-center gap-3 py-8 text-sm text-zinc-600 dark:text-zinc-300">
      <CarregadorPontos rotulo="Carregando o guia" classe="text-zinc-500 dark:text-zinc-400" />
      <span>Carregando o guia</span>
    </p>
  );
}
