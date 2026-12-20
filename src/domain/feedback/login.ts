// Login com a conta Google da UTFPR (TASK-65, desenho §7.2).
//
// O site só lê o conteúdo da credencial para orientar a tela. Quem confere a assinatura
// é o script que recebe a review. Nada daqui vale como prova de identidade.

/** Identificador de cliente criado pelo dono no Google Cloud (passo D1). É público. */
export const ID_CLIENTE_GOOGLE =
  "828400947701-kbi3jndgffnovvqrrqpi8aoe1nsik44c.apps.googleusercontent.com";

export interface CargaDoToken {
  email?: string;
  hd?: string;
  email_verified?: boolean;
  name?: string;
  aud?: string;
  nonce?: string;
  /** Vencimento, em segundos. */
  exp?: number;
}

export function lerCargaDoToken(token: string): CargaDoToken {
  try {
    const meio = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(meio), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as CargaDoToken;
  } catch {
    return {};
  }
}

/** Conta verificada cujo domínio é utfpr.edu.br ou um subdomínio dele. */
export function contaDaUtfpr(carga: CargaDoToken): boolean {
  return carga.email_verified === true && /(^|\.)utfpr\.edu\.br$/i.test(carga.hd ?? "");
}

export interface ContaGoogle {
  credencial: string;
  email: string;
}

// Só na memória da página. Some ao recarregar ou fechar a aba.
let sessao: (ContaGoogle & { venceEm: number }) | null = null;

/** Folga para a credencial não vencer no meio do envio. */
const FOLGA_MS = 30_000;

/** Guarda a conta se ela for da UTFPR. Devolve se aceitou. */
export function guardarConta(credencial: string): boolean {
  const carga = lerCargaDoToken(credencial);
  if (!carga || !contaDaUtfpr(carga) || !carga.email) return false;
  sessao = { credencial, email: carga.email, venceEm: (carga.exp ?? 0) * 1000 };
  return true;
}

export function contaAtual(agora: number = Date.now()): ContaGoogle | null {
  if (!sessao || agora > sessao.venceEm - FOLGA_MS) return null;
  return { credencial: sessao.credencial, email: sessao.email };
}

export function esquecerConta() {
  sessao = null;
}
