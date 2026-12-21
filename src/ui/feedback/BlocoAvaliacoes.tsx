// Leitura das avaliações dentro da ficha da matéria (TASK-65, desenho §5.2; refeita na TASK-101).
// A nota geral junta só didática e relação com a turma, as duas notas que têm lado bom.
// Dificuldade e carga aparecem à parte, numa régua de leve a pesada, e nunca entram nela.
// As médias aparecem desde a primeira avaliação, sempre com a contagem ao lado.
import { useEffect, useId, useRef, useState } from "react";
import { agregar } from "../../domain/reviews/acervo";
import { DESCRICAO_TAG, POLARIDADE_TAG, type Polaridade } from "../../domain/reviews/etiquetas";
import { REGUAS, fraseDoQuesito, type CampoNota } from "../../domain/reviews/reguas";
import type { AgregadoReviews, Review } from "../../domain/reviews/tipos";
import { Chevron } from "../componentes";
import { IconCheck, IconInfo, IconWarning } from "../icons";
import { nomeLegivel } from "../textos";

const CLASSE_DICA = "text-xs text-zinc-500 dark:text-zinc-400";
const CLASSE_SUBTITULO = "font-display text-sm font-bold text-zinc-900 dark:text-zinc-100";
const SISTEMA = { provas: "provas", trabalhos: "trabalhos", misto: "provas e trabalhos" } as const;

/** Média com uma casa e vírgula: 4.5 vira "4,5". */
function nota(n: number): string {
  return n.toFixed(1).replace(".", ",");
}

function contagem(n: number): string {
  return n === 1 ? "1 avaliação" : `${n} avaliações`;
}

function rotuloDe(campo: CampoNota): string {
  return REGUAS.find((r) => r.campo === campo)!.rotulo;
}

/** "1 avaliação · nota geral 4,5", para a linha de cada turma na ficha. */
export function resumoDaTurma(a: AgregadoReviews): string {
  return a.notaGeral === null ? contagem(a.n) : `${contagem(a.n)} · nota geral ${nota(a.notaGeral)}`;
}

/** "exigente, carga pesada": dificuldade e carga em poucas palavras, para o professor recolhido. */
function resumoDoQuantoExige(a: AgregadoReviews): string | null {
  if (a.dificuldade === null || a.cargaTrabalho === null) return null;
  const dificuldade = fraseDoQuesito("dificuldade", a.dificuldade).toLowerCase();
  const carga = fraseDoQuesito("cargaTrabalho", a.cargaTrabalho).toLowerCase();
  return `${dificuldade}, carga ${carga}`;
}

/** Fundo amarelo e texto escuro nos dois temas. É o destaque da ficha aberta. */
function BlocoNotaGeral(props: { a: AgregadoReviews }) {
  const { a } = props;
  if (a.notaGeral === null) return null;
  return (
    <div className="rounded-xl bg-utfpr-500 p-4 text-zinc-950">
      <p className="text-sm font-medium">Nota geral</p>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className="font-display text-4xl font-bold leading-none">{nota(a.notaGeral)}</span>
        <span className="text-sm font-medium text-zinc-800">de 5</span>
      </p>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-950/15" aria-hidden="true">
        <div className="h-full rounded-full bg-zinc-950" style={{ width: `${(a.notaGeral / 5) * 100}%` }} />
      </div>
      <p className="mt-2 text-xs text-zinc-800">
        {a.poucasAvaliacoes ? `${contagem(a.n)}, poucas avaliações ainda` : contagem(a.n)}
      </p>
      <p className="mt-0.5 text-xs text-zinc-800">Média de didática e relação com a turma.</p>
    </div>
  );
}

/** Nome, frase curta e número do quesito, em cima da barra ou da régua. */
function CabecalhoQuesito(props: { campo: CampoNota; media: number }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">{rotuloDe(props.campo)}</p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{fraseDoQuesito(props.campo, props.media)}</p>
      </div>
      <p className="shrink-0 text-zinc-900 dark:text-zinc-100">
        <span className="text-xl font-bold">{nota(props.media)}</span>
        <span className="text-sm text-zinc-500 dark:text-zinc-400">/5</span>
      </p>
    </div>
  );
}

/** Mais para a direita é melhor, então a barra enche. */
function QuesitoComBarra(props: { campo: CampoNota; media: number }) {
  return (
    <li>
      <CabecalhoQuesito campo={props.campo} media={props.media} />
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden="true">
        <div
          className="h-full rounded-full bg-zinc-800 dark:bg-zinc-200"
          style={{ width: `${(props.media / 5) * 100}%` }}
        />
      </div>
    </li>
  );
}

