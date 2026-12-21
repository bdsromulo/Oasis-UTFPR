// Avaliação de professor (TASK-65, desenho §7). Abre por cima da ficha da matéria, no mesmo
// contêiner do reporte. O login vem antes dos campos.
import { useEffect, useId, useRef, useState } from "react";
import { ambienteAtual, receptorConfigurado } from "../../domain/feedback/envio";
import {
  enviarReview,
  validarReview,
  type EnvioReview,
  type RespostaReview,
} from "../../domain/feedback/envioReview";
import { contaAtual, esquecerConta, type ContaGoogle } from "../../domain/feedback/login";
import type { RetornoLogin } from "../../domain/feedback/retornoLogin";
import {
  apagarRascunhoReview,
  chaveDaReview,
  guardarRascunhoReview,
  lerRascunhoReview,
  type RascunhoReview,
} from "../../domain/feedback/rascunhoReview";
import type { AlvoAvaliacao } from "../../domain/reviews/forms";
import { CATEGORIAS_TAG, DESCRICAO_TAG, alternarEtiqueta } from "../../domain/reviews/etiquetas";
import { idDaUnidade, type Roster } from "../../domain/reviews/professores";
import { carregarRosterGlobal, rosterGlobalPronto } from "../../domain/reviews/indiceGlobal";
import { REGUAS } from "../../domain/reviews/reguas";
import {
  LIMITE_COMENTARIO,
  MAX_AVALIACOES_NO_SEMESTRE,
  type Estrelas,
  type SistemaAvaliativo,
} from "../../domain/reviews/tipos";
import { Botao, BotaoIconeComDica, CarregadorPontos, Chevron, LinkPrivacidade } from "../componentes";
import { IconWarning, IconX } from "../icons";
import { EMAIL_CONTATO, LINK_MAILTO } from "../telas/Contato";
import { nomeLegivel } from "../textos";
import { avisarAvaliacaoRecebida } from "../toasts/avisos";
import { useToasts } from "../toasts/contexto";
import { BotaoGoogle } from "./BotaoGoogle";

type Regua = (typeof REGUAS)[number];

const CLASSE_CAMPO =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder-zinc-500 transition-colors focus:border-zinc-500 sm:text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder-zinc-400 dark:focus:border-zinc-400";
const CLASSE_DICA = "text-xs text-zinc-500 dark:text-zinc-400";
const CLASSE_TITULO = "mb-2 block text-sm font-semibold text-zinc-900 dark:text-zinc-100";
const CLASSE_ESCOLHA =
  "relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-zinc-300 px-3 text-center text-sm transition-colors hover:bg-zinc-50 has-[:checked]:border-zinc-900 has-[:checked]:bg-zinc-900 has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-zinc-900 dark:border-zinc-700 dark:hover:bg-zinc-800 dark:has-[:checked]:border-zinc-100 dark:has-[:checked]:bg-zinc-100 dark:has-[:checked]:text-zinc-900 dark:has-[:focus-visible]:outline-zinc-100";

const FORA_DA_LISTA = "fora-da-lista";

const SISTEMAS: { id: SistemaAvaliativo; rotulo: string }[] = [
  { id: "provas", rotulo: "Provas" },
  { id: "trabalhos", rotulo: "Trabalhos" },
  { id: "misto", rotulo: "Os dois" },
];

type MotivoFalha = Exclude<Extract<RespostaReview, { ok: false }>["motivo"], "login">;

const MENSAGEM_FALHA: Record<MotivoFalha, string> = {
  rede: "Não conseguimos enviar. Confira a conexão e tente de novo.",
  servidor: "O envio não funcionou agora. Tente de novo em alguns minutos.",
  invalido: "Não deu para aceitar a avaliação. Confira os campos e tente de novo.",
  teto: "Você chegou ao limite de avaliações de hoje. Tente de novo amanhã.",
};

/** Roster de todos os cursos, vindo do índice global (TASK-103). */
function carregarRoster(): Promise<Roster> {
  return carregarRosterGlobal();
}

