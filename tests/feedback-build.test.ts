import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function fonte(caminho: string) {
  return readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
}

/** Texto de uma diretiva da política, da chave até o fim da linha do array. */
function diretiva(config: string, nome: string) {
  const linha = config.split("\n").find((l) => l.includes(`${nome} `) && l.trim().startsWith("`") || l.includes(`"${nome} `));
  if (!linha) throw new Error(`diretiva ${nome} não encontrada`);
  return linha;
}

describe("versão do site e política de segurança", () => {
  const config = fonte("vite.config.ts");

  it("injeta a versão do site no build", () => {
    expect(config).toContain("__OASIS_VERSAO__");
    expect(config).toContain("git rev-parse --short HEAD");
    expect(typeof __OASIS_VERSAO__).toBe("string");
    expect(__OASIS_VERSAO__.length).toBeGreaterThan(0);
  });

  it("libera o Apps Script no connect-src", () => {
    const linha = diretiva(config, "connect-src");
    expect(linha).toContain("https://script.google.com");
    expect(linha).toContain("https://script.googleusercontent.com");
  });

  it("não carrega nada do login do Google dentro do site, porque ele abre na página do Google", () => {
    for (const d of ["script-src", "style-src", "connect-src", "frame-src"]) {
      expect(diretiva(config, d)).not.toContain("accounts.google.com");
    }
  });
});
