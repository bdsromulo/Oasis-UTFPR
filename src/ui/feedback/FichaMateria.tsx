// Ficha da matéria (TASK-65, desenho §5). Chega com import() pelo App, e o
// formulário de reporte vem junto neste mesmo pedaço. O contêiner (gaveta no
// computador, folha no celular) é o PainelFicha de abrirFicha.tsx. O bloco de
// reviews entra na fase 2.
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
import { pilhaDeCamadas } from "../hooks/pilhaCamadas";
import { useCamadaHistorico } from "../hooks/useCamadaHistorico";
import { IconWarning, IconX } from "../icons";
import { nomeLegivel } from "../textos";
import FormularioReporte from "./FormularioReporte";

export interface PropsFichaMateria {
  codigo: string;
  origem: TelaOrigem;
  curso: DadosCurso;
  semestre: string;
  /** Gera o savefile do estado atual. Nulo esconde a opção da cópia do Oásis. */
  gerarSavefile: (() => SavefileOasis) | null;
  /** Nome e RA originais, só para a guarda da cópia limpa. Nunca vão no contexto. */
  identidade: { nome: string; matricula: string | null } | null;
  onFechar: () => void;
}

const CLASSE_ROTULO = "text-zinc-500 dark:text-zinc-400";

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

  // Pedido de fechar a ficha inteira assim que o formulário sair do histórico.
  const fecharDepoisDeVoltar = useRef(false);
  const voltando = useRef(false);

  // A camada do formulário vem antes da camada da ficha, e a ordem importa.
  // Se a ficha fechar com o formulário aberto (clique fora, no computador), as
  // duas desmontam no mesmo instante e a limpeza do hook roda na ordem em que
  // eles foram declarados. A pilha só volta o histórico de quem está no topo.
  // Com o formulário limpando primeiro, as duas entradas saem do histórico.
  useCamadaHistorico(
    reportando,
    () => {
      const fecharTambem = fecharDepoisDeVoltar.current;
      fecharDepoisDeVoltar.current = false;
      voltando.current = false;
      setReportando(false);
      if (fecharTambem) onFechar();
    },
    "fichaMateriaReporte",
  );
  useCamadaHistorico(true, onFechar, "fichaMateria");

  /**
   * Sai do formulário pelo mesmo caminho do voltar do Android. Fechar a camada
   * direto faria a pilha voltar o histórico, e o popstate dessa volta cairia na
   * camada da ficha, agora no topo, fechando a ficha junto. Voltando pelo
   * histórico, quem recebe o popstate é o formulário, que sai sem pedir outra
   * volta. Para fechar tudo, a ficha fecha só depois, numa volta separada.
   */
  function sairDoFormulario(fecharTambem: boolean) {
    if (pilhaDeCamadas.ehTopo("fichaMateriaReporte")) {
      if (voltando.current) return;
      voltando.current = true;
      fecharDepoisDeVoltar.current = fecharTambem;
      window.history.back();
      return;
    }
    setReportando(false);
    if (fecharTambem) onFechar();
  }

  const rolagemRef = useRef<HTMLDivElement>(null);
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
    if (!reportando) voltando.current = false;
    if (reportando) {
      jaReportou.current = true;
      formularioRef.current?.querySelector("button")?.focus();
    } else if (jaReportou.current) {
      reportarRef.current?.querySelector("button")?.focus();
    }
  }, [reportando]);

  // Esc faz o mesmo caminho do voltar do Android. Do formulário volta para a
  // ficha, e da ficha fecha. Quem já tratou o Esc (o menu de comandos por cima) marca o evento.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (reportando) sairDoFormulario(false);
      else onFechar();
    };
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
        resumo.categoria ? resumo.categoria.charAt(0).toUpperCase() + resumo.categoria.slice(1) : null,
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
            onFechar={() => sairDoFormulario(true)}
          />
        </div>
      )}

      <div hidden={reportando} className="flex min-h-full flex-col">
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
              {curso.rotuloCurto} · Matriz {curso.matriz.matriz}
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
              <p>O Oásis não achou esta matéria na sua matriz nem nas turmas de {rotuloSemestre}.</p>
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
                    return (
                      <li key={t.turma} className="py-2.5">
                        <p className="text-zinc-900 dark:text-zinc-100">
                          <span className="font-mono text-xs font-semibold uppercase">{t.turma}</span>
                          <span className="mx-1.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true">·</span>
                          <span>{t.docentes.length > 0 ? t.docentes.join(", ") : "Professor a definir"}</span>
                        </p>
                        <p className={`mt-0.5 text-xs ${CLASSE_ROTULO}`}>
                          {horarios.length > 0 ? horarios.join(", ") : "Sem horário na grade"}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>

        {/* Neutro de propósito. A ficha é de leitura e o amarelo fica com o "Enviar" do formulário. */}
        <footer
          ref={reportarRef}
          className="sticky bottom-0 border-t border-zinc-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-900"
        >
          <Botao variante="sutil" onClick={abrirReporte} classe="min-h-11 w-full sm:w-auto">
            Reportar um problema
          </Botao>
        </footer>
      </div>
    </div>
  );
}
