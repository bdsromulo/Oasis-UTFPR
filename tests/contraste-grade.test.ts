// BUG-08: o texto das matérias na grade precisa de 4,5:1 nos dois temas
// (docs/GUIA-INTERFACE.md §9). A medida usa as cores reais do Tailwind.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CORES_GRADE } from "../src/ui/MiniGrade";
import { CORES } from "../src/ui/telas/Grade";

const tema = readFileSync(
  new URL("../node_modules/tailwindcss/theme.css", import.meta.url),
  "utf8",
);

/** Luminância relativa (WCAG) de uma cor do tema, declarada em OKLCH. */
function luminancia(cor: string): number {
  const m = tema.match(new RegExp(`--color-${cor}: oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)\\)`));
  if (!m) throw new Error(`cor fora do tema: ${cor}`);
  const [L, C, h] = [Number(m[1]) / 100, Number(m[2]), (Number(m[3]) * Math.PI) / 180];
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const n = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * n + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * n - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * n + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, c)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Cor que vale no tema: a do `dark:` quando existe, senão a do tema claro. */
function corDe(classes: string, prop: "bg" | "text", escuro: boolean): string {
  const lista = classes.split(" ");
  const acha = (p: string) => lista.find((c) => c.startsWith(p))?.slice(p.length);
  const cor = (escuro ? acha(`dark:${prop}-`) : undefined) ?? acha(`${prop}-`);
  if (!cor) throw new Error(`sem ${prop} em "${classes}"`);
  return cor;
}

describe.each([
  ["prévia da grade", CORES_GRADE],
  ["Minha grade", CORES],
])("contraste das cores da %s", (_nome, paleta) => {
  it.each(paleta)("%s", (classes) => {
    for (const escuro of [false, true]) {
      const razao = contraste(corDe(classes, "bg", escuro), corDe(classes, "text", escuro));
      expect(razao, escuro ? "tema escuro" : "tema claro").toBeGreaterThanOrEqual(4.5);
    }
  });
});
