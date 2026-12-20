// Leitura das avaliações dentro da ficha da matéria (TASK-65, desenho §5.2).
// Trato, didática, carga e dificuldade nunca viram um número só.
import { useId, useState } from "react";
import { agregar } from "../../domain/reviews/acervo";
import { DESCRICAO_TAG } from "../../domain/reviews/etiquetas";
import type { AgregadoReviews, Review } from "../../domain/reviews/tipos";
import { Chevron } from "../componentes";
import { nomeLegivel } from "../textos";

const CLASSE_DICA = "text-xs text-zinc-500 dark:text-zinc-400";
const SISTEMA = { provas: "provas", trabalhos: "trabalhos", misto: "provas e trabalhos" } as const;

/** "Trato 4,2 · Didática 3,8 · Carga 3,1 · Dificuldade 4,0", ou nulo com poucas avaliações. */
export function mediasEmLinha(a: AgregadoReviews): string | null {
  if (!a.estatisticaExibivel) return null;
  const v = (n: number | null) => (n ?? 0).toFixed(1).replace(".", ",");
  return `Trato ${v(a.personalidade)} · Didática ${v(a.didatica)} · Carga ${v(a.cargaTrabalho)} · Dificuldade ${v(a.dificuldade)}`;
}

export function contagem(n: number): string {
  return n === 1 ? "1 avaliação" : `${n} avaliações`;
}

function Professor(props: { nome: string; reviews: Review[] }) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  const a = agregar(props.reviews);
  const medias = mediasEmLinha(a);
  return (
    <li className="py-1">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-controls={id}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg py-1.5 text-left"
      >
        <span className="min-w-0">
          <span className="block break-words font-medium text-zinc-900 dark:text-zinc-100">{props.nome}</span>
          <span className={`block ${CLASSE_DICA}`}>{contagem(a.n)}</span>
          {medias && <span className={`block ${CLASSE_DICA}`}>{medias}</span>}
        </span>
        <Chevron aberto={aberto} />
      </button>
      {aberto && (
        <div id={id} className="space-y-3 pb-3">
          {a.avaliacao.length > 0 && (
            <p className={CLASSE_DICA}>
              Avaliada com {a.avaliacao.map((s) => `${SISTEMA[s.sistema]} (${s.n})`).join(", ")}
            </p>
          )}
          {a.tags.length > 0 && (
            <p className={CLASSE_DICA}>
              {a.tags.slice(0, 5).map((t) => `${DESCRICAO_TAG[t.tag].rotulo} (${t.n})`).join(", ")}
            </p>
          )}
          <ul className="space-y-3">
            {a.reviews.map((r) => (
              <li key={r.id} className="border-l-2 border-zinc-200 pl-3 dark:border-zinc-700">
                <p className="whitespace-pre-line break-words">{r.comentario || "Sem comentário."}</p>
                <p className={`mt-1 ${CLASSE_DICA}`}>
                  {nomeLegivel(r.autor)} · {r.semestre}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

export function BlocoAvaliacoes(props: { reviews: Review[]; nomeDoProfessor: (id: string) => string }) {
  const porProfessor = new Map<string, Review[]>();
  for (const r of props.reviews) {
    if (r.professorId) porProfessor.set(r.professorId, [...(porProfessor.get(r.professorId) ?? []), r]);
  }
  const lista = [...porProfessor].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  return (
    <section aria-labelledby="ficha-avaliacoes" className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
      <h3 id="ficha-avaliacoes" className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
        Avaliações por professor
      </h3>
      {lista.length === 0 ? (
        <p className="mt-2">Ninguém avaliou esta matéria ainda.</p>
      ) : (
        <ul className="mt-1 divide-y divide-zinc-200 dark:divide-zinc-800">
          {lista.map(([id, reviews]) => (
            <Professor key={id} nome={props.nomeDoProfessor(id)} reviews={reviews} />
          ))}
        </ul>
      )}
    </section>
  );
}