/** Nomes da lista e o que já vem escolhido, quando o histórico imprime o docente. */
export function opcoesDeProfessor(roster: Roster, alvo: AlvoAvaliacao): { nomes: string[]; inicial: string } {
  const nomes = new Set(
    [alvo.codigo, alvo.codigoCanonico].flatMap((c) => roster.elencoDaDisciplina(c).map((u) => u.nome)),
  );
  const doHistorico = alvo.professoresHistorico ?? [];
  const conhecido = roster.porId(idDaUnidade(doHistorico))?.nome;
  const inicial = conhecido ?? doHistorico.map(nomeLegivel).join(" / ");
  if (inicial) nomes.add(inicial);
  return { nomes: [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR")), inicial };
}

function LinhaDeNota(props: { regua: Regua; valor: Estrelas | null; onMudar: (v: Estrelas) => void }) {
  const { regua, valor } = props;
  const id = useId();
  return (
    <fieldset aria-describedby={`${id}-degrau`}>
      <legend className={CLASSE_TITULO}>{regua.rotulo}</legend>
      <div className="grid grid-cols-5 gap-2">
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <label key={n} className={CLASSE_ESCOLHA}>
            <input
              type="radio"
              name={`${id}-nota`}
              value={n}
              checked={valor === n}
              onChange={() => props.onMudar(n)}
              aria-label={`${n}, ${regua.degraus[n - 1]}`}
              className="sr-only"
            />
            <span className="font-semibold tabular-nums">{n}</span>
          </label>
        ))}
      </div>
      <p id={`${id}-degrau`} className="mt-1.5 min-h-8 text-xs text-zinc-600 dark:text-zinc-300">
        {valor ? regua.degraus[valor - 1] : `1. ${regua.degraus[0]}. 5. ${regua.degraus[4]}.`}
      </p>
    </fieldset>
  );
}

export interface PropsCamposReview {
  alvo: AlvoAvaliacao;
  matriz: number;
  /**
   * Nome como está no histórico, que já traz o nome social de quem tem um. A avaliação
   * é assinada sempre com ele, sem edição (decisão do dono, 21/12/2026, TASK-105).
   */
  nomeHistorico: string;
  professores: string[];
  professorInicial: string;
  conta: ContaGoogle;
  onLoginVencido: () => void;
  onEnviado: () => void;
}

