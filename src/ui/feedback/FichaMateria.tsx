// Ficha da matéria (TASK-65, desenho §5). Chega com import() pelo App, e o
// formulário de reporte vem junto neste mesmo pedaço. O contêiner (gaveta no
// computador, folha no celular) é o PainelFicha de abrirFicha.tsx. A avaliação
// de professor e a leitura dela ficam atrás de avaliacaoAberta().
import { useEffect, useRef, useState } from "react";
import {
  carregarOfertasDoCurso,
  ofertasProntas,
  semestresReaisDoCurso,
  type DadosCurso,
} from "../../domain/dadosCurso";
import {
  montarContextoReporte,
  resumoDaMateria,
  turmasDaMateria,
  type ContextoReporte,
  type TelaOrigem,
} from "../../domain/feedback/contexto";
import type { SavefileOasis } from "../../domain/savefile";
import { descritorDoSemestre, formatarSemestre } from "../../domain/semestres";
import { Botao, BotaoIconeComDica, CarregadorPontos } from "../componentes";
import { escDaCamada, useCamadaHistorico } from "../hooks/useCamadaHistorico";
import { IconWarning, IconX } from "../icons";
import { listarSemestres, nomeLegivel } from "../textos";
import { criarMapaIdentidade } from "../../domain/motor/identidade";
import { agregar, criarConsulta } from "../../domain/reviews/acervo";
import { registrarEnviada } from "../../domain/reviews/enviadas";
import { alvoDaFicha } from "../../domain/reviews/alvos";
import { avaliacaoAberta } from "../../domain/reviews/config";
import { idDaUnidade } from "../../domain/reviews/professores";
import { carregarRosterGlobal } from "../../domain/reviews/indiceGlobal";
import type { AcervoReviews, Review } from "../../domain/reviews/tipos";
import type { RetornoLogin } from "../../domain/feedback/retornoLogin";
import type { DisciplinaCursada } from "../../domain/tipos";
import { BlocoAvaliacoes, resumoDaTurma } from "./BlocoAvaliacoes";
import FormularioReporte from "./FormularioReporte";
import FormularioReview from "./FormularioReview";

export interface PropsFichaMateria {
  codigo: string;
  origem: TelaOrigem;
  curso: DadosCurso;
  semestre: string;
  /** Gera o savefile do estado atual. Nulo esconde a opção da cópia do Oásis. */
  gerarSavefile: (() => SavefileOasis) | null;
  /** Nome e RA originais, só para a guarda da cópia limpa. Nunca vão no contexto. */
  identidade: { nome: string; matricula: string | null } | null;
  /** Matérias do histórico, para saber se o aluno concluiu esta. Nunca saem do navegador. */
  cursadas: DisciplinaCursada[] | null;
  /** Na volta do login do Google, a ficha já abre na avaliação. */
  retornoLogin: RetornoLogin["resultado"] | null;
  /** A ficha abre direto no formulário de avaliação, quando a matéria tem alvo. */
  abrirNaAvaliacao: boolean;
  onFechar: () => void;
  /**
   * Avisa quando a ficha entra e sai do formulário de reporte. A gaveta
   * (FichaSobDemanda) fica larga e deixa de fechar pelo clique fora enquanto
   * ele está na tela, igual à do reporte geral.
   */
  aoMudarReporte?: (reportando: boolean) => void;
}

/** Valor inicial do formulário de avaliação: volta do login ou pedido de abrir nele, sempre com alvo. */
export function comecaAvaliando(voltouDoLogin: boolean, abrirNaAvaliacao: boolean, temAlvo: boolean): boolean {
  return temAlvo && (voltouDoLogin || abrirNaAvaliacao);
}

const CLASSE_ROTULO = "text-zinc-500 dark:text-zinc-400";

interface Leitura {
  reviews: Review[];
  nomes: Map<string, string>;
  /** Avaliações do professor em todas as matérias, para a alternância da ficha. */
  doProfessor: (id: string) => Review[];
}

/**
 * Avaliações publicadas desta matéria. Os nomes dos professores vêm do índice global
 * (TASK-103), baixado só quando há o que mostrar. Nulo enquanto carrega ou se a rede falhar.
 */
