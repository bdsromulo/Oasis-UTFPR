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
