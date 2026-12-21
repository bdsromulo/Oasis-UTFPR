// Histórico de vagas na inclusão, para o modal "Turma de outro curso".
//
// Os arquivos de `data/vagas-restantes/<câmpus>/<semestre>.json` saem de
// `tools/parse_vagas_restantes.py`, que lê o relatório "Vagas Restantes Após a
// Matrícula" da secretaria. Cada turma traz [vagas, ocupadas, restantes]. As
// restantes são o que a inclusão teve para oferecer naquele semestre.
//
// O código da turma muda de um semestre para outro, então o histórico é por
// matéria. O dono pediu em 21/12/2026 o semestre correspondente, de mesma
// paridade, quando houver. Senão vale o mais novo que tenha a matéria.
import { formatarSemestre } from "../semestres";

export interface VagasRestantesDoSemestre {
  semestre: string;
  campus: string;
  fonte: string;
  /** turmas de cada disciplina, com [vagas, ocupadas, restantes] */
  disciplinas: Record<string, Record<string, [number, number, number]>>;
}

export interface HistoricoDeVagas {
  semestre: string;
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

/** Todos os relatórios do câmpus. Lista vazia quando o câmpus não tem nenhum. */
export function carregarVagasRestantes(campus: string | null): Promise<VagasRestantesDoSemestre[]> {
  const semestres = semestresComVagas(campus);
  if (!campus || semestres.length === 0) return Promise.resolve([]);
  let promessa = cache.get(campus);
  if (!promessa) {
    const porSemestre = POR_CAMPUS.get(campus)!;
    promessa = Promise.all(semestres.map((s) => porSemestre.get(s)!()));
    promessa.catch(() => cache.delete(campus));
    cache.set(campus, promessa);
  }
  return promessa;
}

/**
 * O que sobrou da matéria depois da matrícula, num semestre anterior ao planejado.
 * Prefere o mais novo de mesma paridade. Sem ele, o mais novo que tenha a matéria.
 */
export function historicoDaMateria(
  relatorios: VagasRestantesDoSemestre[],
  codigo: string,
  semestrePlanejado: string,
): HistoricoDeVagas | null {
  const anteriores = relatorios
    .filter((r) => r.semestre < semestrePlanejado && r.disciplinas[codigo])
    .sort((a, b) => b.semestre.localeCompare(a.semestre));
  const paridade = semestrePlanejado.slice(-1);
  const escolhido = anteriores.find((r) => r.semestre.endsWith(paridade)) ?? anteriores[0];
  if (!escolhido) return null;
  const turmas = Object.values(escolhido.disciplinas[codigo]);
  return {
    semestre: escolhido.semestre,
    turmas: turmas.length,
    comVaga: turmas.filter(([, , restantes]) => restantes > 0).length,
    vagas: turmas.reduce((soma, [, , restantes]) => soma + Math.max(0, restantes), 0),
  };
}

/** Frase do histórico para o aluno. */
export function textoDoHistorico(h: HistoricoDeVagas): string {
  const sem = formatarSemestre(h.semestre);
  const vagas = `${h.vagas} ${h.vagas === 1 ? "vaga" : "vagas"}`;
  if (h.comVaga === 0) {
    return h.turmas === 1
      ? `Em ${sem}, a turma não sobrou com vaga depois da matrícula.`
      : `Em ${sem}, nenhuma das ${h.turmas} turmas sobrou com vaga depois da matrícula.`;
  }
  if (h.turmas === 1) return `Em ${sem}, a turma sobrou com ${vagas} depois da matrícula.`;
  return `Em ${sem}, ${h.comVaga} de ${h.turmas} turmas sobraram com vaga depois da matrícula, ${vagas} ao todo.`;
}
