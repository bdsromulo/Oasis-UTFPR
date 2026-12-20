// Ida e volta do login do Google na mesma aba (BUG-14). O Google não aceita o login em janela
// no iPhone, por causa do bloqueio de rastreamento do sistema.
//
// Antes de sair, guarda dois números sorteados e a matéria da ficha. Na volta, a credencial vem
// depois do # do endereço, que nenhum servidor recebe, e só vale se trouxer os mesmos números.
// A credencial fica só na memória (login.ts).
import { ID_CLIENTE_GOOGLE, guardarConta, lerCargaDoToken } from "./login";

const CHAVE = "oasis.login_pedido.v1";

type Gaveta = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface RetornoLogin {
  /** Matéria cuja avaliação estava aberta. */
  codigo: string;
  resultado: "entrou" | "de-fora" | "falhou";
}

function sortear(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Guarda o pedido e devolve o endereço do Google. `volta` precisa estar cadastrado no Google Cloud. */
export function prepararLogin(codigo: string, volta: string, gaveta: Gaveta = window.sessionStorage): string {
  const pedido = { codigo, state: sortear(), nonce: sortear() };
  gaveta.setItem(CHAVE, JSON.stringify(pedido));
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: ID_CLIENTE_GOOGLE,
    redirect_uri: volta,
    response_type: "id_token",
    scope: "openid email",
    state: pedido.state,
    nonce: pedido.nonce,
    // Quem tem mais de uma conta sempre escolhe. O "*" deixa na lista só as institucionais.
    prompt: "select_account",
    hd: "*",
  })}`;
}

/** Lê a volta do Google. Nulo quando o endereço não responde a um pedido desta aba. */
export function receberLogin(hash: string, gaveta: Gaveta): RetornoLogin | null {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  if (!p.has("state") || (!p.has("id_token") && !p.has("error"))) return null;
  let pedido: { codigo?: unknown; state?: unknown; nonce?: unknown } | null = null;
  try {
    pedido = JSON.parse(gaveta.getItem(CHAVE) ?? "null");
    gaveta.removeItem(CHAVE);
  } catch {
    return null;
  }
  if (!pedido || typeof pedido.codigo !== "string" || !pedido.state || pedido.state !== p.get("state")) return null;

  const credencial = p.get("id_token");
  if (!credencial || !pedido.nonce || lerCargaDoToken(credencial).nonce !== pedido.nonce) {
    return { codigo: pedido.codigo, resultado: "falhou" };
  }
  return { codigo: pedido.codigo, resultado: guardarConta(credencial) ? "entrou" : "de-fora" };
}

/** Roda antes do app montar. Tira a credencial do endereço e do histórico do navegador. */
export function receberLoginDaPagina(): RetornoLogin | null {
  const { hash, pathname, search } = window.location;
  if (!/[#&](id_token|error)=/.test(hash)) return null;
  window.history.replaceState(window.history.state, "", pathname + search);
  try {
    return receberLogin(hash, window.sessionStorage);
  } catch {
    return null;
  }
}
