import type { DisciplinaOfertada, OfertaSemestre } from "../tipos";

type Aulas = Pick<DisciplinaOfertada, "aulas_semanais_presenciais" | "aulas_semanais_assincronas">;
type AulasETurmas = Aulas & { turmas: Pick<DisciplinaOfertada["turmas"][number], "horarios">[] };

/** Salas do tipo D-PTO e D-PTE marcam aula online, que não conta como presencial. */
const PREFIXO_SALA_ONLINE = "D-PT";

/**
 * Horários distintos por semana da turma com menos horários. Turma dividida em
 * laboratórios imprime horários a mais, por isso vale a menor. Turma sem
 * horário presencial fica de fora.
 */
function menorNumeroDeHorarios(turmas: AulasETurmas["turmas"]): number | null {
  const contagens = turmas
    .map(
      (t) =>
        new Set(
          t.horarios
            .filter((h) => !h.sala?.startsWith(PREFIXO_SALA_ONLINE))
            .map((h) => `${h.dia}${h.turno}${h.aula}`),
        ).size,
    )
    .filter((n) => n > 0);
  return contagens.length > 0 ? Math.min(...contagens) : null;
}

/**
 * Repõe as aulas presenciais que a fonte descontou em dobro.
 *
 * Em muitas disciplinas o Portal subtrai as assíncronas de um total que já não
 * as incluía. Às vezes o resultado fica negativo, como "-4 presenciais, 6
 * assíncronas" em ELT74F. Em outras fica positivo e parece certo, como "2
 * presenciais, 1 assíncrona" em ELN8CB, que tem 3 horários por semana e vale
 * 60h. O sinal do segundo caso é a turma ter tantos horários quanto a soma
 * publicada. Nos dois, somar as assíncronas de volta dá as presenciais.
 *
 * Com isso as 46 disciplinas com assíncrona da oferta 2026/2 da 978 fecham com
 * a carga da matriz. O JSON guarda o valor publicado (regra R8 de
 * `tools/validate_turmas.py`), e a correção acontece aqui, na leitura, para não
 * sobrescrever a fonte. A mesma regra está em `tools/gerar_indice_campus.py`.
 */
export function corrigirAulas(d: AulasETurmas): void {
  const presenciais = d.aulas_semanais_presenciais ?? 0;
  const assincronas = d.aulas_semanais_assincronas ?? 0;
  if (assincronas <= 0 && presenciais >= 0) return;
  const soma = presenciais + assincronas;
  const horarios = menorNumeroDeHorarios(d.turmas);
  // A folga cobre o arredondamento de duas casas do leitor de PDF.
  const emDobro = presenciais < 0 || (horarios !== null && Math.abs(horarios - soma) < 0.02);
  if (emDobro) d.aulas_semanais_presenciais = Math.max(0, soma);
}

/** Aplica `corrigirAulas` a todas as disciplinas de uma oferta. */
export function corrigirOferta(oferta: OfertaSemestre): OfertaSemestre {
  for (const d of oferta.disciplinas) corrigirAulas(d);
  return oferta;
}

/**
 * Carga em horas pelas aulas do cabeçalho, 15 por aula semanal, contando as
 * assíncronas. Quando o cabeçalho vem zerado, conta os horários da turma. `null`
 * quando a fonte não traz nenhum dos dois. Só serve para disciplina fora da
 * matriz, porque dentro dela vale a carga da matriz.
 */
export function cargaPelasAulas(d: Partial<AulasETurmas> | null | undefined): number | null {
  const aulas = (d?.aulas_semanais_presenciais ?? 0) + (d?.aulas_semanais_assincronas ?? 0);
  if (aulas > 0) return Math.round(aulas * 15 * 100) / 100;
  const horarios = menorNumeroDeHorarios(d?.turmas ?? []);
  return horarios === null ? null : horarios * 15;
}
