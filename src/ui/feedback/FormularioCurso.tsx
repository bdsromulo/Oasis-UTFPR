// Envio da matriz e do histórico de um curso sem matriz (TASK-106).
// O histórico tem dois caminhos. No primeiro, o PDF original não sai do aparelho e o que segue é
// o PDF de imagens montado das páginas que a pessoa conferiu em RevisaoDoHistorico. No segundo,
// que ela escolhe e autoriza, vai o PDF dela, sem mudança. Nos dois, o cabeçalho é lido aqui no
// aparelho só para avisar se o documento ou o curso parecem trocados (TASK-108).
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { cursoDoCatalogo } from "../../domain/catalogo";
import { duvidaDeCurso, lerCabecalho, type Cabecalho } from "../../domain/feedback/cabecalho";
import type { AnexoCodificado } from "../../domain/feedback/envio";
import { LIMITES, ambienteAtual, recusaDoEmail } from "../../domain/feedback/envio";
import {
  DADOS_NAO_LIDOS,
  LIMITES_CURSO,
  consultarEnvioDeCurso,
  dadosDoHistorico,
  enviarCurso,
  recusaDaMatriz,
  recusaDoHistoricoNoEnvio,
  recusaDoHistoricoPronto,
  validarEnvioCurso,
  type EnvioCurso,
  type EstadoDoEnvio,
  type RespostaCurso,
} from "../../domain/feedback/envioCurso";
import { Botao, CarregadorPontos, LinkPrivacidade } from "../componentes";
import { IconDownload, IconFileText, IconWarning } from "../icons";
import { EMAIL_CONTATO } from "../telas/Contato";
import { codificarArquivo } from "./arquivos";
import { AvisoDeEnvio, type EtapaDoEnvio } from "./AvisoDeEnvio";
import { ConfirmacaoDeEnvio } from "./ConfirmacaoDeEnvio";
import { DuvidaDeCurso } from "./DuvidaDeCurso";
import { CLASSE_CAMPO, CLASSE_DICA } from "./estilosDeCampo";
import { lerParaConferir } from "./lerParaConferir";
import { novoId } from "./novoId";
import { RevisaoDoHistorico } from "./RevisaoDoHistorico";
import { useRevisaoHistorico } from "./useRevisaoHistorico";

export type Documento = "matriz" | "historico";

/** Azul é a matriz e verde é o histórico, no passo a passo, nos prints e aqui. */
export const COR_DO_DOCUMENTO: Record<Documento, { quadro: string; amostra: string }> = {
  matriz: { quadro: "border-sky-500/50 bg-sky-500/10", amostra: "bg-sky-500" },
  historico: { quadro: "border-emerald-500/50 bg-emerald-500/10", amostra: "bg-emerald-500" },
};

interface MatrizEscolhida {
  nome: string;
  anexo: AnexoCodificado;
  cabecalho: Cabecalho;
  semTexto: boolean;
  incerto: boolean;
}

type Motivo = Extract<RespostaCurso, { ok: false }>["motivo"];

const FALHA: Record<Motivo, string> = {
  fechado: "O envio pelo site ainda não está aberto, e nenhum arquivo foi transmitido.",
  rede: "Não conseguimos enviar. Confira a conexão e tente de novo.",
  servidor: "O envio não funcionou agora. Tente de novo em alguns minutos.",
  teto: "Chegaram muitos pedidos nesta hora. Tente de novo mais tarde.",
  invalido: "Não deu para aceitar o pedido. Confira os campos e tente de novo.",
};

