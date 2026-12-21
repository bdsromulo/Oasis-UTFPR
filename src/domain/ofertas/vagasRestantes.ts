// Histórico de vagas na inclusão, para o modal "Turma de outro curso".
//
// Os arquivos de `data/vagas-restantes/<câmpus>/<semestre>.json` saem de
// `tools/parse_vagas_restantes.py`, que lê o relatório "Vagas Restantes Após a
// Matrícula" da secretaria. Cada turma traz [vagas, ocupadas, restantes]. As
// restantes são o que a inclusão teve para oferecer naquele semestre.
//
// O código da turma muda de um semestre para outro, então o histórico é por
// matéria. O dono pediu em 21/12/2026 que valha só o relatório mais recente. A
// matéria que não abriu vaga nele, ou que nem aparece nele, fica sem registro, e
// a frase diz qual foi o último semestre verificado.
import { formatarSemestre } from "../semestres";

export interface VagasRestantesDoSemestre {
  semestre: string;
  campus: string;
  fonte: string;
  /** turmas de cada disciplina, com [vagas, ocupadas, restantes] */
  disciplinas: Record<string, Record<string, [number, number, number]>>;
}

export interface HistoricoDeVagas {
  /** último semestre verificado */
  semestre: string;
  /** turmas da matéria nesse semestre, zero quando ela não aparece no relatório */
  turmas: number;
  /** turmas que terminaram a matrícula com ao menos uma vaga */
  comVaga: number;
  /** soma das vagas que sobraram */
  vagas: number;
}

const CARREGADORES = import.meta.glob<VagasRestantesDoSemestre>("../../../data/vagas-restantes/*/*.json", {
  import: "default",
});

const POR_CAMPUS = new Map<string, Map<string, () => Promise<VagasRestantesDoSemestre>>>();
for (const [caminho, carregar] of Object.entries(CARREGADORES)) {
  const [campus, arquivo] = caminho.split("/").slice(-2);
  const semestre = arquivo.replace(/\.json$/, "");
  if (!POR_CAMPUS.has(campus)) POR_CAMPUS.set(campus, new Map());
  POR_CAMPUS.get(campus)!.set(semestre, carregar);
}

/** Semestres com relatório de vagas no câmpus, do mais novo ao mais antigo. */
export function semestresComVagas(campus: string | null): string[] {
  return [...(POR_CAMPUS.get(campus ?? "")?.keys() ?? [])].sort().reverse();
}

const cache = new Map<string, Promise<VagasRestantesDoSemestre[]>>();

/**
 * O relatório mais recente do câmpus anterior ao semestre planejado, numa lista
 * de um item. É o único que o histórico usa. Lista vazia quando não há nenhum.
 */
export function carregarVagasRestantes(
  campus: string | null,
  semestrePlanejado: string,
): Promise<VagasRestantesDoSemestre[]> {
  const ultimo = semestresComVagas(campus).find((s) => s < semestrePlanejado);
  if (!campus || !ultimo) return Promise.resolve([]);
  const chave = `${campus}/${ultimo}`;
  let promessa = cache.get(chave);
  if (!promessa) {
    promessa = POR_CAMPUS.get(campus)!.get(ultimo)!().then((r) => [r]);
    promessa.catch(() => cache.delete(chave));
    cache.set(chave, promessa);
  }
  return promessa;
}

/**
 * O que sobrou da matéria depois da matrícula, no relatório mais recente anterior
 * ao semestre planejado. Nulo só quando o câmpus não tem relatório desse período.
 */
export function historicoDaMateria(
  relatorios: VagasRestantesDoSemestre[],
  codigo: string,
  semestrePlanejado: string,
): HistoricoDeVagas | null {
  const ultimo = relatorios
    .filter((r) => r.semestre < semestrePlanejado)
    .sort((a, b) => b.semestre.localeCompare(a.semestre))[0];
  if (!ultimo) return null;
  const turmas = Object.values(ultimo.disciplinas[codigo] ?? {});
  return {
    semestre: ultimo.semestre,
    turmas: turmas.length,
    comVaga: turmas.filter(([, , restantes]) => restantes > 0).length,
    vagas: turmas.reduce((soma, [, , restantes]) => soma + Math.max(0, restantes), 0),
  };
}

/** A matéria abriu ao menos uma vaga na inclusão do último semestre verificado. */
export function abriuVaga(h: HistoricoDeVagas | null): boolean {
  return !!h && h.comVaga > 0;
}

/** Frase do histórico para o aluno. */
export function textoDoHistorico(h: HistoricoDeVagas): string {
  const sem = formatarSemestre(h.semestre);
  if (h.comVaga === 0) {
    return `Não há registro de vagas desta matéria na inclusão (último semestre verificado ${sem}).`;
  }
  const vagas = `${h.vagas} ${h.vagas === 1 ? "vaga" : "vagas"}`;
  if (h.turmas === 1) return `Em ${sem}, a matéria abriu ${vagas} na inclusão.`;
  const verbo = h.comVaga === 1 ? "abriu" : "abriram";
  return `Em ${sem}, ${h.comVaga} de ${h.turmas} turmas ${verbo} vagas na inclusão, ${vagas} ao todo.`;
}
