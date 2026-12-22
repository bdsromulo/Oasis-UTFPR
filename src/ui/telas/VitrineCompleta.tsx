// O que o Oásis completo tem, em imagens (TASK-96). Fica no topo de "Deixe seu Oásis mais
// completo", para a pessoa ver o que o curso ganha antes de procurar os arquivos.
//
// As imagens são telas do próprio Oásis, na matriz 981, com um aluno fictício montado só com
// dados públicos. Nenhum recorte mostra nome de professor. Quando uma dessas telas mudar de
// aparência, refaça a imagem dela, nos dois temas, com 960 x 720.
import { useRef, useState } from "react";
import { Chevron } from "../componentes";

const PASTA = `${import.meta.env.BASE_URL}vitrine/`;

// A ordem foi escolhida pelo dono, do recurso que mais atrai para o que menos atrai.
const RECURSOS: { imagem: string; titulo: string; texto: string; alt: string }[] = [
  {
    imagem: "situacao",
    titulo: "Minha Situação",
    texto: "Veja quanto falta para terminar o curso.",
    alt: "Painel com o período, os coeficientes e um círculo que marca 47% do curso concluído",
  },
  {
    imagem: "grade",
    titulo: "Sugestão de Grade",
    texto: "Uma grade sem conflito, só com matérias que você já pode cursar.",
    alt: "Grade da tarde preenchida pelo Oásis, com cada matéria em uma cor",
  },
  {
    imagem: "simulador",
    titulo: "Simulador de Formatura",
    texto: "Saiba quando você se forma.",
    alt: "Simulador com duas trilhas escolhidas e a formatura estimada para 2029.1, em 5 semestres",
  },
  {
    imagem: "matriz",
    titulo: "Sua matriz interativa",
    texto: "Toque numa matéria e veja o que ela exige e o que ela libera.",
    alt: "Matriz em colunas por período, com a matéria tocada ligada por setas às que vêm antes e depois",
  },
  {
    imagem: "match",
    titulo: "Compartilhe com seus amigos",
    texto: "Compare as grades e veja as aulas que vocês fazem juntos.",
    alt: "Duas grades na mesma tabela, com as aulas em comum em verde e as da amiga em azul",
  },
];

const CLASSE_BOTAO =
  "flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:disabled:hover:bg-zinc-900";

export function VitrineCompleta() {
  const trilho = useRef<HTMLUListElement>(null);
  const [ponta, setPonta] = useState<"inicio" | "meio" | "fim">("inicio");

  function medir() {
    const t = trilho.current;
    if (!t) return;
    // Folga de 4 px, porque a rolagem para em posição quebrada com zoom ou tela densa.
    if (t.scrollLeft <= 4) setPonta("inicio");
    else setPonta(t.scrollLeft + t.clientWidth >= t.scrollWidth - 4 ? "fim" : "meio");
  }

  function andar(sentido: 1 | -1) {
    const t = trilho.current;
    const [primeiro, segundo] = t ? [t.children[0], t.children[1]] : [];
    if (!t || !primeiro || !segundo) return;
    const passo = segundo.getBoundingClientRect().left - primeiro.getBoundingClientRect().left;
    t.scrollBy({ left: sentido * passo });
  }

  return (
    <section aria-label="O que o Oásis completo tem" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">O que o Oásis completo tem</h3>
        <div className="flex shrink-0 gap-2">
          <button type="button" aria-label="Ver o recurso anterior" disabled={ponta === "inicio"} onClick={() => andar(-1)} className={CLASSE_BOTAO}>
            <span className="rotate-90"><Chevron aberto={false} /></span>
          </button>
          <button type="button" aria-label="Ver o próximo recurso" disabled={ponta === "fim"} onClick={() => andar(1)} className={CLASSE_BOTAO}>
            <span className="-rotate-90"><Chevron aberto={false} /></span>
          </button>
        </div>
      </div>
      <ul
        ref={trilho}
        tabIndex={0}
        aria-label="Recursos do Oásis completo"
        onScroll={medir}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto rounded-xl pb-2 motion-safe:scroll-smooth"
      >
        {RECURSOS.map((r) => (
          <li
            key={r.imagem}
            className="flex w-[86%] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-zinc-400 bg-zinc-200 sm:w-[25rem] dark:border-zinc-500 dark:bg-zinc-700"
          >
            <div className="flex-1 space-y-1 p-4">
              <h4 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">{r.titulo}</h4>
              <p className="text-zinc-800 dark:text-zinc-200">{r.texto}</p>
            </div>
            <Imagem arquivo={`${r.imagem}-claro.webp`} alt={r.alt} classe="dark:hidden" />
            <Imagem arquivo={`${r.imagem}-escuro.webp`} alt={r.alt} classe="hidden dark:block" />
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-600 dark:text-zinc-400">Telas do Oásis em Sistemas de Informação, com dados fictícios.</p>
    </section>
  );
}

/** Uma por tema. A que está escondida não é baixada, por causa do carregamento sob demanda. */
function Imagem(props: { arquivo: string; alt: string; classe: string }) {
  return (
    <img
      src={`${PASTA}${props.arquivo}`}
      alt={props.alt}
      width={960}
      height={720}
      loading="lazy"
      className={`h-auto w-full border-t border-zinc-400 dark:border-zinc-500 ${props.classe}`}
    />
  );
}
