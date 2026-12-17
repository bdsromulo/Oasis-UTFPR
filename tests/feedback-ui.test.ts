import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Contratos do formulário de reporte (TASK-65), lidos do código-fonte no molde
// de mobile-ui.test.ts. O comportamento de envio é testado no domínio.

function fonte(caminho: string) {
  return readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
}

const RAIZ_SRC = fileURLToPath(new URL("../src", import.meta.url));

function arquivosSrc(dir = RAIZ_SRC): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivosSrc(caminho);
    return /\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

describe("formulário de reporte", () => {
  const form = fonte("src/ui/feedback/FormularioReporte.tsx");

  it("prende o rodapé de envio acima da área segura e mantém alvos de 44 px", () => {
    expect(form).toContain("env(safe-area-inset-bottom)");
    expect(form).toContain("sticky bottom-0");
    expect(form).toContain("min-h-11");
  });

  it("esconde o campo isca de quem usa leitor de tela e de quem navega por Tab", () => {
    expect(form).toContain('aria-hidden="true"');
    expect(form).toContain("tabIndex={-1}");
    expect(form).toContain('autoComplete="off"');
  });

  it("ignora o segundo clique e mostra o carregador durante o envio", () => {
    expect(form).toContain("useRef");
    expect(form).toContain("CarregadorPontos");
    expect(form).toContain("enviarReporte(");
  });

  it("aceita só os tipos de anexo dos limites do reporte", () => {
    expect(form).toMatch(/accept=\{LIMITES\.tipos\.join\(/);
  });

  it("confere a cópia do Oásis com a identidade original antes de mandar", () => {
    expect(form).toContain("conferirLimpeza(props.identidade");
    expect(form).toContain("limparSavefile(");
  });

  it("guarda o que foi digitado quando o envio falha e oferece o e-mail", () => {
    expect(form).toContain("Tentar de novo");
    expect(form).toContain("EMAIL_CONTATO");
    expect(form).toContain("Recebido. Obrigado por avisar.");
  });

  it("fica fora do JS inicial, sem import estático em nenhum módulo", () => {
    const estaticos = arquivosSrc().filter((arq) =>
      /^\s*import[^(]*from\s+["'][^"']*feedback\/FormularioReporte["']/m.test(
        readFileSync(arq, "utf8"),
      ),
    );
    expect(estaticos).toEqual([]);
  });
});

describe("arquivos do reporte", () => {
  const arquivos = fonte("src/ui/feedback/arquivos.ts");

  it("reduz imagem grande para JPEG 0,85 com lado máximo de 1920", () => {
    expect(arquivos).toContain("export async function reduzirImagem(");
    expect(arquivos).toContain("1920");
    expect(arquivos).toContain('"image/jpeg"');
    expect(arquivos).toContain("0.85");
    expect(arquivos).toContain("createImageBitmap(");
  });

  it("codifica o anexo em base64 sem o prefixo data:", () => {
    expect(arquivos).toContain("export async function codificarArquivo(");
  });

  it("recusa HEIC antes de codificar", () => {
    expect(arquivos).toMatch(/heic/i);
  });
});
