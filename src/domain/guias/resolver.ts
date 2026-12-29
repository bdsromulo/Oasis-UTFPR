// Junta a regra geral com a do curso para uma matriz numa data.
import type { ArquivoGuias, ConteudoGuia, Contato, GuiaResolvido, Regra, TipoGuia } from "./tipos";

type SecaoDeRegras = Exclude<keyof ConteudoGuia, "contatos">;

export function resolverGuia(
  geral: ArquivoGuias,
  curso: ArquivoGuias,
  tipo: TipoGuia,
  matriz: number,
  hoje: string,
): GuiaResolvido {
  const daMatriz = <T extends { matrizes?: number[] }>(itens: T[] = []): T[] =>
    itens.filter((item) => !item.matrizes || item.matrizes.includes(matriz));

  /** O item do curso ocupa o lugar do geral de mesma chave. O resto do curso vem depois. */
  const juntar = <T extends { chave?: string; matrizes?: number[] }>(gerais?: T[], doCurso?: T[]): T[] => {
    const base = daMatriz(gerais);
    const proprios = daMatriz(doCurso);
    const mesmaChave = (a: T, b: T) => a.chave !== undefined && a.chave === b.chave;
    return [
      ...base.flatMap((g) => {
        const substitutos = proprios.filter((c) => mesmaChave(c, g));
        return substitutos.length ? substitutos : [g];
      }),
      ...proprios.filter((c) => !base.some((g) => mesmaChave(c, g))),
    ];
  };

  const secao = (nome: SecaoDeRegras): Regra[] =>
    juntar(geral.guias[tipo]?.[nome], curso.guias[tipo]?.[nome]).flatMap((regra) => {
      if (!regra.ate || hoje <= regra.ate) return [regra];
      return regra.depois ? [{ ...regra, texto: regra.depois }] : [];
    });

  const regras = {
    oQueE: secao("oQueE"),
    conta: secao("conta"),
    naoConta: secao("naoConta"),
    conversao: secao("conversao"),
    passos: secao("passos"),
    erros: secao("erros"),
  };
  const contatos: Contato[] = juntar(geral.guias[tipo]?.contatos, curso.guias[tipo]?.contatos);
  const citadas = new Set([...Object.values(regras).flat(), ...contatos].map((item) => item.fonte));
  const fontes = Object.fromEntries(
    Object.entries({ ...geral.fontes, ...curso.fontes }).filter(([chave]) => citadas.has(chave)),
  );

  return { tipo, curso: curso.curso ?? "", matriz, ...regras, contatos, fontes };
}

/** Data de hoje no fuso do navegador. `toISOString` viraria o dia antes da hora. */
export function hojeLocal(d: Date = new Date()): string {
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}
