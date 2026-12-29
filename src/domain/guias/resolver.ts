// Junta a regra geral com a do curso para uma matriz numa data.
import type { ArquivoGuias, Contato, GuiaResolvido, Regra, TipoGuia } from "./tipos";

export function resolverGuia(
  geral: ArquivoGuias,
  curso: ArquivoGuias,
  tipo: TipoGuia,
  matriz: number,
  hoje: string,
): GuiaResolvido {
  const daMatriz = <T extends { matrizes?: number[] }>(itens: T[] = []): T[] =>
    itens.filter((item) => !item.matrizes || item.matrizes.includes(matriz));

  const juntar = (lista: Exclude<keyof GuiaResolvido, "tipo" | "curso" | "matriz" | "fontes" | "contatos">): Regra[] => {
    const gerais = daMatriz(geral.guias[tipo]?.[lista]);
    const doCurso = daMatriz(curso.guias[tipo]?.[lista]);
    const mesmaChave = (a: Regra, b: Regra) => a.chave !== undefined && a.chave === b.chave;
    return [
      // A regra do curso ocupa o lugar da geral que ela substitui.
      ...gerais.flatMap((g) => {
        const substitutas = doCurso.filter((c) => mesmaChave(c, g));
        return substitutas.length ? substitutas : [g];
      }),
      ...doCurso.filter((c) => !gerais.some((g) => mesmaChave(c, g))),
    ].flatMap((regra) => {
      if (!regra.ate || hoje <= regra.ate) return [regra];
      return regra.depois ? [{ ...regra, texto: regra.depois }] : [];
    });
  };

  const regras = {
    oQueE: juntar("oQueE"),
    conta: juntar("conta"),
    naoConta: juntar("naoConta"),
    conversao: juntar("conversao"),
    passos: juntar("passos"),
    erros: juntar("erros"),
  };
  const contatos: Contato[] = [
    ...daMatriz(geral.guias[tipo]?.contatos),
    ...daMatriz(curso.guias[tipo]?.contatos),
  ];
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
