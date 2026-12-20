// Login Google da avaliação de professor (TASK-65).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contaAtual, contaDaUtfpr, esquecerConta, guardarConta, lerCargaDoToken } from "../src/domain/feedback/login";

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

  it("a conta vale até a credencial vencer e some ao esquecer", () => {
    const agora = Date.now();
    const carga = { email: "a@alunos.utfpr.edu.br", hd: "alunos.utfpr.edu.br", email_verified: true };
    expect(guardarConta(token({ ...carga, exp: agora / 1000 + 600 }))).toBe(true);
    expect(contaAtual(agora)?.email).toBe("a@alunos.utfpr.edu.br");
    expect(contaAtual(agora + 590_000)).toBeNull();
    guardarConta(token({ ...carga, exp: agora / 1000 + 600 }));
    esquecerConta();
    expect(contaAtual(agora)).toBeNull();
  });

  it("não guarda conta de fora da UTFPR", () => {
    esquecerConta();
    expect(guardarConta(token({ email: "a@gmail.com", email_verified: true, exp: 9e9 }))).toBe(false);
    expect(contaAtual()).toBeNull();
  });

  it("a credencial não vai para armazenamento nenhum", () => {
    for (const a of ["domain/feedback/login.ts", "ui/feedback/BotaoGoogle.tsx", "ui/feedback/FormularioReview.tsx"]) {
      const fonte = readFileSync(new URL(`../src/${a}`, import.meta.url), "utf8");
      expect(fonte).not.toMatch(/localStorage|sessionStorage|sendBeacon/);
    }
    const rascunho = readFileSync(new URL("../src/domain/feedback/rascunhoReview.ts", import.meta.url), "utf8");
    expect(rascunho).not.toContain("credencial");
  });

  it("trocar de usuário e limpar dados esquecem a conta", () => {
    const app = readFileSync(new URL("../src/ui/App.tsx", import.meta.url), "utf8");
    for (const f of ["handleLimparDados", "handleTrocarUsuario"]) {
      expect(app.split(`function ${f}() {`)[1].split("\n  }")[0]).toContain("esquecerConta()");
    }
  });
});
