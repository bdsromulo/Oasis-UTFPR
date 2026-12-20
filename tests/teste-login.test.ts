// Teste descartável do login Google, só no beta (TASK-65, fase 0).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contaDaUtfpr, lerCargaDoToken } from "../src/domain/feedback/login";

const token = (carga: unknown) =>
  ["cabecalho", Buffer.from(JSON.stringify(carga)).toString("base64url"), "assinatura"].join(".");

describe("login Google", () => {
  it("lê a carga do token, com acento", () => {
    const carga = { email: "a@alunos.utfpr.edu.br", hd: "alunos.utfpr.edu.br", email_verified: true, name: "João" };
    expect(lerCargaDoToken(token(carga))).toEqual(carga);
  });

  it("devolve vazio para token estragado", () => {
    expect(lerCargaDoToken("nada")).toEqual({});
    expect(lerCargaDoToken("a.%%%.c")).toEqual({});
  });

  it("aceita só conta verificada de domínio da UTFPR", () => {
    const conta = (hd?: string, email_verified = true) =>
      contaDaUtfpr({ email: `a@${hd ?? "gmail.com"}`, hd, email_verified });
    expect(conta("utfpr.edu.br")).toBe(true);
    expect(conta("alunos.utfpr.edu.br")).toBe(true);
    expect(conta("falsautfpr.edu.br")).toBe(false);
    expect(conta("utfpr.edu.br.exemplo.com")).toBe(false);
    expect(conta(undefined)).toBe(false);
    expect(conta("utfpr.edu.br", false)).toBe(false);
  });

  it("só entra no beta, com ?teste-login, e carrega sob demanda", () => {
    const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
    expect(main).toMatch(/__OASIS_BETA__ && new URLSearchParams\(location\.search\)\.has\("teste-login"\)/);
    expect(main).toContain('import("./ui/feedback/TesteLogin")');
    expect(main).not.toMatch(/from "\.\/ui\/feedback\/TesteLogin"/);
  });

  it("não manda a credencial a lugar nenhum nem a guarda", () => {
    const tela = readFileSync(new URL("../src/ui/feedback/TesteLogin.tsx", import.meta.url), "utf8");
    expect(tela).not.toMatch(/fetch\(|localStorage|sessionStorage|sendBeacon/);
  });
});
