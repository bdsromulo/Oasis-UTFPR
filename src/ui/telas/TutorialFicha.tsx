// Tutorial da ficha da matéria e das avaliações de professor (TASK-100).
//
// Abre uma vez, no lugar das Novidades, e pode ser revisto por elas e por "Como usar".
// Os desenhos repetem as peças do site em HTML, em vez de captura de tela. Assim seguem o tema
// e não envelhecem como imagem. Nomes e comentários são inventados.
import { useEffect, useRef, useState, type KeyboardEvent as EventoTeclado, type ReactNode } from "react";
import { Botao, Chevron } from "../componentes";
import { focaveis } from "../feedback/abrirFicha";
import { escDaCamada, useCamadaHistorico } from "../hooks/useCamadaHistorico";
import { IconSearch, IconStar, IconWarning } from "../icons";

interface TelaTutorial {
  id: "capa" | "ficha" | "ler" | "avaliar" | "reportar";
  titulo: string;
  texto: ReactNode;
  /** Só entra nos cursos com avaliação aberta. */
  soComAvaliacao?: boolean;
  desenho: ReactNode;
}

const CLASSE_PAPEL =
  "w-full max-w-xs rounded-xl border border-zinc-200 bg-white p-4 text-left shadow-sm dark:border-zinc-700 dark:bg-zinc-900";
const CLASSE_APOIO = "text-xs text-zinc-500 dark:text-zinc-400";
const CLASSE_FORTE = "text-sm font-semibold text-zinc-900 dark:text-zinc-100";

