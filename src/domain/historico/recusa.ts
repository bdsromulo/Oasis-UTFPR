import type { PerfilAluno } from "../tipos";

/**
 * Por que o arquivo não pode ser importado, ou null quando pode.
 *
 * PDF sem texto tem mensagem própria porque o aluno resolve sozinho, gerando o
 * arquivo de outro jeito. É o caso do Microsoft Print to PDF (BUG-01).
 */
export function motivoDaRecusa(linhas: string[], perfil: PerfilAluno): string | null {
  if (linhas.length === 0) {
    return (
      "Este PDF não tem texto que o Oásis consiga ler. Isso costuma acontecer com o Microsoft Print to PDF. " +
      "Gere o histórico de novo e escolha Salvar como PDF no destino da impressão."
    );
  }
  if (!perfil.nome || perfil.cursadas.length === 0) {
    return (
      "Não reconheci este PDF como um Histórico Escolar válido do Portal do Aluno" +
      (perfil.avisos.length ? ` (${perfil.avisos[0]})` : "")
    );
  }
  return null;
}

/**
 * Histórico válido de uma matriz que o Oásis não tem (TASK-96). Antes ele entrava e
 * virava Sistemas de Informação, com todas as contas erradas.
 */
export function recusaPorMatrizDesconhecida(perfil: PerfilAluno): string {
  return (
    `O Oásis ainda não tem a matriz ${perfil.matriz}, então este histórico não pode ser usado. ` +
    "Você pode montar sua grade mesmo assim. Escolha seu câmpus e seu curso na página inicial e entre sem o histórico."
  );
}
