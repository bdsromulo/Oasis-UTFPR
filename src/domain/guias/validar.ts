// Confere um arquivo de guias. Cada arquivo cita só as próprias fontes.
import { TITULO_GUIA } from "./indice";
import type { ArquivoGuias, ConteudoGuia, Contato, Fonte, Regra } from "./tipos";

const DATA = /^\d{4}-\d{2}-\d{2}$/;

// O tipo Record obriga a lista a acompanhar as interfaces.
const CAMPOS_ARQUIVO: Record<keyof ArquivoGuias, true> = { curso: true, matrizes: true, fontes: true, guias: true };
const CAMPOS_FONTE: Record<keyof Fonte, true> = { nome: true, url: true, consultadaEm: true };
const SECOES: Record<keyof ConteudoGuia, true> = {
  oQueE: true, conta: true, naoConta: true, conversao: true, passos: true, erros: true, contatos: true,
};
const CAMPOS_REGRA: Record<keyof Regra, true> = {
  texto: true, fonte: true, chave: true, matrizes: true, ate: true, depois: true, confirmar: true, grupo: true,
};
const CAMPOS_CONTATO: Record<keyof Contato, true> = {
  funcao: true, fonte: true, chave: true, email: true, nome: true, observacao: true, matrizes: true,
};

/** Falso também para data no formato certo que não existe, como 30 de fevereiro. */
function dataExiste(texto: string): boolean {
  if (!DATA.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(texto);
}

/** Verdadeiro quando só uma parte dos passos tem grupo. */
export function passosMisturados(passos: Regra[] = []): boolean {
  return passos.some((p) => p.grupo !== undefined) && passos.some((p) => p.grupo === undefined);
}

/** Lista os problemas encontrados. Vazia quando o arquivo está certo. */
export function validarArquivoGuias(a: ArquivoGuias): string[] {
  const erros: string[] = [];
  const exigirTexto = (valor: string | undefined, onde: string) => {
    if (!valor?.trim()) erros.push(`${onde}: texto vazio`);
  };
  const conferirNomes = (objeto: object, conhecidos: object, onde: string) => {
    for (const nome of Object.keys(objeto)) {
      if (!Object.hasOwn(conhecidos, nome)) erros.push(`${onde}: nome desconhecido "${nome}"`);
    }
  };

  conferirNomes(a, CAMPOS_ARQUIVO, "arquivo");
  for (const [chave, fonte] of Object.entries(a.fontes)) {
    conferirNomes(fonte, CAMPOS_FONTE, `fontes.${chave}`);
    exigirTexto(fonte.nome, `fontes.${chave}.nome`);
    if (!fonte.url.startsWith("https://")) erros.push(`fontes.${chave}: URL sem https://`);
    if (!dataExiste(fonte.consultadaEm)) erros.push(`fontes.${chave}: consultadaEm não é data AAAA-MM-DD`);
  }

  const conferirOrigem = (item: { fonte: string; matrizes?: number[] }, onde: string) => {
    if (!Object.hasOwn(a.fontes, item.fonte)) erros.push(`${onde}: fonte inexistente "${item.fonte}"`);
    for (const matriz of item.matrizes ?? []) {
      if (!a.matrizes.includes(matriz)) erros.push(`${onde}: matriz ${matriz} fora do arquivo`);
    }
  };

  conferirNomes(a.guias, TITULO_GUIA, "guias");
  for (const [tipo, conteudo] of Object.entries(a.guias)) {
    conferirNomes(conteudo, SECOES, tipo);
    const { contatos = [], oQueE, conta, naoConta, conversao, passos, erros: comuns } = conteudo;
    for (const [secao, regras = []] of Object.entries({ oQueE, conta, naoConta, conversao, passos, erros: comuns })) {
      regras.forEach((regra, i) => {
        const onde = `${tipo}.${secao}[${i}]`;
        conferirNomes(regra, CAMPOS_REGRA, onde);
        conferirOrigem(regra, onde);
        exigirTexto(regra.texto, onde);
        if (regra.depois !== undefined) exigirTexto(regra.depois, `${onde}.depois`);
        if (regra.ate !== undefined && !dataExiste(regra.ate)) erros.push(`${onde}: ate não é data AAAA-MM-DD`);
        // Sem `depois`, o assunto que substituiu a regra geral sumiria da tela ao vencer.
        if (regra.chave !== undefined && regra.ate !== undefined && regra.depois === undefined) {
          erros.push(`${onde}: regra com chave e ate precisa de depois`);
        }
        if (regra.grupo !== undefined) {
          exigirTexto(regra.grupo, `${onde}.grupo`);
          if (secao !== "passos") erros.push(`${onde}: grupo só vale em passos`);
        }
      });
    }
    // A lista já junta com o geral é conferida em tests/guias.test.ts.
    if (passosMisturados(passos)) erros.push(`${tipo}.passos: há passos com e sem grupo`);
    contatos.forEach((contato, i) => {
      const onde = `${tipo}.contatos[${i}]`;
      conferirNomes(contato, CAMPOS_CONTATO, onde);
      conferirOrigem(contato, onde);
      exigirTexto(contato.funcao, onde);
      if (contato.email !== undefined && !contato.email.endsWith("@utfpr.edu.br")) {
        erros.push(`${onde}: e-mail fora de @utfpr.edu.br`);
      }
    });
  }
  return erros;
}