/** Dificuldade e carga não têm lado bom. Um marcador numa régua de leve a pesada, sem barra cheia. */
function QuesitoComRegua(props: { campo: CampoNota; media: number }) {
  const posicao = ((props.media - 1) / 4) * 100;
  return (
    <li>
      <CabecalhoQuesito campo={props.campo} media={props.media} />
      <div className="relative mt-2.5 h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden="true">
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-800 ring-2 ring-white dark:bg-zinc-200 dark:ring-zinc-900"
          style={{ left: `${posicao}%` }}
        />
      </div>
      <p className={`mt-1 flex justify-between ${CLASSE_DICA}`} aria-hidden="true">
        <span>leve</span>
        <span>pesada</span>
      </p>
    </li>
  );
}

const ESTILO_POLARIDADE: Record<Polaridade, { icone: string; barra: string; rotulo: string }> = {
  positiva: {
    icone: "text-emerald-700 dark:text-emerald-400",
    barra: "bg-emerald-600 dark:bg-emerald-400",
    rotulo: "ponto a favor",
  },
  negativa: {
    icone: "text-red-700 dark:text-red-400",
    barra: "bg-red-600 dark:bg-red-400",
    rotulo: "ponto de atenção",
  },
  neutra: {
    icone: "text-zinc-500 dark:text-zinc-400",
    barra: "bg-zinc-400 dark:bg-zinc-500",
    rotulo: "estilo da matéria",
  },
};

/** Ícone próprio de cada polaridade, para a cor nunca ser o único sinal. */
function IconePolaridade(props: { polaridade: Polaridade }) {
  const estilo = ESTILO_POLARIDADE[props.polaridade];
  const comum = { role: "img", "aria-label": estilo.rotulo, className: `mt-0.5 h-4 w-4 shrink-0 ${estilo.icone}` };
  if (props.polaridade === "positiva") return <IconCheck {...comum} />;
  if (props.polaridade === "negativa") return <IconWarning {...comum} />;
  return <IconInfo {...comum} />;
}