function useAvaliacoes(aberta: boolean, curso: DadosCurso, codigo: string): Leitura | null {
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  useEffect(() => {
    if (!aberta) return;
    let ativo = true;
    void (async () => {
      const acervo = (await import("../../../data/reviews.json")).default as unknown as AcervoReviews;
      const consulta = criarConsulta(acervo.reviews, criarMapaIdentidade(curso.matriz));
      const reviews = consulta.daDisciplina(codigo);
      const nomes = new Map<string, string>();
      if (reviews.length > 0) {
        const roster = await carregarRosterGlobal();
        for (const r of reviews) {
          if (r.professorId) nomes.set(r.professorId, roster.porId(r.professorId)?.nome ?? r.professorId);
        }
      }
      if (ativo) setLeitura({ reviews, nomes, doProfessor: consulta.doProfessor });
    })().catch(() => {
      // Sem rede, a ficha segue sem o bloco de avaliações.
    });
    return () => {
      ativo = false;
    };
  }, [aberta, curso, codigo]);
  return leitura;
}

/** Pré-requisito da matriz. "Período:4" vira texto, código vira código com o nome ao lado. */
function ItemRequisito(props: { valor: string; curso: DadosCurso }) {
  const periodo = /^Período:(\d+)$/.exec(props.valor);
  if (periodo) return <li>A partir do {periodo[1]}º período</li>;
  const nome = props.curso.matriz.disciplinas.find((d) => d.codigo === props.valor)?.nome;
  return (
    <li className="flex flex-wrap items-baseline gap-x-2">
      <span className="font-mono text-xs font-semibold uppercase text-zinc-900 dark:text-zinc-100">
        {props.valor}
      </span>
      {nome && <span className="min-w-0 break-words">{nomeLegivel(nome)}</span>}
    </li>
  );
}

/** Semestres em que a matéria abriu turma no curso, do mais antigo para o mais novo. */
function semestresComTurma(curso: DadosCurso, codigo: string): string[] {
  return semestresReaisDoCurso(curso)
    .filter((s) => curso.ofertas[s].disciplinas.some((d) => d.codigo === codigo && d.turmas.length > 0))
    .reverse();
}

function ListaRequisitos(props: { valores: string[]; vazio: string; curso: DadosCurso }) {
  if (props.valores.length === 0) return <p>{props.vazio}</p>;
  return (
    <ul className="space-y-1">
      {props.valores.map((v) => (
        <ItemRequisito key={v} valor={v} curso={props.curso} />
      ))}
    </ul>
  );
}

