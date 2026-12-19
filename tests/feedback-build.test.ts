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
  const google = "https://accounts.google.com";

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
    expect(linha).toContain(google);
  });

  it("libera o Google Identity Services nas demais diretivas", () => {
    expect(diretiva(config, "script-src")).toContain(google);
    expect(diretiva(config, "style-src")).toContain(google);
    expect(diretiva(config, "frame-src")).toContain(google);
  });
});
