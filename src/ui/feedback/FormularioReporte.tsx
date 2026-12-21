// Formulário de reporte (TASK-65, desenho §6). Carrega com import() a partir da
// ficha da matéria e do botão flutuante. Nenhum módulo do JS inicial importa
// este arquivo de forma estática. O contêiner (gaveta ou folha) é de quem abre.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { SavefileOasis } from "../../domain/savefile";
import type { ContextoReporte, TelaOrigem } from "../../domain/feedback/contexto";
import {
  RASCUNHO_VAZIO,
  aoDescartarRascunho,
  chaveDoRascunho,
  descartarRascunho,
  guardarRascunho,
  lerRascunho,
  type Rascunho,
} from "../../domain/feedback/rascunho";
import { conferirLimpeza, limparSavefile } from "../../domain/feedback/savefileLimpo";
import {
  CATEGORIAS_GERAL,
  CATEGORIAS_MATERIA,
  LIMITES,
  ambienteAtual,
  contextoComAmbiente,
  enviarReporte,
  receptorConfigurado,
  validarReporte,
  type AnexoCodificado,
  type EnvioReporte,
  type RespostaReceptor,
} from "../../domain/feedback/envio";
import { Badge, Botao, BotaoIconeComDica, CarregadorPontos, Chevron } from "../componentes";
import { IconImage, IconWarning, IconX } from "../icons";
import { nomeLegivel } from "../textos";
import { avisarRemocao, avisarReporteRecebido } from "../toasts/avisos";
import { useToasts } from "../toasts/contexto";
import { EMAIL_CONTATO, LINK_MAILTO } from "../telas/Contato";
import {
  codificarArquivo,
  nomeDoAnexo,
  recusaDoArquivo,
  recusaPorTamanho,
  reduzirImagem,
} from "./arquivos";

type MotivoFalha = Extract<RespostaReceptor, { ok: false }>["motivo"];

type Estado =
  | { fase: "editando" }
  | { fase: "enviando" }
  | { fase: "erro"; motivo: MotivoFalha };

interface AnexoNaLista {
  chave: number;
  anexo: AnexoCodificado;
}

const ROTULO_ORIGEM: Record<TelaOrigem, string> = {
  catalogo: "Catálogo",
  fluxograma: "Fluxograma",
  "materias-abertas": "Matérias abertas",
  grade: "Grade",
  situacao: "Minha Situação",
  simulador: "Simulador",
  planejamento: "Planejamento",
  outra: "Outra tela",
};

const MENSAGEM_FALHA: Record<Exclude<MotivoFalha, "teto">, string> = {
  rede: "Não conseguimos enviar. Confira a conexão e tente de novo.",
  servidor: "O envio não funcionou agora. Tente de novo em alguns minutos.",
  invalido: "Não deu para aceitar o reporte. Confira os campos e tente de novo.",
};

/** Id do reporte. O fallback cobre o site aberto por http, como no teste pelo IP da rede. */
function novoId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function esperar(ms: number) {
  return new Promise<void>((resolver) => setTimeout(resolver, ms));
}

function tamanhoLegivel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

const CLASSE_CAMPO =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder-zinc-500 transition-colors focus:border-zinc-500 sm:text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder-zinc-400 dark:focus:border-zinc-400";

const CLASSE_DICA = "text-xs text-zinc-500 dark:text-zinc-400";

function LinkEmail() {
  return (
    <a
      href={LINK_MAILTO}
      className="break-all font-medium text-zinc-900 underline underline-offset-2 dark:text-zinc-100"
    >
      {EMAIL_CONTATO}
    </a>
  );
}

