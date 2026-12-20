// Previsão de oferta da Tier 3 (TASK-96).
//
// Num semestre projetado a lista espelha a oferta real de mesma paridade. Aqui entram os
// outros semestres da base, que dizem quanto confiar em cada matéria e em cada horário.
//
// As regras vêm da medição de `tools/medir_previsao_oferta.py` em Curitiba. Matéria que
// abriu nos dois últimos semestres voltou em 95% dos casos. A que abriu só no de mesma
// paridade, em 29%. A que abriu só no anterior, em 53%. A que só abriu antes disso, em
// 12%. Horário que se repetiu nos dois últimos voltou em 74%.
import { ehSemestrePar } from "../semestres";
import type { DisciplinaOfertada, OfertaSemestre, Turma } from "../tipos";

export type NivelPrevisao = "muito-provavel" | "so-na-paridade" | "incerta" | "pode-abrir" | "pouco-provavel";

export interface PrevisaoMateria {
  nivel: NivelPrevisao;
  /** semestres em que a matéria abriu turma, do mais antigo para o mais novo */
  abriuEm: string[];
  /** semestre de onde vieram as turmas mostradas */
  origem: string;
}

export interface OfertaPrevista {
  /** oferta do semestre espelhado mais as matérias que só abriram em outros */
  oferta: OfertaSemestre;
  /** por código da matéria. Vazio quando o semestre não é projetado */
  previsoes: ReadonlyMap<string, PrevisaoMateria>;
}

/** A matéria não está no semestre espelhado? Ela só aparece com o filtro ligado. */
export function ehExtra(p: PrevisaoMateria | undefined): boolean {
  return p?.nivel === "pode-abrir" || p?.nivel === "pouco-provavel";
}

function classificar(abriuEm: string[], espelho: string, anterior: string | undefined): NivelPrevisao {
  if (!abriuEm.includes(espelho)) {
    return anterior && abriuEm.includes(anterior) ? "pode-abrir" : "pouco-provavel";
  }
  if (anterior && abriuEm.includes(anterior)) return "muito-provavel";
  const mesmaParidade = abriuEm.every((s) => ehSemestrePar(s) === ehSemestrePar(espelho));
  return mesmaParidade && abriuEm.length > 1 ? "so-na-paridade" : "incerta";
}

/**
 * Junta o semestre espelhado com o que os outros ensinam. `ofertas` são só as reais.
 * O `anterior` é o semestre mais novo da base, quando ele vem depois do espelho. Para
 * 2027.1 o espelho é 2026.1 e o anterior é 2026.2.
 */
export function preverOferta(espelhada: OfertaSemestre, ofertas: Record<string, OfertaSemestre>): OfertaPrevista {
  const espelho = espelhada.semestre;
  const semestres = Object.keys(ofertas).sort();
  const anterior = semestres.filter((s) => s > espelho).at(-1);

  const ultima = new Map<string, { disciplina: DisciplinaOfertada; origem: string }>();
  const abertura = new Map<string, string[]>();
  for (const s of semestres) {
    for (const d of ofertas[s].disciplinas) {
      if (d.turmas.length === 0) continue;
      ultima.set(d.codigo, { disciplina: d, origem: s });
      abertura.set(d.codigo, [...(abertura.get(d.codigo) ?? []), s]);
    }
  }

  const previsoes = new Map<string, PrevisaoMateria>();
  const extras: DisciplinaOfertada[] = [];
  for (const [codigo, abriuEm] of abertura) {
    const noEspelho = abriuEm.includes(espelho);
    const { disciplina, origem } = ultima.get(codigo)!;
    previsoes.set(codigo, {
      nivel: classificar(abriuEm, espelho, anterior),
      abriuEm,
      origem: noEspelho ? espelho : origem,
    });
    if (!noEspelho) extras.push(disciplina);
  }
  const comTurma = espelhada.disciplinas.filter((d) => d.turmas.length > 0);
  return { oferta: { ...espelhada, disciplinas: [...comTurma, ...extras] }, previsoes };
}

function chaveHorario(t: Turma): string {
  return [...new Set(t.horarios.map((h) => `${h.dia}${h.turno}${h.aula}`))].sort().join(",");
}

/** Outros semestres em que a mesma matéria teve turma com exatamente estes horários. */
export function semestresComMesmoHorario(
  ofertas: Record<string, OfertaSemestre>,
  codigo: string,
  turma: Turma,
  origem: string,
): string[] {
  const alvo = chaveHorario(turma);
  if (!alvo) return [];
  return Object.keys(ofertas)
    .filter((s) => s !== origem)
    .filter((s) =>
      ofertas[s].disciplinas.some((d) => d.codigo === codigo && d.turmas.some((t) => chaveHorario(t) === alvo)),
    )
    .sort();
}
