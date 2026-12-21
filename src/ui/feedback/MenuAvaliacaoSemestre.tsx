// Menu de destaque em Minha Situação para avaliar os professores do semestre.
// Recolhido por padrão. Aberto, lista as matérias do semestre e leva às de outros
// semestres num segundo menu, também recolhido.
import { useEffect, useMemo, useState } from "react";
import { criarMapaIdentidade } from "../../domain/motor/identidade";
import { codigosJaAvaliadosPor } from "../../domain/reviews/acervo";
import { ofertasProntas, type DadosCurso } from "../../domain/dadosCurso";
import { avaliacaoAberta } from "../../domain/reviews/config";
import { lerEnviadas } from "../../domain/reviews/enviadas";
import {
  chaveEnviada,
  itemJaAvaliado,
  itensDeOutrosSemestres,
  itensDoSemestre,
  semestreDeReferencia,
  type ItemAvaliacao,
} from "../../domain/reviews/semestre";
import type { AcervoReviews } from "../../domain/reviews/tipos";
import { formatarSemestre } from "../../domain/semestres";
import type { PerfilAluno } from "../../domain/tipos";
import { Botao, Chevron } from "../componentes";
import { IconStar } from "../icons";
import { nomeLegivel } from "../textos";
import { useAbrirFicha } from "./abrirFicha";

/** Âncora do menu, usada pelo tutorial para rolar até ele. */
export const ID_MENU_AVALIACAO = "menu-avaliacao-semestre";

/** Visual do cabeçalho, compartilhado com o botão do tutorial. */
export const CLASSE_BOTAO_AVALIACAO =
  "flex w-full items-center gap-3 rounded-xl border-2 border-utfpr-600 bg-white px-4 py-3 text-left text-zinc-900 transition-colors hover:bg-zinc-50 dark:border-utfpr-500 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800";

/** Estrela do destaque: preta no quadrado amarelo no claro, amarela solta no escuro. */
export function EstrelaAvaliacao() {
  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-utfpr-500 text-black dark:bg-transparent dark:text-utfpr-500"
    >
      <IconStar className="h-4 w-4" />
    </span>
  );
}

/** Códigos canônicos que o acervo já mostra como avaliados pelo aluno. Só carrega com o menu aberto. */
function useJaAvaliadas(aberto: boolean, perfil: PerfilAluno, curso: DadosCurso): Set<string> {
  const [codigos, setCodigos] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    void (async () => {
      const acervo = (await import("../../../data/reviews.json")).default as unknown as AcervoReviews;
      const achados = codigosJaAvaliadosPor(acervo.reviews, perfil.nome, criarMapaIdentidade(curso.matriz));
      if (ativo) setCodigos(achados);
    })().catch(() => {
      // Sem rede, só as avaliações enviadas neste navegador contam.
    });
    return () => {
      ativo = false;
    };
  }, [aberto, perfil.nome, curso]);
  return codigos;
}

function LinhaItem(props: { item: ItemAvaliacao; avaliada: boolean }) {
  const abrirFicha = useAbrirFicha();
  const { item } = props;
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          <span className="font-mono">{item.codigo}</span> {nomeLegivel(item.nome)}
        </p>
        {item.professores && item.professores.length > 0 && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.professores.join(", ")}</p>
        )}
      </div>
      {item.estado === "pendente" ? (
        <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">Libera quando sair no histórico</span>
      ) : props.avaliada ? (
        <span className="shrink-0 text-xs font-semibold text-zinc-500 dark:text-zinc-400">Avaliada</span>
      ) : (
        // Neutro, e não amarelo: o destaque da tela já é o cabeçalho (um amarelo por tela).
        // A ficha acha o alvo pelo código da matriz, que vale também na consignação.
        <Botao
          variante="neutro"
          classe="min-h-11 shrink-0"
          rotuloAcessivel={`Avaliar ${nomeLegivel(item.nome)}`}
          onClick={() => abrirFicha(item.codigoCanonico, "situacao", { avaliar: true })}
        >
          Avaliar
        </Botao>
      )}
    </li>
  );
}

export function MenuAvaliacaoSemestre(props: {
  perfil: PerfilAluno;
  curso: DadosCurso;
  aberto: boolean;
  onAlternar: () => void;
}) {
  const { perfil, curso, aberto } = props;
  const [outrosAbertos, setOutrosAbertos] = useState(false);
  const semestre = semestreDeReferencia(perfil);
  // As ofertas chegam depois e mudam o curso por dentro. Elas trazem o professor da turma.
  const prontas = ofertasProntas(curso);
  const doSemestre = useMemo(
    () => (semestre ? itensDoSemestre(perfil, curso, semestre) : []),
    [perfil, curso, semestre, prontas],
  );
  const outros = useMemo(
    () => (semestre ? itensDeOutrosSemestres(perfil, curso, semestre) : []),
    [perfil, curso, semestre, prontas],
  );
  const jaAvaliadas = useJaAvaliadas(aberto, perfil, curso);
  const enviadas = lerEnviadas();

  if (!semestre || !avaliacaoAberta(curso.matriz.matriz)) return null;
  if (doSemestre.length === 0) return null;

  const avaliada = (i: ItemAvaliacao) => itemJaAvaliado(i, enviadas, jaAvaliadas);

  return (
    <section id={ID_MENU_AVALIACAO} aria-label="Avaliação dos professores">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={props.onAlternar}
        className={CLASSE_BOTAO_AVALIACAO}
      >
        <EstrelaAvaliacao />
        <span className="flex-1 text-base font-bold">Avalie os professores de {formatarSemestre(semestre)}</span>
        <Chevron aberto={aberto} />
      </button>

      {aberto && (
        <div className="mt-3 px-1">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            Conte como foi a aula. Leva um minuto e ajuda quem vai cursar depois.
          </p>
          <ul className="mt-2 divide-y divide-zinc-200 dark:divide-zinc-800">
            {doSemestre.map((i) => (
              <LinhaItem key={chaveEnviada(i)} item={i} avaliada={avaliada(i)} />
            ))}
          </ul>

          {outros.length > 0 && (
            <div className="mt-2 border-t border-zinc-200 pt-2 dark:border-zinc-800">
              <button
                type="button"
                aria-expanded={outrosAbertos}
                onClick={() => setOutrosAbertos((v) => !v)}
                className="flex min-h-11 w-full items-center justify-between gap-2 py-1.5 text-left text-sm font-semibold text-zinc-700 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
              >
                Avaliar matérias de outros semestres
                <Chevron aberto={outrosAbertos} />
              </button>
              {outrosAbertos &&
                outros.map((g) => (
                  <div key={g.semestre} className="mt-2">
                    <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                      {formatarSemestre(g.semestre)}
                    </h3>
                    <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {g.itens.map((i) => (
                        <LinhaItem key={chaveEnviada(i)} item={i} avaliada={avaliada(i)} />
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
