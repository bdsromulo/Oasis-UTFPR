// Prévia da grade de um semestre projetado pelo Simulador de Formatura
// (TASK-87). Mostra dias, aulas, turma e professor de cada matéria, com
// legenda. Os horários vêm da oferta-espelho (semestre
// passado de mesma paridade), então a tela diz que são prováveis.
import { ROTULO_ONLINE, salaVisivel } from "../../domain/motor/modalidade";
import { useEffect, useMemo, useRef } from "react";
import { useContarJanela } from "../hooks/useContarJanela";
import type { Horario } from "../../domain/tipos";
import { chaveSlot, horariosUnicos, type ItemGrade } from "../../domain/motor/grade";
import { ROTULO_SEM_HORARIO, tipoSemHorario } from "../../domain/motor/semHorario";
import { faixaDoSlot } from "../../domain/horarios";
import { formatarSemestre } from "../../domain/semestres";
import { docentesDaTurma } from "../../domain/reviews/professores";
// Mesma paleta da grade do Planejamento: a matéria tem a mesma cor e o mesmo
// tom baixo nas duas telas.
import { CORES as CORES_GRADE } from "./Grade";
import { nomeLegivel } from "../textos";
import { useCamadaHistorico } from "../hooks/useCamadaHistorico";
import { IconX } from "../icons";

const NOMES_DIAS: Record<number, string> = { 2: "Seg", 3: "Ter", 4: "Qua", 5: "Qui", 6: "Sex", 7: "Sáb" };
const AULAS_POR_TURNO: Record<string, number> = { M: 6, T: 6, N: 5 };
const NOME_TURNO: Record<string, string> = { M: "Manhã", T: "Tarde", N: "Noite" };

export interface ItemGradeProjetada extends ItemGrade {
  /** código da disciplina na matriz do aluno, quando difere do ofertado */
  codigoMatriz: string;
  nomeMatriz: string;
}

/** "Seg M2 M3, Qua T1" a partir dos horários únicos da turma. */
export function resumoHorarios(horarios: Horario[]): string {
  const porDia = new Map<number, string[]>();
  for (const h of [...horarios].sort((a, b) => a.dia - b.dia || a.turno.localeCompare(b.turno) || a.aula - b.aula)) {
    const lista = porDia.get(h.dia) ?? [];
    lista.push(`${h.turno}${h.aula}`);
    porDia.set(h.dia, lista);
  }
  return [...porDia.entries()].map(([dia, aulas]) => `${NOMES_DIAS[dia] ?? dia} ${aulas.join(" ")}`).join(", ");
}

/**
 * Docentes da turma, já separados. A fonte às vezes perde a vírgula entre os
 * nomes de uma dupla, e o vocabulário (o mesmo do roster de avaliações) parte.
 */
export function professoresDaTurma(item: ItemGrade, vocabulario?: string[]): string {
  const nomes = docentesDaTurma(item.turma, vocabulario);
  return nomes.length ? nomes.join(", ") : "Professor não informado";
}

/** Elementos que recebem foco pelo Tab dentro do modal, na ordem da página. */
function focaveisDentro(raiz: HTMLElement): HTMLElement[] {
  const seletor = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(raiz.querySelectorAll<HTMLElement>(seletor));
}