function ComoOasisMostra(props: { materia: NonNullable<ContextoReporte["materia"]> }) {
  const [aberto, setAberto] = useState(false);
  const idPainel = useId();
  const m = props.materia;
  const codigos = (lista: string[], vazio: string) =>
    lista.length === 0 ? vazio : (
      <span className="font-mono uppercase">{lista.join(", ")}</span>
    );

  return (
    <div>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-controls={idPainel}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg text-left text-sm font-medium text-zinc-700 transition-colors hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
      >
        <span>Como o Oásis mostra hoje</span>
        <Chevron aberto={aberto} />
      </button>
      {aberto && (
        <div id={idPainel} className="pb-1 text-sm">
          {m.naMatriz ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
              <dt className="text-zinc-500 dark:text-zinc-400">Classificação</dt>
              <dd>{m.categoria ?? "Sem classificação"}</dd>
              <dt className="text-zinc-500 dark:text-zinc-400">Período</dt>
              <dd>{m.periodo !== null ? `${m.periodo}º período` : "Sem período"}</dd>
              <dt className="text-zinc-500 dark:text-zinc-400">Carga</dt>
              <dd>{m.cargaHoraria !== null ? `${m.cargaHoraria}h` : "Sem carga"}</dd>
              <dt className="text-zinc-500 dark:text-zinc-400">Pré-requisitos</dt>
              <dd className="min-w-0 break-words">{codigos(m.prerequisitos, "Nenhum")}</dd>
              <dt className="text-zinc-500 dark:text-zinc-400">Equivalências</dt>
              <dd className="min-w-0 break-words">{codigos(m.equivalentes, "Nenhuma")}</dd>
            </dl>
          ) : (
            <p className="text-zinc-600 dark:text-zinc-300">
              Esta matéria não está na matriz do seu curso. O Oásis só conhece o nome que aparece na
              oferta de turmas.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ContextoTravado(props: { contexto: ContextoReporte }) {
  const { contexto } = props;
  const m = contexto.materia;
  const selecao = Object.entries(contexto.selecao);
  const partes = [
    contexto.matriz !== null ? `Matriz ${contexto.matriz}` : null,
    ROTULO_ORIGEM[contexto.origem],
    `Versão ${contexto.versao}`,
  ].filter((p): p is string => p !== null);

  return (
    <section
      aria-label="Enviado junto com o reporte"
      className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-800/40"
    >
      {m && (
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-mono text-sm font-semibold uppercase text-zinc-900 dark:text-zinc-100">
            {m.codigo}
          </span>
          <span className="min-w-0 break-words text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {nomeLegivel(m.nome)}
          </span>
          {!m.naMatriz && contexto.matriz !== null && <Badge tom="neutro">Fora da matriz</Badge>}
        </div>
      )}
      <p className={`${m ? "mt-1" : ""} ${CLASSE_DICA}`}>{partes.join(" · ")}</p>
      {selecao.length > 0 && (
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
          {selecao.map(([chave, valor]) => (
            <div key={chave} className="contents">
              <dt className="text-zinc-500 dark:text-zinc-400">{chave}</dt>
              <dd className="min-w-0 break-words text-zinc-700 dark:text-zinc-300">{valor}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className={`mt-1 ${CLASSE_DICA}`}>Preenchido pelo site. Vai junto com o reporte.</p>
      {/* Sem matriz (Tier 3) não há classificação nem pré-requisito para mostrar. */}
      {m && contexto.matriz !== null && <ComoOasisMostra materia={m} />}
    </section>
  );
}

export interface PropsFormularioReporte {
  contexto: ContextoReporte;
  /** Gera o savefile atual. Nulo esconde a opção da cópia do Oásis. */
  gerarSavefile: (() => SavefileOasis) | null;
  identidade: { nome: string; matricula: string | null } | null;
  /** Troca a linha do e-mail no fim do formulário. O reporte geral põe ali o e-mail com o botão de copiar. */
  contato?: ReactNode;
  onVoltar?: () => void;
  /** O reporte chegou. Quem abriu tira o formulário da tela, e a confirmação vem num aviso. */
  onEnviado: () => void;
  onFechar: () => void;
}

export default function FormularioReporte(props: PropsFormularioReporte) {
  // No sandbox o reporte sai com a marca do ambiente de testes. Na produção, igual.
  const contexto = useMemo(() => contextoComAmbiente(props.contexto, ambienteAtual()), [props.contexto]);
  const toasts = useToasts();
  const ids = useId();

  // Gerados uma vez ao abrir. O mesmo id em toda nova tentativa deixa o script descartar repetição.
  const [id] = useState(novoId);
  const [abertoEm] = useState(() => Date.now());

  // O que ficou da última vez que este formulário foi aberto, para a mesma matéria ou no geral.
  const chaveRascunho = chaveDoRascunho(contexto);
  const [inicial] = useState(() => lerRascunho(chaveRascunho));

  const [categoria, setCategoria] = useState(inicial.categoria);
  const [comentario, setComentario] = useState(inicial.comentario);
  const [email, setEmail] = useState(inicial.email);
  const [isca, setIsca] = useState("");
  const [incluirCopia, setIncluirCopia] = useState(inicial.incluirCopia);
  const [anexos, setAnexos] = useState<AnexoNaLista[]>(() =>
    inicial.anexos.map((anexo, chave) => ({ chave, anexo })),
  );
  const [anexosPerdidos, setAnexosPerdidos] = useState(inicial.anexosPerdidos);
  const [avisosAnexo, setAvisosAnexo] = useState<string[]>([]);
  const [preparando, setPreparando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [estado, setEstado] = useState<Estado>({ fase: "editando" });

  const enviandoRef = useRef(false);
  const proximaChave = useRef(inicial.anexos.length);
  const entradaArquivoRef = useRef<HTMLInputElement>(null);
  const botaoAnexarRef = useRef<HTMLDivElement>(null);
  const focarAnexarRef = useRef(false);
  const montadoRef = useRef(false);

  const configurado = receptorConfigurado();
  const categorias = contexto.materia ? CATEGORIAS_MATERIA : CATEGORIAS_GERAL;
  const titulo = contexto.materia ? "Reportar um problema" : "Reportar ou sugerir";

  // A guarda usa a identidade original recebida, nunca a da cópia já limpa.
  const copia = useMemo(() => {
    if (!incluirCopia || !props.gerarSavefile) return null;
    try {
      const limpo = limparSavefile(props.gerarSavefile());
      const motivos = conferirLimpeza(props.identidade, limpo);
      return { json: motivos.length === 0 ? JSON.stringify(limpo) : null, motivos };
    } catch {
      return { json: null, motivos: ["Não deu para gerar a cópia agora."] };
    }
  }, [incluirCopia, props.gerarSavefile, props.identidade]);

  function montarEnvio(enviadoEm: number): EnvioReporte {
    const emailLimpo = email.trim();
    return {
      tipo: "reporte",
      id,
      ambiente: ambienteAtual(),
      contexto,
      categoria,
      comentario: comentario.trim(),
      email: emailLimpo === "" ? null : emailLimpo,
      anexos: anexos.map((a) => a.anexo),
      savefile: copia?.json ?? null,
      isca,
      abertoEm,
      enviadoEm,
    };
  }

  const rascunho = useMemo<Rascunho>(
    () => ({ categoria, comentario, email, incluirCopia, anexos: anexos.map((a) => a.anexo), anexosPerdidos }),
    [categoria, comentario, email, incluirCopia, anexos, anexosPerdidos],
  );

  useEffect(() => guardarRascunho(chaveRascunho, rascunho), [chaveRascunho, rascunho]);

  // Chega quando o envio dá certo, mesmo se ele começou num painel que já foi fechado.
  useEffect(
    () =>
      aoDescartarRascunho(chaveRascunho, () => {
        setCategoria(RASCUNHO_VAZIO.categoria);
        setComentario(RASCUNHO_VAZIO.comentario);
        setEmail(RASCUNHO_VAZIO.email);
        setIncluirCopia(RASCUNHO_VAZIO.incluirCopia);
        setAnexos([]);
        setAnexosPerdidos(0);
        setTentou(false);
      }),
    [chaveRascunho],
  );

  const erros = tentou ? validarReporte(montarEnvio(abertoEm)) : [];

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  // Depois de remover um anexo, o foco volta ao "Anexar". Só dá para focar
  // depois da nova renderização, quando o botão já saiu do estado desabilitado
  // (com 3 anexos ou com outro anexo em preparo ele ainda está desabilitado).
  useEffect(() => {
    if (!focarAnexarRef.current) return;
    const ativo = document.activeElement;
    if (ativo && ativo !== document.body) {
      // O aluno já levou o foco para outro lugar. Não puxa de volta.
      focarAnexarRef.current = false;
      return;
    }
    const botao = botaoAnexarRef.current?.querySelector("button");
    if (botao && !botao.disabled) {
      botao.focus();
      focarAnexarRef.current = false;
    }
  }, [anexos, preparando]);

  async function aoEscolherArquivos(lista: FileList | null) {
    const escolhidos = Array.from(lista ?? []);
    // Limpa o seletor para o mesmo arquivo poder ser escolhido de novo depois de removido.
    if (entradaArquivoRef.current) entradaArquivoRef.current.value = "";
    if (escolhidos.length === 0) return;

    setPreparando(true);
    setAnexosPerdidos(0);
    const avisos: string[] = [];
    const novos: AnexoNaLista[] = [];
    for (const arquivo of escolhidos) {
      const recusa = recusaDoArquivo(arquivo, anexos.length + novos.length);
      if (recusa) {
        avisos.push(recusa);
        continue;
      }
      const reduzido = await reduzirImagem(arquivo);
      const grande = recusaPorTamanho(arquivo.name, reduzido.size);
      if (grande) {
        avisos.push(grande);
        continue;
      }
      try {
        const nome = nomeDoAnexo(arquivo.name, arquivo.type, reduzido.type);
        novos.push({ chave: proximaChave.current++, anexo: await codificarArquivo(reduzido, nome) });
      } catch {
        avisos.push(`Não deu para ler o arquivo ${arquivo.name}. Tente anexar de novo.`);
      }
    }
    setAnexos((atuais) => [...atuais, ...novos]);
    setAvisosAnexo(avisos);
    setPreparando(false);
  }

  function removerAnexo(chave: number) {
    const indice = anexos.findIndex((a) => a.chave === chave);
    if (indice < 0) return;
    const item = anexos[indice];
    setAnexos((atuais) => atuais.filter((a) => a.chave !== chave));
    setAvisosAnexo([]);
    focarAnexarRef.current = true;
    avisarRemocao(toasts, {
      chave: "anexo-reporte",
      titulo: "Anexo removido",
      descricao: item.anexo.nome,
      desfazer: () =>
        setAnexos((atuais) => {
          if (atuais.length >= LIMITES.anexos || atuais.some((a) => a.chave === chave)) return atuais;
          const copiaLista = [...atuais];
          copiaLista.splice(Math.min(indice, copiaLista.length), 0, item);
          return copiaLista;
        }),
    });
  }

  async function enviar() {
    if (enviandoRef.current) return;
    setTentou(true);
    const envio = montarEnvio(Date.now());
    if (validarReporte(envio).length > 0) return;

    enviandoRef.current = true;
    setEstado({ fase: "enviando" });
    // O script recusa envio com menos de 3 segundos desde a abertura. Quem é rápido espera o resto.
    const falta = LIMITES.tempoMinimoMs - (Date.now() - abertoEm);
    if (falta > 0) await esperar(falta);
    const resposta = await enviarReporte({ ...envio, enviadoEm: Date.now() });
    enviandoRef.current = false;
    if (!resposta.ok) {
      setEstado({ fase: "erro", motivo: resposta.motivo });
      return;
    }
    descartarRascunho(chaveRascunho, rascunho);
    avisarReporteRecebido(toasts);
    // Quem fechou o painel durante o envio pode já ter aberto outro formulário.
    if (montadoRef.current) props.onEnviado();
  }

  const cabecalho = (
    <header className="flex items-center gap-1 border-b border-zinc-200 px-2 py-1.5 sm:px-3 dark:border-zinc-800">
      {props.onVoltar && (
        <button
          type="button"
          onClick={props.onVoltar}
          className="flex min-h-11 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <Chevron aberto={false} classe="rotate-90" />
          <span>Voltar</span>
        </button>
      )}
      <h2 className="min-w-0 flex-1 truncate px-2 font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
        {titulo}
      </h2>
      <BotaoIconeComDica dica="Fechar" tom="fechar" onClick={props.onFechar}>
        <IconX className="h-5 w-5" aria-hidden="true" />
      </BotaoIconeComDica>
    </header>
  );

  const enviando = estado.fase === "enviando";
  const falha = estado.fase === "erro" ? estado.motivo : null;
  const rotuloEnviar = falha && falha !== "teto" ? "Tentar de novo" : "Enviar";
  const idComentario = `${ids}-comentario`;
  const idContador = `${ids}-contador`;
  const idEmail = `${ids}-email`;
  const idDicaEmail = `${ids}-dica-email`;
  const idDicaAnexo = `${ids}-dica-anexo`;
  const idDicaCopia = `${ids}-dica-copia`;
  const copiaBarrada = copia !== null && copia.motivos.length > 0;

  return (
    <div className="relative flex min-h-full flex-col bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
      {cabecalho}

      <div className="flex-1 space-y-5 px-4 py-4">
        {!configurado && (
          <p className="flex gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-300">
            <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              O envio pelo site ainda não está aberto. Por enquanto, escreva para <LinkEmail />.
            </span>
          </p>
        )}

        <ContextoTravado contexto={contexto} />

        {/* Durante o envio nada fica editável. Uma correção feita agora não iria
            no reporte. O que foi digitado continua aqui se o envio falhar. */}
        <fieldset disabled={enviando} className="min-w-0 space-y-5 disabled:opacity-60">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {contexto.materia ? "Tipo do problema" : "Do que se trata"}
            </legend>
            <div className="space-y-1.5">
              {categorias.map((c) => (
                <label
                  key={c.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-zinc-200 px-3 py-2 text-sm transition-colors hover:bg-zinc-50 has-[:checked]:border-zinc-900 has-[:checked]:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/60 dark:has-[:checked]:border-zinc-200 dark:has-[:checked]:bg-zinc-800/60"
                >
                  <input
                    type="radio"
                    name={`${ids}-categoria`}
                    value={c.id}
                    checked={categoria === c.id}
                    onChange={() => setCategoria(c.id)}
                    className="h-4 w-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
                  />
                  <span>{c.rotulo}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor={idComentario} className="mb-2 block text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Comentário
            </label>
            <textarea
              id={idComentario}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              maxLength={LIMITES.comentario}
              rows={5}
              aria-required="true"
              aria-describedby={idContador}
              placeholder={
                contexto.materia
                  ? "O que está diferente do que você sabe da matéria?"
                  : "Conte o que aconteceu ou o que você sugere."
              }
              className={`${CLASSE_CAMPO} resize-y`}
            />
            <p id={idContador} className={`mt-1 text-right ${CLASSE_DICA}`}>
              {comentario.length} de {LIMITES.comentario}
            </p>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Anexos (opcional)</p>
            <div ref={botaoAnexarRef} className="flex flex-wrap items-center gap-3">
              <Botao
                variante="sutil"
                onClick={() => entradaArquivoRef.current?.click()}
                desabilitado={preparando || anexos.length >= LIMITES.anexos}
                classe="min-h-11"
              >
                <IconImage className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Anexar print ou PDF</span>
              </Botao>
              {preparando && <CarregadorPontos rotulo="Preparando o anexo" classe="text-zinc-500" />}
            </div>
            <input
              ref={entradaArquivoRef}
              type="file"
              multiple
              accept={LIMITES.tipos.join(",")}
              aria-describedby={idDicaAnexo}
              onChange={(e) => void aoEscolherArquivos(e.target.files)}
              className="hidden"
            />
            <div id={idDicaAnexo} className={`mt-2 space-y-0.5 ${CLASSE_DICA}`}>
              <p>Até {LIMITES.anexos} arquivos em PNG, JPEG, WebP ou PDF, com até 5 MB cada.</p>
              <p>Antes de anexar, apague ou cubra seu nome e RA no print ou no documento.</p>
            </div>
            {anexosPerdidos > 0 && (
              <p className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">
                {anexosPerdidos === 1
                  ? "A página foi recarregada e o anexo saiu. Anexe de novo."
                  : "A página foi recarregada e os anexos saíram. Anexe de novo."}
              </p>
            )}
            {avisosAnexo.length > 0 && (
              <ul role="alert" className="mt-2 space-y-1 text-sm text-red-700 dark:text-red-300">
                {avisosAnexo.map((a, i) => (
                  <li key={i} className="break-words">{a}</li>
                ))}
              </ul>
            )}
            {anexos.length > 0 && (
              <ul className="mt-2 divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                {anexos.map((a) => (
                  <li key={a.chave} className="flex items-center gap-2 pl-3">
                    <span className="min-w-0 flex-1 truncate text-sm">{a.anexo.nome}</span>
                    <span className={`shrink-0 ${CLASSE_DICA}`}>{tamanhoLegivel(a.anexo.bytes)}</span>
                    <button
                      type="button"
                      onClick={() => removerAnexo(a.chave)}
                      aria-label={`Remover ${a.anexo.nome}`}
                      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                    >
                      <IconX className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {props.gerarSavefile && (
            <div>
              <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={incluirCopia}
                  aria-describedby={idDicaCopia}
                  onChange={(e) => setIncluirCopia(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
                />
                <span>Incluir uma cópia do meu Oásis para reproduzir o erro (sem nome, RA e notas)</span>
              </label>
              {!copiaBarrada && (
                <p id={idDicaCopia} className={`ml-7 ${CLASSE_DICA}`}>
                  A cópia leva suas matérias e semestres. Fica numa pasta privada e é apagada junto com os
                  anexos.
                </p>
              )}
              {copiaBarrada && (
                <div id={idDicaCopia} role="alert" className="ml-7 mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                  <p className="flex gap-2 font-medium">
                    <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>A cópia do Oásis não vai neste reporte. O resto pode ser enviado.</span>
                  </p>
                  <ul className="ml-6 mt-1 list-disc space-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {copia.motivos.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor={idEmail} className="mb-2 block text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              E-mail para resposta (opcional)
            </label>
            <input
              id={idEmail}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby={idDicaEmail}
              className={CLASSE_CAMPO}
            />
            <p id={idDicaEmail} className={`mt-1 ${CLASSE_DICA}`}>
              Serve só para responder você. Nunca é publicado.
            </p>
          </div>
        </fieldset>

        {/* Isca contra robôs. Fica fora da tela, longe do leitor de tela e do Tab. */}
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

        {props.contato ??
          (!falha && configurado && (
            <p className={CLASSE_DICA}>
              Prefere escrever direto? Mande para <LinkEmail />.
            </p>
          ))}
      </div>

      <footer className="sticky bottom-0 space-y-2 border-t border-zinc-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-900">
        {erros.length > 0 && (
          <ul role="alert" className="space-y-0.5 text-sm text-red-700 dark:text-red-300">
            {erros.map((e) => (
              <li key={e} className="break-words">{e}</li>
            ))}
          </ul>
        )}
        {falha && (
          <div
            role="alert"
            className="flex gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            <IconWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="min-w-0">
              {falha === "teto"
                ? "O envio pelo site está fechado por agora, porque chegaram muitos reportes nesta hora. Tente mais tarde ou escreva para "
                : `${MENSAGEM_FALHA[falha]} Se preferir, escreva para `}
              <LinkEmail />. O que você escreveu continua aqui.
            </p>
          </div>
        )}
        <div className="flex justify-end">
          <Botao
            variante="primario"
            onClick={() => void enviar()}
            desabilitado={enviando || preparando || !configurado}
            classe="min-h-11 w-full sm:w-auto sm:min-w-32"
          >
            {enviando ? (
              <>
                <CarregadorPontos rotulo="Enviando o reporte" />
                <span>Enviando</span>
              </>
            ) : (
              <span>{rotuloEnviar}</span>
            )}
          </Botao>
        </div>
      </footer>
    </div>
  );
}
