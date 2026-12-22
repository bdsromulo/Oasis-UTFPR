import { useEffect, useMemo, useRef, useState } from "react";
import type { PerfilAluno } from "../../domain/tipos";
import { dadosDoCursoPorMatriz } from "../../domain/dadosCurso";
import { nomeDeEletiva } from "../../domain/eletivas";
import type { Conferencia } from "../../domain/historico/conferencia";
import type { ProgressoDaLeitura } from "../../domain/historico/semTexto";
import { Barra, Botao, CarregadorPontos } from "../componentes";
import { escDaCamada, useCamadaHistorico } from "../hooks/useCamadaHistorico";
import { IconWarning, IconX } from "../icons";
import { ModalComoGerarHistorico } from "../telas/ModalComoGerarHistorico";
import { nomeLegivel } from "../textos";

export type EstadoDaLeitura =
  | { passo: "aviso" }
  | { passo: "lendo"; progresso: ProgressoDaLeitura | null }
  | { passo: "conferir"; perfil: PerfilAluno; conferencia: Conferencia }
  | { passo: "erro"; mensagem: string };

const TITULOS: Record<EstadoDaLeitura["passo"], string> = {
  aviso: "Este PDF não tem texto",
  lendo: "Lendo o histórico",
  conferir: "Confira o que foi lido",
  erro: "Não consegui ler este PDF",
};

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const numero = (n: number | null, casas = 1) =>
  n === null ? "sem nota" : n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

