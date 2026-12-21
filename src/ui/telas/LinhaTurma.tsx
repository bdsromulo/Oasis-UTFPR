// Uma turma na lista de matérias abertas, com horários, sede, espiar e adicionar.
// Vale para a tela completa (PossoCursar) e para a da Tier 3 (TurmasDoCurso).
import type { ReactNode } from "react";
import { faixaDoSlot } from "../../domain/horarios";
import { horariosUnicos, rotuloSlot } from "../../domain/motor/grade";
import { localDoHorario, ROTULO_ONLINE } from "../../domain/motor/modalidade";
import { tipoSemHorario } from "../../domain/motor/semHorario";
import type { DisciplinaOfertada, Turma } from "../../domain/tipos";
import { Botao, EtiquetaOnline, EtiquetaSemHorario, useIsMobile } from "../componentes";
import { IconEye, IconPin, IconPlus, IconTrash } from "../icons";
import type { PreviewTurma } from "../MiniGrade";

export function LinhaTurma(props: {
  disciplina: DisciplinaOfertada;
  turma: Turma;
  marcada: boolean;
  /** modelo da disciplina na matriz, que ajuda a reconhecer TCC e estágio */
  modelo?: string | null;
  fonte?: string;
  onAlternar: () => void;
  onPreview: (p: PreviewTurma | null) => void;
  onAbrirMobilePreview?: (p: PreviewTurma) => void;
  /** texto abaixo dos horários */
  detalhe?: ReactNode;
  /** botões antes do de adicionar */
  acoes?: ReactNode;
}) {
  const { disciplina, turma: t, marcada, fonte } = props;
  const isMobile = useIsMobile();
  return (
    <li
      onMouseEnter={() => props.onPreview({ disciplina, turma: t })}
      onMouseLeave={() => props.onPreview(null)}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
        marcada
          ? "border-utfpr-500/60 bg-utfpr-500/15 dark:bg-utfpr-500/10"
          : "border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
      }`}
    >
      <div
        className="flex min-w-0 flex-1 basis-full cursor-pointer items-center gap-3 select-none sm:basis-0"
        onClick={props.onAlternar}
      >
        <input
          type="checkbox"
          checked={marcada}
          onChange={() => {}}
          className="h-4 w-4 rounded border-zinc-300 accent-utfpr-500 dark:border-zinc-700 pointer-events-none"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {t.codigo}
            </span>
            <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {t.professores_raw || "Professor a definir"}
            </span>
            {Array.from(new Set(horariosUnicos(t).map((h) => localDoHorario(h))))
              .filter(Boolean)
              .map((s) => s === ROTULO_ONLINE ? (
                <EtiquetaOnline
                  key={s}
                  fonte={fonte}
                  classe="rounded bg-zinc-200 px-1.5 py-0.5 font-sans text-[10px] font-bold text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300"
                />
              ) : (
                <span
                  key={s}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    s === "Ecoville" || s === "Neoville"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                      : "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  <IconPin className="inline h-4 w-4 shrink-0 align-[-0.2em]" /> {s}
                </span>
              ))}
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-xs text-zinc-600 dark:text-zinc-300">
            {(() => {
              const tipo = tipoSemHorario(disciplina, t, props.modelo);
              return tipo ? <EtiquetaSemHorario tipo={tipo} fonte={fonte} /> : null;
            })()}
            {horariosUnicos(t).map((h, idx) => {
              const f = faixaDoSlot(h.turno, h.aula);
              return (
                <span
                  key={idx}
                  title={f ? `${f.inicio}–${f.fim}` : undefined}
                  className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800"
                >
                  {rotuloSlot(h)}
                </span>
              );
            })}
          </div>
          {props.detalhe}
        </div>
      </div>

      <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5">
        {isMobile && (
          <button
            type="button"
            onClick={(ev) => {
              ev.stopPropagation();
              const p = { disciplina, turma: t };
              props.onPreview(p);
              props.onAbrirMobilePreview?.(p);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-50 px-2.5 py-1 text-xs font-bold text-zinc-700 hover:bg-utfpr-500 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-utfpr-400 dark:hover:text-zinc-950 transition-colors cursor-pointer"
            title="Espiar nesta turma na grade (ideal no celular ou para teste rápido)"
          >
            <IconEye className="h-4 w-4 shrink-0" />
            <span>Espiar</span>
          </button>
        )}
        {props.acoes}
        <Botao
          variante={marcada ? "sutil" : "neutro"}
          onClick={(evt) => {
            evt.stopPropagation();
            props.onAlternar();
          }}
          classe={`!px-2.5 !py-1 text-xs ${marcada ? "!text-red-600 hover:!bg-red-50 dark:hover:!bg-red-950/40" : ""}`}
        >
          {marcada ? (
            <>
              <IconTrash className="h-3.5 w-3.5" />
              <span>remover</span>
            </>
          ) : (
            <>
              <IconPlus className="h-3.5 w-3.5" />
              <span>adicionar</span>
            </>
          )}
        </Botao>
      </div>
    </li>
  );
}
