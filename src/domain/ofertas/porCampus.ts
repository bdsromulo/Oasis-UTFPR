// Ofertas de todos os cursos de todos os câmpus, um arquivo por curso e semestre.
//
// Módulo à parte, importado sob demanda, porque a lista de caminhos do glob cresce com
// os câmpus e não pode pesar no JavaScript inicial.
import type { OfertaSemestre } from "../tipos";

const CARREGADORES = import.meta.glob<OfertaSemestre>("../../../data/ofertas/*/*/[0-9]*.json", {
  import: "default",
});

export async function baixarOfertas(
  campus: string,
  codigo: string,
  semestres: string[],
): Promise<Record<string, OfertaSemestre>> {
  const pares = await Promise.all(
    semestres.map(async (semestre) => {
      const carregar = CARREGADORES[`../../../data/ofertas/${campus}/${semestre}/${codigo}.json`];
      if (!carregar) throw new Error(`Sem oferta de ${campus}/${codigo} em ${semestre}`);
      return [semestre, await carregar()] as const;
    }),
  );
  return Object.fromEntries(pares);
}