export function DialogoLeituraSemTexto(props: {
  estado: EstadoDaLeitura;
  onLer: () => void;
  onAceitar: (p: PerfilAluno) => void;
  onFechar: () => void;
}) {
  const { estado, onFechar } = props;
  const [comoGerar, setComoGerar] = useState(false);
  const painelRef = useRef<HTMLDivElement>(null);
  const ehTopo = useCamadaHistorico(true, onFechar, "leituraSemTexto");
  useCamadaHistorico(comoGerar, () => setComoGerar(false), "leituraSemTextoComoGerar");

  // O foco entra no diálogo e volta para quem abriu.
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    return () => anterior?.focus?.();
  }, []);
  useEffect(() => {
    if (!comoGerar) painelRef.current?.focus();
  }, [estado.passo, comoGerar]);

  useEffect(() => {
    if (comoGerar) return;
    const tecla = (e: KeyboardEvent) => {
      escDaCamada(e, ehTopo, onFechar);
      if (e.key !== "Tab" || !painelRef.current) return;
      const focaveis = [...painelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]')];
      if (focaveis.length === 0) return;
      const ativo = document.activeElement;
      const fora = !painelRef.current.contains(ativo) || ativo === painelRef.current;
      if (e.shiftKey && (ativo === focaveis[0] || fora)) {
        e.preventDefault();
        focaveis[focaveis.length - 1].focus();
      } else if (!e.shiftKey && ativo === focaveis[focaveis.length - 1]) {
        e.preventDefault();
        focaveis[0].focus();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [comoGerar, ehTopo, onFechar]);

  if (comoGerar) return <ModalComoGerarHistorico aberto onFechar={() => setComoGerar(false)} />;

  const botaoComoGerar = (
    <Botao variante="sutil" onClick={() => setComoGerar(true)} classe="min-h-11">
      Me mostre como gerar o PDF certo
    </Botao>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6">
      <div
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-leitura-sem-texto"
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-zinc-200 bg-white shadow-2xl outline-none sm:rounded-2xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 sm:px-6 sm:py-4 dark:border-zinc-800">
          <h2 id="titulo-leitura-sem-texto" className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
            {TITULOS[estado.passo]}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar leitura do histórico"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-white"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {estado.passo === "aviso" && (
            <div className="space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              <p>
                As páginas foram salvas como desenho ou imagem. Isso acontece com o Microsoft Print to PDF e com
                histórico escaneado.
              </p>
              <p>
                O Oásis pode tentar ler mesmo assim.{" "}
                <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                  A leitura pode trocar uma nota ou um código e pode pular uma matéria.
                </strong>{" "}
                Antes de usar os dados, você confere a lista completa.
              </p>
              <p>O caminho mais seguro é gerar o PDF pelo Chrome, com a opção Salvar como PDF.</p>
            </div>
          )}
          {estado.passo === "lendo" && <Progresso progresso={estado.progresso} />}
          {estado.passo === "erro" && (
            <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-200">
              <IconWarning className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{estado.mensagem}</span>
            </div>
          )}
          {estado.passo === "conferir" && <ListaLida perfil={estado.perfil} conferencia={estado.conferencia} />}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 px-4 py-3 sm:flex-row sm:justify-end sm:px-6 dark:border-zinc-800">
          {estado.passo === "lendo" ? (
            <Botao variante="sutil" onClick={onFechar} classe="min-h-11">
              Cancelar leitura
            </Botao>
          ) : (
            botaoComoGerar
          )}
          {estado.passo === "aviso" && (
            <Botao variante="primario" onClick={props.onLer} classe="min-h-11">
              Concordo, ler mesmo assim
            </Botao>
          )}
          {estado.passo === "erro" && (
            <Botao variante="primario" onClick={props.onLer} classe="min-h-11">
              Tentar de novo
            </Botao>
          )}
          {estado.passo === "conferir" && (
            <Botao variante="primario" onClick={() => props.onAceitar(estado.perfil)} classe="min-h-11">
              Conferi, usar estes dados
            </Botao>
          )}
        </div>
      </div>
    </div>
  );
}

function Progresso({ progresso }: { progresso: ProgressoDaLeitura | null }) {
  const texto = !progresso
    ? "Abrindo o arquivo"
    : progresso.etapa === "preparando"
      ? "Baixando o leitor de imagens, cerca de 3 MB"
      : `Lendo a página ${progresso.pagina} de ${progresso.paginas}`;
  return (
    <div className="space-y-4 py-4">
      <p className="flex items-center gap-3 text-sm text-zinc-700 dark:text-zinc-300">
        <CarregadorPontos rotulo={texto} />
        <span aria-live="polite">{texto}</span>
      </p>
      <Barra valor={progresso ? progresso.pagina - 1 : 0} max={progresso?.paginas ?? 1} cor="bg-zinc-700 dark:bg-zinc-300" />
      <p className="text-xs text-zinc-600 dark:text-zinc-400">
        A leitura acontece no seu navegador e o arquivo não sai dele. Página em imagem leva alguns segundos.
      </p>
    </div>
  );
}

function ListaLida({ perfil, conferencia }: { perfil: PerfilAluno; conferencia: Conferencia }) {
  const nomes = useMemo(() => {
    const curso = dadosDoCursoPorMatriz(perfil.matriz);
    return new Map((curso?.matriz.disciplinas ?? []).map((d) => [d.codigo, d.nome]));
  }, [perfil.matriz]);
  const { avisos, suspeitas } = conferencia;
  return (
    <div className="space-y-4">
      <div className="text-sm text-zinc-700 dark:text-zinc-300">
        <p className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">{perfil.nome}</p>
        <p>
          Matriz {perfil.matriz}, {perfil.cursadas.length} registros de matéria, coeficiente{" "}
          {perfil.coefAbsoluto === null ? "não lido" : numero(perfil.coefAbsoluto, 4)}
        </p>
      </div>
      {avisos.length > 0 && (
        <ul className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          {avisos.map((a) => (
            <li key={a} className="flex gap-2">
              <IconWarning className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{a}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-zinc-700 dark:text-zinc-300">Compare com o seu histórico. Se algo estiver errado, gere o PDF pelo Chrome.</p>
      <ul className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {perfil.cursadas.map((c, i) => {
          const suspeita = suspeitas.get(i);
          const nome = nomeLegivel(nomes.get(c.codigo) ?? nomeDeEletiva(c.codigo));
          return (
            <li key={i} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="text-sm text-zinc-900 dark:text-zinc-100">
                  <span className="font-mono text-xs font-semibold">{c.codigo}</span> {nome}
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {maiuscula(c.situacao)}
                  {c.ano ? ` em ${c.ano}/${c.semestre}` : ""}
                  {c.cht ? `, ${c.cht}h` : ""}
                </p>
                {suspeita && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                    <IconWarning className="h-3.5 w-3.5 shrink-0" />
                    {suspeita}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{numero(c.media)}</p>
                {c.frequencia !== null && <p className="text-xs text-zinc-600 dark:text-zinc-400">{numero(c.frequencia)}%</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
