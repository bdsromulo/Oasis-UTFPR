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
    // Recorta o bloco da isca, do <div> que a envolve até o fim dele. Os ícones
    // e o título de sucesso também usam aria-hidden e tabIndex, então procurar
    // no arquivo inteiro passaria mesmo sem a isca.
    const posicao = form.indexOf('name="site"');
    expect(posicao).toBeGreaterThan(-1);
    const bloco = form.slice(form.lastIndexOf("<div", posicao), form.indexOf("</div>", posicao));
    expect(bloco).toMatch(/^<div aria-hidden="true"/);
    expect(bloco).toContain("-left-[9999px]");
    const entrada = bloco.slice(bloco.indexOf("<input"), bloco.indexOf("/>", bloco.indexOf("<input")));
    expect(entrada).toContain("tabIndex={-1}");
    expect(entrada).toContain('autoComplete="off"');
    expect(entrada).toContain("setIsca(");
  });

  it("devolve o foco ao Anexar só depois de a tela atualizar", () => {
    // Chamar focus() na hora da remoção caía num botão ainda desabilitado
    // (com 3 anexos), e o foco ia parar no body.
    const remover = form.slice(form.indexOf("function removerAnexo("), form.indexOf("async function enviar("));
    expect(remover).toContain("focarAnexarRef.current = true");
    expect(remover).not.toContain(".focus()");
    expect(form).toMatch(/!botao\.disabled\) \{\s*botao\.focus\(\)/);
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

describe("redução de imagem do reporte", () => {
  const arquivos = fonte("src/ui/feedback/arquivos.ts");

  it("reduz imagem grande para JPEG 0,85 com lado máximo de 1920", () => {
    expect(arquivos).toContain("export async function reduzirImagem(");
    expect(arquivos).toContain("1920");
    expect(arquivos).toContain('"image/jpeg"');
    expect(arquivos).toContain("0.85");
    expect(arquivos).toContain("createImageBitmap(");
  });

  // Recusa, nome e codificação têm teste de comportamento em feedback-arquivos.test.ts.
});