export default function FichaMateria(props: PropsFichaMateria) {
  const { codigo, origem, curso, semestre, onFechar } = props;

  // O formulário só monta no primeiro "Reportar um problema" e depois fica
  // montado, escondido, enquanto a ficha está aberta. Assim "Voltar" e o Esc
  // não apagam o que o aluno já escreveu.
  const [contexto, setContexto] = useState<ContextoReporte | null>(null);
  const [reportando, setReportando] = useState(false);

  // O formulário é uma camada própria por cima da ficha. A camada da ficha fica
  // em FichaSobDemanda (abrirFicha.tsx), para existir antes deste pedaço chegar.
  // O voltar do Android sai do formulário e deixa a ficha aberta. Se as duas
  // fecharem juntas (pelo X do formulário), a pilha desfaz as duas entradas
  // numa volta só, em qualquer ordem de limpeza. O clique fora não fecha
  // nada enquanto o formulário está na tela.
  const ehTopoFormulario = useCamadaHistorico(reportando, () => setReportando(false), "fichaMateriaReporte");

  /**
   * Sai do formulário pela interface. A pilha volta o histórico do formulário e
   * consome o popstate dessa volta, então a ficha continua aberta.
   */
  function sairDoFormulario(fecharTambem: boolean) {
    setReportando(false);
    if (fecharTambem) onFechar();
  }

  /** Volta para a ficha e fecha o formulário já enviado, para o próximo reporte começar limpo e com id novo. */
  function aoEnviarReporte() {
    setContexto(null);
    setReportando(false);
  }

  const rolagemRef = useRef<HTMLDivElement>(null);

  // A avaliação é outra camada, com o mesmo caminho de volta do reporte.
  const aberta = avaliacaoAberta(curso.matriz.matriz);
  const leitura = useAvaliacoes(aberta, curso, codigo);
  const alvo = aberta ? alvoDaFicha(props.cursadas, codigo, curso) : null;
  const voltouDoLogin = props.retornoLogin !== null && alvo !== null;
  const inicioAvaliando = comecaAvaliando(voltouDoLogin, props.abrirNaAvaliacao, alvo !== null);
  const [avaliacaoMontada, setAvaliacaoMontada] = useState(inicioAvaliando);
  const [avaliando, setAvaliando] = useState(inicioAvaliando);
  const ehTopoAvaliacao = useCamadaHistorico(avaliando, () => setAvaliando(false), "fichaMateriaReview");
  const reviewRef = useRef<HTMLDivElement>(null);
  const jaAvaliou = useRef(false);

  function sairDaAvaliacao(fecharTambem: boolean) {
    setAvaliando(false);
    if (fecharTambem) onFechar();
  }

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => escDaCamada(e, ehTopoAvaliacao, () => sairDaAvaliacao(false));
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  });

  useEffect(() => {
    if (avaliando) {
      jaAvaliou.current = true;
      if (rolagemRef.current) rolagemRef.current.scrollTop = 0;
      reviewRef.current?.querySelector("button")?.focus();
    } else if (jaAvaliou.current) {
      tituloRef.current?.focus();
    }
  }, [avaliando]);

  const tituloRef = useRef<HTMLHeadingElement>(null);
  const reportarRef = useRef<HTMLDivElement>(null);
  const formularioRef = useRef<HTMLDivElement>(null);
  const jaReportou = useRef(false);

  // Ao abrir, o foco vai para o título, que o leitor de tela anuncia.
  useEffect(() => {
    tituloRef.current?.focus();
  }, []);

  // Trocar entre ficha e formulário volta a rolagem ao topo e leva o foco
  // para o "Voltar" do formulário ou de volta para o "Reportar um problema".
  useEffect(() => {
    if (rolagemRef.current) rolagemRef.current.scrollTop = 0;
    if (reportando) {
      jaReportou.current = true;
      formularioRef.current?.querySelector("button")?.focus();
    } else if (jaReportou.current) {
      reportarRef.current?.querySelector("button")?.focus();
    }
  }, [reportando]);

  const { aoMudarReporte } = props;
  useEffect(() => {
    aoMudarReporte?.(reportando);
  }, [reportando, aoMudarReporte]);

  // Esc faz o mesmo caminho do voltar do Android. Com o formulário no topo,
  // volta para a ficha. O Esc da ficha fechada fica em FichaSobDemanda.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => escDaCamada(e, ehTopoFormulario, () => sairDoFormulario(false));
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  });

  // As turmas chegam por curso, fora do JS inicial. Se a ficha abrir antes
  // delas, pede de novo aqui e mostra a espera ou o erro com "Tentar de novo".
  const prontas = ofertasProntas(curso);
  const [, setVersaoOfertas] = useState(0);
  const [falhaOfertas, setFalhaOfertas] = useState(false);
  const [tentativaOfertas, setTentativaOfertas] = useState(0);
  useEffect(() => {
    if (ofertasProntas(curso)) return;
    let ativo = true;
    setFalhaOfertas(false);
    carregarOfertasDoCurso(curso)
      .then(() => ativo && setVersaoOfertas((v) => v + 1))
      .catch(() => ativo && setFalhaOfertas(true));
    return () => {
      ativo = false;
    };
  }, [curso, tentativaOfertas]);

  // Calculados a cada renderização, sem memo. As ofertas mudam o objeto do
  // curso por dentro quando chegam, e um memo preso a ele ficaria velho.
  const resumo = resumoDaMateria(curso, codigo, semestre);
  const turmas = prontas ? turmasDaMateria(curso, codigo, semestre) : [];
  const descritor = descritorDoSemestre(semestre, semestresReaisDoCurso(curso));
  const rotuloSemestre = formatarSemestre(semestre);

  function avaliacoesDaTurma(docentes: string[]): string | null {
    const id = idDaUnidade(docentes);
    const dele = leitura?.reviews.filter((r) => r.professorId === id) ?? [];
    if (dele.length === 0) return null;
    return resumoDaTurma(agregar(dele));
  }

  function abrirReporte() {
    if (!contexto) {
      // Só dado público. O perfil do aluno não entra aqui.
      setContexto(
        montarContextoReporte({
          origem,
          curso,
          semestre,
          codigo,
          selecao: resumo
            ? { Semestre: rotuloSemestre }
            : { Semestre: rotuloSemestre, Código: codigo },
          versao: __OASIS_VERSAO__,
          agora: new Date(),
        }),
      );
    }
    setReportando(true);
  }

  const resumoLinha = resumo?.naMatriz
    ? [
        // rotuloDoConjunto devolve "obrigatória" em minúscula. Aqui abre a linha.
        resumo.categoria ? resumo.categoria.charAt(0).toUpperCase() + nomeLegivel(resumo.categoria).slice(1) : null,
        resumo.periodo ? `${resumo.periodo}º período` : null,
        resumo.cargaHoraria !== null ? `${resumo.cargaHoraria}h` : null,
      ].filter((p): p is string => !!p)
    : [];

  return (
    <div ref={rolagemRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {contexto && (
        <div ref={formularioRef} hidden={!reportando} className="min-h-full">
          <FormularioReporte
            contexto={contexto}
            gerarSavefile={props.gerarSavefile}
            identidade={props.identidade}
            onVoltar={() => sairDoFormulario(false)}
            onEnviado={aoEnviarReporte}
            onFechar={() => sairDoFormulario(true)}
          />
        </div>
      )}

      {avaliacaoMontada && alvo && (
        <div ref={reviewRef} hidden={!avaliando} className="min-h-full">
          <FormularioReview
            alvo={alvo}
            matriz={curso.matriz.matriz}
            nomeHistorico={props.identidade?.nome ?? null}
            retornoLogin={props.retornoLogin}
            onVoltar={() => sairDaAvaliacao(false)}
            onEnviado={() => {
              registrarEnviada(alvo.codigo, alvo.semestre);
              setAvaliacaoMontada(false);
              setAvaliando(false);
            }}
            onFechar={() => sairDaAvaliacao(true)}
          />
        </div>
      )}

      <div hidden={reportando || avaliando} className="flex min-h-full flex-col">
        <header className="sticky top-0 z-10 flex items-start gap-2 border-b border-zinc-200 bg-white py-2 pr-2 pl-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="min-w-0 flex-1 py-1.5">
            <h2
              ref={tituloRef}
              tabIndex={-1}
              className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100"
            >
              <span className="mr-2 font-mono text-sm uppercase">{codigo}</span>
              <span className="break-words">
                {resumo ? nomeLegivel(resumo.nome) : prontas ? "Matéria sem cadastro" : ""}
              </span>
            </h2>
            <p className={`mt-0.5 text-xs ${CLASSE_ROTULO}`}>
              {curso.rotuloCurto} · {curso.soOferta ? `Câmpus ${curso.matriz.campus}` : `Matriz ${curso.matriz.matriz}`}
            </p>
          </div>
          <BotaoIconeComDica dica="Fechar" onClick={onFechar}>
            <IconX className="h-5 w-5" aria-hidden="true" />
          </BotaoIconeComDica>
        </header>

        <div className="flex-1 space-y-5 px-4 py-4 text-sm text-zinc-700 dark:text-zinc-300">
          {!resumo ? (
            // Fora da matriz, o nome vem da oferta. Enquanto ela não chega, a espera fica nas turmas.
            prontas && (
              <p>
                {curso.soOferta
                  ? "O Oásis não achou esta matéria nas turmas do seu curso."
                  : `O Oásis não achou esta matéria na sua matriz nem nas turmas de ${rotuloSemestre}.`}
              </p>
            )
          ) : resumo.naMatriz ? (
            <>
              {resumoLinha.length > 0 && (
                <p className="font-medium text-zinc-900 dark:text-zinc-100">{resumoLinha.join(" · ")}</p>
              )}
              <dl className="space-y-3">
                <div>
                  <dt className={`mb-1 text-xs ${CLASSE_ROTULO}`}>Pré-requisitos</dt>
                  <dd>
                    <ListaRequisitos valores={resumo.prerequisitos} vazio="Nenhum" curso={curso} />
                  </dd>
                </div>
                <div>
                  <dt className={`mb-1 text-xs ${CLASSE_ROTULO}`}>Equivalências</dt>
                  <dd>
                    <ListaRequisitos valores={resumo.equivalentes} vazio="Nenhuma" curso={curso} />
                  </dd>
                </div>
              </dl>
            </>
          ) : curso.soOferta ? (
            <p className="text-zinc-900 dark:text-zinc-100">
              {resumo.cargaHoraria !== null && `${resumo.cargaHoraria.toLocaleString("pt-BR")}h. `}
              Abriu em {listarSemestres(semestresComTurma(curso, codigo))}.
            </p>
          ) : (
            <p className="font-medium text-zinc-900 dark:text-zinc-100">
              Esta matéria não faz parte da sua matriz.
            </p>
          )}

          <section aria-labelledby="ficha-turmas" className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <h3 id="ficha-turmas" className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Turmas em {rotuloSemestre}
            </h3>
            {descritor.projetado && descritor.ofertaEspelhada && (
              <p className={`mt-0.5 text-xs ${CLASSE_ROTULO}`}>
                Turmas prováveis, com base em {formatarSemestre(descritor.ofertaEspelhada)}.
              </p>
            )}
            <div className="mt-2">
              {!prontas && falhaOfertas ? (
                <div className="space-y-2">
                  <p role="alert" className="flex items-start gap-2">
                    <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>Não deu para baixar as turmas. Confira a conexão.</span>
                  </p>
                  <Botao variante="sutil" onClick={() => setTentativaOfertas((t) => t + 1)} classe="min-h-11">
                    Tentar de novo
                  </Botao>
                </div>
              ) : !prontas ? (
                <p className="flex items-center gap-2">
                  <CarregadorPontos rotulo="Carregando as turmas" classe="text-zinc-500 dark:text-zinc-400" />
                  <span>Carregando as turmas</span>
                </p>
              ) : turmas.length === 0 ? (
                <p>Esta matéria não tem turma em {rotuloSemestre}.</p>
              ) : (
                <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {turmas.map((t) => {
                    const horarios = [...new Set(t.horarios)];
                    const avaliacoes = avaliacoesDaTurma(t.docentes);
                    return (
                      <li key={`${t.codigoOferta ?? ""}/${t.turma}`} className="py-2.5">
                        <p className="text-zinc-900 dark:text-zinc-100">
                          <span className="font-mono text-xs font-semibold uppercase">{t.turma}</span>
                          <span className="mx-1.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true">·</span>
                          <span>{t.docentes.length > 0 ? t.docentes.join(", ") : "Professor a definir"}</span>
                        </p>
                        {t.codigoOferta && (
                          <p className={`mt-0.5 text-xs ${CLASSE_ROTULO}`}>
                            aberta como <span className="font-mono">{t.codigoOferta}</span>
                          </p>
                        )}
                        <p className={`mt-0.5 text-xs ${CLASSE_ROTULO}`}>
                          {horarios.length > 0 ? horarios.join(", ") : "Sem horário na grade"}
                        </p>
                        {avaliacoes && <p className={`mt-0.5 text-xs ${CLASSE_ROTULO}`}>{avaliacoes}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {leitura && (
            <BlocoAvaliacoes
              reviews={leitura.reviews}
              nomeDoProfessor={(id) => leitura.nomes.get(id) ?? id}
              todasDoProfessor={leitura.doProfessor}
            />
          )}
        </div>

        {/* Neutro de propósito. A ficha é de leitura e o amarelo fica com o "Enviar" do formulário. */}
        <footer
          ref={reportarRef}
          className="sticky bottom-0 flex flex-wrap gap-2 border-t border-zinc-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-900"
        >
          <Botao variante="sutil" onClick={abrirReporte} classe="min-h-11 flex-1 sm:flex-none">
            Reportar um problema
          </Botao>
          {alvo && (
            <Botao
              variante="sutil"
              onClick={() => {
                setAvaliacaoMontada(true);
                setAvaliando(true);
              }}
              classe="min-h-11 flex-1 sm:flex-none"
            >
              Avaliar professor
            </Botao>
          )}
        </footer>
      </div>
    </div>
  );
}
