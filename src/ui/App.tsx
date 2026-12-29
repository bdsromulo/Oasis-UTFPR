import { lazy, Suspense, use, useCallback, useEffect, useMemo, useState } from "react";
import { useCamadaHistorico } from "./hooks/useCamadaHistorico";
import { useCamadaModal } from "./hooks/useCamadaModal";
import { LeituraCancelada, semTextoIndexavel } from "../domain/historico/semTexto";
import { useLeituraSemTexto } from "./historico/useLeituraSemTexto";
import { pilhaDeCamadas } from "./hooks/pilhaCamadas";
import { useContarJanela } from "./hooks/useContarJanela";
import { caminhoDaTela, medidasDeEntrada, telemetria } from "./telemetria";
import type { OfertaSemestre, PerfilAluno } from "../domain/tipos";
import { parseHistorico } from "../domain/historico/parser";
import { HistoricoNaoMapeado, identificarNaoMapeado, type CursoNaoMapeado } from "../domain/historico/cursoNaoMapeado";
import { motivoDaRecusa } from "../domain/historico/recusa";
import { carregarCargasDoCampus, codigosForaDaMatriz, type CargasDoCampus } from "../domain/cargasDoCampus";
import { semAproveitamentoDuplicado } from "../domain/motor/aproveitamento";
import { matriculadasPresumiveis, perfilComPresuncao, perfilComRegistros } from "../domain/motor/presuncao";
import { perfilComEquivalenciasAutomaticas } from "../domain/motor/equivalenciaAutomatica";
import {
  MARCACOES_VAZIAS,
  normalizarMarcacoes,
  reconciliarMarcacoes,
  type MarcacoesRegistro,
} from "../domain/motor/componentesRegistro";
import { CHAVE_LAYOUT, cursoSalvoExiste, lerPreferencias, salvarPreferencias } from "./preferenciasIniciais";
import { PainelAprovacaoPresumida } from "./telas/PainelAprovacaoPresumida";
import { PainelRegistrosPendentes } from "./telas/PainelRegistrosPendentes";
import { ID_MENU_AVALIACAO, MenuAvaliacaoSemestre } from "./feedback/MenuAvaliacaoSemestre";
import { VERSAO_NOVIDADES } from "./novidades";
import {
  dadosDoCurso,
  dadosDoCursoPorMatriz,
  carregarMatrizDoCurso,
  carregarOfertasDoCurso,
  ofertasProntas,
  ofertaDoSemestre,
  semestresDoCurso,
  semestresReaisDoCurso,
} from "../domain/dadosCurso";
import {
  descritorDoSemestre,
  formatarSemestre,
  SEMESTRE_CORRENTE,
  SEMESTRE_PLANEJAMENTO,
  type EstadoSemestre,
} from "../domain/semestres";
import { TelaSituacao } from "./telas/Situacao";
import { TelaPossoCursar } from "./telas/PossoCursar";
import { TelaGrade } from "./telas/Grade";
import { TelaLayoutGNH } from "./telas/LayoutGNH";
import { TelaCatalogo, type CategoriaCatalogo } from "./telas/Catalogo";
import { dadosParaEntrar, TelaCheckin, type DadosCheckin } from "./telas/Checkin";
import { TelaConfiguracoes, type Preferencias } from "./telas/Configuracoes";
import { MiniGrade, type PreviewTurma } from "./MiniGrade";
import { ModalGradeMagica } from "./telas/ModalGradeMagica";
import { AbasSegmentadas, Botao, BotaoIconeComDica, CarregadorPontos, Chevron, LinkPrivacidade } from "./componentes";
import { SidebarNavegacao, type AbaPrincipal } from "./SidebarNavegacao";
/**
 * O Simulador de Formatura entra sob demanda. Ele carrega a tela, os controles
 * de modelagem e o motor de projeção — o trecho mais pesado do código —, mas só
 * abre com histórico importado e depois de um clique na navegação. Deixá-lo no
 * bundle inicial fazia todo mundo pagar por ele já no primeiro carregamento,
 * inclusive quem só quer olhar as turmas abertas do celular.
 */
const TutorialFicha = lazy(() => import("./telas/TutorialFicha").then((m) => ({ default: m.TutorialFicha })));
const TelaCompletar = lazy(() => import("./telas/TelaCompletar").then((m) => ({ default: m.TelaCompletar })));
const TelaCursoNaoMapeado = lazy(() =>
  import("./telas/TelaCursoNaoMapeado").then((m) => ({ default: m.TelaCursoNaoMapeado })),
);
// Turma de outro curso (TASK-79): o modal e as turmas do câmpus só baixam no primeiro clique.
const InclusaoOutroCurso = lazy(() =>
  import("./telas/InclusaoOutroCurso").then((m) => ({ default: m.InclusaoOutroCurso })),
);
const TelaSimuladorFormatura = lazy(() =>
  import("./telas/TelaSimuladorFormatura").then((m) => ({ default: m.TelaSimuladorFormatura })),
);
/**
 * A ficha da matéria e o formulário de reporte também entram sob demanda, no
 * primeiro toque numa matéria. Fora do componente para a referência não mudar
 * a cada renderização.
 */
const carregarFicha = () => import("./feedback/FichaMateria");
import type { RetornoLogin } from "../domain/feedback/retornoLogin";
import { avaliacaoAberta } from "../domain/reviews/config";
import { carregarIndiceGlobal } from "../domain/reviews/indiceGlobal";
import {
  cursadasParaAvaliacao,
  itensDeOutrosSemestres,
  itensDoSemestre,
  semestreDeReferencia,
} from "../domain/reviews/semestre";
import { FichaSobDemanda, ProvedorFicha } from "./feedback/abrirFicha";
import { montarContextoReporte, type ContextoReporte, type TelaOrigem } from "../domain/feedback/contexto";
import { telaDoReporte } from "./feedback/abrirReporte";
import { apagarRascunhos } from "../domain/feedback/rascunho";
import { esquecerConta } from "../domain/feedback/login";
import { TelaAmigosMatch } from "./telas/TelaAmigosMatch";
import { TelaGestaoInformacao } from "./telas/TelaGestaoInformacao";
import { TelaFluxograma } from "./telas/TelaFluxograma";
import { TelaSobre } from "./telas/TelaSobre";
import { TelaComoUsar } from "./telas/TelaComoUsar";
import { PilulaFaleConosco } from "./telas/Contato";
import { GuiaSobDemanda } from "./telas/GuiaSobDemanda";
import { lerLinkDeGuia, TITULO_GUIA } from "../domain/guias/indice";
import type { TipoGuia } from "../domain/guias/tipos";
import { PainelMenuMobile } from "./MenuMobile";
// Direto do módulo de valores, e não das telas: importar dos componentes
// puxaria o Simulador inteiro para o bundle inicial.
import {
  EXCLUSOES_VAZIAS,
  MODELAGEM_VAZIA,
  type ValorExclusoes,
  type ValorModelagem,
} from "./telas/valoresSimulador";
import {
  IconBell,
  IconClipboard,
  IconEye,
  IconHelp,
  IconInfo,
  IconMenu,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSun,
  IconWarning,
  LogoUTFPR,
  IconX,
} from "./icons";
import { ModalNovidades } from "./telas/ModalNovidades";
import { AvisoMedicao } from "./telas/AvisoMedicao";
import { analytics } from "./analytics";
import { MenuComandos } from "./MenuComandos";
import { atalhoAbreMenu, GRUPO_DISCIPLINAS, type Comando, comandosDosGuias } from "./comandos";
import { nomeLegivel } from "./textos";
import { comTransicao } from "./transicao";
import { linkDeEnvio } from "./rotaDeEnvio";
import { AvisoBeta } from "./telas/AvisoBeta";
import { TelaTurmasDoCurso } from "./telas/TurmasDoCurso";
import { preverOferta, VOLTARAM, type OfertaPrevista } from "../domain/motor/previsaoOferta";
import { ProvedorToasts, useToasts } from "./toasts/contexto";
import { avisarRegistroLancado, avisarRemocao } from "./toasts/avisos";
import { PilhaToasts } from "./toasts/PilhaToasts";
import {
  criarSavefile,
  desserializarPerfil,
  lerSavefile,
  type SavefileOasis,
} from "../domain/savefile";

declare const __OASIS_BETA__: boolean;

import type { SelecaoTurma } from "../domain/tipos";
export type { SelecaoTurma };

type AbaSituacao = "painel" | "catalogo" | "trilhas";
type AbaPlanejamento = "cursar" | "grade";
type Layout = "oasis" | "gnh";

const CHAVE_PERFIL = "oasis.perfil.v1";
const CHAVE_GRADE = "oasis.grade.v1";
const CHAVE_CESTA = "oasis.cesta_grades.v1";
const CHAVE_GRADE_ATIVA = "oasis.grade_ativa.v1";
const CHAVE_CHECKIN = "oasis.checkin.v1";
const CHAVE_CESTA_EXCLUSOES = "oasis.cesta_exclusoes.v1";
const CHAVE_CESTAS_POR_SEMESTRE = "oasis.cestas_por_semestre.v2";
const CHAVE_EXCLUSOES_POR_SEMESTRE = "oasis.exclusoes_por_semestre.v2";
// ponteiro (semestre + letra da grade) para a grade do Planejamento que alimenta
// o Simulador de Formatura; a seleção em si continua vindo da cesta, para o
// simulador acompanhar as edições feitas na grade
const CHAVE_GRADE_SIMULADOR = "oasis.grade_simulador.v1";
// Códigos das matérias em curso que o aluno decidiu contar como aprovadas.
// Guardamos SÓ os códigos: gravar o perfil já presumido o tornaria
// indistinguível do real no próximo carregamento, e a suposição deixaria de ser
// reversível.
const CHAVE_PRESUMIDAS = "oasis.materias_presumidas.v1";
// Estágio, atividades complementares, ENADE e horas de extensão que o aluno
// declarou como concluídos e ainda não registrados (TASK-64). Mesmo cuidado da
// presunção: só as marcações, nunca o perfil derivado.
const CHAVE_MARCACOES_REGISTRO = "oasis.marcacoes_registro.v1";
// Marca que o aviso de novidades já foi lido. Versionada no nome: a próxima
// novidade troca o sufixo e o destaque volta a aparecer para todo mundo, sem
// precisar de lógica de comparação de datas.
// O sufixo beta/release separa o sandbox (bdsromulo.github.io/oasisutfpr-sandbox)
// de qualquer outra project page do mesmo usuário no GitHub Pages — origens
// diferentes já isolam o localStorage do site oficial (domínio próprio via CNAME),
// mas sem o sufixo o sandbox ainda compartilharia a chave com outras project pages
// eventuais em bdsromulo.github.io.
const CHAVE_NOVIDADES = `oasis.novidades_lidas.${VERSAO_NOVIDADES}.${
  __OASIS_BETA__ ? "beta" : "release"
}`;
const CHAVE_TUTORIAL = "oasis.tutorial_ficha_lido.v1";

/**
 * Ponto amarelo de "há novidade". Parado de propósito: o anel pulsante antigo
 * (`animate-ping`) repintava a cada quadro em toda tela, e um sinal que pisca
 * para sempre deixa de ser lido.
 */
function PontoNovidade() {
  return (
    <span
      aria-hidden="true"
      className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-utfpr-500 ring-2 ring-white dark:ring-zinc-950"
    />
  );
}

/** O que cada etiqueta de previsão da Tier 3 quer dizer, com a medição que a sustenta. */
function LegendaPrevisao() {
  return (
    <dl className="space-y-1.5 px-3.5 pb-3 pl-10 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 [&_dt]:font-semibold [&_dt]:text-zinc-800 dark:[&_dt]:text-zinc-200">
      <div>
        <dt>Muito provável</dt>
        <dd>Abriu nos dois últimos semestres. Em Curitiba, {VOLTARAM["muito-provavel"]} de cada 100 matérias assim voltaram a abrir.</dd>
      </div>
      <div>
        <dt>Provável</dt>
        <dd>
          Só abre em semestre ímpar, ou só em semestre par, como o que você está planejando. Deve voltar,
          mas só há dois semestres de cada tipo para comparar.
        </dd>
      </div>
      <div>
        <dt>Possível</dt>
        <dd>
          Abriu em só um dos dois últimos semestres. Se foi no semestre espelhado, voltaram{" "}
          {VOLTARAM.incerta} de cada 100. Se foi no mais recente, voltaram {VOLTARAM["pode-abrir"]} de cada
          100, e ela só aparece se você ligar o filtro.
        </dd>
      </div>
      <div>
        <dt>Improvável</dt>
        <dd>
          Não abriu em nenhum dos dois últimos semestres e só aparece se você ligar o filtro. Voltaram{" "}
          {VOLTARAM["pouco-provavel"]} de cada 100.
        </dd>
      </div>
    </dl>
  );
}

// Cores do seletor de período, por estado do semestre. Verde é o que ainda vai
// começar, laranja é o que está acontecendo, cinza é o que já passou — a mesma
// convenção que a tela "Como Usar" descreve.
const CAPSULA_SEMESTRE: Record<EstadoSemestre, string> = {
  planejamento:
    "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300",
  corrente:
    "border-orange-500/40 bg-orange-500/15 text-orange-800 hover:bg-orange-500/25 dark:text-orange-300",
  passado:
    "border-zinc-400/40 bg-zinc-500/10 text-zinc-600 hover:bg-zinc-500/20 dark:text-zinc-300",
};

const PONTO_SEMESTRE: Record<EstadoSemestre, string> = {
  planejamento: "bg-emerald-500",
  corrente: "bg-orange-500",
  passado: "bg-zinc-400",
};

