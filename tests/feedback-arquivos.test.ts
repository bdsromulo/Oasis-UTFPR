import { describe, expect, it } from "vitest";
import {
  codificarArquivo,
  nomeDoAnexo,
  recusaDoArquivo,
  recusaPorTamanho,
} from "../src/ui/feedback/arquivos";
import { LIMITES } from "../src/domain/feedback/envio";

const MB = 1024 * 1024;

function arquivo(nome: string, tipo: string, bytes = 10) {
  return new File([new Uint8Array(bytes)], nome, { type: tipo });
}

describe("recusaDoArquivo", () => {
  it("aceita um PNG dentro dos limites", () => {
    expect(recusaDoArquivo(arquivo("print.png", "image/png"), 0)).toBeNull();
  });

  it("recusa HEIC pelo tipo e pela extensão", () => {
    expect(recusaDoArquivo(arquivo("foto.jpg", "image/heic"), 0)).toMatch(/HEIC/);
    expect(recusaDoArquivo(arquivo("IMG_0001.HEIC", ""), 0)).toMatch(/HEIC/);
    expect(recusaDoArquivo(arquivo("IMG_0002.heif", "application/octet-stream"), 0)).toMatch(/HEIC/);
  });

  it("recusa o quarto arquivo", () => {
    expect(recusaDoArquivo(arquivo("quarto.png", "image/png"), 3)).toMatch(/quarto\.png.*3 anexos/);
  });

  it("recusa PDF acima de 5 MB e aceita o que cabe", () => {
    expect(recusaDoArquivo(arquivo("grande.pdf", "application/pdf", 5 * MB + 1), 0)).toMatch(/5 MB/);
    expect(recusaDoArquivo(arquivo("ok.pdf", "application/pdf", 5 * MB), 0)).toBeNull();
  });

  it("recusa tipo fora da lista", () => {
    expect(recusaDoArquivo(arquivo("planilha.xlsx", "application/vnd.ms-excel"), 0)).toMatch(/não é aceito/);
  });

  it("usa a extensão quando o navegador não informa o tipo", () => {
    for (const nome of ["a.png", "b.jpg", "c.JPEG", "d.webp", "e.pdf"]) {
      expect(recusaDoArquivo(arquivo(nome, ""), 0)).toBeNull();
    }
    expect(recusaDoArquivo(arquivo("f.txt", ""), 0)).toMatch(/não é aceito/);
  });
});

describe("recusaPorTamanho", () => {
  it("só recusa o que passou de 5 MB depois da redução", () => {
    expect(recusaPorTamanho("x.png", 5 * MB)).toBeNull();
    expect(recusaPorTamanho("x.png", 5 * MB + 1)).toMatch(/x\.png passou de 5 MB/);
  });
});

describe("nomeDoAnexo", () => {
  it("mantém o nome quando o tipo não mudou", () => {
    expect(nomeDoAnexo("tela.png", "image/png", "image/png")).toBe("tela.png");
  });

  it("troca a extensão para .jpg quando a imagem virou JPEG", () => {
    expect(nomeDoAnexo("tela.grande.png", "image/png", "image/jpeg")).toBe("tela.grande.jpg");
    expect(nomeDoAnexo("sem-extensao", "image/webp", "image/jpeg")).toBe("sem-extensao.jpg");
  });

  it("corta nome longo no limite do script e guarda a extensão", () => {
    // O Apps Script recusa o reporte inteiro com nome de anexo acima de 200 caracteres.
    expect(LIMITES.nomeAnexo).toBe(200);
    const longo = `${"a".repeat(300)}.pdf`;
    const nome = nomeDoAnexo(longo, "application/pdf", "application/pdf");
    expect(nome).toHaveLength(LIMITES.nomeAnexo);
    expect(nome.endsWith(".pdf")).toBe(true);
    expect(nome.startsWith("aaaa")).toBe(true);
  });

  it("corta também depois de trocar a extensão para .jpg", () => {
    const nome = nomeDoAnexo(`${"b".repeat(250)}.png`, "image/png", "image/jpeg");
    expect(nome).toHaveLength(LIMITES.nomeAnexo);
    expect(nome.endsWith(".jpg")).toBe(true);
  });

  it("corta nome longo sem extensão", () => {
    expect(nomeDoAnexo("c".repeat(260), "image/png", "image/png")).toBe("c".repeat(200));
  });

  it("não parte um emoji ao meio no corte", () => {
    // Cada emoji ocupa dois caracteres no JavaScript. O corte cai no meio de um deles.
    const nome = nomeDoAnexo(`${"x".repeat(195)}${"\u{1F600}".repeat(10)}.png`, "image/png", "image/png");
    expect(nome.length).toBeLessThanOrEqual(LIMITES.nomeAnexo);
    expect(nome.endsWith(".png")).toBe(true);
    expect(nome).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });

  it("deixa como está o nome no limite", () => {
    const exato = `${"d".repeat(196)}.png`;
    expect(nomeDoAnexo(exato, "image/png", "image/png")).toBe(exato);
  });
});

describe("codificarArquivo", () => {
  it("devolve base64 sem o prefixo data: e com os bytes de volta intactos", async () => {
    const bytes = new Uint8Array(70_000).map((_, i) => (i * 31) % 256);
    const blob = new Blob([bytes], { type: "image/png" });
    const anexo = await codificarArquivo(blob, "print.png");

    expect(anexo.nome).toBe("print.png");
    expect(anexo.tipo).toBe("image/png");
    expect(anexo.bytes).toBe(70_000);
    expect(anexo.base64.startsWith("data:")).toBe(false);
    expect(anexo.base64).not.toContain(",");
    expect(Buffer.from(anexo.base64, "base64").equals(Buffer.from(bytes))).toBe(true);
  });

  it("deduz o tipo pela extensão quando o blob vem sem tipo", async () => {
    const anexo = await codificarArquivo(new Blob([new Uint8Array(4)]), "documento.pdf");
    expect(anexo.tipo).toBe("application/pdf");
  });
});
