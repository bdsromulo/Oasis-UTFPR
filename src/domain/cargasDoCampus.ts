// Carga das matérias que o aluno cursa fora da matriz dele (TASK-80).
//
// O histórico não traz a carga da matéria em curso, e a eletiva de outro curso
// não está na matriz. A carga sai do índice do câmpus, gerado por
// `tools/gerar_indice_campus.py`, que tem uma linha por disciplina ofertada.
//
// Cada índice tem cerca de 21 KB comprimido e vira um chunk próprio. Ele só é
// baixado quando o histórico tem matéria de fora da matriz.
import type { Matriz, PerfilAluno } from "./tipos";
import { disciplinaCanonicaDaOferta } from "./motor/identidade";
import { matriculasAtivas } from "./motor/matriculas";

/** Horas por código. `null` é "procurei e não achei", ausência é "ainda não procurei". */
export type CargasDoCampus = ReadonlyMap<string, number | null>;

interface IndiceDoCampus {
  disciplinas: { codigo: string; carga_horaria: number | null }[];
}

// O glob acha sozinho o semestre novo que entrar em `data/ofertas/curitiba/`.
const CARREGADORES = new Map(
  Object.entries(
    import.meta.glob<IndiceDoCampus>("../../data/ofertas/curitiba/*/indice.json", { import: "default" }),
  ).map(([caminho, carregar]) => [caminho.split("/").at(-2)!, carregar]),
);

/** Semestres com índice publicado, do mais novo para o mais antigo. */
export const SEMESTRES_DO_CAMPUS = [...CARREGADORES.keys()].sort().reverse();

/** Códigos em curso que a matriz não conhece, nem por equivalência nem por nome. */
export function codigosForaDaMatriz(perfil: PerfilAluno | null, matriz: Matriz): string[] {
  const fora = matriculasAtivas(perfil)
    .filter((m) => !disciplinaCanonicaDaOferta(matriz, m.codigo, m.nome))
    .map((m) => m.codigo);
  return [...new Set(fora)];
}

/**
 * Procura a carga de cada código no semestre da matrícula e, se faltar, nos
 * outros, do mais novo para o mais antigo. Só baixa o semestre seguinte quando
 * ainda há código sem carga.
 */
export async function carregarCargasDoCampus(
  codigos: string[],
  semestre?: string | null,
): Promise<CargasDoCampus> {
  const cargas = new Map<string, number | null>(codigos.map((c) => [c, null]));
  const ordem = [...SEMESTRES_DO_CAMPUS].sort((a, b) => Number(b === semestre) - Number(a === semestre));
  for (const s of ordem) {
    if (![...cargas.values()].includes(null)) break;
    const indice = await CARREGADORES.get(s)!();
    for (const d of indice.disciplinas) {
      if (cargas.get(d.codigo) === null) cargas.set(d.codigo, d.carga_horaria);
    }
  }
  return cargas;
}
