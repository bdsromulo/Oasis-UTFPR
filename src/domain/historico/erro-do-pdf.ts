/**
 * Troca o erro do pdf.js, que vem em inglês, por uma explicação para o aluno.
 *
 * O pdf.js não exporta todas as classes de erro no pacote, mas o `name` de cada
 * uma é estável, e é por ele que a troca é feita.
 */
export function explicarErroDoPdf(erro: unknown): Error {
  const nome = (erro as { name?: string } | null)?.name ?? "";
  if (nome === "PasswordException") {
    return new Error("Este PDF tem senha. Baixe o histórico de novo no Portal do Aluno e envie sem senha.");
  }
  if (nome === "InvalidPDFException" || nome === "MissingPDFException" || nome === "FormatError") {
    return new Error("Este arquivo não abre como PDF. Baixe o histórico de novo no Portal do Aluno e tente outra vez.");
  }
  return erro instanceof Error ? erro : new Error(String(erro));
}

/** Espera o documento abrir e já devolve o erro explicado. */
export async function abrirPdf<T>(tarefa: { promise: Promise<T> }): Promise<T> {
  try {
    return await tarefa.promise;
  } catch (e) {
    throw explicarErroDoPdf(e);
  }
}
