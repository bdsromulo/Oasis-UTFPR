// Catálogo de cursos dos 13 câmpus (TASK-96).
//
// Gerado por `tools/gerar_catalogo_cursos.py`. Câmpus novo entra sozinho quando a
// coleta dele é publicada e o catálogo é gerado de novo.
import catalogoJson from "../../data/catalogo/cursos.json";

export interface CursoDoCatalogo {
  /** código do curso no Portal, único só dentro do câmpus */
  codigo: string;
  nome: string;
  /** semestres com turma publicada, do mais antigo para o mais novo */
  semestres: string[];
}

export interface CampusDoCatalogo {
  id: string;
  nome: string;
  /** semestres com as Turmas Abertas coletadas. Vazio quando o câmpus ainda não foi */
  semestres: string[];
  cursos: CursoDoCatalogo[];
}

export const CAMPI = (catalogoJson as { campi: CampusDoCatalogo[] }).campi;
export const CAMPUS_PADRAO = "curitiba";

/**
 * Cursos com matriz mapeada, do código do Portal para a chave usada em
 * `MATRIZES_DO_CURSO`. Eles abrem a visão completa, e não a Tier 3.
 */
export const CURSOS_MAPEADOS: Record<string, string> = {
  "curitiba-236": "bsi-981",
  "curitiba-212": "eng-comp",
  "curitiba-250": "eng-eletronica-968",
  "curitiba-252": "eng-controle",
  "curitiba-341": "eng-mecatronica",
  "curitiba-213": "design",
  "curitiba-217": "design-grafico",
};

export function idDoCurso(campus: string, codigo: string): string {
  return `${campus}-${codigo}`;
}

export function campusPorId(id: string | null | undefined): CampusDoCatalogo | null {
  return CAMPI.find((c) => c.id === id) ?? null;
}

/** Câmpus e curso de um id como `ponta-grossa-39`. Nulo quando não existe no catálogo. */
export function cursoDoCatalogo(
  id: string | null | undefined,
): { campus: CampusDoCatalogo; curso: CursoDoCatalogo } | null {
  const partes = /^(.+)-(\d+)$/.exec(id ?? "");
  const campus = partes && campusPorId(partes[1]);
  const curso = campus && campus.cursos.find((c) => c.codigo === partes[2]);
  return curso ? { campus, curso } : null;
}

function semAcento(texto: string): string {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

/** Cursos do câmpus que batem com a busca, por palavras do nome ou pelo código. */
export function buscarCursos(campus: CampusDoCatalogo, busca: string): CursoDoCatalogo[] {
  const termos = semAcento(busca).split(/\s+/).filter(Boolean);
  if (termos.length === 0) return campus.cursos;
  return campus.cursos.filter((c) => {
    const nome = semAcento(c.nome);
    return termos.every((t) => nome.includes(t) || c.codigo === t);
  });
}
