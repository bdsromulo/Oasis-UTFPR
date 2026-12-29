// Os textos dos guias chegam sob demanda, por causa do teto do pacote inicial.
import { GUIAS_POR_MATRIZ, temGuia } from "./indice";
import { resolverGuia } from "./resolver";
import type { ArquivoGuias, GuiaResolvido, TipoGuia } from "./tipos";

const CARREGADORES = {
  geral: () => import("../../../data/guias/geral.json"),
  "sistemas-de-informacao": () => import("../../../data/guias/sistemas-de-informacao.json"),
  "engenharia-de-computacao": () => import("../../../data/guias/engenharia-de-computacao.json"),
};

const pedidos = new Map<keyof typeof CARREGADORES, Promise<ArquivoGuias>>();

function carregarArquivo(nome: keyof typeof CARREGADORES): Promise<ArquivoGuias> {
  let pedido = pedidos.get(nome);
  if (!pedido) {
    pedido = CARREGADORES[nome]().then((m) => m.default as unknown as ArquivoGuias);
    pedidos.set(nome, pedido);
    // Promessa que falhou não fica guardada, para a próxima tentativa baixar de novo.
    pedido.catch(() => pedidos.delete(nome));
  }
  return pedido;
}

export async function carregarGuia(tipo: TipoGuia, matriz: number, hoje: string): Promise<GuiaResolvido> {
  if (!temGuia(tipo, matriz)) throw new Error(`Não há guia de ${tipo} para a matriz ${matriz}.`);
  const [geral, curso] = await Promise.all([
    carregarArquivo("geral"),
    carregarArquivo(GUIAS_POR_MATRIZ[matriz].arquivo),
  ]);
  return resolverGuia(geral, curso, tipo, matriz, hoje);
}
