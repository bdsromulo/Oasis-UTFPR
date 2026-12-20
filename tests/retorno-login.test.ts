// Login por redirecionamento (BUG-14). No iPhone o Google não aceita o login em janela.
import { beforeEach, describe, expect, it } from "vitest";
import { contaAtual, esquecerConta, ID_CLIENTE_GOOGLE } from "../src/domain/feedback/login";
import { prepararLogin, receberLogin } from "../src/domain/feedback/retornoLogin";

const VOLTA = "https://bdsromulo.github.io/oasisutfpr-sandbox/";
const CONTA = { email: "a@alunos.utfpr.edu.br", hd: "alunos.utfpr.edu.br", email_verified: true, exp: 9e9 };
let guardado: Map<string, string>;
const gaveta = {
  getItem: (k: string) => guardado.get(k) ?? null,
  setItem: (k: string, v: string) => void guardado.set(k, v),
  removeItem: (k: string) => void guardado.delete(k),
};
const token = (carga: unknown) => `c.${Buffer.from(JSON.stringify(carga)).toString("base64url")}.a`;
const pedir = () => new URL(prepararLogin("ICSF20", VOLTA, gaveta)).searchParams;
const volta = (p: Record<string, string>) => `#${new URLSearchParams(p)}`;

describe("login por redirecionamento", () => {
  beforeEach(() => {
    guardado = new Map();
    esquecerConta();
  });

  it("pede só o e-mail, com escolha de conta e filtro de contas institucionais", () => {
    const p = pedir();
    expect(p.get("client_id")).toBe(ID_CLIENTE_GOOGLE);
    expect(p.get("redirect_uri")).toBe(VOLTA);
    expect(p.get("response_type")).toBe("id_token");
    expect(p.get("scope")).toBe("openid email");
    expect(p.get("prompt")).toBe("select_account");
    expect(p.get("hd")).toBe("*");
    expect(p.get("state")!.length).toBeGreaterThanOrEqual(32);
    expect(p.get("nonce")).not.toBe(p.get("state"));
  });

  it("aceita a volta do próprio pedido e diz qual ficha reabrir", () => {
    const p = pedir();
    const r = receberLogin(volta({ state: p.get("state")!, id_token: token({ ...CONTA, nonce: p.get("nonce") }) }), gaveta);
    expect(r).toEqual({ codigo: "ICSF20", resultado: "entrou" });
    expect(contaAtual()?.email).toBe(CONTA.email);
  });

  it("não guarda a credencial e o pedido só vale uma vez", () => {
    const p = pedir();
    const h = volta({ state: p.get("state")!, id_token: token({ ...CONTA, nonce: p.get("nonce") }) });
    receberLogin(h, gaveta);
    expect(guardado.size).toBe(0);
    esquecerConta();
    expect(receberLogin(h, gaveta)).toBeNull();
    expect(contaAtual()).toBeNull();
  });

  it("recusa credencial que não veio deste pedido", () => {
    const p = pedir();
    expect(receberLogin(volta({ state: "outro", id_token: token({ ...CONTA, nonce: p.get("nonce") }) }), gaveta)).toBeNull();
    const q = pedir();
    const r = receberLogin(volta({ state: q.get("state")!, id_token: token({ ...CONTA, nonce: "outro" }) }), gaveta);
    expect(r?.resultado).toBe("falhou");
    expect(contaAtual()).toBeNull();
  });

  it("avisa conta de fora e desistência", () => {
    const p = pedir();
    const fora = token({ email: "a@gmail.com", email_verified: true, exp: 9e9, nonce: p.get("nonce") });
    expect(receberLogin(volta({ state: p.get("state")!, id_token: fora }), gaveta)?.resultado).toBe("de-fora");
    const q = pedir();
    expect(receberLogin(volta({ state: q.get("state")!, error: "access_denied" }), gaveta)?.resultado).toBe("falhou");
  });

  it("ignora endereço comum", () => {
    expect(receberLogin("", gaveta)).toBeNull();
    expect(receberLogin("#qualquer", gaveta)).toBeNull();
  });
});
