// Texto selecionável do histórico coberto (BUG-34). Todo dado aqui é inventado.
import { describe, expect, it } from "vitest";
import { operacoesDeTexto, trechosVisiveis } from "../src/domain/historico/camadaDeTexto";
import { cobrirLinhas, montarLinhas } from "../src/domain/historico/cobertura";
import { extrairLinhas } from "../src/domain/historico/extrair-linhas";
import { pdfDeImagens } from "../src/domain/historico/pdfDeImagens";

const JPEG = Uint8Array.from(
  Buffer.from(
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z",
    "base64",
  ),
);

const TEXTOS = [
  "Aluno: 9999999 - Aluna Fictícia De Teste",
  "Curso: 236 - Sistemas De Informação Período: 5",
  "Disciplinas Obrigatórias Cursadas",
  "1 ICSF13 Fundamentos De Programação 1 S71 R 6 90 0 8,4 92,0 1 2024",
];
const linhas = montarLinhas(1, TEXTOS.map((str, i) => ({ str, x: 40, y: 780 - i * 20, largura: str.length * 4.3, altura: 8 })));
const mascaras = cobrirLinhas(linhas, { identificar: false, termos: [], marcas: [] });
const gerar = (textos: ReturnType<typeof trechosVisiveis>) =>
  pdfDeImagens([{ jpeg: JPEG, pixels: { largura: 1, altura: 1 }, pontos: { largura: 595, altura: 842 }, textos }]);

describe("texto do histórico coberto", () => {
  it("o PDF gerado devolve o que ficou à mostra, com acento, e nada do que foi coberto", async () => {
    const pdf = gerar(trechosVisiveis(linhas, mascaras, 1, () => true));
    const lidas = (await extrairLinhas(pdf.slice().buffer as ArrayBuffer)).map((l) => l.texto.replace(/\s+/g, " ").trim());
    expect(lidas).toEqual([
      "Curso: 236 - Sistemas De Informação",
      "Disciplinas Obrigatórias Cursadas",
      "1 ICSF13 Fundamentos De Programação 1 S71 R 6 90 0 1 2024",
    ]);
  });

  it("os bytes do arquivo não trazem o texto coberto", () => {
    const cru = Buffer.from(gerar(trechosVisiveis(linhas, mascaras, 1, () => true))).toString("latin1");
    const escrito = [...cru.matchAll(/<([0-9a-f]+)> Tj/g)].map((m) => Buffer.from(m[1], "hex").toString("latin1")).join("");
    expect(escrito).toContain("ICSF13");
    for (const t of ["9999999", "Aluna", "Fict", "8,4", "92,0"]) expect(escrito).not.toContain(t);
  });

  it("letra liberada pela máscara mas ilegível no desenho fica de fora", () => {
    const textos = trechosVisiveis(linhas, mascaras, 1, (l) => l.y !== 740);
    expect(textos.map((t) => t.texto).join("")).not.toContain("Obrigatórias");
    expect(trechosVisiveis(linhas, mascaras, 1, () => false)).toEqual([]);
  });

  it("uma letra tapada tira a palavra toda, e as vizinhas ficam", () => {
    const x = linhas[2].letras[14]!.x;
    const textos = trechosVisiveis(linhas, mascaras, 1, (l) => !(l.y === 740 && l.x === x));
    const lido = textos.filter((t) => t.y === 740).map((t) => t.texto).join("");
    expect(lido).toBe("Disciplinas Cursadas");
  });

  it("mantém o ordinal e separa a ligadura", () => {
    expect(operacoesDeTexto([{ texto: "4º ﬁm", x: 0, y: 0, largura: 20, altura: 8 }])).toContain("<34ba2066696d>");
  });

  it("linha sem máscara e linha de outra página não entram", () => {
    expect(trechosVisiveis(linhas, [], 1, () => true)).toEqual([]);
    expect(trechosVisiveis(linhas, mascaras, 2, () => true)).toEqual([]);
  });

  it("cada palavra ocupa a mesma largura que tem na imagem", () => {
    // 5 letras de 0,6 em corpo 10 medem 30. Para caber em 15, metade.
    expect(operacoesDeTexto([{ texto: "Curso ", x: 1, y: 2, largura: 15, altura: 10 }])).toContain("50.000 Tz 1 0 0 1 1.000 2.000 Tm <437572736f20> Tj");
  });
});