const OPCAO_SEMESTRE: Record<EstadoSemestre, string> = {
  planejamento: "text-emerald-700 dark:text-emerald-400",
  corrente: "text-orange-600 dark:text-orange-400",
  passado: "text-zinc-600 dark:text-zinc-400",
};

/**
 * Marcação inicial da aprovação presumida: tudo que está em curso AGORA entra
 * marcado. Um histórico emitido em outro semestre já tem nota lançada em algum
 * lugar e não deve ser presumido — nesses casos o painel lista as matérias com
 * um aviso e os marcadores nascem desligados. Perfis antigos guardados no
 * navegador não trazem o semestre; nesses, presumir preserva o comportamento de
 * quem acabou de importar o PDF.
 */
function semearPresumidas(p: PerfilAluno | null): string[] {
  if (!p) return [];
  return matriculadasPresumiveis(p)
    .filter((m) => !m.semestre || m.semestre === SEMESTRE_CORRENTE)
    .map((m) => m.codigo);
}

// A previsão foi validada contra históricos reais da matriz 981 e passou a
// respeitar o mínimo por categoria, os pré-requisitos e a sazonalidade observada
// na oferta — está liberada na navegação lateral.
const SIMULADOR_LIBERADO: boolean = true;

// Modo privado: quando ativo, o histórico é guardado apenas em sessionStorage
// (some ao fechar a aba/navegador) em vez de localStorage — útil em máquina
// compartilhada. As preferências (não sensíveis) seguem em localStorage.
function salvarPerfil(p: PerfilAluno, privado?: boolean) {
  const serial = JSON.stringify({ ...p, aprovadas: [...p.aprovadas] });
  if (privado) {
    sessionStorage.setItem(CHAVE_PERFIL, serial);
    localStorage.removeItem(CHAVE_PERFIL);
  } else {
    localStorage.setItem(CHAVE_PERFIL, serial);
    sessionStorage.removeItem(CHAVE_PERFIL);
  }
}
function lerPerfil(): PerfilAluno | null {
  const bruto = sessionStorage.getItem(CHAVE_PERFIL) ?? localStorage.getItem(CHAVE_PERFIL);
  if (!bruto) return null;
  try {
    const obj = JSON.parse(bruto);
    return { ...obj, aprovadas: new Set(obj.aprovadas) };
  } catch {
    return null;
  }
}

/**
 * Rola a página depois que a pilha de camadas assenta. Fechar uma camada desfaz uma entrada
 * do histórico, e o navegador restaura a rolagem antiga ao receber esse popstate. O rAF de fora
 * deixa o commit e a decisão da pilha acontecerem antes de perguntar se há volta pendente.
 */
function rolarDepoisDoHistorico(rolar: () => void) {
  requestAnimationFrame(() => {
    pilhaDeCamadas.depoisDoHistorico(() => {
      requestAnimationFrame(rolar);
    });
  });
}

