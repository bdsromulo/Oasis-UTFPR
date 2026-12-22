import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extrairLinhas } from "../src/domain/historico/extrair-linhas";
import { nomeLegivel } from "../src/ui/textos";
import { explicarErroDoPdf } from "../src/domain/historico/erro-do-pdf";

// Regras de tela que a bateria de testes de 12/2026 encontrou quebradas.

function telas(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? telas(p) : p.endsWith(".tsx") ? [p] : [];
  });
}
const FONTES = telas("src/ui").map((arquivo) => ({ arquivo, texto: readFileSync(arquivo, "utf8") }));

describe("arquivo que não é histórico", () => {
  it("explica em português quando o arquivo não é PDF", async () => {
    const lixo = new TextEncoder().encode("isto não é um pdf");
    await expect(extrairLinhas(lixo.buffer as ArrayBuffer)).rejects.toThrow(/não abre como PDF/);
  });

  it("explica o PDF com senha e mantém os outros erros", () => {
    expect(explicarErroDoPdf(Object.assign(new Error("No password given"), { name: "PasswordException" })).message).toMatch(/tem senha/);
    const outro = new Error("Este PDF tem 900 páginas.");
    expect(explicarErroDoPdf(outro)).toBe(outro);
  });
});

describe("modais", () => {
  it("toda camada que cobre a tela se anuncia como diálogo", () => {
    for (const { arquivo, texto } of FONTES) {
      // o fundo escuro da mini-grade fica dentro da camada que já é diálogo
      const camadas = (texto.match(/className="fixed inset-0 z-/g) ?? []).length;
      const dialogos = (texto.match(/role="dialog"/g) ?? []).length;
      expect(dialogos, arquivo).toBeGreaterThanOrEqual(camadas);
    }
  });

  it("nenhuma tela usa aviso nativo do navegador", () => {
    for (const { arquivo, texto } of FONTES) {
      expect(/(?<![\w.])(?:window\.)?(?:alert|confirm|prompt)\(/.test(texto), arquivo).toBe(false);
    }
  });
});

it("fonte pequena não vira data:, que a CSP recusa", () => {
  const vite = readFileSync("vite.config.ts", "utf8");
  expect(vite).toContain("\"font-src 'self'\"");
  expect(vite).toContain("assetsInlineLimit");
});

it("todo tom do amarelo usado nas telas existe no tema", () => {
  // tom ausente não gera classe: o texto herdava a cor de baixo e sumia no escuro
  const css = readFileSync("src/index.css", "utf8");
  const usados = new Set(FONTES.flatMap(({ texto }) => [...texto.matchAll(/utfpr-(\d+)/g)].map((m) => m[1])));
  for (const tom of usados) expect(css, `utfpr-${tom}`).toContain(`--color-utfpr-${tom}:`);
});

it("nome de matéria com palavra repetida em seguida aparece uma vez só", () => {
  expect(nomeLegivel("Atividades Complementares Complementares")).toBe("Atividades Complementares");
  expect(nomeLegivel("Otimização, Mod Analíticos E Simulação")).toBe("Otimização, Mod Analíticos e Simulação");
});
