// A tela do guia chega por chunk próprio. Fica no JS inicial só a espera, no
// molde da ficha da matéria, para a falha de rede ter "Tentar de novo".
import type { ComponentProps } from "react";
import { useModuloSobDemanda, type CacheDeModulo } from "../feedback/abrirFicha";
import { EsperaDoGuia, FalhaDoGuia } from "./EsperaDoGuia";
import type { TelaGuia } from "./TelaGuia";

type Props = ComponentProps<typeof TelaGuia>;

const carregar = () => import("./TelaGuia").then((m) => ({ default: m.TelaGuia }));

const cache: CacheDeModulo<Props> = { componente: null };

export function GuiaSobDemanda(props: Props) {
  const { Componente: Tela, falhou, tentarDeNovo } = useModuloSobDemanda(carregar, cache);
  if (Tela) return <Tela {...props} />;
  return falhou ? <FalhaDoGuia onTentarDeNovo={tentarDeNovo} /> : <EsperaDoGuia />;
}