/** Botão desenhado. Com `alvo`, ganha o contorno amarelo que mostra onde tocar. */
function BotaoDesenhado(props: { children: ReactNode; alvo?: boolean; classe?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 ${
        props.alvo ? "outline-3 outline-offset-2 outline-utfpr-500" : ""
      } ${props.classe ?? ""}`}
    >
      {props.children}
    </span>
  );
}

function Materia() {
  return (
    <p className={CLASSE_FORTE}>
      <span className="mr-1.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">ICSF20</span>
      Estruturas de Dados 1
    </p>
  );
}

const TELAS: TelaTutorial[] = [
  {
    id: "capa",
    titulo: "As avaliações de professores voltaram",
    texto: "Agora elas ficam dentro do Oásis, na ficha de cada matéria. Veja como ler e como avaliar.",
    soComAvaliacao: true,
    desenho: (
      <div className={CLASSE_PAPEL}>
        <div className="flex items-center gap-2">
          <IconStar className="h-6 w-6 shrink-0 text-utfpr-600 dark:text-utfpr-400" />
          <p className={CLASSE_FORTE}>Professora Exemplo</p>
        </div>
        <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-200">
          Explica com calma e tira dúvida depois da aula. As provas seguem as listas.
        </p>
        <p className={`mt-3 ${CLASSE_APOIO}`}>Didática 4,6 · Dificuldade 3,1</p>
      </div>
    ),
  },
  {
    id: "ficha",
    titulo: "Abra a ficha da matéria",
    texto: (
      <>
        Toque no botão Ver ficha ou no nome da matéria. Pela busca, na lupa{" "}
        <IconSearch aria-hidden="true" className="inline h-5 w-5 align-[-0.2em] text-zinc-950 dark:text-white" /> do topo
        ou com Ctrl+K, você abre a ficha de qualquer matéria do curso.
      </>
    ),
    desenho: (
      <div className={CLASSE_PAPEL}>
        <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-700">
          <p className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">Oásis UTFPR</p>
          <span className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-950 outline-3 outline-utfpr-500 dark:text-white">
            <IconSearch className="h-6 w-6" />
          </span>
        </div>
        <Materia />
        <div className="mt-2 flex gap-1.5">
          {["obrigatória", "60h"].map((t) => (
            <span key={t} className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {t}
            </span>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <BotaoDesenhado alvo>Ver ficha</BotaoDesenhado>
        </div>
      </div>
    ),
  },
  {
    id: "ler",
    titulo: "Veja o que já disseram",
    texto: "A ficha separa as avaliações por professor. Toque em um nome para ler os comentários.",
    soComAvaliacao: true,
    desenho: (
      <div className={CLASSE_PAPEL}>
        <p className={CLASSE_FORTE}>Avaliações por professor</p>
        <div className="mt-2 divide-y divide-zinc-200 dark:divide-zinc-700">
          <div className="py-2">
            <div className="flex items-center justify-between rounded-sm outline-3 outline-offset-4 outline-utfpr-500">
              <div>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Professora Exemplo</p>
                <p className={CLASSE_APOIO}>4 avaliações</p>
              </div>
              <Chevron aberto classe="text-zinc-500 dark:text-zinc-400" />
            </div>
            <p className="mt-4 border-l-2 border-zinc-300 pl-2.5 text-xs text-zinc-700 dark:border-zinc-600 dark:text-zinc-200">
              Explica com calma e tira dúvida depois da aula.
            </p>
          </div>
          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Professor Modelo</p>
              <p className={CLASSE_APOIO}>2 avaliações</p>
            </div>
            <Chevron aberto={false} classe="text-zinc-500 dark:text-zinc-400" />
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "avaliar",
    titulo: "Avalie quem te deu aula",
    texto: (
      <>
        Na ficha de uma matéria que você concluiu, use Avaliar professor e entre com a conta Google da UTFPR. Seu{" "}
        <span className="whitespace-nowrap">e-mail</span> não é publicado, e a avaliação passa por moderação.
      </>
    ),
    soComAvaliacao: true,
    desenho: (
      <div className={CLASSE_PAPEL}>
        <BotaoDesenhado alvo classe="w-full">
          Avaliar professor
        </BotaoDesenhado>
        <p className="mt-4 text-xs font-semibold text-zinc-900 dark:text-zinc-100">Didática</p>
        <div className="mt-1.5 grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <span
              key={n}
              className={`rounded-md border py-1.5 text-center text-xs font-semibold ${
                n === 4
                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-zinc-300 text-zinc-700 dark:border-zinc-600 dark:text-zinc-200"
              }`}
            >
              {n}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs font-semibold text-zinc-900 dark:text-zinc-100">Comentário</p>
        <p className="mt-1.5 rounded-md border border-zinc-300 px-2.5 py-2 text-xs text-zinc-700 dark:border-zinc-600 dark:text-zinc-200">
          As provas seguem as listas.
        </p>
      </div>
    ),
  },
  {
    id: "reportar",
    titulo: "Achou um erro? Avise",
    texto: "Use Reportar um problema no fim da ficha. Não precisa de login, e você pode anexar uma imagem.",
    desenho: (
      <div className={CLASSE_PAPEL}>
        <Materia />
        <p className="mt-3 flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-200">
          <IconWarning className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>O horário da turma mudou.</span>
        </p>
        <BotaoDesenhado alvo classe="mt-5 w-full">
          Reportar um problema
        </BotaoDesenhado>
      </div>
    ),
  },
];

export function telasDoTutorial(comAvaliacao: boolean): TelaTutorial[] {
  return TELAS.filter((t) => comAvaliacao || !t.soComAvaliacao);
}

/** 1 avança, -1 volta, 0 não é um gesto de virar a tela. */
export function passoDoGesto(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}

const CLASSE_SETA =
  "flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors";

export function TutorialFicha(props: { comAvaliacao: boolean; onFechar: () => void; inicial?: number }) {
  const { onFechar } = props;
  const telas = telasDoTutorial(props.comAvaliacao);
  const [indice, setIndice] = useState(props.inicial ?? 0);
  const painelRef = useRef<HTMLDivElement>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const toque = useRef<{ x: number; y: number } | null>(null);
  const ehTopo = useCamadaHistorico(true, onFechar, "tutorialFicha");

  const total = telas.length;
  const tela = telas[indice];
  const ultima = indice === total - 1;
  const andar = (passo: number) => setIndice((i) => Math.min(total - 1, Math.max(0, i + passo)));

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      escDaCamada(e, ehTopo, onFechar);
      if (e.defaultPrevented || !ehTopo()) return;
      const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (passo) setIndice((i) => Math.min(total - 1, Math.max(0, i + passo)));
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [ehTopo, onFechar, total]);

  // O foco vai para o título a cada tela, e o leitor de tela anuncia a mudança.
  useEffect(() => {
    tituloRef.current?.focus();
  }, [indice]);

  useEffect(() => {
    const origem = document.activeElement;
    return () => {
      if (origem instanceof HTMLElement && origem.isConnected) origem.focus();
    };
  }, []);

  // O Tab circula dentro do pop-up.
  function prenderTab(e: EventoTeclado<HTMLDivElement>) {
    if (e.key !== "Tab" || !painelRef.current) return;
    const lista = focaveis(painelRef.current);
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    const ativo = document.activeElement;
    const dentro = ativo instanceof HTMLElement && lista.includes(ativo);
    if (e.shiftKey && (ativo === primeiro || !dentro)) {
      e.preventDefault();
      ultimo?.focus();
    } else if (!e.shiftKey && ativo === ultimo) {
      e.preventDefault();
      primeiro?.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-tutorial"
    >
      <div
        ref={painelRef}
        onKeyDown={prenderTab}
        onTouchStart={(e) => {
          toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          if (!toque.current) return;
          const fim = e.changedTouches[0];
          andar(passoDoGesto(fim.clientX - toque.current.x, fim.clientY - toque.current.y));
          toque.current = null;
        }}
        className="flex max-h-[94dvh] w-full touch-pan-y flex-col overflow-y-auto overscroll-contain rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-w-lg sm:rounded-2xl sm:border sm:border-zinc-200 dark:bg-zinc-900 dark:sm:border-zinc-700"
      >
        <div
          aria-hidden="true"
          data-desenho="true"
          className="relative flex min-h-72 shrink-0 items-center justify-center border-b border-zinc-200 bg-zinc-100 px-6 py-10 dark:border-zinc-800 dark:bg-zinc-950"
        >
          <span className="absolute top-4 left-5 text-xs text-zinc-600 dark:text-zinc-400">Exemplo</span>
          {tela.desenho}
        </div>

        <div className="min-h-40 px-6 pt-6 sm:px-8">
          <p className="sr-only" aria-live="polite">
            Tela {indice + 1} de {total}
          </p>
          <h2
            id="titulo-tutorial"
            ref={tituloRef}
            tabIndex={-1}
            className="font-display text-2xl font-bold text-zinc-950 outline-none dark:text-white"
          >
            {tela.titulo}
          </h2>
          <p className="mt-2 text-base leading-relaxed text-zinc-700 dark:text-zinc-300">{tela.texto}</p>
        </div>

        {tela.id === "capa" ? (
          <div className="flex flex-col gap-2 p-6 sm:flex-row-reverse sm:px-8">
            <Botao variante="primario" onClick={() => andar(1)} classe="min-h-12 justify-center sm:flex-1">
              Ver como funciona
            </Botao>
            <Botao variante="sutil" onClick={onFechar} classe="min-h-12 justify-center">
              Agora não
            </Botao>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 p-6 sm:px-8">
            <button
              type="button"
              aria-label="Tela anterior"
              disabled={indice === 0}
              onClick={() => andar(-1)}
              className={`${CLASSE_SETA} border-zinc-300 text-zinc-900 hover:bg-zinc-100 disabled:invisible dark:border-zinc-600 dark:text-zinc-100 dark:hover:bg-zinc-800`}
            >
              <Chevron aberto={false} classe="h-5 w-5 rotate-90" />
            </button>
            <div className="flex flex-col items-center">
              <div aria-hidden="true" className="flex gap-2">
                {telas.map((t, i) => (
                  <span
                    key={t.id}
                    className={`h-2 w-2 rounded-full ${i === indice ? "bg-utfpr-500" : "bg-zinc-300 dark:bg-zinc-600"}`}
                  />
                ))}
              </div>
              {!ultima && (
                <button
                  type="button"
                  onClick={onFechar}
                  className="min-h-11 cursor-pointer rounded-lg px-4 text-sm font-medium text-zinc-600 underline-offset-2 hover:underline dark:text-zinc-300"
                >
                  Pular
                </button>
              )}
            </div>
            {ultima ? (
              <Botao variante="primario" onClick={onFechar} classe="min-h-12 justify-center">
                Concluir
              </Botao>
            ) : (
              <button
                type="button"
                aria-label="Próxima tela"
                onClick={() => andar(1)}
                className={`${CLASSE_SETA} border-utfpr-500 bg-utfpr-500 text-zinc-950 hover:bg-utfpr-400`}
              >
                <Chevron aberto={false} classe="h-5 w-5 -rotate-90" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
