// Confere um arquivo de guias. Cada arquivo cita só as próprias fontes.
import type { ArquivoGuias } from "./tipos";

const DATA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Lista os problemas encontrados. Vazia quando o arquivo está certo. */
export function validarArquivoGuias(a: ArquivoGuias): string[] {
  const erros: string[] = [];
  const exigirTexto = (valor: string | undefined, onde: string) => {
    if (!valor?.trim()) erros.push(`${onde}: texto vazio`);
  };

  for (const [chave, fonte] of Object.entries(a.fontes)) {
    exigirTexto(fonte.nome, `fontes.${chave}.nome`);
    if (!fonte.url.startsWith("https://")) erros.push(`fontes.${chave}: URL sem https://`);
    if (!DATA.test(fonte.consultadaEm)) erros.push(`fontes.${chave}: consultadaEm fora de AAAA-MM-DD`);
  }

  const conferirOrigem = (item: { fonte: string; matrizes?: number[] }, onde: string) => {
    if (!Object.hasOwn(a.fontes, item.fonte)) erros.push(`${onde}: fonte inexistente "${item.fonte}"`);
    for (const matriz of item.matrizes ?? []) {
      if (!a.matrizes.includes(matriz)) erros.push(`${onde}: matriz ${matriz} fora do arquivo`);
    }
  };

  for (const [tipo, conteudo] of Object.entries(a.guias)) {
    const { contatos = [], ...listas } = conteudo;
    for (const [lista, regras] of Object.entries(listas)) {
      regras.forEach((regra, i) => {
        const onde = `${tipo}.${lista}[${i}]`;
        conferirOrigem(regra, onde);
        exigirTexto(regra.texto, onde);
        if (regra.depois !== undefined) exigirTexto(regra.depois, `${onde}.depois`);
        if (regra.ate !== undefined && !DATA.test(regra.ate)) erros.push(`${onde}: ate fora de AAAA-MM-DD`);
      });
    }
    contatos.forEach((contato, i) => {
      const onde = `${tipo}.contatos[${i}]`;
      conferirOrigem(contato, onde);
      exigirTexto(contato.funcao, onde);
      if (contato.email !== undefined && !contato.email.endsWith("@utfpr.edu.br")) {
        erros.push(`${onde}: e-mail fora de @utfpr.edu.br`);
      }
    });
  }
  return erros;
}
