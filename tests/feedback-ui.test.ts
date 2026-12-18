import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";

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

describe("ficha da matéria", () => {
  // Lidos dentro de cada teste: arquivo ausente derruba só o teste, não a suíte inteira.
  let app = "";
  let ficha = "";
  let abrir = "";
  beforeEach(() => {
    app = fonte("src/ui/App.tsx");
    ficha = fonte("src/ui/feedback/FichaMateria.tsx");
    abrir = fonte("src/ui/feedback/abrirFicha.tsx");
  });

  it("entra pelo provedor do App e carrega sob demanda", () => {
    expect(app).toContain("<ProvedorFicha");
    expect(app).toContain('import("./feedback/FichaMateria")');
    expect(abrir).toContain("export function ProvedorFicha(");
    expect(abrir).toContain("export function useAbrirFicha(");
  });

  it("fica fora do JS inicial, sem import estático em nenhum módulo", () => {
    const estaticos = arquivosSrc().filter((arq) =>
      /^\s*import(?!\s+type\b)[^(;]*from\s+["'][^"']*\/FichaMateria["']/m.test(readFileSync(arq, "utf8")),
    );
    expect(estaticos).toEqual([]);
  });

  it("fecha pelo voltar do Android em duas camadas, formulário e ficha", () => {
    // O comportamento das duas camadas juntas (sair do formulário sem fechar a
    // ficha, fechar as duas numa volta só) está testado em pilha-camadas.test.ts.
    expect(ficha).toContain(
      'useCamadaHistorico(reportando, () => setReportando(false), "fichaMateriaReporte")',
    );
    expect(ficha).toContain('useCamadaHistorico(true, onFechar, "fichaMateria")');
  });

  it("sai do formulário pela pilha, sem mexer no histórico por conta própria", () => {
    // A pilha consome o popstate da volta que ela mesma pede. Um history.back()
    // direto aqui seria tratado como voltar do Android.
    expect(ficha).not.toContain("history.back");
    expect(ficha).not.toContain("pilhaDeCamadas");
    expect(ficha).toContain("onVoltar={() => sairDoFormulario(false)}");
    expect(ficha).toContain("onFechar={() => sairDoFormulario(true)}");
  });

  it("prende os botões acima da área segura e mantém alvos de 44 px", () => {
    expect(ficha).toContain("env(safe-area-inset-bottom)");
    expect(ficha).toContain("sticky bottom-0");
    expect(ficha).toContain("min-h-11");
  });

  it("é gaveta à direita no computador e folha que cobre a barra de abas no celular", () => {
    // A barra de abas é z-40 e a pílula de contato é z-30. A folha fica acima das duas.
    expect(abrir).toContain("z-50");
    expect(abrir).toContain("lg:justify-end");
    expect(abrir).toContain('aria-modal="true"');
    expect(abrir).toContain('"Escape"');
  });

  it("mostra a matéria pelo nome legível e avisa quando ela não é da matriz", () => {
    expect(ficha).toContain("nomeLegivel(");
    expect(ficha).toContain("Esta matéria não faz parte da sua matriz");
    expect(ficha).toContain("não tem turma em");
    expect(ficha).toContain("Reportar um problema");
    expect(ficha).toContain("turmasDaMateria(");
  });

  it("monta o contexto do reporte sem nada do perfil do aluno", () => {
    const inicio = ficha.indexOf("montarContextoReporte({");
    expect(inicio).toBeGreaterThan(-1);
    const chamada = ficha.slice(inicio, ficha.indexOf("})", inicio));
    expect(chamada).not.toMatch(/perfil|identidade|matricula/);
  });

  it("passa ao formulário a identidade original do perfil, nunca a cópia limpa", () => {
    expect(app).toMatch(/nome: perfil\.nome, matricula: perfil\.matricula/);
    expect(app).not.toContain("limparSavefile");
  });
});

describe("ficha aberta das telas", () => {
  // Desenho §5.1. Onde o toque no nome está livre, o nome abre a ficha. Onde o
  // toque já faz outra coisa, "Ver ficha" entra no que esse toque já mostra.
  const TELAS = [
    "src/ui/telas/Catalogo.tsx",
    "src/ui/telas/Situacao.tsx",
    "src/ui/telas/TelaSimuladorFormatura.tsx",
    "src/ui/telas/TelaFluxograma.tsx",
    "src/ui/telas/PossoCursar.tsx",
    "src/ui/telas/LayoutGNH.tsx",
    "src/ui/telas/Grade.tsx",
  ];

  it.each(TELAS)("%s pede a ficha pelo provedor", (caminho) => {
    expect(fonte(caminho)).toContain("useAbrirFicha(");
  });

  it("põe Ver ficha ao lado de Limpar cadeia no fluxograma", () => {
    const tela = fonte("src/ui/telas/TelaFluxograma.tsx");
    expect(tela).toContain("Ver ficha");
    expect(tela).toContain('abrirFicha(noSelecionado.codigo, "fluxograma")');
  });

  it("põe Ver ficha dentro do cartão expandido de Matérias abertas, fora do elemento que expande", () => {
    const tela = fonte("src/ui/telas/PossoCursar.tsx");
    expect(tela).toContain("Ver ficha");
    // O cabeçalho que expande vai do role="button" até o fim dele. "Ver ficha"
    // só aparece depois do {expandido && (.
    const expansor = tela.indexOf('role="button"');
    const painel = tela.indexOf("{expandido && (");
    expect(expansor).toBeGreaterThan(-1);
    expect(painel).toBeGreaterThan(expansor);
    expect(tela.indexOf("Ver ficha")).toBeGreaterThan(painel);
  });

  it("abre a ficha pelo comando de disciplina do Ctrl+K", () => {
    const app = fonte("src/ui/App.tsx");
    expect(app).not.toContain("abrirCatalogo(d.codigo)");
    expect(app).toContain('abrirFicha(d.codigo, "outra")');
  });
});

describe("ficha da matéria com código equivalente", () => {
  it("mostra o código sob o qual a turma foi aberta", () => {
    const ficha = fonte("src/ui/feedback/FichaMateria.tsx");
    expect(ficha).toContain("codigoOferta");
    expect(ficha).toContain("aberta como");
  });
});