function EscolherPdf(props: { rotulo: string; destaque?: boolean; ocupado?: string; desabilitado?: boolean; onEscolher: (a: File) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Botao variante={props.destaque ? "primario" : "sutil"} onClick={() => entrada.current?.click()} desabilitado={props.desabilitado || !!props.ocupado} classe="min-h-11">
        <IconFileText className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{props.rotulo}</span>
      </Botao>
      {props.ocupado && (
        <>
          <CarregadorPontos rotulo={props.ocupado} classe="text-zinc-500" />
          <span aria-hidden="true" className={CLASSE_DICA}>{props.ocupado}. Pode levar alguns segundos.</span>
        </>
      )}
      <input
        ref={entrada}
        type="file"
        accept="application/pdf,.pdf"
        aria-label={props.rotulo}
        onChange={(e) => {
          const arquivo = e.target.files?.[0];
          // Limpa para o mesmo arquivo poder ser escolhido de novo.
          e.target.value = "";
          if (arquivo) props.onEscolher(arquivo);
        }}
        className="hidden"
      />
    </div>
  );
}

function Aviso(props: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-2 flex gap-2 text-sm text-red-700 dark:text-red-300">
      <IconWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{props.children}</span>
    </p>
  );
}

function Opcao(props: { marcada: boolean; onMudar: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm">
      <input
        type="checkbox"
        checked={props.marcada}
        onChange={(e) => props.onMudar(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
      />
      <span>{props.children}</span>
    </label>
  );
}

/** As duas formas de mandar o histórico. */
function CaminhoDoHistorico(props: { grupo: string; valor: Caminho; atual: Caminho; onMudar: (c: Caminho) => void; titulo: string; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5">
      <input
        type="radio"
        name={props.grupo}
        value={props.valor}
        checked={props.atual === props.valor}
        onChange={() => props.onMudar(props.valor)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
      />
      <span className="min-w-0">
        <span className="block font-medium text-zinc-900 dark:text-zinc-100">{props.titulo}</span>
        {props.children}
      </span>
    </label>
  );
}

type Caminho = "cobrir" | "direto";

const TITULO = "mb-1 font-medium text-zinc-900 dark:text-zinc-100";

export function FormularioCurso(props: {
  curso: EnvioCurso["curso"];
  escolhaDoCurso: ReactNode;
  onTrocarCurso: (id: string | null) => void;
  /** Histórico que a pessoa já escolheu na importação. Abre na conferência, sem enviar nada. */
  historicoInicial?: File | null;
  /**
   * Um passo por vez, para quem veio da importação (TASK-113). Começa só pela matriz, e a
   * conferência do histórico, o e-mail e o Enviar aparecem quando ela é aceita.
   */
  porPassos?: { ajuda: ReactNode; regras: ReactNode };
}) {
  const ids = useId();
  const [id, setId] = useState(novoId);
  const [abertoEm, setAbertoEm] = useState(() => Date.now());
  const [matriz, setMatriz] = useState<MatrizEscolhida | null>(null);
  const [lendoMatriz, setLendoMatriz] = useState(false);
  const [erroMatriz, setErroMatriz] = useState<string | null>(null);
  const cursoId = props.curso?.id ?? null;
  /** Troca aceita na pergunta sobre o curso, para poder desfazer. */
  const [troca, setTroca] = useState<{ de: string | null; para: string } | null>(null);
  /** Escolha que a pessoa confirmou, mesmo com o arquivo dizendo outra coisa. */
  const [confirmado, setConfirmado] = useState<{ id: string | null } | null>(null);
  const [identificar, setIdentificar] = useState(false);
  const [nomeDigitado, setNomeDigitado] = useState("");
  const [agradecer, setAgradecer] = useState(false);
  const [email, setEmail] = useState("");
  const [isca, setIsca] = useState("");
  const [erros, setErros] = useState<string[]>([]);
  const [falha, setFalha] = useState<Motivo | null>(null);
  const [etapa, setEtapa] = useState<EtapaDoEnvio | null>(null);
  const enviando = etapa !== null;
  const [enviado, setEnviado] = useState(false);
  const enviandoRef = useRef(false);
  const corteRef = useRef<AbortController | null>(null);
  useEffect(() => () => corteRef.current?.abort(), []);
  const revisao = useRevisaoHistorico();
  const [caminho, setCaminho] = useState<Caminho>("cobrir");
  const abriuInicial = useRef(false);
  /** Fica ligado depois da primeira matriz aceita, para trocar o arquivo não esconder o resto. */
  const [passouDaMatriz, setPassouDaMatriz] = useState(false);
  const soMatriz = !!props.porPassos && !passouDaMatriz;
  useEffect(() => {
    if (!props.historicoInicial || abriuInicial.current) return;
    abriuInicial.current = true;
    escolherHistorico(props.historicoInicial);
    // Só na abertura. Depois disso o histórico é o que a pessoa escolher no formulário.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [pronto, setPronto] = useState<{ nome: string; anexo: AnexoCodificado } | null>(null);
  const [erroPronto, setErroPronto] = useState<string | null>(null);
  /** O que deu para ler do histórico que vai como está. Só serve para avisar. */
  const [lidoDoPronto, setLidoDoPronto] = useState<{ cabecalho: Cabecalho; incerto: boolean; aviso: string | null } | null>(null);
  const corteDoPronto = useRef<AbortController | null>(null);
  useEffect(() => () => corteDoPronto.current?.abort(), []);
  const [autorizou, setAutorizou] = useState(false);
  const consulta = useRef<Promise<EstadoDoEnvio> | undefined>(undefined);
  const confirmacaoRef = useRef<HTMLDivElement>(null);
  // O formulário some e a página encurta. Sem isto, no celular a confirmação fica fora da vista.
  useEffect(() => {
    if (!enviado) return;
    confirmacaoRef.current?.focus({ preventScroll: true });
    confirmacaoRef.current?.scrollIntoView({ block: "center" });
  }, [enviado]);
  const comHistorico = revisao.aberto !== null;
  const nome = !identificar ? null : comHistorico ? revisao.aberto!.perfil.nome : nomeDigitado.trim() || null;

  const escolhido = cursoDoCatalogo(cursoId);
  const cabecalhoDoHistorico = useMemo(
    () => (revisao.aberto ? lerCabecalho(revisao.aberto.doc.linhas.map((l) => l.texto)) : null),
    [revisao.aberto],
  );
  const lidos = [
    { documento: "matriz" as const, cabecalho: matriz?.cabecalho, incerto: matriz?.incerto },
    { documento: "historico" as const, cabecalho: cabecalhoDoHistorico ?? lidoDoPronto?.cabecalho, incerto: lidoDoPronto?.incerto },
  ];
  const duvidas = lidos.flatMap(({ documento, cabecalho, incerto }) => {
    const duvida = cabecalho && duvidaDeCurso(cabecalho, escolhido, incerto);
    return duvida ? [{ documento, duvida }] : [];
  });
  const daMatriz = matriz && !matriz.incerto ? matriz.cabecalho.matriz : null;
  const doHistorico = cabecalhoDoHistorico?.matriz ?? (lidoDoPronto && !lidoDoPronto.incerto ? lidoDoPronto.cabecalho.matriz : null);
  const matrizesDiferentes =
    (duvidas.length === 0 || confirmado?.id === cursoId) && daMatriz !== null && doHistorico !== null && daMatriz !== doHistorico;

  async function escolherMatriz(arquivo: File) {
    corteRef.current?.abort();
    const controle = (corteRef.current = new AbortController());
    setConfirmado(null);
    setMatriz(null);
    setErroMatriz(null);
    setLendoMatriz(true);
    try {
      if (arquivo.size > LIMITES_CURSO.bytesPorArquivo) throw new Error("O PDF da matriz passou de 5 MB. Gere de novo com Salvar como PDF.");
      const { linhas, semTexto, incerto } = await lerParaConferir(arquivo, controle.signal);
      const recusa = recusaDaMatriz(linhas, semTexto);
      if (recusa) throw new Error(recusa);
      // O nome do arquivo pode trazer o nome da pessoa, então ele não segue.
      const anexo = await codificarArquivo(new Blob([arquivo], { type: "application/pdf" }), "matriz.pdf");
      setPassouDaMatriz(true);
      setMatriz({ nome: arquivo.name, anexo, cabecalho: lerCabecalho(linhas), semTexto, incerto });
      setErros([]);
      // Adianta a pergunta que o envio faz ao receptor. Não leva nada da pessoa.
      consulta.current ??= consultarEnvioDeCurso();
    } catch (e) {
      if (controle.signal.aborted) return;
      setErroMatriz(e instanceof Error ? e.message : "Não deu para ler este PDF.");
    } finally {
      if (!controle.signal.aborted) setLendoMatriz(false);
    }
  }

  function escolherHistorico(arquivo: File) {
    setConfirmado(null);
    setIdentificar(false);
    setAgradecer(false);
    void revisao.abrir(arquivo);
  }

  function esquecerPronto() {
    corteDoPronto.current?.abort();
    setLidoDoPronto(null);
  }

  /** Lê o cabeçalho sem prender a pessoa. Falha de leitura não é problema dela. */
  async function conferirPronto(arquivo: File) {
    const controle = (corteDoPronto.current = new AbortController());
    try {
      const { linhas, incerto } = await lerParaConferir(arquivo, controle.signal);
      if (controle.signal.aborted) return;
      setLidoDoPronto({ cabecalho: lerCabecalho(linhas), incerto, aviso: recusaDoHistoricoNoEnvio(linhas, false) });
    } catch {
      // O arquivo segue como está, com ou sem a conferência.
    }
  }

  function tirarHistorico() {
    revisao.tirar();
    esquecerPronto();
    setPronto(null);
    setErroPronto(null);
    setAutorizou(false);
    setErros([]);
  }

  function mudarCaminho(novo: Caminho) {
    tirarHistorico();
    setIdentificar(false);
    setAgradecer(false);
    setCaminho(novo);
  }

  async function escolherPronto(arquivo: File) {
    setConfirmado(null);
    esquecerPronto();
    setPronto(null);
    setErroPronto(null);
    setAutorizou(false);
    const recusa = recusaDoHistoricoPronto(new Uint8Array(await arquivo.slice(0, 4).arrayBuffer()), arquivo.size);
    if (recusa) {
      setErroPronto(recusa);
      return;
    }
    // O nome do arquivo pode trazer o nome da pessoa, então ele não segue.
    const anexo = await codificarArquivo(new Blob([arquivo], { type: "application/pdf" }), "historico-como-enviado.pdf");
    setPronto({ nome: arquivo.name, anexo });
    void conferirPronto(arquivo);
    setErros([]);
  }

  function mudarIdentificacao(ligar: boolean) {
    setIdentificar(ligar);
    if (!ligar) setAgradecer(false);
    if (comHistorico) revisao.identificar(ligar);
  }

  async function enviar() {
    if (enviandoRef.current) return;
    setFalha(null);
    const base = {
      tipo: "curso", id, ambiente: ambienteAtual(), versao: __OASIS_VERSAO__, curso: props.curso,
      matriz: matriz?.anexo ?? null, nome, agradecer, email: email.trim() || null, isca, abertoEm,
    } as const;
    const comoEsta = pronto !== null;
    const direto = { historico: pronto?.anexo ?? null, dados: comoEsta ? DADOS_NAO_LIDOS : null, revisou: autorizou, comoEsta };
    const problemas = validarEnvioCurso({ ...base, ...direto, enviadoEm: Date.now() }, comHistorico);
    if (comHistorico && (!revisao.conferido || !revisao.emDia || revisao.motivos.length > 0)) {
      problemas.push("Marque que conferiu o histórico coberto.");
    }
    setErros(problemas);
    if (problemas.length > 0) return;

    enviandoRef.current = true;
    setEtapa("preparando");
    try {
      const historico = comHistorico
        ? { historico: await codificarArquivo(await revisao.gerarPdf(), "historico-coberto.pdf"), dados: dadosDoHistorico(revisao.aberto!.perfil), revisou: revisao.conferido, comoEsta: false }
        : direto;
      const falta = LIMITES.tempoMinimoMs - (Date.now() - abertoEm);
      if (falta > 0) await new Promise((r) => setTimeout(r, falta));
      const envio: EnvioCurso = {
        ...base,
        ...historico,
        enviadoEm: Date.now(),
      };
      const ultimos = validarEnvioCurso(envio);
      setErros(ultimos);
      if (ultimos.length > 0) return;
      setEtapa("enviando");
      const resposta = await enviarCurso(envio, undefined, undefined, consulta.current);
      consulta.current = undefined;
      if (!resposta.ok) {
        setFalha(resposta.motivo);
        return;
      }
      tirarHistorico();
      setEnviado(true);
    } catch (e) {
      setErros([e instanceof Error ? e.message : "Não deu para preparar o envio."]);
    } finally {
      enviandoRef.current = false;
      setEtapa(null);
    }
  }

  async function baixarHistorico() {
    try {
      const url = URL.createObjectURL(await revisao.gerarPdf());
      const link = document.createElement("a");
      link.href = url;
      link.download = "historico-coberto.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setErros([e instanceof Error ? e.message : "Não deu para gerar o arquivo."]);
    }
  }

  function recomecar() {
    setId(novoId());
    setAbertoEm(Date.now());
    setMatriz(null);
    setPassouDaMatriz(false);
    setTroca(null);
    setConfirmado(null);
    setIdentificar(false);
    setAgradecer(false);
    setNomeDigitado("");
    setEmail("");
    setErros([]);
    setEnviado(false);
  }

  if (enviado) {
    return (
      <ConfirmacaoDeEnvio
        ref={confirmacaoRef}
        titulo={`Recebemos a matriz e o histórico${props.curso ? ` de ${props.curso.nome}` : ""}. Obrigado pela ajuda.`}
        acao={<Botao onClick={recomecar} classe="min-h-11 shrink-0">Enviar outro arquivo</Botao>}
      >
        <p>O curso passa pela conferência antes de aparecer aqui, e isso não tem prazo.</p>
      </ConfirmacaoDeEnvio>
    );
  }

  return (
    <div className="relative space-y-6">
      <fieldset disabled={enviando} className="min-w-0 space-y-4 disabled:opacity-60">
        {props.escolhaDoCurso}
        <div className={`grid items-stretch gap-3 ${soMatriz ? "" : "md:grid-cols-2"}`}>
          <div className={`rounded-xl border-2 p-4 ${COR_DO_DOCUMENTO.matriz.quadro}`}>
            <h4 className={TITULO}>{soMatriz ? "Comece pela matriz do curso" : "Matriz curricular"}</h4>
            <p className="mb-3">A lista de matérias do curso, salva do Portal. O diagrama da matriz não serve.</p>
            <EscolherPdf
              rotulo={matriz ? "Trocar a matriz" : "Escolher a matriz"}
              destaque={soMatriz}
              ocupado={lendoMatriz ? "Conferindo a matriz" : undefined}
              onEscolher={(a) => void escolherMatriz(a)}
            />
            {matriz && <p role="status" className="mt-2 break-words">{matriz.nome} foi reconhecida como matriz curricular.</p>}
            {matriz?.semTexto && (
              <p className="mt-2">
                Este PDF não tem texto. Dá para enviar assim, mas a conferência fica mais difícil. Se puder, gere de novo
                com Salvar como PDF.
              </p>
            )}
            {erroMatriz && <Aviso>{erroMatriz}</Aviso>}
            {soMatriz && (
              <p className="mt-3">
                {props.historicoInicial
                  ? "Depois é só conferir o seu histórico, que já está aqui e não saiu do seu aparelho, e deixar um e-mail."
                  : "Depois você escolhe o histórico e deixa um e-mail. O PDF que você abriu não tem texto, então gere outro com Salvar como PDF."}
              </p>
            )}
          </div>

          {!soMatriz && <div className={`rounded-xl border-2 p-4 ${COR_DO_DOCUMENTO.historico.quadro}`}>
            <h4 className={TITULO}>Histórico completo</h4>
            <p>Ele traz regras que a matriz não mostra, como quantas trilhas validar.</p>
            <div role="radiogroup" aria-label="Como enviar o histórico" className="mb-3 mt-1">
              <CaminhoDoHistorico grupo={`${ids}-caminho`} valor="cobrir" atual={caminho} onMudar={mudarCaminho} titulo="O Oásis cobre meus dados">
                Nome, RA e notas são cobertos aqui, no seu aparelho. O PDF original não é enviado.
              </CaminhoDoHistorico>
              <CaminhoDoHistorico grupo={`${ids}-caminho`} valor="direto" atual={caminho} onMudar={mudarCaminho} titulo="Quero enviar do meu jeito">
                O PDF vai como está. Cubra antes o que não quiser mostrar.
              </CaminhoDoHistorico>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <EscolherPdf
                rotulo={comHistorico || pronto ? "Trocar o histórico" : "Escolher o histórico"}
                ocupado={revisao.lendo ? "Lendo o histórico" : undefined}
                onEscolher={(a) => (caminho === "cobrir" ? escolherHistorico(a) : void escolherPronto(a))}
              />
              {(comHistorico || pronto) && <Botao classe="min-h-11" onClick={tirarHistorico}>Tirar o histórico</Botao>}
            </div>
            {revisao.erro && <Aviso>{revisao.erro}</Aviso>}
            {erroPronto && <Aviso>{erroPronto}</Aviso>}
            {pronto && <p role="status" className="mt-2 break-words">{pronto.nome} será enviado sem nenhuma mudança.</p>}
          </div>}
        </div>
        {props.porPassos && (soMatriz || (!comHistorico && !pronto && !revisao.lendo)) && props.porPassos.ajuda}

        {duvidas.length > 0 && confirmado?.id !== cursoId && (
          <DuvidaDeCurso
            {...duvidas[0]}
            escolhido={escolhido}
            onTrocar={(id) => {
              setTroca({ de: cursoId, para: id });
              props.onTrocarCurso(id);
              setErros([]);
            }}
            onManter={() => setConfirmado({ id: cursoId })}
          />
        )}
        {troca && props.curso && troca.para === cursoId && (
          <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>O envio vai como <span className="font-medium text-zinc-900 dark:text-zinc-100">{props.curso.nome}, {props.curso.campus}</span>.</span>
            <Botao
              onClick={() => {
                props.onTrocarCurso(troca.de);
                setConfirmado({ id: troca.de });
                setTroca(null);
              }}
              classe="min-h-11"
            >
              Desfazer
            </Botao>
          </div>
        )}
        {matrizesDiferentes && (
          <p role="status" className="flex gap-2">
            <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              A matriz enviada é a {daMatriz}, e o seu histórico é da {doHistorico}. Se puder, mande a matriz com o número
              do seu histórico. Se não, pode enviar assim mesmo.
            </span>
          </p>
        )}

        {matriz && !comHistorico && !pronto && !revisao.lendo && (
          <p role="status" className="flex gap-2 font-medium text-zinc-900 dark:text-zinc-100">
            <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>Falta o histórico. Sem ele, não dá para montar o seu curso com segurança.</span>
          </p>
        )}

        {pronto && lidoDoPronto?.aviso && (
          <p role="status" className="flex gap-2 font-medium text-zinc-900 dark:text-zinc-100">
            <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>{lidoDoPronto.aviso} Se for isso mesmo, pode enviar assim.</span>
          </p>
        )}

        {pronto && (
          <div className="space-y-1">
            <p>
              Tudo o que estiver escrito no arquivo chega até nós, como nome, RA e notas. Alguns editores de PDF deixam
              o texto por baixo da tarja. Se algum dado sensível passar, nós não usamos e apagamos assim que percebermos.
            </p>
            <Opcao
              marcada={autorizou}
              onMudar={(sim) => {
                setAutorizou(sim);
                setErros([]);
              }}
            >
              Sei que o Oásis não cobriu nada neste arquivo e autorizo o envio como está.
            </Opcao>
          </div>
        )}

        {comHistorico && !soMatriz && (
          <div className="space-y-3">
            <RevisaoDoHistorico revisao={revisao} />
            <p className={CLASSE_DICA}>
              Vai junto uma lista das matérias aprovadas e em curso, com carga horária e semestre, e do que falta no curso.
              Ela não tem notas. Mesmo sem o nome, essa lista pode permitir que um colega reconheça você.
            </p>
          </div>
        )}

        {!soMatriz && <div>
          <Opcao marcada={identificar} onMudar={mudarIdentificacao}>
            {comHistorico ? "Quero me identificar. Meu nome deixa de ser coberto e vai junto." : "Quero me identificar."}
          </Opcao>
          {identificar && (
            <div className="ml-7 space-y-2">
              {comHistorico ? (
                <p>Nome que será enviado: <span className="font-medium text-zinc-900 dark:text-zinc-100">{nome}</span></p>
              ) : (
                <div>
                  <label htmlFor={`${ids}-nome`} className="mb-1.5 block text-sm">Seu nome</label>
                  <input
                    id={`${ids}-nome`}
                    value={nomeDigitado}
                    maxLength={LIMITES_CURSO.nome}
                    autoComplete="name"
                    onChange={(e) => setNomeDigitado(e.target.value)}
                    className={CLASSE_CAMPO}
                  />
                </div>
              )}
              <Opcao marcada={agradecer} onMudar={setAgradecer}>
                Meu nome pode aparecer nos agradecimentos do site.
              </Opcao>
            </div>
          )}
          <label htmlFor={`${ids}-email`} className="mb-1.5 mt-3 block text-sm">E-mail para resposta</label>
          <input
            id={`${ids}-email`}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            aria-required="true"
            aria-invalid={erros.length > 0 && recusaDoEmail(email) !== null}
            aria-describedby={`${ids}-dica-email`}
            onChange={(e) => setEmail(e.target.value)}
            className={CLASSE_CAMPO}
          />
          <p id={`${ids}-dica-email`} className={`mt-1 ${CLASSE_DICA}`}>
            Serve só para responder você. Nunca é publicado.
          </p>
        </div>}
      </fieldset>

      {/* Isca contra robôs, fora da tela, do leitor de tela e do Tab. */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-0 h-px w-px overflow-hidden">
        <label>
          Site
          <input type="text" name="site" tabIndex={-1} autoComplete="off" value={isca} onChange={(e) => setIsca(e.target.value)} />
        </label>
      </div>

      {etapa && <AvisoDeEnvio etapa={etapa} />}

      {!soMatriz && <div className="space-y-3">
        {erros.length > 0 && (
          <ul role="alert" className="space-y-1 text-sm text-red-700 dark:text-red-300">
            {erros.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
        {falha && (
          <div role="alert" className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-800/40">
            <p>
              {FALHA[falha]} Se preferir, mande a matriz e o histórico{comHistorico && " coberto"} para {EMAIL_CONTATO}.
            </p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Botao variante="primario" onClick={() => void enviar()} desabilitado={enviando || lendoMatriz || revisao.lendo} classe="min-h-11 min-w-32">
            {enviando ? (
              <>
                <CarregadorPontos rotulo="Enviando os arquivos" />
                <span>Enviando</span>
              </>
            ) : (
              <span>{falha && falha !== "fechado" ? "Tentar de novo" : "Enviar"}</span>
            )}
          </Botao>
          {comHistorico && revisao.conferido && (
            <Botao onClick={() => void baixarHistorico()} desabilitado={enviando} classe="min-h-11">
              <IconDownload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Baixar o histórico coberto</span>
            </Botao>
          )}
        </div>
        <p className={CLASSE_DICA}>
          Ao enviar, você concorda com as regras do envio, logo abaixo, e com a <LinkPrivacidade />.
        </p>
        {props.porPassos?.regras}
      </div>}
    </div>
  );
}
