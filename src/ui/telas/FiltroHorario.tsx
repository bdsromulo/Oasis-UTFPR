// Turno e janela de aulas da lista de matérias abertas (TASK-49). Vale para a tela
// completa (PossoCursar) e para a da Tier 3 (TurmasDoCurso).
import { useMemo, useState } from "react";
import { PRIMEIRO_SLOT, rotuloDoSlot, SLOTS_ORDENADOS, ULTIMO_SLOT } from "../../domain/horarios";
import { turmaViolaJanela, turmaViolaTurnos } from "../../domain/motor/grade-magica";
import type { Turma } from "../../domain/tipos";

export type EstadoFiltroHorario = ReturnType<typeof useFiltroHorario>;

export function useFiltroHorario() {
  const [naoManha, setNaoManha] = useState(false);
  const [naoTarde, setNaoTarde] = useState(false);
  const [naoNoite, setNaoNoite] = useState(false);
  const [aulaInicial, setAulaInicial] = useState(PRIMEIRO_SLOT);
  const [aulaFinal, setAulaFinal] = useState(ULTIMO_SLOT);

  // Janela invertida é pedido incoerente, não filtro: ignorar é melhor que
  // devolver lista vazia sem o aluno entender por quê. O aviso na tela diz isso.
  const janelaInvertida =
    SLOTS_ORDENADOS.indexOf(aulaInicial) > SLOTS_ORDENADOS.indexOf(aulaFinal);
  const restricaoHorario = useMemo(
    () => ({
      naoManha,
      naoTarde,
      naoNoite,
      aulaInicial: janelaInvertida ? PRIMEIRO_SLOT : aulaInicial,
      aulaFinal: janelaInvertida ? ULTIMO_SLOT : aulaFinal,
    }),
    [naoManha, naoTarde, naoNoite, aulaInicial, aulaFinal, janelaInvertida],
  );
  const ativo =
    naoManha || naoTarde || naoNoite || aulaInicial !== PRIMEIRO_SLOT || aulaFinal !== ULTIMO_SLOT;

  /** A turma cabe no turno e na janela que o aluno pediu? */
  const turmaNoHorario = useMemo(
    () => (t: Turma) =>
      !ativo ||
      (!turmaViolaTurnos(t, restricaoHorario) && !turmaViolaJanela(t, restricaoHorario)),
    [ativo, restricaoHorario],
  );

  const limpar = () => {
    setNaoManha(false);
    setNaoTarde(false);
    setNaoNoite(false);
    setAulaInicial(PRIMEIRO_SLOT);
    setAulaFinal(ULTIMO_SLOT);
  };

  return {
    naoManha, setNaoManha, naoTarde, setNaoTarde, naoNoite, setNaoNoite,
    aulaInicial, setAulaInicial, aulaFinal, setAulaFinal,
    janelaInvertida, ativo, turmaNoHorario, limpar,
  };
}

export function FiltroHorario({ filtro: f }: { filtro: EstadoFiltroHorario }) {
  return (
    <div className="space-y-2.5 border-t border-zinc-100 pt-3 dark:border-zinc-800">
      <div className="flex flex-wrap items-center gap-4">
        <span className="font-display text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Turno:
        </span>
        {(
          [
            ["M", "Manhã", f.naoManha, f.setNaoManha],
            ["T", "Tarde", f.naoTarde, f.setNaoTarde],
            ["N", "Noite", f.naoNoite, f.setNaoNoite],
          ] as const
        ).map(([id, rotulo, recusado, definir]) => (
          <label
            key={id}
            className="flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-700 select-none dark:text-zinc-300"
          >
            <input
              type="checkbox"
              checked={!recusado}
              onChange={(e) => definir(!e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-utfpr-500 dark:border-zinc-700"
            />
            <span>{rotulo}</span>
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-display text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Horário:
        </span>
        <select
          aria-label="Primeira aula"
          value={f.aulaInicial}
          onChange={(e) => f.setAulaInicial(e.target.value)}
          className="cursor-pointer rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-bold text-zinc-900 focus:border-utfpr-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
        >
          {SLOTS_ORDENADOS.map((s) => (
            <option key={s} value={s}>
              A partir de {rotuloDoSlot(s)}
            </option>
          ))}
        </select>
        <select
          aria-label="Última aula"
          value={f.aulaFinal}
          onChange={(e) => f.setAulaFinal(e.target.value)}
          className="cursor-pointer rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-bold text-zinc-900 focus:border-utfpr-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
        >
          {SLOTS_ORDENADOS.map((s) => (
            <option key={s} value={s}>
              Até {rotuloDoSlot(s)}
            </option>
          ))}
        </select>
        {f.ativo && (
          <button
            type="button"
            onClick={f.limpar}
            className="cursor-pointer rounded-xl border border-zinc-300 px-3 py-1.5 font-display text-xs font-bold text-zinc-600 transition-colors hover:border-red-400 hover:text-red-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-red-300"
          >
            Limpar horário
          </button>
        )}
      </div>
      {f.janelaInvertida && (
        <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
          A aula final vem antes da inicial, então a janela está sendo ignorada.
        </p>
      )}
    </div>
  );
}