function Aplicacao({ retornoLogin }: { retornoLogin: RetornoLogin | null }) {
  const toasts = useToasts();
  // Como saiu do PDF. É o que se guarda e exporta; as telas leem `perfil`, abaixo.
  const [perfilDoHistorico, setPerfil] = useState<PerfilAluno | null>(lerPerfil);
  const [checkinConcluido, setCheckinConcluido] = useState<boolean>(
    () => localStorage.getItem(CHAVE_CHECKIN) === "true" && cursoSalvoExiste(lerPreferencias(localStorage)),
  );
  const [abaEscolhida, setAba] = useState<AbaPrincipal>(() => (lerPerfil() ? "situacao" : "planejamento"));
  const [abaSituacao, setAbaSituacao] = useState<AbaSituacao>("painel");
  // Menu "Avalie os professores do semestre" em Minha Situação, recolhido por padrão.
  const [menuAvaliacaoAberto, setMenuAvaliacaoAberto] = useState(false);
  const [abaPlanejamento, setAbaPlanejamento] = useState<AbaPlanejamento>("cursar");
  const [categoriaCatalogo, setCategoriaCatalogo] = useState<CategoriaCatalogo>("todas");
  const [layout, setLayout] = useState<Layout>(
    () => (localStorage.getItem(CHAVE_LAYOUT) as Layout) ?? "oasis",
  );
  const [preferencias, setPreferencias] = useState<Preferencias>(() => lerPreferencias(localStorage));
  const [modalConfigAberto, setModalConfigAberto] = useState(false);
  const [menuComandosAberto, setMenuComandosAberto] = useState(false);
  // termo levado do menu de comandos ao Catálogo; muda a chave e remonta a tela
  const [buscaCatalogo, setBuscaCatalogo] = useState("");
  const [modalNovidadesAberto, setModalNovidadesAberto] = useState(false);
  // O realce vale uma vez. Depois de aberto o botão continua lá, porém calado:
  // um destaque permanente vira mobília e deixa de ser notado.
  const [novidadesLidas, setNovidadesLidas] = useState(
    () => localStorage.getItem(CHAVE_NOVIDADES) === "true",
  );

  const abrirNovidades = () => setModalNovidadesAberto(true);
  const fecharNovidades = () => {
    setModalNovidadesAberto(false);
    if (!novidadesLidas) {
      localStorage.setItem(CHAVE_NOVIDADES, "true");
      setNovidadesLidas(true);
    }
  };
  const [tutorialAberto, setTutorialAberto] = useState(false);
  const [tutorialVisto, setTutorialVisto] = useState(() => localStorage.getItem(CHAVE_TUTORIAL) === "true");
  const abrirTutorial = useCallback(() => {
    setModalNovidadesAberto(false);
    setTutorialAberto(true);
  }, []);
  const fecharTutorial = useCallback(() => {
    setTutorialAberto(false);
    localStorage.setItem(CHAVE_TUTORIAL, "true");
    setTutorialVisto(true);
  }, []);
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  const [giAberta, setGiAberta] = useState(false);
  const [sobreAberta, setSobreAberta] = useState(false);
  const [comoUsarAberta, setComoUsarAberta] = useState(false);
  // Guia de horas aberto (TASK-23). O endereço com `?guia=` abre direto nele.
  const [guiaAberto, setGuiaAberto] = useState<{ tipo: TipoGuia; matriz: number } | null>(() =>
    lerLinkDeGuia(window.location.search),
  );
  /** Histórico de curso sem matriz (TASK-113). O arquivo fica só na memória, para o formulário. */
  const [naoMapeado, setNaoMapeado] = useState<{ caso: CursoNaoMapeado; arquivo: File | null } | null>(null);
  // Com histórico carregado, a matriz detectada no próprio PDF é a fonte de
  // verdade do curso. Isso também corrige sessões antigas salvas como BSI por
  // padrão apesar de conterem um histórico da matriz 844.
  const cursoDoPerfil = dadosDoCursoPorMatriz(perfilDoHistorico?.matriz);
  const cursoAtivo = cursoDoPerfil?.id ?? preferencias.curso ?? "bsi-981";
  const dadosCurso = useMemo(() => dadosDoCurso(cursoAtivo), [cursoAtivo]);
  // A matriz do curso chega por chunk próprio (TASK-102). Até ela chegar, a tela
  // inteira espera no Suspense de main.tsx, porque quase tudo abaixo calcula sobre
  // ela. Com a matriz já baixada, o `use` devolve na hora e nada pisca.
  use(carregarMatrizDoCurso(dadosCurso));
  const perfil = useMemo(
    () => semAproveitamentoDuplicado(perfilDoHistorico, dadosCurso.matriz),
    [perfilDoHistorico, dadosCurso],
  );

  // Atalho do tutorial para o menu do semestre: só com perfil, avaliação aberta e algo a avaliar.
  const rotuloAvaliacao = useMemo(() => {
    if (!tutorialAberto || !perfil) return null;
    const semestre = semestreDeReferencia(perfil);
    if (!semestre || !avaliacaoAberta(dadosCurso.matriz.matriz)) return null;
    // Sem matéria avaliável, no semestre ou nos anteriores, o atalho não aparece.
    const temAvaliavel =
      itensDoSemestre(perfil, dadosCurso, semestre).some((i) => i.estado === "avaliavel") ||
      itensDeOutrosSemestres(perfil, dadosCurso, semestre).length > 0;
    return temAvaliavel ? formatarSemestre(semestre) : null;
  }, [tutorialAberto, perfil, dadosCurso]);
  const avaliarSemestreDoTutorial = useCallback(() => {
    fecharTutorial();
    comTransicao(() => {
      setGuiaAberto(null);
      setAba("situacao");
      setAbaSituacao("painel");
      setMenuAvaliacaoAberto(true);
      // O fechamento do tutorial desfaz uma entrada do histórico.
      rolarDepoisDoHistorico(() => {
        const reduzir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        document.getElementById(ID_MENU_AVALIACAO)?.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "start" });
      });
    });
  }, [fecharTutorial]);
  // Tier 3 (TASK-96): curso que o Oásis conhece só pelas turmas. A tela tem o
  // Planejamento e a página de completar o curso. A aba guardada ou pedida de outro
  // lugar cai no Planejamento, e a de completar não existe nos cursos com matriz.
  const soOferta = !!dadosCurso.soOferta;
  const abaExiste = abaEscolhida === "planejamento" || soOferta === (abaEscolhida === "completar");
  const aba: AbaPrincipal = abaExiste ? abaEscolhida : "planejamento";

  // As ofertas de turma chegam por curso, fora do JavaScript inicial. Primeiro
  // as do curso em uso. Depois, com o navegador ocioso, o índice global das
  // avaliações, porque o roster de docentes é global (§6.10). A versão só existe
  // para recalcular o que depende desses dados quando chegam.
  const [versaoOfertas, setVersaoOfertas] = useState(0);
  const [falhaOfertas, setFalhaOfertas] = useState(false);
  const [tentativaOfertas, setTentativaOfertas] = useState(0);
  useEffect(() => {
    let ativo = true;
    setFalhaOfertas(false);
    void carregarOfertasDoCurso(dadosCurso)
      .then(() => {
        if (!ativo) return;
        setVersaoOfertas((v) => v + 1);
        // O roster das avaliações é dos cursos com matriz. A Tier 3 não usa.
        if (dadosCurso.soOferta) return;
        // O que a coleta precisa dos outros cursos (docentes e nomes) vem do
        // índice global, pequeno, e não das ofertas e matrizes de todos (TASK-103).
        const resto = () =>
          void carregarIndiceGlobal()
            .then(() => ativo && setVersaoOfertas((v) => v + 1))
            .catch(() => {});
        if ("requestIdleCallback" in window) window.requestIdleCallback(resto, { timeout: 5000 });
        else setTimeout(resto, 2000);
      })
      .catch(() => {
        // Sem rede no meio do caminho: a tela diz o que houve e oferece tentar
        // de novo, em vez de mostrar um curso sem nenhuma turma.
        if (ativo) setFalhaOfertas(true);
      });
    return () => {
      ativo = false;
    };
  }, [dadosCurso, tentativaOfertas]);
  const ofertasDoCursoProntas = ofertasProntas(dadosCurso);
  const matriz = dadosCurso.matriz;
  const todasOfertas = dadosCurso.ofertas;
  const semestresDisponiveis = useMemo(
    () => semestresDoCurso(dadosCurso),
    [dadosCurso, versaoOfertas],
  );

  // o semestre guardado pode ser de outro curso: cai no padrão se não existir
  const semestreAtivo =
    preferencias.semestreAtivo && semestresDisponiveis.includes(preferencias.semestreAtivo)
      ? preferencias.semestreAtivo
      : dadosCurso.semestrePadrao;

  // Num semestre projetado a oferta vem espelhada da real de mesma paridade —
  // `oferta.semestre` continua dizendo de onde as turmas vieram, e é disso que
  // o banner se serve para avisar que o quadro é provável, não publicado.
  const ofertaDaFonte = useMemo<OfertaSemestre>(
    () => ofertaDoSemestre(dadosCurso, semestreAtivo),
    [semestreAtivo, dadosCurso, versaoOfertas],
  );
  // Na Tier 3 o semestre projetado também conhece as matérias que só abriram em outros
  // semestres. A grade resolve todas, e a lista decide quais mostrar.
  const { oferta, previsoes } = useMemo<OfertaPrevista>(
    () =>
      soOferta && !todasOfertas[semestreAtivo]
        ? preverOferta(ofertaDaFonte, todasOfertas)
        : { oferta: ofertaDaFonte, previsoes: new Map() },
    // `versaoOfertas` porque `todasOfertas` é preenchido por dentro. Num curso sem turma no
    // semestre espelhado, nada mais muda quando as outras ofertas chegam.
    [soOferta, ofertaDaFonte, todasOfertas, semestreAtivo, versaoOfertas],
  );
  const semestresReais = useMemo(
    () => semestresReaisDoCurso(dadosCurso),
    [dadosCurso, versaoOfertas],
  );
  const descritorSemestre = useMemo(
    () => descritorDoSemestre(semestreAtivo, semestresReais),
    [semestreAtivo, semestresReais],
  );

  // Aprovação presumida: as matérias em curso que o aluno espera passar contam
  // como aprovadas no planejamento. Persistimos só os códigos e derivamos o
  // perfil a cada render — ver CHAVE_PRESUMIDAS.
  const [presumidas, setPresumidas] = useState<string[] | null>(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_PRESUMIDAS) ?? "null");
      if (Array.isArray(salvo)) return salvo.filter((c) => typeof c === "string");
    } catch {}
    // `null` distingue "ainda não escolheu" de "desmarcou tudo": sem isso, quem
    // já tinha histórico guardado no navegador antes desta versão nunca receberia
    // a marcação padrão, e teria de reimportar o PDF para ganhar o recurso.
    return null;
  });
  useEffect(() => {
    if (presumidas === null) return;
    localStorage.setItem(CHAVE_PRESUMIDAS, JSON.stringify(presumidas));
  }, [presumidas]);
  useEffect(() => {
    if (presumidas === null && perfil) setPresumidas(semearPresumidas(perfil));
  }, [presumidas, perfil]);

  const presumidasEfetivas = useMemo(
    () => presumidas ?? semearPresumidas(perfil),
    [presumidas, perfil],
  );

  // Carga das matérias em curso de fora da matriz, que o histórico não traz.
  // O índice do câmpus só é baixado quando há alguma. Se ele não vier, a
  // matéria soma 0h e o painel diz isso.
  const [cargasDoCampus, setCargasDoCampus] = useState<CargasDoCampus | null>(null);
  useEffect(() => {
    let ativo = true;
    setCargasDoCampus(null);
    const codigos = codigosForaDaMatriz(perfil, matriz);
    if (codigos.length === 0) return;
    const semestre = perfil?.matriculadas.find((m) => m.semestre)?.semestre;
    carregarCargasDoCampus(codigos, semestre)
      .catch(() => new Map(codigos.map((c) => [c, null])))
      .then((cargas) => ativo && setCargasDoCampus(cargas));
    return () => {
      ativo = false;
    };
  }, [perfil, matriz]);

  // Declaração do aluno sobre o que aguarda registro (TASK-64). Desligada por
  // padrão, e aplicada depois da presunção.
  const [marcacoesRegistro, setMarcacoesRegistro] = useState<MarcacoesRegistro>(() => {
    try {
      return normalizarMarcacoes(JSON.parse(localStorage.getItem(CHAVE_MARCACOES_REGISTRO) ?? "null"));
    } catch {
      return MARCACOES_VAZIAS;
    }
  });
  useEffect(() => {
    localStorage.setItem(CHAVE_MARCACOES_REGISTRO, JSON.stringify(marcacoesRegistro));
  }, [marcacoesRegistro]);
  // Fim natural da marcação: o histórico novo já traz o registro. Ela sai sem
  // ação do aluno, e o aviso aparece uma vez. Roda contra o perfil real, e por
  // isso cobre o PDF novo, o savefile e a troca de curso pelo mesmo caminho.
  useEffect(() => {
    const r = reconciliarMarcacoes(marcacoesRegistro, perfil, matriz);
    if (!r.mudou) return;
    setMarcacoesRegistro(r.marcacoes);
    avisarRegistroLancado(toasts, r.avisos);
  }, [marcacoesRegistro, perfil, matriz, toasts]);

  const perfilEfetivo = useMemo(
    () =>
      perfilComRegistros(
        perfilComPresuncao(
          perfilComEquivalenciasAutomaticas(perfil, matriz),
          presumidasEfetivas,
          matriz,
          cargasDoCampus,
        ),
        marcacoesRegistro,
        matriz,
      ),
    [perfil, presumidasEfetivas, matriz, cargasDoCampus, marcacoesRegistro],
  );

  const [preview, setPreview] = useState<PreviewTurma | null>(null);
  const [mobileGradeDrawerAberto, setMobileGradeDrawerAberto] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [gradeAtiva, setGradeAtiva] = useState<string>(() => {
    return localStorage.getItem(CHAVE_GRADE_ATIVA) ?? "A";
  });

  const [todasCestasPorSemestre, setTodasCestasPorSemestre] = useState<
    Record<string, Record<string, SelecaoTurma[]>>
  >(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_CESTAS_POR_SEMESTRE) ?? "null");
      if (salvo && typeof salvo === "object" && Object.keys(salvo).length > 0) return salvo;
    } catch {}
    // Os semestres abaixo são LITERAIS DE PROPÓSITO e não acompanham a virada.
    // São migrações de storage: a cesta v1 foi gravada quando 2026-1 era o
    // semestre corrente, e a grade v0 quando era 2026-2. Trocá-los por
    // SEMESTRE_CORRENTE arquivaria o planejamento antigo num semestre em que
    // ele nunca existiu — na prática, apagaria a grade de quem migra.
    try {
      const salvoV1 = JSON.parse(localStorage.getItem(CHAVE_CESTA) ?? "null");
      if (salvoV1 && typeof salvoV1 === "object") {
        return { "2026-1": salvoV1 };
      }
    } catch {}
    try {
      const gradeAtual = JSON.parse(localStorage.getItem(CHAVE_GRADE) ?? "[]");
      return { "2026-2": { A: gradeAtual } };
    } catch {
      return { [SEMESTRE_CORRENTE]: { A: [] } };
    }
  });

  const [todasExclusoesPorSemestre, setTodasExclusoesPorSemestre] = useState<
    Record<string, Record<string, any>>
  >(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_EXCLUSOES_POR_SEMESTRE) ?? "null");
      if (salvo && typeof salvo === "object") return salvo;
    } catch {}
    // literal de migração, como acima: as exclusões v1 são de 2026-1
    try {
      const salvoV1 = JSON.parse(localStorage.getItem(CHAVE_CESTA_EXCLUSOES) ?? "null");
      if (salvoV1 && typeof salvoV1 === "object") {
        return { "2026-1": salvoV1 };
      }
    } catch {}
    return { [SEMESTRE_CORRENTE]: {} };
  });

  // Grade do Planejamento escolhida como ponto de partida do Simulador de
  // Formatura. Guardamos só o ponteiro: a seleção é lida da cesta a cada render,
  // então mexer na grade replaneja a projeção sem precisar reimportar.
  const [gradeParaSimulador, setGradeParaSimulador] = useState<{
    semestre: string;
    grade: string;
  } | null>(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_GRADE_SIMULADOR) ?? "null");
      return salvo && salvo.semestre && salvo.grade ? salvo : null;
    } catch {
      return null;
    }
  });

  const cestaGrades = useMemo(() => {
    return todasCestasPorSemestre[semestreAtivo] ?? { A: [] };
  }, [todasCestasPorSemestre, semestreAtivo]);

  const gradeDoPlanejamentoParaSimulador = useMemo(() => {
    if (!gradeParaSimulador) return null;
    const sel = todasCestasPorSemestre[gradeParaSimulador.semestre]?.[gradeParaSimulador.grade];
    if (!sel || sel.length === 0) return null;
    return { ...gradeParaSimulador, selecao: sel };
  }, [gradeParaSimulador, todasCestasPorSemestre]);

  // Ritmo e exclusões do Simulador de Formatura vivem aqui, e não como useState
  // dentro da tela: importar uma grade troca de aba de propósito (o aluno vê o
  // resultado na Grade), o que desmonta o simulador — um estado local voltaria
  // ao padrão a cada remontagem e o próximo import silenciosamente ignoraria o
  // ritmo que o aluno tinha acabado de escolher.
  const [ritmoSimulador, setRitmoSimulador] = useState(5);
  const [exclusoesSimulador, setExclusoesSimulador] = useState<ValorExclusoes>(EXCLUSOES_VAZIAS);
  const [modelagemSimulador, setModelagemSimulador] = useState<ValorModelagem>(MODELAGEM_VAZIA);

  const cestaExclusoes = useMemo(() => {
    return todasExclusoesPorSemestre[semestreAtivo] ?? {};
  }, [todasExclusoesPorSemestre, semestreAtivo]);

  const exclusoesAtivas = useMemo(() => {
    return cestaExclusoes[gradeAtiva] ?? null;
  }, [cestaExclusoes, gradeAtiva]);

  const [selecao, setSelecao] = useState<SelecaoTurma[]>(() => {
    return (todasCestasPorSemestre[semestreAtivo] ?? { A: [] })[gradeAtiva] ?? [];
  });

  function setCestaExclusoes(acao: any) {
    setTodasExclusoesPorSemestre((prevTodas) => {
      const atual = prevTodas[semestreAtivo] || {};
      const novo = typeof acao === "function" ? acao(atual) : acao;
      const novoTodas = { ...prevTodas, [semestreAtivo]: novo };
      localStorage.setItem(CHAVE_EXCLUSOES_POR_SEMESTRE, JSON.stringify(novoTodas));
      // espelho legado: só o semestre da cesta v1 alimenta a chave antiga
      if (semestreAtivo === "2026-1") {
        localStorage.setItem(CHAVE_CESTA_EXCLUSOES, JSON.stringify(novo));
      }
      return novoTodas;
    });
  }

  useEffect(() => {
    localStorage.setItem(CHAVE_GRADE, JSON.stringify(selecao));
    setTodasCestasPorSemestre((prev) => {
      const cestaAtual = prev[semestreAtivo] || { A: [] };
      if (cestaAtual[gradeAtiva] === selecao) return prev;
      const novaCesta = { ...cestaAtual, [gradeAtiva]: selecao };
      const novoTodas = { ...prev, [semestreAtivo]: novaCesta };
      localStorage.setItem(CHAVE_CESTAS_POR_SEMESTRE, JSON.stringify(novoTodas));
      // espelho legado: só o semestre da cesta v1 alimenta a chave antiga
      if (semestreAtivo === "2026-1") {
        localStorage.setItem(CHAVE_CESTA, JSON.stringify(novaCesta));
      }
      return novoTodas;
    });
  }, [selecao, gradeAtiva, semestreAtivo]);

  // Migra o histórico entre localStorage e sessionStorage ao alternar o modo privado.
  useEffect(() => {
    if (perfilDoHistorico) salvarPerfil(perfilDoHistorico, preferencias.privado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferencias.privado]);

  function handleMudarGradeAtiva(g: string) {
    setGradeAtiva(g);
    localStorage.setItem(CHAVE_GRADE_ATIVA, g);
    setSelecao(cestaGrades[g] ?? []);
  }

  function handleNovaGrade() {
    const chaves = Object.keys(cestaGrades);
    const abasPossiveis = ["A", "B", "C"];
    const nova = abasPossiveis.find((l) => !chaves.includes(l));
    if (!nova) return;
    const novaCesta = { ...cestaGrades, [nova]: [] };
    setTodasCestasPorSemestre((prev) => {
      const n = { ...prev, [semestreAtivo]: novaCesta };
      localStorage.setItem(CHAVE_CESTAS_POR_SEMESTRE, JSON.stringify(n));
      return n;
    });
    setCestaExclusoes((prev: any) => ({ ...prev, [nova]: { disciplinas: [], professores: [] } }));
    setGradeAtiva(nova);
    localStorage.setItem(CHAVE_GRADE_ATIVA, nova);
    setSelecao([]);
  }

  function handleRemoverGrade(g: string) {
    if (g === "A") return;
    // Guardados antes de apagar, para o "Desfazer" do aviso. A exclusão era
    // imediata e sem volta: um × de 16px ao lado do nome da grade.
    const semestre = semestreAtivo;
    const removida = cestaGrades[g] ?? [];
    const exclusoesRemovidas = cestaExclusoes[g];
    const eraAtiva = gradeAtiva === g;
    const novaCesta = { ...cestaGrades };
    delete novaCesta[g];
    setTodasCestasPorSemestre((prev) => {
      const n = { ...prev, [semestreAtivo]: novaCesta };
      localStorage.setItem(CHAVE_CESTAS_POR_SEMESTRE, JSON.stringify(n));
      return n;
    });
    setCestaExclusoes((prev: any) => {
      const n = { ...prev };
      delete n[g];
      return n;
    });
    if (gradeAtiva === g) {
      setGradeAtiva("A");
      localStorage.setItem(CHAVE_GRADE_ATIVA, "A");
      setSelecao(novaCesta["A"] ?? []);
    }
    avisarRemocao(toasts, {
      chave: "remover-grade",
      titulo: `Grade ${g} excluída`,
      descricao:
        removida.length > 0
          ? `${removida.length} ${removida.length === 1 ? "turma estava" : "turmas estavam"} nela.`
          : undefined,
      desfazer: () => {
        setTodasCestasPorSemestre((prev) => {
          const n = { ...prev, [semestre]: { ...(prev[semestre] ?? {}), [g]: removida } };
          localStorage.setItem(CHAVE_CESTAS_POR_SEMESTRE, JSON.stringify(n));
          return n;
        });
        if (exclusoesRemovidas) {
          setCestaExclusoes((prev: any) => ({ ...prev, [g]: exclusoesRemovidas }));
        }
        if (eraAtiva) {
          setGradeAtiva(g);
          localStorage.setItem(CHAVE_GRADE_ATIVA, g);
          setSelecao(removida);
        }
      },
    });
  }
  const [modalGradeMagica, setModalGradeMagica] = useState(false);
  const [modalOutroCurso, setModalOutroCurso] = useState(false);

  // Ficha da matéria (TASK-65). As camadas do voltar do Android ficam dentro dela.
  // Na volta do login do Google, reabre a avaliação de onde o aluno saiu.
  const [fichaAberta, setFichaAberta] = useState<{
    codigo: string;
    origem: TelaOrigem;
    retornoLogin?: RetornoLogin["resultado"];
    avaliar?: boolean;
  } | null>(() =>
    retornoLogin && perfil
      ? { codigo: retornoLogin.codigo, origem: "outra", retornoLogin: retornoLogin.resultado }
      : null,
  );
  const abrirFicha = useCallback(
    (codigo: string, origem: TelaOrigem, opcoes?: { avaliar?: boolean }) =>
      setFichaAberta({ codigo, origem, avaliar: opcoes?.avaliar === true }),
    [],
  );
  // As ofertas mudam o objeto do curso por dentro quando chegam. A versão refaz a
  // lista para a matriculada aprovada ganhar o professor da turma.
  const cursadasDaFicha = useMemo(
    () => (perfil ? cursadasParaAvaliacao(perfil, dadosCurso) : null),
    [perfil, dadosCurso, versaoOfertas],
  );
  const fecharFicha = useCallback(() => setFichaAberta(null), []);
  // Identidade original, só para a guarda da cópia limpa no reporte.
  const identidadeReporte = useMemo(
    () => (perfil ? { nome: perfil.nome, matricula: perfil.matricula } : null),
    [perfil],
  );

  // O link do guia vale uma vez. Antes das camadas, para a entrada que o voltar
  // alcança ficar sem os parâmetros e um recarregar não reabrir o guia.
  useEffect(() => {
    const endereco = new URL(window.location.href);
    if (!endereco.searchParams.has("guia")) return;
    endereco.searchParams.delete("guia");
    endereco.searchParams.delete("matriz");
    window.history.replaceState(window.history.state, "", endereco.pathname + endereco.search + endereco.hash);
  }, []);
  // Histórico para navegação com o botão voltar nativo do Android:
  useCamadaModal(modalConfigAberto, () => setModalConfigAberto(false), "modalConfigAberto");
  useCamadaHistorico(menuMobileAberto, () => setMenuMobileAberto(false), "menuMobileAberto");
  useCamadaHistorico(giAberta, () => setGiAberta(false), "giAberta");
  useCamadaHistorico(sobreAberta, () => setSobreAberta(false), "sobreAberta");
  useCamadaHistorico(naoMapeado !== null, () => setNaoMapeado(null), "naoMapeado");
  useCamadaHistorico(comoUsarAberta, () => setComoUsarAberta(false), "comoUsarAberta");
  useCamadaHistorico(!!guiaAberto, () => setGuiaAberto(null), "guiaAberto");
  useCamadaModal(mobileGradeDrawerAberto, () => setMobileGradeDrawerAberto(false), "mobileGradeDrawerAberto");
  useCamadaHistorico(menuComandosAberto, () => setMenuComandosAberto(false), "menuComandosAberto");

  // Medição no GoatCounter (TASK-92). O endereço não muda ao trocar de tela,
  // então cada tela vai como caminho virtual e o curso como evento.
  useEffect(() => {
    telemetria.tela(
      caminhoDaTela({
        checkinVisivel: !perfil && !checkinConcluido,
        comoUsarAberta,
        sobreAberta,
        giAberta,
        guia: guiaAberto?.tipo ?? null,
        naoMapeadoAberto: naoMapeado !== null,
        aba,
        abaSituacao,
        abaPlanejamento,
      }),
    );
  }, [perfil, checkinConcluido, comoUsarAberta, sobreAberta, giAberta, guiaAberto, naoMapeado, aba, abaSituacao, abaPlanejamento]);
  const medidas = medidasDeEntrada({
    temPerfil: !!perfil,
    checkinConcluido,
    cursoDoPerfil: cursoDoPerfil?.id ?? null,
    cursoPreferido: preferencias.curso,
  });
  useEffect(() => {
    if (medidas.curso) telemetria.evento(`curso/${medidas.curso}`);
  }, [medidas.curso]);
  useEffect(() => {
    if (medidas.entrada) telemetria.evento(`entrada/${medidas.entrada}`);
  }, [medidas.entrada]);
  useContarJanela(modalConfigAberto, "configuracoes");
  useContarJanela(modalNovidadesAberto, "novidades");
  useContarJanela(modalGradeMagica, "grade-magica");

  // Sincronizar tema no DOM
  useEffect(() => {
    const root = document.documentElement;
    function aplicarTema(t: "sistema" | "claro" | "escuro") {
      if (t === "claro") {
        root.classList.remove("dark");
        root.style.colorScheme = "light";
      } else if (t === "escuro") {
        root.classList.add("dark");
        root.style.colorScheme = "dark";
      } else {
        const prefereEscuro = window.matchMedia("(prefers-color-scheme: dark)").matches;
        if (prefereEscuro) {
          root.classList.add("dark");
          root.style.colorScheme = "dark";
        } else {
          root.classList.remove("dark");
          root.style.colorScheme = "light";
        }
      }
    }
    aplicarTema(preferencias.tema);

    if (preferencias.tema === "sistema") {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const listener = () => aplicarTema("sistema");
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    }
  }, [preferencias.tema]);

  // Sincronizar layout na preferência
  useEffect(() => {
    salvarPreferencias(localStorage, preferencias);
    setLayout(preferencias.layout);
    localStorage.setItem(CHAVE_LAYOUT, preferencias.layout);
  }, [preferencias]);

  // O tutorial abre uma vez, para quem já usa o site e logo após o primeiro cadastro, e fechar
  // confirma a leitura neste navegador. As Novidades ficam só com o ponto no sino. Quem volta
  // do login do Google cai direto na avaliação.
  useEffect(() => {
    if (checkinConcluido && !soOferta && !tutorialVisto && !retornoLogin) setTutorialAberto(true);
  }, [checkinConcluido, soOferta, tutorialVisto, retornoLogin]);

  async function processarArquivo(arq: File, dados?: DadosCheckin) {
    setCarregando(true);
    setErro(null);
    try {
      const p = await analisarPDFParaPreview(arq);
      // o curso escolhido no check-in precisa ser guardado também neste caminho,
      // senão quem importa o PDF cai sempre na navegação da BSI
      if (dados) {
        setPreferencias((prefs) => ({
          ...prefs,
          campus: dados.campus,
          curso: dados.curso,
          matriz: dados.matriz,
        }));
      }
      confirmarNovoPerfil(p);
    } catch (e) {
      if (e instanceof LeituraCancelada) return;
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setCarregando(false);
    }
  }

  /** Transforma o texto lido em perfil, ou explica por que o arquivo não serve. */
  async function perfilDoTexto(textos: string[], incerto = false): Promise<PerfilAluno> {
    const p = parseHistorico(textos);
    const recusa = motivoDaRecusa(textos, p);
    if (recusa) throw new Error(recusa);
    const cursoDoHistorico = dadosDoCursoPorMatriz(p.matriz);
    if (!cursoDoHistorico) {
      // Sem isto o histórico entrava como Sistemas de Informação, com todas as contas erradas.
      const caso = identificarNaoMapeado(textos, p.matriz, incerto);
      if (p.matriz || (caso.cursoId && caso.falta === "curso")) throw new HistoricoNaoMapeado(caso);
    }
    // Baixa a matriz durante a prévia, para a troca de curso não esperar por ela.
    if (cursoDoHistorico) await carregarMatrizDoCurso(cursoDoHistorico);
    return p;
  }

  const leituraSemTexto = useLeituraSemTexto((textos) => perfilDoTexto(textos, true));

  async function analisarPDFParaPreview(arq: File): Promise<PerfilAluno> {
    // O pdf.js é o maior módulo da aplicação e só é necessário quando o aluno
    // realmente escolhe um PDF. Mantê-lo fora do carregamento inicial reduz o
    // custo de abrir o Oásis, sobretudo em redes móveis.
    const { extrairLinhas } = await import("../domain/historico/extrair-pdf-browser");
    const dados = await arq.arrayBuffer();
    const linhas = await extrairLinhas(dados.slice(0));
    // Microsoft Print to PDF e histórico escaneado não têm texto. O aluno decide se quer que o
    // Oásis tente ler assim mesmo (TASK-107).
    const semTexto = semTextoIndexavel(linhas);
    try {
      if (semTexto) return await leituraSemTexto.pedir(dados);
      return await perfilDoTexto(linhas.map((l) => l.texto));
    } catch (e) {
      if (!(e instanceof HistoricoNaoMapeado)) throw e;
      // O guia tem precedência na tela e esconderia o aviso.
      setGuiaAberto(null);
      setNaoMapeado({ caso: e.caso, arquivo: semTexto ? null : arq });
      setModalConfigAberto(false);
      window.scrollTo({ top: 0, behavior: "auto" });
      // Quem pediu a leitura trata isto como desistência e não mostra erro.
      throw new LeituraCancelada();
    }
  }

  function confirmarNovoPerfil(p: PerfilAluno) {
    const cursoDetectado = dadosDoCursoPorMatriz(p.matriz);
    if (cursoDetectado) {
      setPreferencias((prefs) => ({
        ...prefs,
        curso: cursoDetectado.id,
        matriz: String(cursoDetectado.matriz.matriz),
        // pela lista navegável, e não por `ofertas`: o semestre de planejamento
        // é uma escolha válida e não tem entrada própria lá
        semestreAtivo: semestresDoCurso(cursoDetectado).includes(prefs.semestreAtivo ?? "")
          ? prefs.semestreAtivo
          : cursoDetectado.semestrePadrao,
      }));
    }
    salvarPerfil(p, preferencias.privado);
    setPerfil(p);
    setPresumidas(semearPresumidas(p));
    setCheckinConcluido(true);
    localStorage.setItem(CHAVE_CHECKIN, "true");
    // O guia tem precedência na tela e esconderia o que mudou.
    setGuiaAberto(null);
    setAba("situacao");
    setAbaSituacao("painel");
  }

  /** Savefile do estado atual. Serve à exportação e à cópia do Oásis no reporte. */
  function montarSavefileAtual(): SavefileOasis {
    return criarSavefile({
      perfil: perfilDoHistorico,
      preferencias: {
        campus: preferencias.campus,
        curso: preferencias.curso,
        matriz: preferencias.matriz,
        semestreAtivo: preferencias.semestreAtivo,
      },
      cestasPorSemestre: todasCestasPorSemestre,
      exclusoesPorSemestre: todasExclusoesPorSemestre,
      gradeAtiva,
      gradeParaSimulador,
      ritmoSimulador,
      exclusoesSimulador,
      modelagemSimulador,
      materiasPresumidas: presumidasEfetivas,
      marcacoesRegistro,
    });
  }

  function exportarSavefile() {
    const savefile = montarSavefileAtual();
    const blob = new Blob([JSON.stringify(savefile, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `oasis-utfpr-${new Date().toISOString().slice(0, 10)}.oasis.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function analisarSavefile(arquivo: File): Promise<SavefileOasis> {
    return lerSavefile(await arquivo.text());
  }

  function confirmarSavefile(savefile: SavefileOasis) {
    const dados = savefile.dados;
    const perfilImportado = desserializarPerfil(dados.perfil);
    const semestreImportado = dados.preferencias.semestreAtivo ?? SEMESTRE_PLANEJAMENTO;
    const cestasImportadas = dados.cestasPorSemestre;
    const cestasDoSemestre = cestasImportadas[semestreImportado] ?? { A: [] };
    const gradeImportada = cestasDoSemestre[dados.gradeAtiva]
      ? dados.gradeAtiva
      : Object.keys(cestasDoSemestre)[0] ?? "A";

    setPreferencias((atuais) => ({
      ...atuais,
      ...dados.preferencias,
      semestreAtivo: semestreImportado,
    }));
    setPerfil(perfilImportado);
    setPresumidas(dados.materiasPresumidas ?? semearPresumidas(perfilImportado));
    setMarcacoesRegistro(normalizarMarcacoes(dados.marcacoesRegistro));
    if (perfilImportado) salvarPerfil(perfilImportado, preferencias.privado);
    else {
      localStorage.removeItem(CHAVE_PERFIL);
      sessionStorage.removeItem(CHAVE_PERFIL);
    }
    setCheckinConcluido(true);
    localStorage.setItem(CHAVE_CHECKIN, "true");
    setTodasCestasPorSemestre(cestasImportadas);
    localStorage.setItem(CHAVE_CESTAS_POR_SEMESTRE, JSON.stringify(cestasImportadas));
    setTodasExclusoesPorSemestre(dados.exclusoesPorSemestre);
    localStorage.setItem(CHAVE_EXCLUSOES_POR_SEMESTRE, JSON.stringify(dados.exclusoesPorSemestre));
    setGradeAtiva(gradeImportada);
    localStorage.setItem(CHAVE_GRADE_ATIVA, gradeImportada);
    setSelecao(cestasDoSemestre[gradeImportada] ?? []);
    setGradeParaSimulador(dados.gradeParaSimulador);
    if (dados.gradeParaSimulador) {
      localStorage.setItem(CHAVE_GRADE_SIMULADOR, JSON.stringify(dados.gradeParaSimulador));
    } else {
      localStorage.removeItem(CHAVE_GRADE_SIMULADOR);
    }
    setRitmoSimulador(dados.ritmoSimulador);
    setExclusoesSimulador(dados.exclusoesSimulador as ValorExclusoes);
    // savefile anterior a TASK-47 nao tem o campo: cai no padrao inerte
    // Espalhado sobre o padrão, e não substituindo-o: savefile gravado antes de
    // cada alavanca nova não tem o campo dela, e ler `undefined` como se fosse
    // lista quebraria a tela inteira do simulador na importação.
    setModelagemSimulador({
      ...MODELAGEM_VAZIA,
      ...((dados.modelagemSimulador as Partial<ValorModelagem> | undefined) ?? {}),
    });
    setGuiaAberto(null);
    setAba(perfilImportado ? "situacao" : "planejamento");
    setAbaSituacao("painel");
    setAbaPlanejamento("cursar");
  }

  // O semestre é um contexto de PLANEJAMENTO, não um modo global do site: ele troca
  // as turmas ofertadas e a cesta de grades em montagem, mas não mexe no histórico,
  // no progresso nem no coeficiente — esses vêm do PDF e são sempre o presente real.
  function mudarSemestre(novoSem: string) {
    setPreferencias({ ...preferencias, semestreAtivo: novoSem });
    const novaCesta = todasCestasPorSemestre[novoSem] || { A: [] };
    const chaves = Object.keys(novaCesta);
    const abaDestino = chaves.includes(gradeAtiva) ? gradeAtiva : chaves[0] || "A";
    setGradeAtiva(abaDestino);
    localStorage.setItem(CHAVE_GRADE_ATIVA, abaDestino);
    setSelecao(novaCesta[abaDestino] || []);
  }

  function handleImportarGradeDoSimulador(semestreDestino: string, gradeDestino: string, novaSelecao: SelecaoTurma[]) {
    setPreferencias((p) => ({ ...p, semestreAtivo: semestreDestino }));
    setTodasCestasPorSemestre((prev) => {
      const cestaAtual = prev[semestreDestino] || { A: [] };
      const novaCesta = { ...cestaAtual, [gradeDestino]: novaSelecao };
      const novoTodas = { ...prev, [semestreDestino]: novaCesta };
      localStorage.setItem(CHAVE_CESTAS_POR_SEMESTRE, JSON.stringify(novoTodas));
      // espelho legado, como acima
      if (semestreDestino === "2026-1") {
        localStorage.setItem(CHAVE_CESTA, JSON.stringify(novaCesta));
      }
      return novoTodas;
    });
    setTodasExclusoesPorSemestre((prevTodas) => {
      const atual = prevTodas[semestreDestino] || {};
      const novo = { ...atual, [gradeDestino]: { disciplinas: [], professores: [] } };
      const novoTodas = { ...prevTodas, [semestreDestino]: novo };
      localStorage.setItem(CHAVE_EXCLUSOES_POR_SEMESTRE, JSON.stringify(novoTodas));
      // espelho legado, como acima
      if (semestreDestino === "2026-1") {
        localStorage.setItem(CHAVE_CESTA_EXCLUSOES, JSON.stringify(novo));
      }
      return novoTodas;
    });
    setGradeAtiva(gradeDestino);
    localStorage.setItem(CHAVE_GRADE_ATIVA, gradeDestino);
    setSelecao(novaSelecao);
    setAba("planejamento");
    setAbaPlanejamento("grade");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /**
   * Caminho de volta da importação: a grade montada no Planejamento vira o
   * primeiro semestre do Simulador de Formatura, e os demais semestres passam a
   * ser calculados a partir dela.
   */
  function handleEnviarGradeParaSimulador(semestreOrigem: string, gradeOrigem: string) {
    const ponteiro = { semestre: semestreOrigem, grade: gradeOrigem };
    setGradeParaSimulador(ponteiro);
    localStorage.setItem(CHAVE_GRADE_SIMULADOR, JSON.stringify(ponteiro));
    setAba("simulador");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleDescartarGradeDoSimulador() {
    setGradeParaSimulador(null);
    localStorage.removeItem(CHAVE_GRADE_SIMULADOR);
  }

  function handleContinuarSemRegistro(dados: DadosCheckin) {
    setCheckinConcluido(true);
    localStorage.setItem(CHAVE_CHECKIN, "true");
    // O check-in escolhe curso e matriz separadamente ("eng-comp" + "962"), mas
    // cada matriz é um curso próprio aqui dentro: sem resolver pela matriz, a
    // 962 cairia nos dados da 844.
    const cursoDaMatriz = dadosDoCursoPorMatriz(Number(dados.matriz))?.id ?? dados.curso;
    setPreferencias((p) => ({
      ...p,
      campus: dados.campus,
      curso: cursoDaMatriz,
      matriz: dados.matriz,
    }));
    setAba("planejamento");
    setAbaPlanejamento("cursar");
    // Modo Livre entra direto no Planejamento: a página precisa começar no topo,
    // e não na posição de rolagem herdada do check-in.
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function handleLimparDados() {
    apagarRascunhos();
    esquecerConta();
    localStorage.clear();
    analytics.esquecer();
    sessionStorage.removeItem(CHAVE_PERFIL);
    setPerfil(null);
    setPresumidas([]);
    setMarcacoesRegistro(MARCACOES_VAZIAS);
    setCheckinConcluido(false);
    setTodasCestasPorSemestre({ [semestreAtivo]: { A: [] } });
    setTodasExclusoesPorSemestre({ [semestreAtivo]: { A: { disciplinas: [], professores: [] } } });
    setGradeAtiva("A");
    setSelecao([]);
    setPreferencias({ tema: "sistema", layout: "oasis", semestreAtivo: SEMESTRE_PLANEJAMENTO });
    setLayout("oasis");
    setGuiaAberto(null);
    setAba("planejamento");
    setAbaPlanejamento("cursar");
    setRitmoSimulador(5);
    setExclusoesSimulador(EXCLUSOES_VAZIAS);
    setModelagemSimulador(MODELAGEM_VAZIA);
    setGradeParaSimulador(null);
    localStorage.removeItem(CHAVE_GRADE_SIMULADOR);
  }

  function handleTrocarUsuario() {
    apagarRascunhos();
    esquecerConta();
    zerarSessao();
  }

  /** Tira perfil, grades e simulador. Os rascunhos e a conta ficam, porque a pessoa é a mesma. */
  function zerarSessao() {
    localStorage.removeItem(CHAVE_PERFIL);
    sessionStorage.removeItem(CHAVE_PERFIL);
    localStorage.removeItem(CHAVE_CHECKIN);
    setPerfil(null);
    setPresumidas([]);
    setMarcacoesRegistro(MARCACOES_VAZIAS);
    setCheckinConcluido(false);
    setTodasCestasPorSemestre({ [semestreAtivo]: { A: [] } });
    setTodasExclusoesPorSemestre({ [semestreAtivo]: { A: { disciplinas: [], professores: [] } } });
    setGradeAtiva("A");
    setSelecao([]);
    setGuiaAberto(null);
    setAba("planejamento");
    setAbaPlanejamento("cursar");
    setRitmoSimulador(5);
    setExclusoesSimulador(EXCLUSOES_VAZIAS);
    setModelagemSimulador(MODELAGEM_VAZIA);
    setGradeParaSimulador(null);
    localStorage.removeItem(CHAVE_GRADE_SIMULADOR);
  }

  /** Sai da tela de curso não mapeado direto para o Planejamento do curso (TASK-113). */
  function entrarSoComGrade(cursoId: string) {
    const dados = dadosParaEntrar(cursoId);
    if (!dados) return;
    setNaoMapeado(null);
    const qtd = Object.values(todasCestasPorSemestre)
      .flatMap((cestas) => Object.values(cestas))
      .reduce((total, turmas) => total + turmas.length, 0);
    const anterior = {
      perfil: perfilDoHistorico, presumidas, marcacoesRegistro, preferencias, checkinConcluido, gradeAtiva, selecao,
      cestas: todasCestasPorSemestre, exclusoes: todasExclusoesPorSemestre,
      ritmoSimulador, exclusoesSimulador, modelagemSimulador, gradeParaSimulador,
    };
    if (perfil || qtd > 0) zerarSessao();
    handleContinuarSemRegistro(dados);
    if (!perfil && qtd === 0) return;
    avisarRemocao(toasts, {
      chave: "trocar-curso",
      titulo: perfil ? "Histórico anterior removido" : "Grades anteriores removidas",
      descricao: `Você saiu de ${dadosCurso.rotuloCurto}.`,
      desfazer: () => {
        setPreferencias(anterior.preferencias);
        if (anterior.perfil) salvarPerfil(anterior.perfil, anterior.preferencias.privado);
        setGuiaAberto(null);
        setPerfil(anterior.perfil);
        setPresumidas(anterior.presumidas);
        setMarcacoesRegistro(anterior.marcacoesRegistro);
        setTodasCestasPorSemestre(anterior.cestas);
        localStorage.setItem(CHAVE_CESTAS_POR_SEMESTRE, JSON.stringify(anterior.cestas));
        setTodasExclusoesPorSemestre(anterior.exclusoes);
        localStorage.setItem(CHAVE_EXCLUSOES_POR_SEMESTRE, JSON.stringify(anterior.exclusoes));
        setGradeAtiva(anterior.gradeAtiva);
        setSelecao(anterior.selecao);
        setRitmoSimulador(anterior.ritmoSimulador);
        setExclusoesSimulador(anterior.exclusoesSimulador);
        setModelagemSimulador(anterior.modelagemSimulador);
        setGradeParaSimulador(anterior.gradeParaSimulador);
        if (anterior.gradeParaSimulador) {
          localStorage.setItem(CHAVE_GRADE_SIMULADOR, JSON.stringify(anterior.gradeParaSimulador));
        }
        setCheckinConcluido(anterior.checkinConcluido);
        if (anterior.checkinConcluido) localStorage.setItem(CHAVE_CHECKIN, "true");
        else localStorage.removeItem(CHAVE_CHECKIN);
      },
    });
  }

  /** Troca de curso na Tier 3. As grades são do curso que sai, e o aviso permite voltar. */
  function handleTrocarCurso() {
    const anterior = { cestas: todasCestasPorSemestre, grade: gradeAtiva, selecao, preferencias };
    const qtd = Object.values(anterior.cestas)
      .flatMap((cestas) => Object.values(cestas))
      .reduce((total, turmas) => total + turmas.length, 0);
    handleTrocarUsuario();
    if (qtd === 0) return;
    avisarRemocao(toasts, {
      chave: "trocar-curso",
      titulo: `Grades de ${dadosCurso.rotuloCurto} removidas`,
      descricao: `${qtd} ${qtd === 1 ? "turma estava nelas" : "turmas estavam nelas"}.`,
      desfazer: () => {
        setPreferencias(anterior.preferencias);
        setTodasCestasPorSemestre(anterior.cestas);
        localStorage.setItem(CHAVE_CESTAS_POR_SEMESTRE, JSON.stringify(anterior.cestas));
        setGradeAtiva(anterior.grade);
        setSelecao(anterior.selecao);
        setCheckinConcluido(true);
        localStorage.setItem(CHAVE_CHECKIN, "true");
      },
    });
  }

  // "sistema" segue o SO. O botão do topo sempre oferece o tema oposto ao que
  // está na tela, qualquer que seja a origem dele.
  const temaEscuroAtivo =
    preferencias.tema === "escuro" ||
    (preferencias.tema === "sistema" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  // Ctrl+K (Cmd+K no Mac) abre o menu de comandos de qualquer tela. Vale também
  // com o foco num campo de texto, como nos editores: a combinação não digita nada.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (!atalhoAbreMenu(e)) return;
      e.preventDefault();
      setMenuComandosAberto((aberto) => !aberto);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  /** Tira tudo da grade pela prévia, na hora e com volta, como na aba Minha grade. */
  const limparPrevia = () => {
    const anterior = selecao;
    const exclusoes = cestaExclusoes[gradeAtiva];
    setSelecao([]);
    setCestaExclusoes((prev: any) => ({ ...prev, [gradeAtiva]: { disciplinas: [], professores: [] } }));
    if (anterior.length === 0) return;
    avisarRemocao(toasts, {
      chave: "limpar-grade",
      titulo: `Grade ${gradeAtiva} limpa`,
      descricao: `${anterior.length} ${anterior.length === 1 ? "turma removida" : "turmas removidas"}.`,
      desfazer: () => {
        setSelecao(anterior);
        if (exclusoes) setCestaExclusoes((prev: any) => ({ ...prev, [gradeAtiva]: exclusoes }));
      },
    });
  };
  const removerDaPrevia = (codigo: string) => {
    const anterior = selecao;
    setSelecao((s) => s.filter((item) => item.codDisciplina !== codigo));
    avisarRemocao(toasts, {
      chave: "remover-turma",
      titulo: `${codigo} saiu da grade`,
      desfazer: () => setSelecao(anterior),
    });
  };

  // O guia mostra só o que está no histórico e o que o aluno declarou. As
  // matérias presumidas do planejamento ficam de fora, porque ainda não são registro.
  const perfilDoGuia = useMemo(
    () => perfilComRegistros(perfilComEquivalenciasAutomaticas(perfil, matriz), marcacoesRegistro, matriz),
    [perfil, matriz, marcacoesRegistro],
  );

  function abrirGuia(tipo: TipoGuia, matrizDoGuia: number) {
    setSobreAberta(false);
    setComoUsarAberta(false);
    setGiAberta(false);
    setModalConfigAberto(false);
    setGuiaAberto({ tipo, matriz: matrizDoGuia });
    // Trocar de guia pelo Ctrl+K desfaz a entrada do menu no histórico.
    rolarDepoisDoHistorico(() => window.scrollTo({ top: 0, behavior: "auto" }));
  }

  const dentroDaPlataforma = !!perfil || checkinConcluido;
  const comandos = useMemo<Comando[]>(() => {
    // fecha as telas de material do projeto e o modal de Configurações antes
    // de navegar (o menu abre por cima de tudo), senão a troca de aba acontece
    // atrás deles e parece que nada mudou
    const irPara = (fn: () => void) => () => {
      setGuiaAberto(null);
      setSobreAberta(false);
      setComoUsarAberta(false);
      setGiAberta(false);
      setNaoMapeado(null);
      setModalConfigAberto(false);
      fn();
    };
    const abrirCatalogo = (busca: string) =>
      irPara(() => {
        setBuscaCatalogo(busca);
        setCategoriaCatalogo("todas");
        setAba("situacao");
        setAbaSituacao("catalogo");
      });
    const lista: Comando[] = [];
    if (dentroDaPlataforma) {
      if (perfil) {
        lista.push({
          id: "ir:situacao",
          grupo: "Ir para",
          rotulo: "Minha Situação",
          termos: ["progresso", "painel", "horas"],
          executar: irPara(() => {
            setAba("situacao");
            setAbaSituacao("painel");
          }),
        });
      }
      if (!soOferta) lista.push(
        {
          id: "ir:catalogo",
          grupo: "Ir para",
          rotulo: "Catálogo de matérias",
          termos: ["lista", "disciplinas"],
          executar: abrirCatalogo(""),
        },
        {
          id: "ir:trilhas",
          grupo: "Ir para",
          rotulo: "Árvore e trilhas",
          termos: ["fluxograma", "pré-requisitos"],
          executar: irPara(() => {
            setAba("situacao");
            setAbaSituacao("trilhas");
          }),
        },
      );
      lista.push(
        {
          id: "ir:abertas",
          grupo: "Ir para",
          rotulo: "Matérias abertas",
          termos: ["planejamento", "turmas", "posso cursar"],
          executar: irPara(() => {
            setAba("planejamento");
            setAbaPlanejamento("cursar");
          }),
        },
        {
          id: "ir:grade",
          grupo: "Ir para",
          rotulo: "Minha grade",
          termos: ["horário", "planejamento"],
          executar: irPara(() => {
            setAba("planejamento");
            setAbaPlanejamento("grade");
          }),
        },
      );
      if (perfil) {
        lista.push({
          id: "ir:simulador",
          grupo: "Ir para",
          rotulo: "Simulador de Formatura",
          termos: ["previsão", "formar"],
          executar: irPara(() => setAba("simulador")),
        });
      }
      lista.push(
        soOferta
          ? {
              id: "ir:completar",
              grupo: "Ir para",
              rotulo: "Deixe seu Oásis mais completo",
              termos: ["matriz", "histórico", "enviar curso"],
              executar: irPara(() => setAba("completar")),
            }
          : {
              id: "ir:match",
              grupo: "Ir para",
              rotulo: "Oásis Match",
              termos: ["amigos", "turma junto"],
              executar: irPara(() => setAba("match")),
            },
        {
          id: "acao:config",
          grupo: "Ações",
          rotulo: soOferta
            ? "Configurações e trocar de curso"
            : perfil
              ? "Configurações e histórico"
              : "Configurações e importar histórico",
          termos: ["pdf", "perfil", "savefile"],
          executar: () => setModalConfigAberto(true),
        },
        {
          id: "acao:tema",
          grupo: "Ações",
          rotulo: temaEscuroAtivo ? "Usar tema claro" : "Usar tema escuro",
          termos: ["tema", "modo"],
          executar: () => setPreferencias({ ...preferencias, tema: temaEscuroAtivo ? "claro" : "escuro" }),
        },
        { id: "acao:novidades", grupo: "Ações", rotulo: "Novidades", termos: ["o que mudou"], executar: abrirNovidades },
        ...(soOferta ? [] : [{ id: "acao:tutorial", grupo: "Ações", rotulo: "Tutorial da ficha da matéria", termos: ["passo a passo", "avaliar professor", "avaliações"], executar: abrirTutorial }]),
      );
    }
    lista.push(
      {
        id: "ajuda:como-usar",
        grupo: "Ajuda",
        rotulo: "Como usar o site",
        termos: ["ajuda", "tutorial"],
        executar: () => {
          setGuiaAberto(null);
          setGiAberta(false);
          setSobreAberta(false);
          setComoUsarAberta(true);
        },
      },
      {
        id: "ajuda:sobre",
        grupo: "Ajuda",
        rotulo: "Sobre o projeto",
        termos: ["privacidade", "contato"],
        executar: () => {
          setGuiaAberto(null);
          setGiAberta(false);
          setComoUsarAberta(false);
          setSobreAberta(true);
        },
      },
    );
    if (dentroDaPlataforma) {
      lista.push(...comandosDosGuias(matriz.matriz, abrirGuia));
      for (const d of soOferta ? oferta.disciplinas : matriz.disciplinas) {
        lista.push({
          id: `disc:${d.codigo}`,
          grupo: GRUPO_DISCIPLINAS,
          rotulo: nomeLegivel(d.nome),
          codigo: d.codigo,
          // A ficha (TASK-65) abre por cima da aba atual, sem trocar de tela.
          executar: irPara(() => abrirFicha(d.codigo, "outra")),
        });
      }
    }
    return lista;
    // Os setters do React são estáveis e abrirNovidades só chama um deles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dentroDaPlataforma, perfil, matriz, soOferta, oferta, temaEscuroAtivo, preferencias, abrirFicha]);

  // A barra de abas do celular existe sempre que a pessoa está dentro da
  // plataforma. As telas de material do projeto têm o próprio "Voltar".
  const navMobileVisivel =
    (!!perfil || checkinConcluido) && !sobreAberta && !giAberta && !comoUsarAberta && !guiaAberto && !naoMapeado;

  const barraGradeMobileVisivel =
    (!!perfil || checkinConcluido) &&
    aba === "planejamento" &&
    abaPlanejamento === "cursar" &&
    !sobreAberta &&
    !giAberta &&
    !comoUsarAberta &&
    !guiaAberto &&
    !naoMapeado;

  /** Contexto do reporte geral, montado quando o formulário abre. Só dado público da tela. */
  function contextoDaTela(): ContextoReporte {
    const { origem, selecao } = telaDoReporte({
      guia: guiaAberto && { titulo: TITULO_GUIA[guiaAberto.tipo], matriz: guiaAberto.matriz },
      dentroDaPlataforma,
      comoUsar: comoUsarAberta,
      sobre: sobreAberta,
      gestaoInformacao: giAberta,
      aba,
      secaoSituacao: abaSituacao,
      secaoPlanejamento: abaPlanejamento,
      semestre: formatarSemestre(semestreAtivo),
    });
    return montarContextoReporte({
      origem,
      curso: dentroDaPlataforma ? dadosCurso : null,
      semestre: semestreAtivo,
      selecao,
      versao: __OASIS_VERSAO__,
      agora: new Date(),
    });
  }

  return (
    <ProvedorFicha abrir={abrirFicha}>
    <div className={`mx-auto max-w-6xl px-4 pt-4 sm:pt-6 lg:pb-20 ${navMobileVisivel ? "pb-[calc(9rem+env(safe-area-inset-bottom))]" : "pb-[calc(5rem+env(safe-area-inset-bottom))]"}`}>
      <header className="mb-6 flex items-center justify-between gap-3 border-b border-zinc-200 pb-4 sm:mb-8 sm:pb-6 dark:border-zinc-800">
        <div className="flex min-w-0 items-center gap-3">
          <LogoUTFPR className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold leading-none tracking-tight sm:text-2xl">
              <span className="text-utfpr-600 dark:text-utfpr-500">Oásis</span> UTFPR
            </h1>
            {/* No celular o rótulo curto cabe numa linha só. O longo quebrava
                em duas e empurrava o conteúdo para baixo. */}
            <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
              {/* Antes de entrar não há curso escolhido para anunciar. */}
              {!dentroDaPlataforma ? "Planejamento de grade" : <>
              <span className="sm:hidden">
                {dadosCurso.rotuloCurto} · {soOferta ? matriz.campus : `Matriz ${matriz.matriz}`}
                {perfil && <> · {perfil.periodo}º período</>}
              </span>
              <span className="hidden sm:inline">
                {dadosCurso.rotulo} · Câmpus {matriz.campus}
                {!soOferta && ` · Matriz ${matriz.matriz}`}
              </span>
              </>}
            </p>
          </div>
        </div>

        {/* No celular as ações viram um único botão de menu: eram cinco ícones
            de 32px em duas linhas, abaixo do mínimo de toque. O período do aluno
            subiu para a linha do curso, e o cabeçalho cabe numa linha só. */}
        <div className="flex shrink-0 items-center gap-1 sm:hidden">
          <button
            type="button"
            onClick={() => setMenuComandosAberto(true)}
            aria-label="Buscar tela ou disciplina"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <IconSearch className="h-5 w-5 shrink-0" />
          </button>
          {/* Só depois do check-in, como no bloco do desktop. Antes disso a
              pessoa ainda não entrou na plataforma para o que mudou fazer
              sentido. */}
          {(!!perfil || checkinConcluido) && (
            <button
              type="button"
              onClick={abrirNovidades}
              aria-label={novidadesLidas ? "Novidades" : "Novidades (há algo novo)"}
              title="O que mudou no Oásis"
              className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <IconBell className="h-5 w-5 shrink-0" />
              {!novidadesLidas && <PontoNovidade />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMenuMobileAberto(true)}
            aria-label="Abrir menu"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <IconMenu className="h-5 w-5 shrink-0" />
          </button>
        </div>

        <div className="hidden items-center gap-1 sm:flex">
          {/* Busca com a dica do atalho: quem vê "Ctrl K" uma vez aprende. */}
          <button
            type="button"
            onClick={() => setMenuComandosAberto(true)}
            title="Ir para uma tela ou buscar disciplina (Ctrl+K)"
            className="mr-1 flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 text-sm text-zinc-500 transition-colors hover:border-zinc-300 hover:text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-200"
          >
            <IconSearch className="h-4 w-4" />
            <span className="hidden lg:inline">Buscar</span>
            <kbd className="hidden rounded border border-zinc-200 px-1 font-sans text-[11px] lg:inline dark:border-zinc-700">
              Ctrl K
            </kbd>
          </button>
          {/* Controles do cabeçalho visíveis quando já iniciou a plataforma */}
          {(perfil || checkinConcluido) && (
            <>
              {/* Perfil e configurações juntos: a engrenagem é onde se troca o
                  histórico, então fica ao lado de quem ele descreve. */}
              <button
                type="button"
                onClick={() => setModalConfigAberto(true)}
                title="Configurações"
                className="mr-1 flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-white pl-3 pr-2 text-sm transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
              >
                {perfil ? (
                  <span className="flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
                    {perfil.nome.split(" ")[0]}
                    <span className="font-normal text-zinc-500 dark:text-zinc-400">
                      · {perfil.periodo}º período
                    </span>
                  </span>
                ) : (
                  <span className="font-medium text-zinc-600 dark:text-zinc-300">{soOferta ? "Configurações" : "Modo Livre"}</span>
                )}
                <IconSettings className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              </button>

              {/* Um botão só para o tema. Dois ícones lado a lado pediam uma
                  escolha onde só existe "o outro". */}
              <BotaoIconeComDica
                dica={temaEscuroAtivo ? "Usar tema claro" : "Usar tema escuro"}
                onClick={() =>
                  setPreferencias({ ...preferencias, tema: temaEscuroAtivo ? "claro" : "escuro" })
                }
              >
                {temaEscuroAtivo ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
              </BotaoIconeComDica>

              {/* O modal abre sozinho para todo mundo, e sem o botão não haveria
                  como reabri-lo. */}
              <BotaoIconeComDica dica="Novidades" onClick={abrirNovidades}>
                <span className="relative flex">
                  <IconBell className="h-4 w-4" />
                  {!novidadesLidas && <PontoNovidade />}
                </span>
              </BotaoIconeComDica>

            </>
          )}

          {/* Ajuda e "Sobre" valem para qualquer ambiente. São material do
              projeto, então aparecem também antes do check-in. */}
          <BotaoIconeComDica
            dica="Como usar o site"
            onClick={() => {
              setGuiaAberto(null);
              setGiAberta(false);
              setSobreAberta(false);
              setComoUsarAberta(true);
            }}
          >
            <IconHelp className="h-4 w-4" />
          </BotaoIconeComDica>

          <BotaoIconeComDica
            dica="Sobre o projeto"
            onClick={() => {
              setGuiaAberto(null);
              setGiAberta(false);
              setComoUsarAberta(false);
              setSobreAberta(true);
            }}
          >
            <IconInfo className="h-4 w-4" />
          </BotaoIconeComDica>
        </div>
      </header>

      {/* Antes de qualquer outro aviso e em qualquer tela, inclusive as de
          material do projeto: o beta é o mesmo código do site, e quem chega por
          um link não teria como saber que está numa cópia de teste. */}
      {__OASIS_BETA__ && (
        <AvisoBeta
          contextoDaTela={contextoDaTela}
          gerarSavefile={dentroDaPlataforma ? montarSavefileAtual : null}
          identidade={identidadeReporte}
        />
      )}

      {/* Banner do período escolhido. Fica fora do "Sobre", que é material do
          projeto e não do semestre.

          São três estados, não dois. O semestre de planejamento ainda não tem
          PDF publicado e mostra turmas espelhadas — precisa dizer isso em voz
          alta. O corrente tem oferta oficial e consolidada. Os passados não
          merecem faixa nenhuma: quem escolhe um deles sabe o que está fazendo. */}
      {/* Uma linha só, com o detalhe sob demanda. A versão anterior ocupava
          um quarto da tela do celular antes de qualquer conteúdo. O essencial
          (planejamento, turmas prováveis, vão mudar) continua sempre visível. */}
      {dentroDaPlataforma && descritorSemestre.estado === "planejamento" && !sobreAberta && !comoUsarAberta && !guiaAberto && !naoMapeado && (
        <details className="group mb-5 rounded-xl border border-zinc-200 bg-white text-sm text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
            <IconClipboard className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span className="min-w-0 flex-1">
              <strong className="font-semibold">Planejando {descritorSemestre.rotulo}</strong>
              <span className="text-zinc-600 dark:text-zinc-400">
                {" "}com turmas prováveis. Turmas, horários e docentes ainda vão mudar.
              </span>
            </span>
            <span className="shrink-0 text-xs font-medium text-zinc-600 underline decoration-dotted underline-offset-2 dark:text-zinc-400">
              <span className="group-open:hidden">Entenda</span>
              <span className="hidden group-open:inline">Fechar</span>
            </span>
          </summary>
          <p className="border-t border-zinc-200 px-3.5 py-3 pl-10 text-xs leading-relaxed text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
            A UTFPR ainda não publicou o PDF de <em>Turmas Abertas</em> de{" "}
            {descritorSemestre.rotulo}. Até lá, a lista de matérias e horários é a oferta real de{" "}
            <strong className="font-semibold">
              {descritorSemestre.ofertaEspelhada
                ? formatarSemestre(descritorSemestre.ofertaEspelhada)
                : "um semestre de mesma paridade"}
            </strong>
            , o último semestre de mesma paridade. Serve para ensaiar a matrícula, mas a oferta
            oficial vai trazer outras turmas.
          </p>
          {soOferta && <LegendaPrevisao />}
        </details>
      )}

      {dentroDaPlataforma && descritorSemestre.estado === "corrente" && !sobreAberta && !comoUsarAberta && !guiaAberto && !naoMapeado && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
          <IconClipboard className="mt-0.5 h-4 w-4 shrink-0 text-orange-700 dark:text-orange-400" />
          <p className="leading-relaxed">
            <strong className="font-semibold">Semestre corrente: {descritorSemestre.rotulo}.</strong>{" "}
            A matrícula já passou e estas turmas são a oferta oficial. Para montar a grade do
            próximo semestre, troque o período em <em>Montando grade para</em>.
          </p>
        </div>
      )}

      {/* Como Usar, Sobre e Gestão da Informação são material do projeto, não do
          aluno: abrem em qualquer ambiente, sem exigir histórico nem sessão. */}
      {guiaAberto ? (
        <div className="space-y-5">
          <Botao variante="sutil" onClick={() => setGuiaAberto(null)} classe="min-h-11">
            <Chevron aberto={false} classe="rotate-90" />
            <span>Voltar</span>
          </Botao>
          <GuiaSobDemanda tipo={guiaAberto.tipo} matriz={guiaAberto.matriz} perfil={perfilDoGuia} />
        </div>
      ) : comoUsarAberta ? (
        <div className="space-y-5">
          <Botao variante="sutil" onClick={() => setComoUsarAberta(false)}>
            <Chevron aberto={false} classe="rotate-90" />
            <span>Voltar</span>
          </Botao>
          <TelaComoUsar onVerTutorial={abrirTutorial} />
        </div>
      ) : sobreAberta ? (
        <div className="space-y-5">
          <Botao variante="sutil" onClick={() => setSobreAberta(false)}>
            <Chevron aberto={false} classe="rotate-90" />
            <span>Voltar</span>
          </Botao>
          <TelaSobre
            onAbrirGestaoInformacao={() => {
              setSobreAberta(false);
              setGiAberta(true);
            }}
          />
        </div>
      ) : giAberta ? (
        <div className="space-y-5">
          <Botao variante="sutil" onClick={() => setGiAberta(false)}>
            <Chevron aberto={false} classe="rotate-90" />
            <span>Voltar ao início</span>
          </Botao>
          <TelaGestaoInformacao />
        </div>
      ) : naoMapeado ? (
        <Suspense fallback={<CarregadorPontos classe="text-zinc-400" rotulo="Carregando a página" />}>
          <TelaCursoNaoMapeado
            caso={naoMapeado.caso}
            historico={naoMapeado.arquivo}
            onSoGrade={entrarSoComGrade}
            onVoltar={() => setNaoMapeado(null)}
          />
        </Suspense>
      ) : !perfil && !checkinConcluido ? (
        /* Se não tem perfil nem fez checkin (ou trocou de usuário), mostra Checkin */
        <TelaCheckin
          onProcessarArquivo={processarArquivo}
          onAnalisarSavefile={analisarSavefile}
          onConfirmarSavefile={confirmarSavefile}
          onContinuarSemRegistro={handleContinuarSemRegistro}
          onAbrirGestaoInformacao={() => setGiAberta(true)}
          carregando={carregando}
          erro={erro}
        />
      ) : (
        // Empilha no celular e vira duas colunas no desktop. `SidebarNavegacao`
        // devolve DOIS elementos: o aside do desktop e a barra de abas do
        // mobile. Numa linha flex, essa barra virava uma coluna ao lado do
        // conteúdo e espremia a coluna principal a zero pixel — a página
        // inteira passava a rolar de lado no celular.
        <div className="flex flex-col items-stretch gap-6 lg:flex-row lg:items-start">
          {/* Menu Lateral (Sidebar Desktop / Mobile Drawer) */}
          <SidebarNavegacao
            abaAtiva={aba}
            onSelecionarAba={(novaAba) =>
              comTransicao(() => {
                if (novaAba === "situacao" && !perfil) setAbaSituacao("catalogo");
                setAba(novaAba);
              })
            }
            temPerfil={!!perfil}
            qtdTurmasSelecao={selecao.length}
            soOferta={soOferta}
          />

          {/* coluna principal */}
          <div className="min-w-0 flex-1 w-full">
            {perfil && perfil.avisos.length > 0 && (
              <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-white p-3.5 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <span className="font-semibold">Observações na leitura do documento:</span>{" "}
                  {perfil.avisos.join("; ")}
                </div>
              </div>
            )}

            {/* As turmas do curso ainda estão chegando (chunk sob demanda). Sem
                elas o Planejamento mostraria um curso sem nenhuma matéria. */}
            {!ofertasDoCursoProntas ? (
              <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                {falhaOfertas ? (
                  <>
                    <p>Não deu para baixar as turmas de {dadosCurso.rotuloCurto}. Confira a conexão.</p>
                    <Botao variante="neutro" onClick={() => setTentativaOfertas((n) => n + 1)}>
                      Tentar de novo
                    </Botao>
                  </>
                ) : (
                  <>
                    <CarregadorPontos classe="text-zinc-400" rotulo="Carregando turmas" />
                    <p>Carregando as turmas de {dadosCurso.rotuloCurto}</p>
                  </>
                )}
              </div>
            ) : (
            <>
            {aba === "situacao" && (
              <div className="space-y-6">
                {/* Sub-navegação em Minha Situação: Resumo, Catálogo e Trilhas */}
                <AbasSegmentadas
                  rotulo="Seções de Minha Situação"
                  valor={abaSituacao}
                  onMudar={(v) => comTransicao(() => setAbaSituacao(v))}
                  opcoes={[
                    { id: "painel", rotulo: "Painel geral" },
                    { id: "catalogo", rotulo: "Catálogo" },
                    { id: "trilhas", rotulo: "Árvore e trilhas" },
                  ]}
                />

                {/* Antes do painel, e não depois: o que ele mostra já leva a
                    presunção em conta, e quem não souber disso lê os números
                    achando que são só o histórico. */}
                {abaSituacao === "painel" && perfil && (
                  <PainelAprovacaoPresumida
                    perfil={perfil}
                    matriz={matriz}
                    presumidas={presumidasEfetivas}
                    onMudar={setPresumidas}
                    cargasDoCampus={cargasDoCampus}
                  />
                )}

                {abaSituacao === "painel" && perfil && (
                  <MenuAvaliacaoSemestre
                    perfil={perfil}
                    curso={dadosCurso}
                    aberto={menuAvaliacaoAberto}
                    onAlternar={() => setMenuAvaliacaoAberto((v) => !v)}
                  />
                )}

                {abaSituacao === "painel" && perfil && (
                  <PainelRegistrosPendentes
                    perfil={perfil}
                    matriz={matriz}
                    marcacoes={marcacoesRegistro}
                    onMudar={setMarcacoesRegistro}
                    onAbrirGuia={abrirGuia}
                  />
                )}

                {abaSituacao === "painel" && (
                  <TelaSituacao
                    perfil={perfilEfetivo}
                    perfilDoGuia={perfilDoGuia}
                    matriz={matriz}
                    onAbrirConfiguracoes={() => setModalConfigAberto(true)}
                    onAbrirGuia={abrirGuia}
                    onAbrirCatalogo={(cat) => {
                      setCategoriaCatalogo(cat);
                      setAbaSituacao("catalogo");
                    }}
                  />
                )}

                {abaSituacao === "catalogo" && (
                  <TelaCatalogo
                    key={buscaCatalogo}
                    buscaInicial={buscaCatalogo}
                    perfil={perfilEfetivo}
                    matriz={matriz}
                    oferta={oferta}
                    categoriaInicial={categoriaCatalogo}
                    onVoltar={() => setAbaSituacao("painel")}
                  />
                )}

                {abaSituacao === "trilhas" && (
                  <TelaFluxograma
                    matriz={matriz}
                    perfil={perfilEfetivo}
                    ofertas={semestresDisponiveis.map((sem) => todasOfertas[sem]).filter(Boolean)}
                  />
                )}
              </div>
            )}

            {aba === "planejamento" && (
              <div className="space-y-6">
                {/* Contexto de matrícula: o período escolhido vale para as turmas
                    listadas e para a grade em montagem, e só para isso. A cor do
                    seletor diz o estado do semestre (verde vai começar, laranja
                    está acontecendo, cinza já passou). */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <label
                    htmlFor="seletor-semestre"
                    className="text-sm font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Montando grade para
                  </label>
                  <span
                    className={`relative inline-flex items-center rounded-lg border transition-colors ${CAPSULA_SEMESTRE[descritorSemestre.estado]}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full ${PONTO_SEMESTRE[descritorSemestre.estado]}`}
                    />
                    <select
                      id="seletor-semestre"
                      value={semestreAtivo}
                      onChange={(e) => mudarSemestre(e.target.value)}
                      title="Período letivo usado para listar turmas e montar a grade"
                      className="min-h-9 cursor-pointer appearance-none bg-transparent py-1 pl-6 pr-8 text-sm font-semibold text-current focus:outline-none max-sm:min-h-11"
                    >
                      {semestresDisponiveis.map((sem) => {
                        const d = descritorDoSemestre(sem, semestresReais);
                        return (
                          <option
                            key={sem}
                            value={sem}
                            className={`bg-white dark:bg-zinc-900 ${OPCAO_SEMESTRE[d.estado]}`}
                          >
                            {d.rotulo} ({d.rotuloEstado})
                          </option>
                        );
                      })}
                    </select>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 12 12"
                      className="pointer-events-none absolute right-2.5 h-3 w-3 opacity-70"
                    >
                      <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                  </span>
                  {!soOferta && (
                    <p className="w-full text-xs text-zinc-500 sm:w-auto dark:text-zinc-400">
                      Vale para as turmas e a grade. Histórico e coeficiente seguem no período atual.
                    </p>
                  )}
                </div>

                {/* As duas metades do Planejamento. A contagem fica ao lado do
                    rótulo, em cinza: é informação, não chamada para ação. */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                <AbasSegmentadas
                  rotulo="Seções do Planejamento"
                  valor={abaPlanejamento}
                  onMudar={(v) => comTransicao(() => setAbaPlanejamento(v))}
                  opcoes={[
                    {
                      id: "cursar",
                      rotulo: "Matérias abertas",
                      // Na Tier 3 o número é o de matérias, o mesmo que a lista mostra logo abaixo.
                      contagem: soOferta
                        ? ofertaDaFonte.disciplinas.length
                        : ofertaDaFonte.disciplinas.reduce((acc, d) => acc + d.turmas.length, 0),
                    },
                    { id: "grade", rotulo: "Minha grade", contagem: selecao.length },
                  ]}
                />
                {!soOferta && (
                  <Botao variante="sutil" onClick={() => setModalOutroCurso(true)} classe="max-sm:min-h-11">
                    <IconPlus className="h-4 w-4" />
                    Turma de outro curso
                  </Botao>
                )}
                </div>

                {abaPlanejamento === "cursar" ? (
                  soOferta ? (
                    <TelaTurmasDoCurso
                      key={`${dadosCurso.id}/${semestreAtivo}`}
                      oferta={oferta}
                      previsoes={previsoes}
                      ofertas={todasOfertas}
                      selecao={selecao}
                      setSelecao={setSelecao}
                      onPreview={setPreview}
                      onAbrirMobilePreview={(p) => {
                        setPreview(p);
                        setMobileGradeDrawerAberto(true);
                      }}
                      filtrarConflitos={!!preferencias.filtrarConflitos}
                      onMudarFiltrarConflitos={(v) => setPreferencias({ ...preferencias, filtrarConflitos: v })}
                    />
                  ) : (preferencias.layout ?? layout) === "gnh" ? (
                    <TelaLayoutGNH
                      perfil={perfilEfetivo}
                      matriz={matriz}
                      oferta={oferta}
                      selecao={selecao}
                      setSelecao={setSelecao}
                      onPreview={setPreview}
                      onAbrirMobilePreview={(p) => {
                        setPreview(p);
                        setMobileGradeDrawerAberto(true);
                      }}
                      filtrarConflitos={preferencias.filtrarConflitos}
                      onAbrirGradeMagica={() => setModalGradeMagica(true)}
                    />
                  ) : (
                    <TelaPossoCursar
                      perfil={perfilEfetivo}
                      matriz={matriz}
                      oferta={oferta}
                      selecao={selecao}
                      setSelecao={setSelecao}
                      onPreview={setPreview}
                      onAbrirMobilePreview={(p) => {
                        setPreview(p);
                        setMobileGradeDrawerAberto(true);
                      }}
                      filtrarConflitos={preferencias.filtrarConflitos}
                      onAbrirGradeMagica={() => setModalGradeMagica(true)}
                    />
                  )
                ) : (
                  <TelaGrade
                    oferta={oferta}
                    selecao={selecao}
                    setSelecao={setSelecao}
                    cestaGrades={cestaGrades}
                    gradeAtiva={gradeAtiva}
                    onMudarGradeAtiva={handleMudarGradeAtiva}
                    onNovaGrade={handleNovaGrade}
                    onRemoverGrade={handleRemoverGrade}
                    perfil={perfilEfetivo}
                    matriz={soOferta ? undefined : matriz}
                    soOferta={soOferta}
                    onAbrirGradeMagica={() => setModalGradeMagica(true)}
                    exclusoesSugestao={exclusoesAtivas}
                    onLimparExclusoes={() => {
                      setCestaExclusoes((prev: any) => {
                        const n = { ...prev, [gradeAtiva]: { disciplinas: [], professores: [] } };
                        return n;
                      });
                    }}
                    todasCestasPorSemestre={todasCestasPorSemestre}
                    semestreAtivo={semestreAtivo}
                    semestresConhecidos={semestresReais}
                    todasOfertas={todasOfertas}
                    onEnviarParaSimulador={
                      SIMULADOR_LIBERADO && perfil
                        ? () => handleEnviarGradeParaSimulador(semestreAtivo, gradeAtiva)
                        : undefined
                    }
                    gradeNoSimulador={
                      gradeParaSimulador?.semestre === semestreAtivo &&
                      gradeParaSimulador?.grade === gradeAtiva
                    }
                  />
                )}
              </div>
            )}

            {aba === "completar" && (
              <Suspense fallback={<CarregadorPontos classe="text-zinc-400" rotulo="Carregando a página" />}>
                <TelaCompletar key={dadosCurso.id} cursoId={dadosCurso.id} />
              </Suspense>
            )}

            {aba === "simulador" && SIMULADOR_LIBERADO && perfil && (
              <Suspense
                fallback={
                  <div className="flex items-center justify-center gap-3 rounded-xl border border-zinc-200 bg-white p-8 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                    <CarregadorPontos classe="text-utfpr-600 dark:text-utfpr-500" />
                    Carregando o Simulador de Formatura
                  </div>
                }
              >
              <TelaSimuladorFormatura
                perfil={perfilEfetivo}
                perfilReal={perfil}
                presumidas={presumidasEfetivas}
                onMudarPresumidas={setPresumidas}
                marcacoesRegistro={marcacoesRegistro}
                onMudarMarcacoesRegistro={setMarcacoesRegistro}
                onAbrirGuia={abrirGuia}
                cargasDoCampus={cargasDoCampus}
                matriz={matriz}
                ofertas={semestresDisponiveis.map((sem) => todasOfertas[sem]).filter(Boolean)}
                semestreAtivo={semestreAtivo}
                todasCestasPorSemestre={todasCestasPorSemestre}
                onImportarGrade={handleImportarGradeDoSimulador}
                gradeDoPlanejamento={gradeDoPlanejamentoParaSimulador}
                onUsarGradeDoPlanejamento={handleEnviarGradeParaSimulador}
                onDescartarGradeDoPlanejamento={handleDescartarGradeDoSimulador}
                ritmo={ritmoSimulador}
                onMudarRitmo={setRitmoSimulador}
                exclusoes={exclusoesSimulador}
                onMudarExclusoes={setExclusoesSimulador}
                modelagem={modelagemSimulador}
                onMudarModelagem={setModelagemSimulador}
              />
              </Suspense>
            )}

            {/* Perfil cru: o match compara históricos reais entre pessoas, e
                uma suposição minha não pode entrar na conta de outra. */}
            {aba === "match" && (
              <TelaAmigosMatch
                perfil={perfil}
                selecao={selecao}
                oferta={oferta}
                matriz={matriz}
                onAdicionarOuTrocarTurma={(codDisciplina, codTurma) => {
                  setSelecao((prev) => {
                    const semEssa = prev.filter((i) => i.codDisciplina !== codDisciplina);
                    return [...semEssa, { codDisciplina, codTurma }];
                  });
                }}
              />
            )}
            </>
            )}
          </div>

          {/* sidebar de feedback contínuo: visível na aba de Planejamento/Posso Cursar */}
          {aba === "planejamento" && abaPlanejamento === "cursar" && ofertasDoCursoProntas && (
            <aside className="sticky top-4 self-start hidden w-60 shrink-0 lg:block">
              <MiniGrade
                oferta={oferta}
                semestreAtivo={semestreAtivo}
                selecao={selecao}
                preview={preview}
                perfil={perfilEfetivo}
                matriz={matriz}
                onLimpar={limparPrevia}
                cestaGrades={cestaGrades}
                gradeAtiva={gradeAtiva}
                onMudarGradeAtiva={handleMudarGradeAtiva}
                onNovaGrade={handleNovaGrade}
                onRemoverGrade={handleRemoverGrade}
                onRemoverTurma={removerDaPrevia}
                exclusoesSugestao={exclusoesAtivas}
                onLimparExclusoes={() => {
                  setCestaExclusoes((prev: any) => {
                    const n = { ...prev, [gradeAtiva]: { disciplinas: [], professores: [] } };
                    return n;
                  });
                }}
              />
            </aside>
          )}
        </div>
      )}

      {!soOferta && modalOutroCurso && (
        <Suspense fallback={null}>
          <InclusaoOutroCurso
            aberto={modalOutroCurso}
            onFechar={() => setModalOutroCurso(false)}
            semestre={semestreAtivo}
            oferta={oferta}
            matriz={matriz}
            selecao={selecao}
            setSelecao={setSelecao}
          />
        </Suspense>
      )}

      {/* Modal Sugestão de Grade unificado para todo o Planejamento */}
      {!soOferta && <ModalGradeMagica
        aberto={modalGradeMagica}
        onFechar={() => setModalGradeMagica(false)}
        perfil={perfilEfetivo}
        matriz={matriz}
        oferta={oferta}
        selecaoAtual={selecao}
        onGerarGrade={(s, meta) => {
          setSelecao(s);
          if (meta) {
            setCestaExclusoes((prev: any) => {
              const n = { ...prev, [gradeAtiva]: meta };
              return n;
            });
          }
          setModalGradeMagica(false);
          setAbaPlanejamento("grade");
        }}
      />}

      <MenuComandos
        aberto={menuComandosAberto}
        onFechar={() => setMenuComandosAberto(false)}
        comandos={comandos}
      />

      <ModalNovidades
        aberto={modalNovidadesAberto}
        onFechar={fecharNovidades}
        onVerTutorial={() => {
          fecharNovidades();
          abrirTutorial();
        }}
      />

      {tutorialAberto && (
        <Suspense fallback={null}>
          <TutorialFicha
            comAvaliacao={avaliacaoAberta(dadosCurso.matriz.matriz)}
            onFechar={fecharTutorial}
            onAvaliarSemestre={rotuloAvaliacao ? avaliarSemestreDoTutorial : undefined}
            rotuloSemestre={rotuloAvaliacao ?? undefined}
          />
        </Suspense>
      )}

      {/* Modal de Configurações Centralizadas (TASK-01) */}
      <TelaConfiguracoes
        aberto={modalConfigAberto}
        onFechar={() => setModalConfigAberto(false)}
        preferencias={preferencias}
        onSalvarPreferencias={setPreferencias}
        perfil={perfil}
        onAtualizarPDF={processarArquivo}
        onAnalisarPDF={analisarPDFParaPreview}
        onConfirmarPDF={confirmarNovoPerfil}
        onExportarSavefile={exportarSavefile}
        onAnalisarSavefile={analisarSavefile}
        onConfirmarSavefile={confirmarSavefile}
        onTrocarUsuario={
          soOferta
            ? handleTrocarCurso
            : () => {
                handleTrocarUsuario();
                analytics.esquecer();
              }
        }
        cursoSoOferta={soOferta ? dadosCurso.rotulo : undefined}
        onLimparDados={handleLimparDados}
        carregandoPDF={carregando}
      />

      {/* Barra flutuante inferior para mobile e Bottom Sheet (Gaveta).
          Sobre e Gestão da Informação substituem o conteúdo principal: a barra
          de grade não pode ficar flutuando por cima delas. */}
      {barraGradeMobileVisivel && (
        <>
          <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 lg:hidden">
            <div className="flex items-center justify-between rounded-2xl border border-zinc-200/80 bg-zinc-900 p-3.5 px-5 shadow-2xl dark:border-zinc-700 dark:bg-zinc-950 text-white">
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold">Grade {gradeAtiva}</span>
                  <span className="rounded-full bg-utfpr-500/20 px-2 py-0.5 font-mono text-xs font-bold text-utfpr-400">
                    {selecao.length} {selecao.length === 1 ? "turma" : "turmas"}
                  </span>
                </div>
                {preview ? (
                  <span className="truncate text-xs font-semibold text-amber-400">
                    {<IconEye className="inline h-4 w-4 shrink-0 align-[-0.2em]" />} Espiando {preview.turma.codigo} ({preview.disciplina.codigo})
                  </span>
                ) : (
                  <span className="truncate text-xs text-zinc-300">
                    Toque para inspecionar grade
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileGradeDrawerAberto(true)}
                className="ml-3 min-h-11 shrink-0 cursor-pointer rounded-xl bg-utfpr-500 px-4 py-2 font-display text-xs font-bold text-zinc-950 transition-colors hover:bg-utfpr-400"
              >
                {preview ? "Ver Preview" : "Abrir Grade"}
              </button>
            </div>
          </div>

          {mobileGradeDrawerAberto && (
            <div role="dialog" aria-modal="true" aria-label="Mini-grade" className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
              <div
                className="fixed inset-0 bg-black/60 transition-opacity"
                onClick={() => {
                  setMobileGradeDrawerAberto(false);
                  if (preview) setPreview(null);
                }}
              />
              <div className="relative z-10 flex max-h-[85dvh] flex-col overflow-y-auto rounded-t-3xl border-t border-zinc-200/80 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between border-b border-zinc-200/80 pb-4 mb-4 dark:border-zinc-800">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                      Mini-Grade no Celular
                    </h3>
                    {preview && (
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-500">
                        Espiando
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Fechar mini-grade"
                    onClick={() => {
                      setMobileGradeDrawerAberto(false);
                      if (preview) setPreview(null);
                    }}
                    className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-800 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-white"
                  >
                    <IconX className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto pb-6">
                  <MiniGrade
                    oferta={oferta}
                    semestreAtivo={semestreAtivo}
                    selecao={selecao}
                    preview={preview}
                    perfil={perfilEfetivo}
                    matriz={matriz}
                    onLimpar={limparPrevia}
                    cestaGrades={cestaGrades}
                    gradeAtiva={gradeAtiva}
                    onMudarGradeAtiva={handleMudarGradeAtiva}
                    onNovaGrade={handleNovaGrade}
                    onRemoverGrade={handleRemoverGrade}
                    onRemoverTurma={removerDaPrevia}
                    exclusoesSugestao={exclusoesAtivas}
                    onLimparExclusoes={() => {
                      setCestaExclusoes((prev: any) => {
                        const n = { ...prev, [gradeAtiva]: { disciplinas: [], professores: [] } };
                        return n;
                      });
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <footer className="mt-20 border-t border-zinc-200/80 pt-6 pb-24 text-center text-xs text-zinc-400 dark:border-zinc-800/80 dark:text-zinc-500">
        Projeto acadêmico independente, feito por e para estudantes da UTFPR. Não é um site oficial, então confira seus dados no Portal do Aluno.
        <div className="mt-1">
          <a href={linkDeEnvio()} className="inline-flex min-h-11 items-center px-2 text-zinc-600 underline underline-offset-2 dark:text-zinc-300">
            Enviar um curso
          </a>
          <LinkPrivacidade classe="inline-flex min-h-11 items-center px-2 text-zinc-600 dark:text-zinc-300" />
        </div>
      </footer>

      {/* contato sempre à mão, em qualquer tela da plataforma */}
      <PilulaFaleConosco
        barraGradeMobileAtiva={barraGradeMobileVisivel}
        navMobileAtiva={navMobileVisivel}
        contextoDaTela={contextoDaTela}
        gerarSavefile={dentroDaPlataforma ? montarSavefileAtual : null}
        identidade={identidadeReporte}
      />

      <PainelMenuMobile
        aberto={menuMobileAberto}
        onFechar={() => setMenuMobileAberto(false)}
        soOferta={soOferta}
        temaAtivo={preferencias.tema}
        onMudarTema={(t) => setPreferencias({ ...preferencias, tema: t })}
        mostrarConfiguracoes={!!perfil || checkinConcluido}
        onAbrirConfiguracoes={() => setModalConfigAberto(true)}
        onAbrirComoUsar={() => {
          setGuiaAberto(null);
          setGiAberta(false);
          setSobreAberta(false);
          setComoUsarAberta(true);
        }}
        onAbrirSobre={() => {
          setGuiaAberto(null);
          setGiAberta(false);
          setComoUsarAberta(false);
          setSobreAberta(true);
        }}
      />

      {fichaAberta && (
        <FichaSobDemanda
          carregar={carregarFicha}
          codigo={fichaAberta.codigo}
          origem={fichaAberta.origem}
          curso={dadosCurso}
          semestre={semestreAtivo}
          gerarSavefile={montarSavefileAtual}
          identidade={identidadeReporte}
          cursadas={cursadasDaFicha}
          retornoLogin={fichaAberta.retornoLogin ?? null}
          abrirNaAvaliacao={fichaAberta.avaliar === true}
          onFechar={fecharFicha}
        />
      )}

      {leituraSemTexto.dialogo}

      <AvisoMedicao acimaDaBarraMobile={barraGradeMobileVisivel} acimaDaNavMobile={navMobileVisivel} />

      {/* A pilha de avisos fecha a árvore: fica acima de tudo e sobe quando a
          barra de grade flutuante do mobile está na tela. */}
      <PilhaToasts acimaDaBarraMobile={barraGradeMobileVisivel} acimaDaNavMobile={navMobileVisivel} />
    </div>
    </ProvedorFicha>
  );
}

/**
 * O provedor de avisos envolve a aplicação inteira, e não só o Planejamento:
 * choque de turma nasce no Planejamento, mas os avisos da projeção nascem no
 * Simulador, e ambos publicam na mesma pilha.
 */
export function App(props: { retornoLogin?: RetornoLogin | null }) {
  return (
    <ProvedorToasts>
      <Aplicacao retornoLogin={props.retornoLogin ?? null} />
    </ProvedorToasts>
  );
}