function Etiquetas(props: { a: AgregadoReviews }) {
  const { a } = props;
  if (a.tags.length === 0 && a.avaliacao.length === 0) return null;
  return (
    <section className="space-y-2">
      <h4 className={CLASSE_SUBTITULO}>O que a turma marcou</h4>
      {a.tags.length > 0 && (
        <ul className="space-y-2">
          {a.tags.map(({ tag, n }) => {
            const polaridade = POLARIDADE_TAG[tag];
            return (
              <li key={tag} className="flex items-start gap-2">
                <IconePolaridade polaridade={polaridade} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words text-zinc-900 dark:text-zinc-100">
                      {DESCRICAO_TAG[tag].rotulo}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {`${n} de ${a.n}`}
                    </span>
                  </div>
                  <div
                    className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-full ${ESTILO_POLARIDADE[polaridade].barra}`}
                      style={{ width: `${(n / a.n) * 100}%` }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {a.avaliacao.length > 0 && (
        <p className={CLASSE_DICA}>
          Avaliada com {a.avaliacao.map((s) => `${SISTEMA[s.sistema]} (${s.n})`).join(", ")}
        </p>
      )}
    </section>
  );
}

const ORDEM_NOTAS: CampoNota[] = ["personalidade", "didatica", "dificuldade", "cargaTrabalho"];

/** Texto cortado em quatro linhas. "Ler tudo" só aparece quando o corte esconde alguma coisa. */
function TextoComentario(props: { texto: string }) {
  const [inteiro, setInteiro] = useState(false);
  const [cortado, setCortado] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el || inteiro) return;
    const medir = () => setCortado(el.scrollHeight > el.clientHeight + 1);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [inteiro, props.texto]);
  return (
    <>
      <p
        id={id}
        ref={ref}
        className={`whitespace-pre-line break-words text-zinc-900 dark:text-zinc-100 ${inteiro ? "" : "line-clamp-4"}`}
      >
        {props.texto}
      </p>
      {(cortado || inteiro) && (
        <button
          type="button"
          onClick={() => setInteiro((v) => !v)}
          aria-expanded={inteiro}
          aria-controls={id}
          className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-zinc-700 underline underline-offset-2 transition-colors hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
        >
          {inteiro ? "Recolher" : "Ler tudo"}
        </button>
      )}
    </>
  );
}

function Comentario(props: { r: Review; mostrarCodigo: boolean }) {
  const { r } = props;
  return (
    <li className="space-y-2 py-3">
      <p className={CLASSE_DICA}>
        {nomeLegivel(r.autor)} · {r.semestre}
        {props.mostrarCodigo && (
          <>
            {" · "}
            <span className="font-mono uppercase">{r.codigo}</span>
          </>
        )}
      </p>
      <ul className="flex flex-wrap gap-1.5" aria-label="Notas desta pessoa">
        {ORDEM_NOTAS.map((campo) => (
          <li
            key={campo}
            className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
          >
            {`${rotuloDe(campo)} ${r[campo]}`}
          </li>
        ))}
      </ul>
      {r.comentario ? <TextoComentario texto={r.comentario} /> : <p className={CLASSE_DICA}>Sem comentário.</p>}
    </li>
  );
}

/** Alterna a leitura entre esta matéria e todas as matérias do professor. */
function Alternancia(props: {
  escopo: "materia" | "todas";
  onMudar: (e: "materia" | "todas") => void;
  nMateria: number;
  nTodas: number;
}) {
  const opcoes = [
    { id: "materia" as const, rotulo: `Nesta matéria (${props.nMateria})` },
    { id: "todas" as const, rotulo: `Todas as matérias (${props.nTodas})` },
  ];
  // Mesmo visual de AbasSegmentadas, com alvo de 44px e quebra de linha no painel estreito.
  return (
    <div role="group" aria-label="Quais avaliações mostrar" className="flex gap-1 rounded-xl bg-zinc-200/60 p-1 dark:bg-zinc-950">
      {opcoes.map((op) => {
        const ativo = op.id === props.escopo;
        return (
          <button
            key={op.id}
            type="button"
            aria-pressed={ativo}
            onClick={() => props.onMudar(op.id)}
            className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-sm font-medium transition-colors ${
              ativo
                ? "bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white"
                : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            }`}
          >
            {op.rotulo}
          </button>
        );
      })}
    </div>
  );
}

/** Um professor da ficha. Recolhido mostra o resumo, aberto mostra notas, etiquetas e comentários. */
export function PainelProfessor(props: { nome: string; reviews: Review[]; todas: Review[]; abertoInicial?: boolean }) {
  const [aberto, setAberto] = useState(props.abertoInicial ?? false);
  const [escopo, setEscopo] = useState<"materia" | "todas">("materia");
  const id = useId();
  const daMateria = agregar(props.reviews);
  const temOutras = props.todas.length > props.reviews.length;
  const a = escopo === "todas" && temOutras ? agregar(props.todas) : daMateria;
  const quantoExige = resumoDoQuantoExige(daMateria);
  return (
    <li className="py-1">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-controls={id}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg py-1.5 text-left"
      >
        {!aberto && daMateria.notaGeral !== null && (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-utfpr-500 font-display text-base font-bold text-zinc-950">
            <span className="sr-only">Nota geral </span>
            {nota(daMateria.notaGeral)}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium text-zinc-900 dark:text-zinc-100">{props.nome}</span>
          {!aberto && (
            <span className={`block ${CLASSE_DICA}`}>
              {quantoExige ? `${contagem(daMateria.n)} · ${quantoExige}` : contagem(daMateria.n)}
            </span>
          )}
        </span>
        <Chevron aberto={aberto} />
      </button>
      {aberto && (
        <div id={id} className="space-y-5 pt-2 pb-4">
          {temOutras && (
            <Alternancia escopo={escopo} onMudar={setEscopo} nMateria={props.reviews.length} nTodas={props.todas.length} />
          )}
          <BlocoNotaGeral a={a} />
          {a.didatica !== null && a.personalidade !== null && (
            <section className="space-y-3">
              <h4 className={CLASSE_SUBTITULO}>Como é a aula</h4>
              <ul className="space-y-3">
                <QuesitoComBarra campo="didatica" media={a.didatica} />
                <QuesitoComBarra campo="personalidade" media={a.personalidade} />
              </ul>
            </section>
          )}
          {a.dificuldade !== null && a.cargaTrabalho !== null && (
            <section className="space-y-3">
              <div>
                <h4 className={CLASSE_SUBTITULO}>Quanto exige</h4>
                <p className={CLASSE_DICA}>Não entra na nota geral.</p>
              </div>
              <ul className="space-y-3">
                <QuesitoComRegua campo="dificuldade" media={a.dificuldade} />
                <QuesitoComRegua campo="cargaTrabalho" media={a.cargaTrabalho} />
              </ul>
            </section>
          )}
          <Etiquetas a={a} />
          <section>
            <h4 className={CLASSE_SUBTITULO}>Comentários</h4>
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {a.reviews.map((r) => (
                <Comentario key={r.id} r={r} mostrarCodigo={a !== daMateria} />
              ))}
            </ul>
          </section>
        </div>
      )}
    </li>
  );
}

export function BlocoAvaliacoes(props: {
  reviews: Review[];
  nomeDoProfessor: (id: string) => string;
  todasDoProfessor: (id: string) => Review[];
}) {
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
            <PainelProfessor
              key={id}
              nome={props.nomeDoProfessor(id)}
              reviews={reviews}
              todas={props.todasDoProfessor(id)}
              // Com um professor só, a ficha já abre nele.
              abertoInicial={lista.length === 1}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
