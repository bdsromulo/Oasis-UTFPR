// Dado pessoal que não pode ir para o acervo público. Usado no formulário e na ingestão.
export const PADROES_PESSOAIS: { re: RegExp; rotulo: string }[] = [
  { re: /\b\d{7}\b/, rotulo: "RA" },
  { re: /[\w.+-]+@[\w-]+\.[\w.]+/, rotulo: "e-mail" },
  { re: /\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/, rotulo: "telefone" },
];

export function dadoPessoalEm(texto: string): string | null {
  return PADROES_PESSOAIS.find(({ re }) => re.test(texto))?.rotulo ?? null;
}