export function CamposReview(props: PropsCamposReview) {
  const { alvo, conta } = props;
  const ids = useId();
  const toasts = useToasts();
  const chave = chaveDaReview(alvo);

  const [id] = useState(() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
  const [abertoEm] = useState(() => Date.now());
  const [r, setR] = useState<RascunhoReview>(() => {
    const lido = lerRascunhoReview(chave);
    return lido.professor || lido.foraDaLista ? lido : { ...lido, professor: props.professorInicial };
  });
  const [consentimento, setConsentimento] = useState(false);
  const [isca, setIsca] = useState("");
  const [detalhes, setDetalhes] = useState(
    () => r.avaliacao !== null || r.qtdProvas !== "" || r.qtdTrabalhos !== "" || r.tags.length > 0,
  );
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState<MotivoFalha | null>(null);
  const enviandoRef = useRef(false);
  const enviadoRef = useRef(false);
  const montadoRef = useRef(false);

  const mudar = (parte: Partial<RascunhoReview>) => setR((atual) => ({ ...atual, ...parte }));

  useEffect(() => {
    if (!enviadoRef.current) guardarRascunhoReview(chave, r);
  }, [chave, r]);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  function montarEnvio(enviadoEm: number): EnvioReview {
    const quantidade = (t: string) => (t.trim() === "" ? null : Number(t));
    return {
      tipo: "review",
      id,
      ambiente: ambienteAtual(),
      credencial: conta.credencial,
      codigo: alvo.codigo,
      disciplina: alvo.nome,
      semestre: alvo.semestre,
      matriz: props.matriz,
      professor: r.professor.trim(),
      professorNaLista: !r.foraDaLista,
      autor: props.nomeHistorico.trim(),
      // Sempre igual, porque o nome vem do próprio histórico. O campo segue no envio
      // porque o receptor e a planilha já têm a coluna.
      nomeConfere: true,
      personalidade: r.personalidade,
      didatica: r.didatica,
      cargaTrabalho: r.cargaTrabalho,
      dificuldade: r.dificuldade,
      avaliacao: r.avaliacao,
      qtdProvas: quantidade(r.qtdProvas),
      qtdTrabalhos: quantidade(r.qtdTrabalhos),
      tags: r.tags,
      comentario: r.comentario.trim(),
      consentimento,
      versao: __OASIS_VERSAO__,
      isca,
      abertoEm,
      enviadoEm,
    };
  }

  const erros = tentou ? validarReview(montarEnvio(abertoEm)) : [];

  async function enviar() {
    if (enviandoRef.current) return;
    setTentou(true);
    if (validarReview(montarEnvio(Date.now())).length > 0) return;
    if (!contaAtual()) return props.onLoginVencido();

    enviandoRef.current = true;
    setEnviando(true);
    setFalha(null);
    const falta = 3000 - (Date.now() - abertoEm);
    if (falta > 0) await new Promise((resolver) => setTimeout(resolver, falta));
    const resposta = await enviarReview(montarEnvio(Date.now()));
    enviandoRef.current = false;
    if (resposta.ok) {
      enviadoRef.current = true;
      apagarRascunhoReview(chave);
      avisarAvaliacaoRecebida(toasts);
      if (montadoRef.current) props.onEnviado();
      return;
    }
    setEnviando(false);
    if (resposta.motivo === "login") return props.onLoginVencido();
    setFalha(resposta.motivo);
  }

  const valorDoSeletor = r.foraDaLista ? FORA_DA_LISTA : props.professores.includes(r.professor) ? r.professor : "";

  return (
    <>
      <div className="flex-1 space-y-6 px-4 py-4">
        <section
          aria-label="Matéria avaliada"
          className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-800/40"
        >
          <p className="font-medium text-zinc-900 dark:text-zinc-100">
            <span className="mr-2 font-mono font-semibold uppercase">{alvo.codigo}</span>
            {nomeLegivel(alvo.nome)}
          </p>
          <p className={`mt-1 ${CLASSE_DICA}`}>
            Cursada em {alvo.semestre} · Matriz {props.matriz}
          </p>
          <p className={`mt-1 break-all ${CLASSE_DICA}`}>Você entrou como {conta.email}</p>
        </section>

        <fieldset disabled={enviando} className="min-w-0 space-y-6 disabled:opacity-60">
          <div>
            <label htmlFor={`${ids}-professor`} className={CLASSE_TITULO}>
              Professor
            </label>
            <select
              id={`${ids}-professor`}
              value={valorDoSeletor}
              onChange={(e) =>
                mudar(
                  e.target.value === FORA_DA_LISTA
                    ? { foraDaLista: true, professor: "" }
                    : { foraDaLista: false, professor: e.target.value },
                )
              }
              className={`${CLASSE_CAMPO} min-h-11`}
            >
              <option value="">Escolha o professor</option>
              {props.professores.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
              <option value={FORA_DA_LISTA}>Não está na lista</option>
            </select>
            {r.foraDaLista && (
              <input
                type="text"
                value={r.professor}
                onChange={(e) => mudar({ professor: e.target.value })}
                maxLength={120}
                aria-label="Nome do professor"
                placeholder="Nome completo do professor"
                className={`${CLASSE_CAMPO} mt-2`}
              />
            )}
          </div>

          {REGUAS.map((regua) => (
            <LinhaDeNota
              key={regua.campo}
              regua={regua}
              valor={r[regua.campo]}
              onMudar={(v) => mudar({ [regua.campo]: v })}
            />
          ))}

          <div className="border-t border-zinc-200 pt-2 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setDetalhes((v) => !v)}
              aria-expanded={detalhes}
              aria-controls={`${ids}-detalhes`}
              className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg text-left text-sm font-semibold text-zinc-900 dark:text-zinc-100"
            >
              <span>Mais detalhes (opcional)</span>
              <Chevron aberto={detalhes} />
            </button>
            {detalhes && (
              <div id={`${ids}-detalhes`} className="space-y-5 pt-2">
                <fieldset>
                  <legend className={CLASSE_TITULO}>Como era avaliada</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {SISTEMAS.map((s) => (
                      <label key={s.id} className={CLASSE_ESCOLHA}>
                        {/* Caixa, e não rádio, para dar para desmarcar um campo opcional. */}
                        <input
                          type="checkbox"
                          checked={r.avaliacao === s.id}
                          onChange={() => mudar({ avaliacao: r.avaliacao === s.id ? null : s.id })}
                          className="sr-only"
                        />
                        <span>{s.rotulo}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ["qtdProvas", "Quantas provas"],
                      ["qtdTrabalhos", "Quantos trabalhos"],
                    ] as const
                  ).map(([campo, rotulo]) => (
                    <label key={campo} className="text-sm">
                      <span className="mb-1.5 block">{rotulo}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={MAX_AVALIACOES_NO_SEMESTRE}
                        value={r[campo]}
                        onChange={(e) => mudar({ [campo]: e.target.value })}
                        className={CLASSE_CAMPO}
                      />
                    </label>
                  ))}
                </div>
                {CATEGORIAS_TAG.map((c) => (
                  <fieldset key={c.id}>
                    <legend className={CLASSE_TITULO}>{c.rotulo}</legend>
                    <div className="flex flex-wrap gap-2">
                      {c.tags.map((t) => (
                        <label key={t} title={DESCRICAO_TAG[t].comportamento} className={CLASSE_ESCOLHA}>
                          <input
                            type="checkbox"
                            checked={r.tags.includes(t)}
                            onChange={() => mudar({ tags: alternarEtiqueta(r.tags, t) })}
                            className="sr-only"
                          />
                          <span>{DESCRICAO_TAG[t].rotulo}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor={`${ids}-comentario`} className={CLASSE_TITULO}>
              Comentário (opcional)
            </label>
            <textarea
              id={`${ids}-comentario`}
              value={r.comentario}
              onChange={(e) => mudar({ comentario: e.target.value })}
              maxLength={LIMITE_COMENTARIO}
              rows={5}
              aria-describedby={`${ids}-contador`}
              placeholder="Como foram as aulas e as avaliações?"
              className={`${CLASSE_CAMPO} resize-y`}
            />
            <p id={`${ids}-contador`} className={`mt-1 text-right ${CLASSE_DICA}`}>
              {r.comentario.length} de {LIMITE_COMENTARIO}
            </p>
          </div>

          <div>
            <p className={CLASSE_TITULO}>
              Assinado como
            </p>
            <p className="mt-1 break-words text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {props.nomeHistorico}
            </p>
            <p className={`mt-1 ${CLASSE_DICA}`}>
              É o seu nome como está no histórico, com o nome social de quem tem um. Ele aparece ao lado da avaliação.
            </p>
          </div>

          <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm">
            <input
              type="checkbox"
              checked={consentimento}
              onChange={(e) => setConsentimento(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
            />
            <span>
              Concordo que esta avaliação seja pública e assinada com o meu nome, como está no histórico. Meu e-mail institucional serve
              só para conferir o vínculo com a UTFPR e é guardado embaralhado. Posso pedir a remoção quando quiser,
              pelo e-mail{" "}
              <a href={LINK_MAILTO} className="break-all font-medium underline underline-offset-2">
                {EMAIL_CONTATO}
              </a>
              .
            </span>
          </label>
        </fieldset>

        <div aria-hidden="true" className="absolute -left-[9999px] top-0 h-px w-px overflow-hidden">
          <label>
            Site
            <input
              type="text"
              name="site"
              tabIndex={-1}
              autoComplete="off"
              value={isca}
              onChange={(e) => setIsca(e.target.value)}
            />
          </label>
        </div>
      </div>

      <footer className="sticky bottom-0 space-y-2 border-t border-zinc-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-900">
        {erros.length > 0 && (
          <ul role="alert" className="space-y-0.5 text-sm text-red-700 dark:text-red-300">
            {erros.map((e) => (
              <li key={e} className="break-words">
                {e}
              </li>
            ))}
          </ul>
        )}
        {falha && (
          <p role="alert" className="flex gap-2 text-sm text-red-700 dark:text-red-300">
            <IconWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{MENSAGEM_FALHA[falha]} O que você escreveu continua aqui.</span>
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <p className={CLASSE_DICA}>Passa por moderação antes de aparecer no site.</p>
          <Botao
            variante="primario"
            onClick={() => void enviar()}
            desabilitado={enviando || !receptorConfigurado()}
            classe="min-h-11 shrink-0 sm:min-w-32"
          >
            {enviando ? (
              <>
                <CarregadorPontos rotulo="Enviando a avaliação" />
                <span>Enviando</span>
              </>
            ) : (
              <span>{falha ? "Tentar de novo" : "Enviar"}</span>
            )}
          </Botao>
        </div>
      </footer>
    </>
  );
}

export interface PropsFormularioReview {
  retornoLogin: RetornoLogin["resultado"] | null;
  alvo: AlvoAvaliacao;
  matriz: number;
  /** Nome do histórico, que traz o nome social de quem tem um. */
  nomeHistorico: string | null;
  onVoltar: () => void;
  onEnviado: () => void;
  onFechar: () => void;
}

export default function FormularioReview(props: PropsFormularioReview) {
  const [conta, setConta] = useState<ContaGoogle | null>(() => contaAtual());
  const [venceu, setVenceu] = useState(false);
  const [roster, setRoster] = useState<Roster | null>(rosterGlobalPronto);
  const [falhouLista, setFalhouLista] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    setFalhouLista(false);
    carregarRoster()
      .then((pronto) => ativo && setRoster(pronto))
      .catch(() => ativo && setFalhouLista(true));
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  function aoVencer() {
    esquecerConta();
    setConta(null);
    setVenceu(true);
  }

  const opcoes = roster && opcoesDeProfessor(roster, props.alvo);

  return (
    <div className="relative flex min-h-full flex-col bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
      <header className="flex items-center gap-1 border-b border-zinc-200 px-2 py-1.5 sm:px-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={props.onVoltar}
          className="flex min-h-11 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <Chevron aberto={false} classe="rotate-90" />
          <span>Voltar</span>
        </button>
        <h2 className="min-w-0 flex-1 truncate px-2 font-display text-base font-bold">Avaliar professor</h2>
        <BotaoIconeComDica dica="Fechar" onClick={props.onFechar}>
          <IconX className="h-5 w-5" aria-hidden="true" />
        </BotaoIconeComDica>
      </header>

      {!props.nomeHistorico?.trim() ? (
        <div className="space-y-3 px-4 py-5 text-sm text-zinc-700 dark:text-zinc-300">
          <p role="alert" className="font-medium text-zinc-900 dark:text-zinc-100">
            O seu histórico não trouxe o seu nome.
          </p>
          <p>
            A avaliação é assinada com o nome que está no histórico. Importe o PDF do histórico de novo nas
            Configurações e tente outra vez.
          </p>
        </div>
      ) : !conta ? (
        <div className="space-y-4 px-4 py-5 text-sm text-zinc-700 dark:text-zinc-300">
          {venceu && (
            <p role="alert" className="flex gap-2 font-medium text-zinc-900 dark:text-zinc-100">
              <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>O login venceu. Entre de novo. O que você escreveu continua guardado.</span>
            </p>
          )}
          <p>Entre com a conta Google da UTFPR para avaliar.</p>
          <p>
            O login só confirma que você é da universidade. Seu <span className="whitespace-nowrap">e-mail</span>{" "}
            nunca é publicado, e o Oásis não vê sua senha.
          </p>
          <BotaoGoogle codigo={props.alvo.codigo} retorno={venceu ? null : props.retornoLogin} />
          <LinkPrivacidade classe="inline-flex min-h-11 items-center" />
        </div>
      ) : opcoes ? (
        <CamposReview
          alvo={props.alvo}
          matriz={props.matriz}
          nomeHistorico={props.nomeHistorico.trim()}
          professores={opcoes.nomes}
          professorInicial={opcoes.inicial}
          conta={conta}
          onLoginVencido={aoVencer}
          onEnviado={props.onEnviado}
        />
      ) : falhouLista ? (
        <div className="space-y-3 px-4 py-5 text-sm">
          <p role="alert">Não deu para baixar a lista de professores. Confira a conexão.</p>
          <Botao variante="sutil" onClick={() => setTentativa((t) => t + 1)} classe="min-h-11">
            Tentar de novo
          </Botao>
        </div>
      ) : (
        <p className="flex items-center gap-2 px-4 py-5 text-sm">
          <CarregadorPontos rotulo="Carregando os professores" classe="text-zinc-500 dark:text-zinc-400" />
          <span>Carregando os professores</span>
        </p>
      )}
    </div>
  );
}