export function ModalGradeProjetada(props: {
  aberto: boolean;
  semestre: string;
  semestreReferencia: string | null;
  itens: ItemGradeProjetada[];
  /** matérias do semestre que não entram na grade, com o motivo */
  semHorario: { codigo: string; nome: string; motivo: string }[];
  vocabulario?: string[];
  onFechar: () => void;
}) {
  const { aberto, onFechar } = props;
  useCamadaHistorico(aberto, onFechar, "gradeProjetada");
  useContarJanela(aberto, "grade-projetada");

  // Foco do teclado: entra no modal ao abrir, fica preso nele enquanto está
  // aberto e volta para quem o abriu ao fechar. Sem isso o Tab continuava
  // andando pela tela coberta.
  const fecharRef = useRef<HTMLButtonElement>(null);
  const painelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    fecharRef.current?.focus();
    return () => anterior?.focus?.();
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onFechar();
        return;
      }
      if (e.key !== "Tab" || !painelRef.current) return;
      const focaveis = focaveisDentro(painelRef.current);
      if (focaveis.length === 0) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      const ativo = document.activeElement;
      const fora = !painelRef.current.contains(ativo);
      if (e.shiftKey && (ativo === primeiro || fora)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (ativo === ultimo || fora)) {
        e.preventDefault();
        primeiro.focus();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberto, onFechar]);

  const { porSlot, turnos, dias } = useMemo(() => {
    const mapa = new Map<string, { indice: number; codigo: string; sala: string | null }[]>();
    const turnosUsados = new Set<string>();
    let usaSabado = false;
    props.itens.forEach((item, indice) => {
      for (const h of horariosUnicos(item.turma)) {
        turnosUsados.add(h.turno);
        if (h.dia === 7) usaSabado = true;
        const lista = mapa.get(chaveSlot(h)) ?? [];
        lista.push({ indice, codigo: item.codigoMatriz, sala: salaVisivel(h) });
        mapa.set(chaveSlot(h), lista);
      }
    });
    return {
      porSlot: mapa,
      turnos: ["M", "T", "N"].filter((t) => turnosUsados.has(t)),
      dias: usaSabado ? [2, 3, 4, 5, 6, 7] : [2, 3, 4, 5, 6],
    };
  }, [props.itens]);

  if (!aberto) return null;

  const espelho =
    props.semestreReferencia && props.semestreReferencia.replace(".", "-") !== props.semestre.replace(".", "-")
      ? props.semestreReferencia
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
      onClick={onFechar}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-grade-projetada"
    >
      <div
        ref={painelRef}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800 sm:px-6 sm:py-4">
          <div>
            <h3 id="titulo-grade-projetada" className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Grade prevista para {formatarSemestre(props.semestre)}
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {espelho
                ? `Horários e professores de ${formatarSemestre(espelho)}. A oferta de ${formatarSemestre(props.semestre)} ainda não saiu e pode mudar.`
                : "Horários e professores da oferta deste semestre."}
            </p>
          </div>
          {/* Mesmo botão de fechar do ModalExplicacaoCalculos, vizinho nesta tela */}
          <button
            ref={fecharRef}
            type="button"
            onClick={onFechar}
            aria-label="Fechar grade prevista"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-900 sm:h-8 sm:w-8 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-white"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>

        {/* Rolável pelo teclado: com foco aqui, as setas descem pela grade */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Grade e legenda"
          className="flex-1 overflow-y-auto px-3 py-3 sm:px-6 sm:py-4"
        >
          {props.itens.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Nenhuma matéria deste semestre ocupa horário de aula.
            </p>
          ) : (
            <table className="w-full table-fixed border-collapse text-xs">
              <thead>
                <tr>
                  <th className="w-12 pb-2 text-left text-[10px] font-semibold text-zinc-500 sm:w-20">Aula</th>
                  {dias.map((d) => (
                    <th key={d} className="pb-2 text-center font-display text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                      {NOMES_DIAS[d]}
                    </th>
                  ))}
                </tr>
              </thead>
              {turnos.map((turno) => (
                <tbody key={turno} className="border-t border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <td colSpan={dias.length + 1} className="pb-1 pt-2 text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                      {NOME_TURNO[turno]}
                    </td>
                  </tr>
                  {Array.from({ length: AULAS_POR_TURNO[turno] }, (_, i) => i + 1).map((aula) => {
                    const faixa = faixaDoSlot(turno, aula);
                    return (
                      <tr key={`${turno}${aula}`}>
                        <td className="whitespace-nowrap py-0.5 pr-1 align-middle text-[10px] text-zinc-500 dark:text-zinc-400">
                          <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">{turno}{aula}</span>
                          {faixa && <span className="ml-1 hidden sm:inline">{faixa.inicio}</span>}
                        </td>
                        {dias.map((dia) => {
                          const ocupantes = porSlot.get(`${dia}${turno}${aula}`) ?? [];
                          return (
                            <td key={dia} className="p-0.5 align-top">
                              {ocupantes.length > 0 ? (
                                ocupantes.map((o) => (
                                  <div
                                    key={o.codigo}
                                    className={`flex h-8 flex-col justify-center rounded-md px-1 text-center ${CORES_GRADE[o.indice % CORES_GRADE.length]}`}
                                    title={`${o.codigo}${o.sala ? ` · ${o.sala === ROTULO_ONLINE ? "aula online" : `sala ${o.sala}`}` : ""}`}
                                  >
                                    <span className="truncate font-mono text-[10px] font-bold">{o.codigo}</span>
                                    {o.sala && <span className="hidden truncate text-[9px] opacity-80 sm:block">{o.sala}</span>}
                                  </div>
                                ))
                              ) : (
                                <div className="h-8 rounded-md bg-zinc-50 dark:bg-zinc-800/40" />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          )}

          <h4 className="mt-5 font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">Legenda</h4>
          <ul className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
            {props.itens.map((item, i) => (
              <li key={item.codigoMatriz} className="flex items-start gap-2.5 py-2">
                <span className={`mt-1 h-3 w-3 shrink-0 rounded-sm ${CORES_GRADE[i % CORES_GRADE.length]}`} />
                <div className="min-w-0 text-xs">
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    <span className="mr-1.5 font-mono text-xs font-bold">{item.codigoMatriz}</span>
                    {nomeLegivel(item.nomeMatriz)}
                  </p>
                  <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">
                    Turma {item.turma.codigo} · {professoresDaTurma(item, props.vocabulario)}
                  </p>
                  <p className="text-zinc-500 dark:text-zinc-400">
                    {(() => {
                      const tipo = tipoSemHorario(item.disciplina, item.turma);
                      return tipo
                        ? `${ROTULO_SEM_HORARIO[tipo]}, fora da grade`
                        : resumoHorarios(horariosUnicos(item.turma));
                    })()}
                  </p>
                </div>
              </li>
            ))}
            {props.semHorario.map((d) => (
              <li key={d.codigo} className="flex items-start gap-2.5 py-2">
                <span className="mt-1 h-3 w-3 shrink-0 rounded-sm border border-dashed border-zinc-400" />
                <div className="text-xs">
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    <span className="mr-1.5 font-mono text-xs font-bold">{d.codigo}</span>
                    {nomeLegivel(d.nome)}
                  </p>
                  <p className="text-zinc-500 dark:text-zinc-400">{d.motivo}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
