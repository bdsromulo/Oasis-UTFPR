// Página da política de privacidade (TASK-65, fase 2, tarefa 6). O Google exige o endereço dela.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ler = (c: string) => readFileSync(new URL(`../${c}`, import.meta.url), "utf8");

describe("política de privacidade", () => {
  const pagina = ler("public/privacidade/index.html");

  it("não carrega nada de fora", () => {
    expect(pagina).not.toMatch(/<script[^>]+src=|<img|<iframe|@import|url\(|<link rel="stylesheet"/);
  });

  it("traz as seções aprovadas e a data", () => {
    expect(pagina).toContain("<h1>Política de privacidade do Oásis UTFPR</h1>");
    for (const t of ["O que fica só no seu navegador", "Reporte de problema", "Matriz e histórico de um curso novo", "Avaliação de professor", "Estatísticas de uso",
      "Serviços que participam", "Como ver, corrigir ou remover", "Mudanças nesta página"]) expect(pagina).toContain(t);
    expect(pagina).toMatch(/Atualizada em \d{1,2} de \S+ de 20\d{2}/);
    expect(pagina).toContain("mailto:oasisutfpr@gmail.com");
  });

  it("volta ao site por caminho relativo, que serve na produção e no beta", () => {
    expect(pagina).toContain('href="../"');
  });

  it("diz o mesmo prazo de limpeza que o receptor aplica", () => {
    expect(ler("tools/apps-script/nucleo.js")).toContain("var PRAZO_LIMPEZA_DIAS = 30;");
    expect(pagina).toContain("30 dias");
  });

  it("tem link no rodapé, no Sobre e no login da avaliação", () => {
    expect(ler("src/ui/componentes.tsx")).toContain("import.meta.env.BASE_URL}privacidade/");
    for (const a of ["App.tsx", "telas/TelaSobre.tsx", "feedback/FormularioReview.tsx", "feedback/FormularioCurso.tsx"]) {
      expect(ler(`src/ui/${a}`)).toContain("<LinkPrivacidade");
    }
  });
});
