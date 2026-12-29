import type { CargasDoCampus } from "../../domain/cargasDoCampus";
import { useEffect, useMemo, useState } from "react";
import type { Matriz, OfertaSemestre, PerfilAluno, SelecaoTurma, Turma } from "../../domain/tipos";
import {
  alternativasPara,
  formatarSemestre,
  formatarSemestreExtenso,
  gradeFixadaDaSelecao,
  proximoSemestre,
  rotuloSazonalidade,
  simularFormatura,
  type DisciplinaPlanejada,
  type IdCategoria,
  type PendenciaForaDaGrade,
  type Requisito,
  type TipoExclusao,
} from "../../domain/motor/simuladorFormatura";
import {
  ControlesAvancados,
  fixarNoSemestre,
  vetarNoSemestre,
  listarTrilhasDisponiveis,
  MODELAGEM_VAZIA,
  SeletorTrilhasAlvo,
  totalModelagem,
  type ValorModelagem,
} from "./ControlesSimulador";
import {
  categoriaSimples,
  descricaoDoCurso,
  ehGrupoOpcao,
  ehTrilha,
  TETO_CH_SEMESTRE,
} from "../../domain/cursos";
import { progressoGlobalDoCurso } from "../../domain/motor/situacao";
import { buscarOfertaParaPlanejamento } from "../../domain/motor/elegiveis";
import { criarMapaIdentidade } from "../../domain/motor/identidade";
import { calcularPesoPrioridadeTurma } from "../../domain/motor/grade-magica";
import { haveriaConflito, itensDaSelecao } from "../../domain/motor/grade";
import {
  chaveSemestre,
  estadoDoSemestre,
  ofertaReferenciaDoSemestre,
  SEMESTRE_CORRENTE,
  SEMESTRE_PLANEJAMENTO,
} from "../../domain/semestres";
import { useToasts } from "../toasts/contexto";
import { PainelAprovacaoPresumida } from "./PainelAprovacaoPresumida";
import { PainelRegistrosPendentes, SeloAguardandoRegistro } from "./PainelRegistrosPendentes";
import type { AbrirGuia } from "./LinkGuia";
import { declaradoNoPerfil, type MarcacoesRegistro } from "../../domain/motor/componentesRegistro";
import { avisarProjecao, avisarRemocao } from "../toasts/avisos";
import { Barra, Botao, Card, Chevron } from "../componentes";
import {
  IconBan,
  IconCheck,
  IconDownload,
  IconGraduationCap,
  IconPlus,
  IconWarning,
  IconInfo,
  IconX,
  IconCalendar,
  IconGrade,
} from "../icons";
import { ModalExplicacaoCalculos } from "../componentes/ModalExplicacaoCalculos";
import { vocabularioDeDocentes } from "../../domain/reviews/professores";
import {
  ModalGradeProjetada,
  professoresDaTurma,
  type ItemGradeProjetada,
} from "./ModalGradeProjetada";
import {
  EXCLUSOES_VAZIAS,
  SeletorExclusoes,
  totalExclusoes,
  type ValorExclusoes,
} from "./SeletorExclusoes";
import { nomeLegivel } from "../textos";
import { useAbrirFicha } from "../feedback/abrirFicha";

/** Códigos que o motor inventa para ocupar lugar. Não existem na matriz nem na oferta. */
function ehCodigoDoMotor(codigo: string): boolean {
  return codigo === "ELETIVA" || codigo === "EXTENSAO" || codigo.startsWith("PLACEHOLDER_");
}

function converterParaSelecao(
  disciplinasPlanejadas: DisciplinaPlanejada[],
  oferta: OfertaSemestre,
  matriz: Matriz,
): SelecaoTurma[] {
  const selecao: SelecaoTurma[] = [];
  const usarPrioridadeBsi = matriz.matriz === 981;
  const mapa = criarMapaIdentidade(matriz);
  const ofertadas = new Map(oferta.disciplinas.map((x) => [x.codigo, x]));

  for (const d of disciplinasPlanejadas) {
    if (ehCodigoDoMotor(d.codigo)) {
      continue;
    }

    // O motor já reservou uma turma para esta disciplina na oferta do semestre,
    // conferindo choque contra as demais que ele mesmo escolheu. Repetir a
    // escolha dele é o que impede a grade importada de nascer em conflito.
    if (d.codigoOferta && d.turma) {
      const existe = oferta.disciplinas
        .find((x) => x.codigo === d.codigoOferta)
        ?.turmas.some((t) => t.codigo === d.turma);
      if (existe) {
        selecao.push({ codDisciplina: d.codigoOferta, codTurma: d.turma });
        continue;
      }
    }

    const dMatriz = matriz.disciplinas.find((x) => x.codigo === d.codigo);
    const dOf = dMatriz ? buscarOfertaParaPlanejamento(dMatriz, ofertadas, mapa) : ofertadas.get(d.codigo);
    if (!dOf || !dOf.turmas.length) continue;

    const itensAtuais = itensDaSelecao(oferta, selecao);
    const turmasOrdenadas = [...dOf.turmas]
      .map((t) => ({
        turma: t,
        peso: calcularPesoPrioridadeTurma(t, usarPrioridadeBsi),
      }))
      .sort((a, b) => b.peso - a.peso);

    const jaNaSelecao = (t: Turma) =>
      selecao.some((s) => s.codDisciplina === dOf.codigo && s.codTurma === t.codigo);

    let escolhida: Turma | null = null;
    for (const item of turmasOrdenadas) {
      if (!jaNaSelecao(item.turma) && !haveriaConflito(itensAtuais, dOf, item.turma)) {
        escolhida = item.turma;
        break;
      }
    }

    // Sem turma livre, a disciplina fica fora da importação. Antes o fallback
    // pegava a primeira turma de qualquer jeito, e era daí que saía a grade
    // importada já em choque.
    if (escolhida) {
      selecao.push({
        codDisciplina: dOf.codigo,
        codTurma: escolhida.codigo,
      });
    }
  }

  return selecao;
}

export function listarGradesDoPlanejamento(
  todasCestas: Record<string, Record<string, SelecaoTurma[]>> | undefined,
  semestre = SEMESTRE_PLANEJAMENTO,
): { semestre: string; grade: string; quantidade: number }[] {
  const grades = todasCestas?.[semestre] ?? {};
  return Object.entries(grades)
    .filter(([, selecao]) => selecao.length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([grade, selecao]) => ({ semestre, grade, quantidade: selecao.length }));
}

const CORES_CATEGORIA: Record<IdCategoria, { chip: string; ponto: string }> = {
  obrigatorias: {
    chip: "bg-utfpr-500/15 text-amber-900 border-utfpr-500/40 dark:text-utfpr-300",
    ponto: "bg-utfpr-500",
  },
  segundoEstrato: {
    chip: "bg-emerald-500/10 text-emerald-800 border-emerald-500/30 dark:text-emerald-300",
    ponto: "bg-emerald-500",
  },
  humanidades: {
    chip: "bg-violet-500/10 text-violet-800 border-violet-500/30 dark:text-violet-300",
    ponto: "bg-violet-500",
  },
  expressaoGrafica: {
    chip: "bg-rose-500/10 text-rose-800 border-rose-500/30 dark:text-rose-300",
    ponto: "bg-rose-500",
  },
  opcoes: {
    chip: "bg-cyan-500/10 text-cyan-800 border-cyan-500/30 dark:text-cyan-300",
    ponto: "bg-cyan-500",
  },
  trilhas: {
    chip: "bg-indigo-500/10 text-indigo-800 border-indigo-500/30 dark:text-indigo-300",
    ponto: "bg-indigo-500",
  },
  eletivas: {
    chip: "bg-sky-500/10 text-sky-800 border-sky-500/30 dark:text-sky-300",
    ponto: "bg-sky-500",
  },
  extensao: {
    chip: "bg-teal-500/10 text-teal-800 border-teal-500/30 dark:text-teal-300",
    ponto: "bg-teal-500",
  },
};

const ROTULO_CURTO: Record<IdCategoria, string> = {
  obrigatorias: "Obrigatória",
  segundoEstrato: "2º estrato",
  humanidades: "Humanidades",
  expressaoGrafica: "Exp. gráfica",
  opcoes: "Opção",
  trilhas: "Trilha",
  eletivas: "Eletiva",
  extensao: "Extensão",
};

/** O tipo cru do pedido não serve de rótulo: "disciplina-fixada" não é português. */
const ROTULO_PEDIDO: Record<TipoExclusao, string> = {
  disciplina: "não cursar",
  professor: "evitar docente",
  trilha: "evitar trilha",
  "trilha-alvo": "trilha escolhida",
  "disciplina-fixada": "quero cursar",
  "semestre-fixado": "semestre escolhido",
};

/**
 * Uma pendência fora da grade (TASK-22). Diz a situação em palavras e, quando o
 * aluno declarou a conclusão (TASK-64), mostra o selo próprio em vez do
 * "concluído" do Portal.
 */
function LinhaPendencia(props: { pendencia: PendenciaForaDaGrade; perfil: PerfilAluno | null }) {
  const p = props.pendencia;
  const declarado =
    p.tipo === "estagio"
      ? p.codigo !== null && declaradoNoPerfil(p.codigo, props.perfil)
      : (props.perfil?.extensao?.chDeclarada ?? 0) > 0;
  const declaradas = props.perfil?.extensao?.chDeclarada ?? 0;

  let situacao: string;
  if (p.tipo === "estagio") {
    situacao =
      p.situacao === "cumprida"
        ? "concluído"
        : p.situacao === "na-projecao"
          ? `em ${formatarSemestre(p.semestre!)}, a vaga é você que procura`
          : "ainda sem semestre na projeção";
  } else {
    situacao =
      p.situacao === "cumprida"
        ? "concluída"
        : p.situacao === "na-projecao"
          ? "as disciplinas da projeção cobrem o que falta"
          : `faltam ${p.faltante}h além do que as disciplinas creditam`;
  }

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 text-sm">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-zinc-900 dark:text-zinc-100">{nomeLegivel(p.rotulo)}</span>
        <span className="block text-xs text-zinc-500 dark:text-zinc-400">
          {p.tipo === "extensao"
            ? declaradas > 0
              ? `${p.cumprido - declaradas}h registradas no histórico e ${declaradas}h declaradas por você, de ${p.exigido}h`
              : `${p.cumprido}h de ${p.exigido}h registradas no histórico`
            : `${p.exigido}h na matriz`}
        </span>
      </span>
      {/* No celular a situação desce para a linha de baixo. */}
      {declarado && p.situacao === "cumprida" ? (
        <span className="basis-full sm:basis-auto">
          <SeloAguardandoRegistro />
        </span>
      ) : (
        <span
          className={`inline-flex basis-full items-center gap-1 text-xs sm:basis-auto ${
            p.situacao === "cumprida"
              ? "font-medium text-emerald-700 dark:text-emerald-400"
              : "text-zinc-600 dark:text-zinc-300"
          }`}
        >
          {p.situacao === "cumprida" && <IconCheck className="h-3.5 w-3.5" />}
          {situacao}
        </span>
      )}
    </li>
  );
}

function CardRequisito(props: { req: Requisito }) {
  const { req } = props;
  const total = req.cumprido + req.planejado;
  return (
    <div
      className={`rounded-xl border p-3.5 transition-colors ${
        req.atendido
          ? "border-emerald-500/40 bg-emerald-50/60 dark:border-emerald-700/50 dark:bg-emerald-950/30"
          : "border-red-400/50 bg-red-50/60 dark:border-red-800/50 dark:bg-red-950/30"
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display text-xs font-bold text-zinc-700 dark:text-zinc-200">
          {nomeLegivel(req.nome)}
        </span>
        {req.atendido ? (
          <IconCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <IconWarning className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
        )}
      </div>
      <div className="mt-1.5 text-sm font-bold text-zinc-900 dark:text-zinc-100">
        {total}
        <span className="font-sans text-xs font-normal text-zinc-400"> / {req.exigido}h</span>
      </div>
      <div className="mt-2">
        <Barra valor={total} max={req.exigido} destaque={req.atendido} />
      </div>
      <div className="mt-2 text-[11px] font-medium leading-snug text-zinc-500 dark:text-zinc-400">
        {req.cumprido}h já concluídas
        {req.planejado > 0 && <> · {req.planejado}h na projeção</>}
        {req.excedente > 0 && <> · {req.excedente}h acima do mínimo</>}
      </div>
    </div>
  );
}

export function TelaSimuladorFormatura(props: {
  perfil: PerfilAluno | null;
  matriz: Matriz;
  ofertas: OfertaSemestre[];
  semestreAtivo: string;
  todasCestasPorSemestre?: Record<string, Record<string, SelecaoTurma[]>>;
  onImportarGrade?: (semestreDestino: string, gradeDestino: string, selecao: SelecaoTurma[]) => void;
  /** grade montada no Planejamento que o motor deve tomar como fato */
  gradeDoPlanejamento?: { semestre: string; grade: string; selecao: SelecaoTurma[] } | null;
  onUsarGradeDoPlanejamento?: (semestre: string, grade: string) => void;
  onDescartarGradeDoPlanejamento?: () => void;
  /**
   * Ritmo e exclusões vêm controlados pelo pai. A tela troca de aba assim que
   * o aluno importa uma grade — de propósito, para ele ver o resultado — e
   * isso desmonta este componente. Um `useState` local voltaria ao padrão a
   * cada remontagem: o aluno ajustava o ritmo para 7, importava, voltava para
   * importar o semestre seguinte e o simulador já tinha esquecido o 7.
   */
  ritmo: number;
  onMudarRitmo: (r: number) => void;
  exclusoes: ValorExclusoes;
  onMudarExclusoes: (v: ValorExclusoes) => void;
  /** alavancas de modelagem (TASK-47); sobem ao pai pelo mesmo motivo do ritmo */
  modelagem: ValorModelagem;
  onMudarModelagem: (v: ValorModelagem) => void;
  /**
   * Histórico como o PDF o descreve, sem a aprovação presumida — `perfil` já
   * vem com ela aplicada. Serve só para dizer quantas matérias em curso a
   * projeção está dando por aprovadas; a escolha em si é feita em Situação.
   */
  perfilReal?: PerfilAluno | null;
  presumidas?: string[];
  onMudarPresumidas?: (presumidas: string[]) => void;
  /** o que o aluno declarou como concluído e ainda não registrado (TASK-64) */
  marcacoesRegistro?: MarcacoesRegistro;
  onMudarMarcacoesRegistro?: (m: MarcacoesRegistro) => void;
  /** abre o guia de como validar, a partir do painel de registros pendentes */
  onAbrirGuia?: AbrirGuia;
  /** carga das matérias em curso de fora da matriz, para o painel da premissa */
  cargasDoCampus?: CargasDoCampus | null;
}) {
  const { perfil, matriz, ofertas, ritmo, exclusoes, modelagem } = props;
  const abrirFicha = useAbrirFicha();
  const setRitmo = props.onMudarRitmo;
  const setExclusoes = props.onMudarExclusoes;
  const setModelagem = props.onMudarModelagem;
  const [semestreInicial, setSemestreInicial] = useState(props.semestreAtivo);
  const [menuImportacaoSemestre, setMenuImportacaoSemestre] = useState<string | null>(null);
  const [seletorGradePlanejamentoAberto, setSeletorGradePlanejamentoAberto] = useState(false);
  const [explicacaoAberta, setExplicacaoAberta] = useState(false);
  const curso = descricaoDoCurso(matriz);
  // O simulador parte do que ainda não aconteceu: o semestre que se está
  // planejando ou, para quem quer conferir o presente, o corrente. Projeções
  // que começassem num semestre encerrado misturariam ofertas passadas.
  const semestresIniciais = useMemo(() => [SEMESTRE_PLANEJAMENTO, SEMESTRE_CORRENTE], []);

  // Se o período escolhido no Planejamento já passou, a projeção começa no
  // semestre de planejamento — mas sem forçar isso a cada montagem, senão a
  // escolha do aluno no seletor abaixo era desfeita a todo render.
  useEffect(() => {
    if (estadoDoSemestre(semestreInicial) === "passado") {
      setSemestreInicial(SEMESTRE_PLANEJAMENTO);
    }
  }, [semestreInicial]);

  // Caminho de volta da importação: a grade montada no Planejamento entra como
  // o primeiro semestre da projeção, turma por turma, e os seguintes saem dela.
  const gradeFixada = useMemo(() => {
    const g = props.gradeDoPlanejamento;
    if (!g || g.selecao.length === 0) return null;
    // Num semestre projetado nenhuma oferta carrega esse `semestre`, e sem o
    // espelho de paridade o `find` devolvia undefined: a grade importada do
    // Planejamento sumia em silêncio, sem erro e sem aviso.
    const ofertaOrigem =
      ofertas.find((o) => chaveSemestre(o.semestre) === chaveSemestre(g.semestre)) ??
      ofertaReferenciaDoSemestre(g.semestre, ofertas);
    if (!ofertaOrigem) return null;
    return gradeFixadaDaSelecao(g.semestre, ofertaOrigem, g.selecao, matriz, `Grade ${g.grade}`);
  }, [props.gradeDoPlanejamento, ofertas, matriz]);

  const semestreDePartida = gradeFixada?.semestre ?? semestreInicial;

  // As grades oferecidas são as do semestre em que a projeção começa: importar
  // a grade de outro período faria a linha do tempo nascer no lugar errado.
  const gradesPlanejamentoDisponiveis = useMemo(() => {
    return listarGradesDoPlanejamento(props.todasCestasPorSemestre, semestreInicial);
  }, [props.todasCestasPorSemestre, semestreInicial]);

  const [painelExclusoesAberto, setPainelExclusoesAberto] = useState(false);
  const [painelAvancadoAberto, setPainelAvancadoAberto] = useState(false);
  /** disciplina cuja lista de substitutas está aberta (camada 2) */
  const [trocando, setTrocando] = useState<string | null>(null);
  // semestre cuja grade prevista está aberta no modal
  const [gradeAberta, setGradeAberta] = useState<string | null>(null);
  /** semestre com o menu "adicionar matéria" aberto (TASK-50) */
  const [adicionandoEm, setAdicionandoEm] = useState<string | null>(null);
  /**
   * Arrasto de disciplina entre semestres (TASK-50).
   *
   * Feito com Pointer Events, e não com o drag-and-drop nativo do HTML5: aquele
   * simplesmente não existe em toque, e o recurso ficava restrito ao desktop.
   * Pointer unifica mouse, dedo e caneta no mesmo caminho de código.
   */
  const [arrasto, setArrasto] = useState<{
    codigo: string;
    nome: string;
    origem: string;
    x: number;
    y: number;
  } | null>(null);
  const [alvoArrasto, setAlvoArrasto] = useState<string | null>(null);

  const resultado = useMemo(
    () =>
      simularFormatura(perfil, matriz, ofertas, {
        ritmo,
        semestreInicial: semestreDePartida,
        gradeFixada,
        exclusoes: {
          disciplinas: exclusoes.disciplinas,
          professores: exclusoes.professores,
          trilhas: exclusoes.trilhas.map((t) => t.conjunto),
        },
        trilhasAlvo: modelagem.trilhasAlvo,
        disciplinasFixadas: modelagem.disciplinasFixadas,
        ritmoPorSemestre: modelagem.ritmoPorSemestre,
        janela: { aulaInicial: modelagem.aulaInicial, aulaFinal: modelagem.aulaFinal },
        fixacoesPorSemestre: modelagem.fixacoesPorSemestre,
        vetosPorSemestre: modelagem.vetosPorSemestre,
      }),
    [perfil, matriz, ofertas, ritmo, semestreDePartida, gradeFixada, exclusoes, modelagem],
  );

  // vocabulário de docentes do curso, para separar duplas gravadas
  // sem vírgula na fonte ("Fulano De Tal Sicrano Da Silva").
  const vocabularioDocentes = useMemo(
    () =>
      vocabularioDeDocentes(
        ofertas.flatMap((o) => o.disciplinas.flatMap((d) => d.turmas.map((t) => t.professores_raw ?? ""))).filter(Boolean),
      ),
    [ofertas],
  );

  // a turma que o motor reservou para cada matéria, resolvida na
  // oferta-espelho do semestre. Dá horário e professor sem mexer no motor.
  const gradePorSemestre = useMemo(() => {
    const mapa = new Map<string, ItemGradeProjetada[]>();
    for (const s of resultado.semestres) {
      const oferta = ofertas.find((o) => o.semestre === s.semestreReferencia);
      const itens: ItemGradeProjetada[] = [];
      for (const d of s.disciplinas) {
        if (!oferta || !d.turma || !d.codigoOferta) continue;
        const disciplina = oferta.disciplinas.find((x) => x.codigo === d.codigoOferta);
        const turma = disciplina?.turmas.find((t) => t.codigo === d.turma);
        if (disciplina && turma) itens.push({ disciplina, turma, codigoMatriz: d.codigo, nomeMatriz: d.nome });
      }
      mapa.set(s.semestre, itens);
    }
    return mapa;
  }, [resultado, ofertas]);

  // Todo aviso e todo pedido negado sobem para a pilha de notificações. A
  // dependência é a lista de chaves, e não o resultado: a projeção é um objeto
  // novo a cada mexida num controle, e sem isso o mesmo aviso republicaria a
  // cada arrasto do ritmo. `publicarUmaVez` faz a segunda trava, por sessão.
  const totalDeAvisos = resultado.avisos.length + resultado.exclusoesImpossiveis.length;
  const toasts = useToasts();
  const chavesDosAvisos = [
    ...resultado.avisos,
    ...resultado.exclusoesImpossiveis.map((x) => `${x.tipo}:${x.alvo}`),
  ].join("|");
  useEffect(() => {
    avisarProjecao(toasts, resultado.avisos, resultado.exclusoesImpossiveis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chavesDosAvisos]);

  // Trilhas do curso com o progresso real do aluno, para os chips da camada 1.
  const trilhasDisponiveis = useMemo(() => {
    const progresso = new Map<string, { cursada: number; exigida: number }>();
    for (const r of perfil?.resumoConjuntos ?? []) {
      progresso.set(r.conjunto, { cursada: r.chCursadaAprovada, exigida: r.chObrigatoria });
    }
    return listarTrilhasDisponiveis(matriz, progresso);
  }, [matriz, perfil]);

  /**
   * Troca uma disciplina projetada por outra: fixa a escolhida e tira a trocada
   * DESTE semestre. A trocada não vai para a lista de exclusão: se o curso ainda
   * precisar dela, o motor pode usá-la em outro semestre. Para banir de vez, o
   * aluno usa o X.
   */
  function trocarDisciplina(sai: string, entra: string, semestre: string) {
    const anterior = modelagem;
    const nomeDe = (c: string) => matriz.disciplinas.find((d) => d.codigo === c)?.nome ?? c;
    const comEntrada: ValorModelagem = {
      ...modelagem,
      disciplinasFixadas: [
        ...modelagem.disciplinasFixadas.filter((c) => c !== entra && c !== sai),
        entra,
      ],
    };
    setModelagem(vetarNoSemestre(comEntrada, sai, semestre));
    setTrocando(null);
    avisarRemocao(toasts, {
      chave: "trocar-disciplina",
      titulo: `${nomeLegivel(nomeDe(entra))} entrou no lugar de ${nomeLegivel(nomeDe(sai))}`,
      descricao: "A matéria trocada não foi excluída: só saiu deste semestre.",
      desfazer: () => setModelagem(anterior),
    });
  }

  /**
   * O que ainda falta cursar, agrupado por categoria — alimenta o menu de
   * adicionar. Sai da própria lista de requisitos do motor, então a categoria
   * já atendida não aparece e o aluno não gasta clique com o que não falta.
   */
  const faltantesPorCategoria = useMemo(() => {
    const noPlano = new Set(resultado.semestres.flatMap((s) => s.disciplinas.map((d) => d.codigo)));
    const cumpridas = (d: { codigo: string }) => noPlano.has(d.codigo);
    const grupos: [IdCategoria, { horasFaltantes: number; disciplinas: typeof matriz.disciplinas }][] =
      [];

    for (const req of resultado.requisitos) {
      // categoria já fechada continua na lista: horas acima do mínimo são
      // permitidas, e o aluno pode querer uma matéria a mais dela
      if (req.id === "extensao") continue;
      const disciplinas = matriz.disciplinas.filter(
        (d) =>
          !d.codigo.startsWith("ENADE") &&
          !cumpridas(d) &&
          !perfil?.aprovadas.has(d.codigo) &&
          categoriaDaDisciplina(d) === req.id,
      );
      if (disciplinas.length === 0) continue;
      grupos.push([req.id, { horasFaltantes: Math.max(0, req.faltante - req.planejado), disciplinas }]);
    }
    return grupos;

    /** Mesma classificação que o motor usa, derivada do conjunto da disciplina. */
    function categoriaDaDisciplina(d: (typeof matriz.disciplinas)[number]): IdCategoria | null {
      if (d.conjunto === null) return "obrigatorias";
      const simples = categoriaSimples(curso, d.conjunto);
      if (simples?.id === "humanidades") return "humanidades";
      if (simples?.id === "segundoEstrato") return "segundoEstrato";
      if (ehGrupoOpcao(curso, d.conjunto)) return "opcoes";
      if (ehTrilha(curso, d.conjunto)) return "trilhas";
      return "eletivas";
    }
  }, [resultado, matriz, perfil, ofertas, curso]);

  /** Prende a disciplina ao semestre vizinho (setas ‹ ›) ou ao alvo do arrasto. */
  function moverParaSemestre(codigo: string, destino: string) {
    setModelagem(fixarNoSemestre(modelagem, codigo, destino));
  }

  /**
   * Semestre sob as coordenadas do ponteiro.
   *
   * `elementFromPoint` é o que faz o arrasto por toque funcionar: no dedo não há
   * "elemento sob o cursor" durante o gesto — os eventos continuam indo para
   * quem iniciou o toque —, então o destino tem de ser descoberto por posição.
   */
  function semestreSob(x: number, y: number): string | null {
    const alvo = document.elementFromPoint(x, y);
    return alvo?.closest<HTMLElement>("[data-semestre]")?.dataset.semestre ?? null;
  }

  useEffect(() => {
    if (!arrasto) return;

    const mover = (ev: PointerEvent) => {
      setArrasto((a) => (a ? { ...a, x: ev.clientX, y: ev.clientY } : a));
      setAlvoArrasto(semestreSob(ev.clientX, ev.clientY));
    };
    const soltar = (ev: PointerEvent) => {
      const destino = semestreSob(ev.clientX, ev.clientY);
      // soltar no próprio semestre de origem não é uma mudança: sem esta
      // guarda, um toque acidental fixaria a disciplina onde ela já estava e
      // ela apareceria no painel de ajustes como se o aluno tivesse pedido
      if (destino && destino !== arrasto.origem) {
        moverParaSemestre(arrasto.codigo, destino);
      }
      setArrasto(null);
      setAlvoArrasto(null);
    };

    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    return () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrasto?.codigo, arrasto?.origem, modelagem]);

  /** X: exclui do curso. Entra na lista de exclusão e o motor não a usa mais. */
  function excluirDoPlano(codigo: string, nome: string) {
    const modelagemAnterior = modelagem;
    const exclusoesAnteriores = exclusoes;
    setModelagem(fixarNoSemestre(modelagem, codigo, null));
    if (!exclusoes.disciplinas.some((x) => x.codigo === codigo)) {
      setExclusoes({ ...exclusoes, disciplinas: [...exclusoes.disciplinas, { codigo, nome }] });
    }
    avisarRemocao(toasts, {
      chave: "excluir-disciplina",
      titulo: `${nomeLegivel(nome)} excluída do plano`,
      descricao: "Ela fica na lista de exclusões até você restaurá-la.",
      desfazer: () => {
        setModelagem(modelagemAnterior);
        setExclusoes(exclusoesAnteriores);
      },
    });
  }

  /**
   * Tirar deste semestre: o motor não a coloca aqui, mas ela não vai para a
   * lista de exclusão e pode entrar em outro semestre, se o curso precisar.
   */
  function tirarDoSemestre(codigo: string, nome: string, semestre: string) {
    const anterior = modelagem;
    setModelagem(vetarNoSemestre(modelagem, codigo, semestre));
    avisarRemocao(toasts, {
      chave: "tirar-do-semestre",
      titulo: `${nomeLegivel(nome)} saiu de ${formatarSemestre(semestre)}`,
      descricao: "Não foi excluída: pode aparecer em outro semestre.",
      desfazer: () => setModelagem(anterior),
    });
  }

  const totalMaterias = resultado.semestres.reduce((a, s) => a + s.materias, 0);
  const totalHoras = resultado.semestres.reduce((a, s) => a + s.horas, 0);
  // O "já concluído" usa a MESMA régua de Minha Situação. Somar o `cumprido` e o
  // `exigido` dos requisitos daria outro número: a extensão entra ali como bloco
  // próprio, mas suas horas já vêm embutidas no CHEXT das disciplinas contadas em
  // obrigatórias e optativas, e o total das categorias (3280h na 981) repete essas
  // horas em vez de fechar no ch_total_ppc (3220h). A lista de requisitos abaixo
  // segue valendo para dizer o que falta em cada bloco — só não serve de global.
  const global = useMemo(() => progressoGlobalDoCurso(perfil, matriz), [perfil, matriz]);
  const horasCumpridas = global.cumprido;
  const horasExigidas = global.total;

  return (
    <div className="space-y-6">
      <header className="rounded-xl border-2 border-zinc-200/90 bg-white/95 p-6 dark:border-zinc-800/90 dark:bg-zinc-900/95">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <IconGraduationCap className="h-4 w-4 shrink-0" />
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2">
                Simulador de Formatura
                <button
                  type="button"
                  onClick={() => setExplicacaoAberta(true)}
                  className="ml-2 inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 transition-colors cursor-help"
                >
                  <IconInfo className="h-3 w-3 shrink-0" /> Como funciona?
                </button>
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                Projeta o caminho mais curto até a integralização assumindo que você cursa{" "}
                <strong>apenas o mínimo</strong> de cada categoria, respeitando pré-requisitos e a
                sazonalidade real de oferta de cada disciplina.
              </p>
            </div>
          </div>

          <div className="min-w-[180px]">
            <span className="block font-display text-xs font-medium text-zinc-400 dark:text-zinc-500">
              Já concluído
            </span>
            <div className="mt-1 font-display text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {global.percentual}
              <span className="text-sm text-zinc-400">%</span>
              <span className="ml-2 font-sans text-xs font-semibold text-zinc-400">
                {horasCumpridas} / {horasExigidas}h
              </span>
            </div>
            <div className="mt-2">
              <Barra valor={horasCumpridas} max={horasExigidas} />
            </div>
          </div>
        </div>
      </header>

      {/* Quantas matérias em curso a projeção está dando por aprovadas. É a
          premissa mais forte de toda a linha do tempo; escondê-la faria a data
          de formatura parecer mais firme do que é. */}
      {props.perfilReal && props.presumidas && (
        <PainelAprovacaoPresumida
          perfil={props.perfilReal}
          matriz={matriz}
          presumidas={props.presumidas}
          onMudar={props.onMudarPresumidas ?? (() => undefined)}
          cargasDoCampus={props.cargasDoCampus}
          compacto
        />
      )}

      {/* A outra premissa que mexe na data: o que o aluno já concluiu e o
          histórico ainda não registra (TASK-64). Editável aqui pelo mesmo
          motivo da presunção. */}
      {props.perfilReal && props.marcacoesRegistro && (
        <PainelRegistrosPendentes
          perfil={props.perfilReal}
          matriz={matriz}
          marcacoes={props.marcacoesRegistro}
          onMudar={props.onMudarMarcacoesRegistro ?? (() => undefined)}
          onAbrirGuia={props.onAbrirGuia}
        />
      )}

      {!perfil && (
        <div className="flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          <IconWarning className="text-amber-600 dark:text-amber-400 mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Sem histórico importado, a projeção parte do <strong>curso inteiro do zero</strong>.
            Importe seu PDF nas configurações para uma previsão real.
          </span>
        </div>
      )}

      {/* Registro dos avisos desta projeção.

          Quem chama atenção agora é a pilha de notificações do canto inferior
          direito — o que tirou daqui a pilha de faixas que empurrava a projeção
          para baixo. Mas o toast some sozinho, e quem estava rolando a página
          perderia a informação para sempre; e os pedidos negados carregam
          estrutura (rótulo, motivo, disciplinas afetadas) que não cabe num
          cartão de canto. Por isso o conteúdo continua aqui, recolhido. */}
      {(resultado.avisos.length > 0 || resultado.exclusoesImpossiveis.length > 0) && (
        <details className="group rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <summary className="flex cursor-pointer list-none items-center gap-2.5 p-3.5 text-xs font-bold text-zinc-700 dark:text-zinc-300">
            <IconWarning className="text-amber-600 dark:text-amber-400 h-4 w-4 shrink-0" />
            <span>
              {totalDeAvisos === 1
                ? "1 aviso desta projeção"
                : `${totalDeAvisos} avisos desta projeção`}
            </span>
            <span className="ml-auto text-xs font-medium opacity-85">
              <span className="group-open:hidden">ver</span>
              <span className="hidden group-open:inline">ocultar</span>
            </span>
          </summary>

          <div className="space-y-2 px-3.5 pb-3.5">
            {resultado.avisos.map((a) => (
              <p
                key={a}
                className="rounded-xl border border-zinc-200 bg-white/70 p-3 text-xs leading-relaxed font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300"
              >
                {a}
              </p>
            ))}

            {resultado.exclusoesImpossiveis.length > 0 && (
              <>
                {/* A seção nasceu só para exclusões; com as alavancas da TASK-47
                    ela passou a receber também pedidos de escolha, e o texto
                    precisou deixar de falar só em "excluir". */}
                <p className="pt-1 text-xs leading-relaxed text-zinc-700/80 dark:text-zinc-300/80">
                  A projeção abaixo é a que fecha o curso. O que você pediu para{" "}
                  <strong>excluir</strong> e o motor manteve aparece marcado na linha do tempo; o
                  que você pediu para <strong>cursar</strong> e não coube está explicado aqui.
                </p>
                {resultado.exclusoesImpossiveis.map((x) => (
                  <div
                    key={`${x.tipo}-${x.alvo}`}
                    className="rounded-xl border border-red-300/70 bg-white/80 p-3 text-xs dark:border-red-900/60 dark:bg-zinc-900/70"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-red-500/15 px-1.5 py-0.5 font-display text-xs font-medium text-red-700 dark:text-red-300">
                        {ROTULO_PEDIDO[x.tipo]}
                      </span>
                      <span className="font-display font-bold text-zinc-900 dark:text-zinc-100">
                        {x.rotulo}
                      </span>
                    </div>
                    <p className="mt-1 leading-snug text-zinc-600 dark:text-zinc-300">{x.motivo}</p>
                    {x.disciplinas.length > 0 && (
                      <p className="mt-1.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        Entra no plano: {x.disciplinas.join(", ")}
                      </p>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </details>
      )}

      {gradeFixada && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border-2 border-utfpr-500/50 bg-utfpr-500/10 p-4 dark:border-utfpr-500/40">
          <div className="flex items-start gap-2.5">
            <IconDownload className="mt-0.5 h-4 w-4 shrink-0 text-utfpr-600 dark:text-utfpr-400" />
            <div className="text-sm text-zinc-700 dark:text-zinc-200">
              <span className="font-display font-bold text-zinc-900 dark:text-white">
                Projeção partindo da sua {gradeFixada.origem} de{" "}
                {formatarSemestre(gradeFixada.semestre)}
              </span>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                O semestre de {formatarSemestre(gradeFixada.semestre)} entra exatamente como você
                montou no Planejamento de Matrícula ({gradeFixada.itens.length}{" "}
                {gradeFixada.itens.length === 1 ? "matéria" : "matérias"}). O motor não escolhe
                nada nele. Os semestres seguintes são calculados a partir dessa grade.
              </p>
            </div>
          </div>
          {props.onDescartarGradeDoPlanejamento && (
            <button
              type="button"
              onClick={props.onDescartarGradeDoPlanejamento}
              className="shrink-0 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 font-display text-xs font-bold text-zinc-700 transition-colors hover:border-red-400 hover:text-red-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:text-red-300 cursor-pointer"
              title="Voltar a projetar o primeiro semestre livremente"
            >
              Descartar e projetar do zero
            </button>
          )}
        </div>
      )}

      {!gradeFixada && props.onUsarGradeDoPlanejamento && (
        <div className="rounded-xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Já montou a grade deste semestre?
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Importe uma grade pronta do Planejamento para usá-la como ponto de partida da projeção.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSeletorGradePlanejamentoAberto((aberto) => !aberto)}
              disabled={gradesPlanejamentoDisponiveis.length === 0}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-utfpr-500/50 bg-utfpr-500/15 px-3.5 py-2 font-display text-xs font-bold text-zinc-900 transition-colors hover:bg-utfpr-500/25 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400 dark:text-utfpr-300 dark:disabled:border-zinc-700 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
              title={gradesPlanejamentoDisponiveis.length === 0 ? "Monte uma grade no Planejamento de Matrícula primeiro" : undefined}
            >
              <IconDownload className="h-4 w-4 shrink-0" />
              Importar grade pronta do Planejamento
            </button>
          </div>

          {gradesPlanejamentoDisponiveis.length === 0 && (
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
              Nenhuma grade de {formatarSemestre(semestreInicial)} foi montada ainda.
            </p>
          )}

          {seletorGradePlanejamentoAberto && gradesPlanejamentoDisponiveis.length > 0 && (
            <div className="mt-3 grid gap-2 border-t border-zinc-200/70 pt-3 sm:grid-cols-3 dark:border-zinc-800">
              {gradesPlanejamentoDisponiveis.map((item) => (
                <button
                  key={`${item.semestre}-${item.grade}`}
                  type="button"
                  onClick={() => {
                    props.onUsarGradeDoPlanejamento?.(item.semestre, item.grade);
                    setSeletorGradePlanejamentoAberto(false);
                  }}
                  className="min-h-11 cursor-pointer rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left transition-colors hover:border-utfpr-500/60 hover:bg-utfpr-500/10 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:border-utfpr-500/50"
                >
                  <span className="block font-display text-sm font-bold text-zinc-900 dark:text-white">
                    Grade {item.grade}
                  </span>
                  <span className="mt-1 block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                    {item.quantidade} {item.quantidade === 1 ? "turma selecionada" : "turmas selecionadas"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Controles */}
      <div className="flex flex-wrap items-end gap-6 rounded-xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <label className="block font-display text-xs font-medium text-zinc-400 dark:text-zinc-500">
            Matérias por semestre
          </label>
          <div className="mt-2 flex gap-1.5">
            {[3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRitmo(n)}
                className={`h-11 w-11 cursor-pointer rounded-xl text-sm font-bold transition-colors ${
                  ritmo === n
                    ? "bg-utfpr-500 text-zinc-950"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block font-display text-xs font-medium text-zinc-400 dark:text-zinc-500">
            Começando em
          </label>
          <select
            aria-label="Começando em"
            value={semestreDePartida}
            disabled={!!gradeFixada}
            onChange={(e) => setSemestreInicial(e.target.value)}
            className="mt-2 h-11 cursor-pointer rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm font-bold text-zinc-900 outline-none focus:border-utfpr-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          >
            {Array.from(new Set([...semestresIniciais, semestreDePartida])).map((s) => (
              <option key={s} value={s}>
                {formatarSemestre(s)}
              </option>
            ))}
          </select>
        </div>

        {/* Camada 1 (TASK-47): a escolha que todo aluno de curso com trilha
            entende de imediato fica aqui, ao lado do ritmo, sem clique extra. */}
        <SeletorTrilhasAlvo
          trilhas={trilhasDisponiveis}
          exigidas={resultado.trilhasExigidas}
          valor={modelagem.trilhasAlvo}
          onChange={(v) => setModelagem({ ...modelagem, trilhasAlvo: v })}
        />

        <div className="ml-auto text-right">
          <span className="block font-display text-xs font-medium text-zinc-400 dark:text-zinc-500">
            Formatura estimada
          </span>
          <div className="mt-1 font-display text-2xl font-bold text-utfpr-700 dark:text-utfpr-400">
            {resultado.semestreFormatura
              ? formatarSemestre(resultado.semestreFormatura)
              : resultado.cursoIntegralizado
                ? "Integralizado"
                : resultado.disciplinasIntegralizadas
                  ? "Falta extensão"
                  : "—"}
          </div>
          {resultado.cursoIntegralizado && (
            <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Todas as exigências cumpridas
            </span>
          )}
          {resultado.disciplinasIntegralizadas && !resultado.cursoIntegralizado && (
            <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Disciplinas cumpridas, veja o que é fora da grade
            </span>
          )}
          {resultado.semestreFormatura && (
            <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              {formatarSemestreExtenso(resultado.semestreFormatura)} ·{" "}
              {resultado.semestres.length}{" "}
              {resultado.semestres.length === 1 ? "semestre" : "semestres"}
            </span>
          )}
        </div>
      </div>

      {/* Filtros de exclusão */}
      <div className="rounded-xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <button
          type="button"
          onClick={() => setPainelExclusoesAberto((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left"
        >
          <span className="flex items-center gap-2.5">
            <IconBan className="h-4 w-4 shrink-0 text-zinc-500" />
            <span>
              <span className="block font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Filtros de exclusão
              </span>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Matérias, professores e trilhas que você prefere não cursar
              </span>
            </span>
          </span>
          <span className="flex items-center gap-2">
            {totalExclusoes(exclusoes) > 0 && (
              <span className="rounded-lg bg-red-500/15 px-2 py-0.5 text-xs font-bold text-red-700 dark:text-red-300">
                {totalExclusoes(exclusoes)}
              </span>
            )}
            <Chevron aberto={painelExclusoesAberto} classe="text-zinc-400" />
          </span>
        </button>
        {painelExclusoesAberto && (
          <div className="animate-in fade-in border-t border-zinc-200/70 p-4 dark:border-zinc-800">
            <SeletorExclusoes
              ofertas={ofertas}
              matriz={matriz}
              valor={exclusoes}
              onChange={setExclusoes}
            />
            {totalExclusoes(exclusoes) > 0 && (
              <button
                type="button"
                onClick={() => setExclusoes(EXCLUSOES_VAZIAS)}
                className="mt-4 cursor-pointer rounded-xl border border-zinc-300 px-3 py-1.5 font-display text-xs font-bold text-zinc-600 transition-colors hover:border-red-400 hover:text-red-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-red-300"
              >
                Limpar todas as exclusões
              </button>
            )}
          </div>
        )}
      </div>

      {/* Camada 3 (TASK-47): ajustes finos atrás de um clique. Quem abre o
          simulador quer a data da formatura; quem quer modelar ritmo semestre a
          semestre e janela de horário vai atrás, e para esse não custa nada. */}
      <div className="overflow-hidden rounded-xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <button
          type="button"
          onClick={() => setPainelAvancadoAberto((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
        >
          <span>
            <span className="block font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Ajustes avançados
            </span>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Ritmo por semestre, janela de horário e matérias que você fixou
            </span>
          </span>
          <span className="flex items-center gap-2">
            {totalModelagem(modelagem) > 0 && (
              <span className="rounded-lg bg-utfpr-500/20 px-2 py-0.5 text-xs font-bold text-utfpr-800 dark:text-utfpr-300">
                {totalModelagem(modelagem)}
              </span>
            )}
            <Chevron aberto={painelAvancadoAberto} classe="text-zinc-400" />
          </span>
        </button>
        {painelAvancadoAberto && (
          <div className="animate-in fade-in border-t border-zinc-200/70 p-4 dark:border-zinc-800">
            <ControlesAvancados
              valor={modelagem}
              onChange={setModelagem}
              semestres={resultado.semestres.map((s) => s.semestre)}
              ritmoGlobal={ritmo}
            />
            {totalModelagem(modelagem) > 0 && (
              <button
                type="button"
                onClick={() =>
                  setModelagem({ ...MODELAGEM_VAZIA, trilhasAlvo: modelagem.trilhasAlvo })
                }
                className="mt-4 cursor-pointer rounded-xl border border-zinc-300 px-3 py-1.5 font-display text-xs font-bold text-zinc-600 transition-colors hover:border-red-400 hover:text-red-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-red-300"
              >
                Limpar os ajustes avançados
              </button>
            )}
          </div>
        )}
      </div>

      {/* Requisitos por categoria */}
      <section>
        <h3 className="mb-3 font-display text-sm font-medium text-zinc-500 dark:text-zinc-400">
          Mínimos por categoria
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {resultado.requisitos.map((r) => (
            <CardRequisito key={r.id} req={r} />
          ))}
        </div>
      </section>

      {/* Estágio e extensão (TASK-22): pendências que o motor avisa sem contar
          como hora de grade nem mexer na data de formatura. */}
      {resultado.pendencias.length > 0 && (
        <section aria-labelledby="titulo-fora-da-grade">
          <h3
            id="titulo-fora-da-grade"
            className="mb-3 font-display text-sm font-medium text-zinc-500 dark:text-zinc-400"
          >
            Fora da grade
          </h3>
          <ul className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {resultado.pendencias.map((p) => (
              <LinhaPendencia key={p.codigo ?? p.tipo} pendencia={p} perfil={perfil} />
            ))}
          </ul>
        </section>
      )}

      {/* Linha do tempo */}
      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Linha do tempo projetada
          </h3>
          <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
            {totalMaterias} matérias · {totalHoras}h restantes
          </span>
        </div>

        <div className="space-y-3">
          {/* BUG-06: sem esta linha, quem já cumpriu tudo via a seção vazia. */}
          {resultado.cursoIntegralizado && (
            <Card>
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                Nenhum semestre a projetar. O histórico já cumpre todas as exigências da matriz.
              </p>
            </Card>
          )}
          {resultado.disciplinasIntegralizadas && !resultado.cursoIntegralizado && (
            <Card>
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                Nenhum semestre a projetar. As disciplinas estão cumpridas, e falta o que se cumpre fora
                da grade.
              </p>
            </Card>
          )}
          {resultado.semestres.map((s, i) => {
            const ultimo = i === resultado.semestres.length - 1;
            const ofertaDoSemestre = ofertas.find((o) => o.semestre === s.semestre);
            const menuOpen = menuImportacaoSemestre === s.semestre;
            return (
              <Card
                key={s.semestre}
                // Zona de soltura do arrasto (TASK-50): o gesto localiza o
                // destino por este atributo, via elementFromPoint.
                data-semestre={s.semestre}
                classe={`transition-colors ${
                  alvoArrasto === s.semestre && arrasto?.origem !== s.semestre
                    ? "!border-utfpr-500 !border-2 !border-dashed bg-utfpr-500/5"
                    : ultimo && resultado.semestreFormatura
                      ? "!border-utfpr-500/60 !border-2"
                      : ""
                }`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-[11px] font-bold text-utfpr-400 dark:bg-zinc-800">
                      {i + 1}
                    </span>
                    <div>
                      <span className="font-display text-base font-bold text-zinc-900 dark:text-white">
                        {formatarSemestre(s.semestre)}
                      </span>
                      <span className="ml-2 text-[11px] font-semibold text-zinc-400">
                        {formatarSemestreExtenso(s.semestre)}
                      </span>
                    </div>
                    {s.fixadoPeloPlanejamento && (
                      <span className="rounded-full border border-utfpr-500/50 bg-utfpr-500/15 px-2.5 py-0.5 font-display text-[10px] font-bold text-amber-900 dark:text-utfpr-300">
                        DO PLANEJAMENTO
                      </span>
                    )}
                    {ultimo && resultado.semestreFormatura && (
                      <span className="rounded-full bg-utfpr-500 px-2.5 py-0.5 font-display text-[10px] font-bold text-zinc-950">
                        FORMATURA
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col items-end">
                    <span
                      className="text-xs font-bold text-zinc-500 dark:text-zinc-400"
                      title={`Carga em sala de aula: é ela que respeita o teto de ${TETO_CH_SEMESTRE}h por semestre. Estágio, TCC, atividades complementares e extensão acontecem em paralelo às aulas e ficam fora da conta.`}
                    >
                      {s.materias} {s.materias === 1 ? "matéria" : "matérias"} · {s.chAula}h de sala
                    </span>
                    {s.horas !== s.chAula && (
                      <span
                        className="text-[10px] font-semibold text-zinc-400"
                        title="Soma tudo o que o semestre pede, inclusive o que não ocupa vaga de aula"
                      >
                        {s.horas}h no total
                      </span>
                    )}
                    {s.semestreReferencia &&
                      s.semestreReferencia.replace(".", "-") !== s.semestre.replace(".", "-") && (
                        <span
                          className="text-[10px] font-semibold text-zinc-400"
                          title="Os horários deste semestre futuro usam a oferta real mais recente de mesma paridade"
                        >
                          horários espelhados de {formatarSemestre(s.semestreReferencia)}
                        </span>
                      )}
                    {(gradePorSemestre.get(s.semestre)?.length ?? 0) > 0 && (
                      <Botao variante="sutil" onClick={() => setGradeAberta(s.semestre)} classe="mt-1.5 !py-1.5 !text-xs">
                        <IconGrade className="h-4 w-4" />
                        Ver grade
                      </Botao>
                    )}
                  </div>
                </div>

                <ul className="space-y-1.5">
                  {s.disciplinas.map((d) => (
                    <li
                      key={d.codigo + d.nome}
                      className={`flex flex-wrap items-center gap-2 rounded-lg text-sm transition-opacity ${
                        arrasto?.codigo === d.codigo ? "opacity-40" : ""
                      }`}
                      title={rotuloSazonalidade(d.sazonalidade)}
                    >
                      {/* Alça de arrasto (TASK-50). O gesto sai de uma alça
                          dedicada, e não do bloco inteiro, porque `touch-none`
                          desliga a rolagem da página no elemento que o recebe —
                          no bloco inteiro, o dedo não conseguiria mais rolar a
                          linha do tempo. O placeholder de categoria não tem
                          código na matriz e não pode ser preso a lugar nenhum. */}
                      {!d.codigo.startsWith("PLACEHOLDER_") && (
                        <span
                          onPointerDown={(ev) => {
                            ev.preventDefault();
                            setArrasto({
                              codigo: d.codigo,
                              nome: d.nome,
                              origem: s.semestre,
                              x: ev.clientX,
                              y: ev.clientY,
                            });
                          }}
                          title="Arraste para outro semestre"
                          className="shrink-0 touch-none cursor-grab select-none px-0.5 font-mono text-xs leading-none text-zinc-300 transition-colors hover:text-zinc-600 active:cursor-grabbing dark:text-zinc-600 dark:hover:text-zinc-300"
                        >
                          ⠿
                        </span>
                      )}
                      {/* Ações do bloco (TASK-50): mover para o semestre vizinho
                          e, quando há substituta, tirar do plano. Obrigatória
                          nunca ganha o X — sem ela não há formatura, e o motor
                          recusaria o pedido de qualquer forma. */}
                      {!d.codigo.startsWith("PLACEHOLDER_") && (
                        <span className="order-last flex items-center gap-0.5">
                          {i > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                moverParaSemestre(d.codigo, resultado.semestres[i - 1].semestre)
                              }
                              title={`Mover para ${formatarSemestre(resultado.semestres[i - 1].semestre)}`}
                              className="cursor-pointer rounded-lg border border-zinc-200 px-1.5 font-mono text-xs font-bold text-zinc-500 transition-colors hover:border-utfpr-500 hover:text-zinc-900 dark:border-zinc-700 dark:hover:text-white"
                            >
                              ‹
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              moverParaSemestre(
                                d.codigo,
                                resultado.semestres[i + 1]?.semestre ?? proximoSemestre(s.semestre),
                              )
                            }
                            title="Mover para o semestre seguinte"
                            className="cursor-pointer rounded-lg border border-zinc-200 px-1.5 font-mono text-xs font-bold text-zinc-500 transition-colors hover:border-utfpr-500 hover:text-zinc-900 dark:border-zinc-700 dark:hover:text-white"
                          >
                            ›
                          </button>
                          <button
                            type="button"
                            onClick={() => tirarDoSemestre(d.codigo, d.nome, s.semestre)}
                            title="Tirar só deste semestre. Não exclui a matéria: ela pode voltar em outro semestre."
                            className="cursor-pointer rounded-lg border border-zinc-200 px-1.5 font-display text-[10px] font-bold text-zinc-500 transition-colors hover:border-utfpr-500 hover:text-zinc-900 dark:border-zinc-700 dark:hover:text-white"
                          >
                            tirar
                          </button>
                          {d.categoria !== "obrigatorias" && (
                            <button
                              type="button"
                              onClick={() => excluirDoPlano(d.codigo, d.nome)}
                              title="Excluir: não cursar esta matéria em semestre nenhum"
                              aria-label="Excluir matéria do plano"
                              className="cursor-pointer rounded-lg border border-zinc-200 px-1.5 font-mono text-xs font-bold text-zinc-500 transition-colors hover:border-red-400 hover:text-red-600 dark:border-zinc-700 dark:hover:text-red-400"
                            >
                              <IconX className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </span>
                      )}
                      {/* Camada 2 (TASK-47): a troca é contextual à disciplina.
                          Obrigatória não tem substituta e `alternativasPara`
                          devolve lista vazia — o botão simplesmente não nasce. */}
                      {(() => {
                        const opcoes = alternativasPara(
                          d.codigo,
                          matriz,
                          perfil,
                          ofertas,
                          resultado.semestres.flatMap((x) => x.disciplinas.map((y) => y.codigo)),
                        );
                        if (opcoes.length === 0) return null;
                        const aberta = trocando === d.codigo;
                        return (
                          <span className="relative order-last">
                            <button
                              type="button"
                              onClick={() => setTrocando(aberta ? null : d.codigo)}
                              className="cursor-pointer rounded-lg border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-display text-[10px] font-bold text-zinc-600 transition-colors hover:border-utfpr-500 hover:bg-utfpr-500/15 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white"
                              title="Cursar outra matéria desta categoria no lugar desta"
                            >
                              trocar
                            </button>
                            {aberta && (
                              <div className="absolute left-0 top-full z-20 mt-1 max-h-72 w-80 overflow-y-auto rounded-2xl border-2 border-utfpr-500/40 bg-white p-2 shadow-lg dark:bg-zinc-900">
                                <p className="px-1.5 pb-1.5 text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                                  Cursar no lugar de <strong>{nomeLegivel(d.nome)}</strong>:
                                </p>
                                {opcoes.map((alt) => (
                                  <button
                                    key={alt.codigo}
                                    type="button"
                                    onClick={() => trocarDisciplina(d.codigo, alt.codigo, s.semestre)}
                                    className="block w-full cursor-pointer rounded-xl px-2 py-1.5 text-left text-xs font-semibold text-zinc-700 hover:bg-utfpr-500/15 dark:text-zinc-200"
                                  >
                                    {nomeLegivel(alt.nome)}
                                    <span className="ml-1.5 font-mono text-[10px] text-zinc-400">
                                      {alt.codigo} · {alt.horas.total}h
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </span>
                        );
                      })()}
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${CORES_CATEGORIA[d.categoria].ponto}`}
                      />
                      {/* O nome abre a ficha (TASK-65). O que o motor inventa para
                          ocupar lugar não tem ficha e segue como texto. */}
                      {ehCodigoDoMotor(d.codigo) ? (
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">{nomeLegivel(d.nome)}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => abrirFicha(d.codigo, "simulador")}
                          aria-label={`Ver ficha de ${nomeLegivel(d.nome)}`}
                          className="inline-flex cursor-pointer items-center rounded text-left font-medium text-zinc-800 decoration-zinc-400 underline-offset-4 hover:underline max-sm:min-h-11 dark:text-zinc-200"
                        >
                          {nomeLegivel(d.nome)}
                        </button>
                      )}
                      <span
                        className={`rounded-md border px-1.5 py-0.5 font-display text-[10px] font-bold ${CORES_CATEGORIA[d.categoria].chip}`}
                      >
                        {d.categoria === "trilhas" &&
                        !ehTrilha(curso, d.conjunto)
                          ? "Optativa isolada"
                          : ROTULO_CURTO[d.categoria]}
                      </span>
                      {/* O estágio é pendência, não carga (TASK-22): sem número de horas. */}
                      {d.pendencia ? (
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          pendência, a vaga é você que procura
                        </span>
                      ) : (
                        <span className="text-[11px] text-zinc-400">{d.horas}h</span>
                      )}
                      {(() => {
                        const item = gradePorSemestre.get(s.semestre)?.find((x) => x.codigoMatriz === d.codigo);
                        if (!item) return null;
                        return (
                          <span className="basis-full pl-6 text-[11px] text-zinc-500 dark:text-zinc-400 sm:basis-auto sm:pl-0">
                            {item.turma.codigo} · {professoresDaTurma(item, vocabularioDocentes)}
                          </span>
                        );
                      })()}
                      {d.sazonalidade !== "ambos" && d.ocupaVaga && (
                        <span className="rounded bg-zinc-100 px-1.5 text-[10px] font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                          {d.sazonalidade === "primeiro"
                            ? "só .1"
                            : d.sazonalidade === "segundo"
                              ? "só .2"
                              : "sem oferta"}
                        </span>
                      )}
                      {!d.ocupaVaga && (
                        <span className="rounded bg-teal-500/15 px-1.5 text-[10px] font-bold text-teal-700 dark:text-teal-300">
                          fora da grade
                        </span>
                      )}
                      {d.exclusaoIgnorada && (
                        <span
                          className="inline-flex items-center gap-1 rounded border border-red-400/60 bg-red-500/15 px-1.5 font-display text-[10px] font-bold text-red-700 dark:text-red-300"
                          title={`Você pediu para excluir, mas ${d.exclusaoIgnorada.motivo}`}
                        >
                          <IconBan className="h-3 w-3 shrink-0" />
                          excluída, mas necessária
                        </span>
                      )}
                    </li>
                  ))}
                </ul>

                {/* Adicionar matéria a ESTE semestre (TASK-50). A lista é o que
                    ainda falta para integralizar, agrupado por categoria — o
                    aluno escolhe pelo que falta, não decorando código. */}
                <div className="relative mt-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setAdicionandoEm(adicionandoEm === s.semestre ? null : s.semestre)
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-zinc-300 px-2.5 py-1 font-display text-[11px] font-bold text-zinc-500 transition-colors hover:border-utfpr-500 hover:text-zinc-900 dark:border-zinc-700 dark:hover:text-white"
                  >
                    <IconPlus className="h-3 w-3 shrink-0" />
                    <span>Adicionar matéria neste semestre</span>
                  </button>
                  {adicionandoEm === s.semestre && (
                    <div className="absolute left-0 top-full z-30 mt-1 max-h-80 w-96 max-w-[90vw] overflow-y-auto rounded-2xl border-2 border-utfpr-500/40 bg-white p-2 shadow-lg dark:bg-zinc-900">
                      {faltantesPorCategoria.length === 0 ? (
                        <p className="p-2 text-xs font-semibold text-zinc-500">
                          Nada pendente: o plano já cobre tudo o que o curso exige.
                        </p>
                      ) : (
                        faltantesPorCategoria.map(([cat, lista]) => (
                          <div key={cat} className="mb-1.5">
                            <p className="px-1.5 py-1 font-display text-xs font-medium text-zinc-400">
                              {ROTULO_CURTO[cat]} ·{" "}
                              {lista.horasFaltantes > 0
                                ? `faltam ${lista.horasFaltantes}h`
                                : "já fechada, o que entrar passa do mínimo"}
                            </p>
                            {lista.disciplinas.slice(0, 40).map((alt) => (
                              <button
                                key={alt.codigo}
                                type="button"
                                onClick={() => {
                                  moverParaSemestre(alt.codigo, s.semestre);
                                  setAdicionandoEm(null);
                                }}
                                className="block w-full cursor-pointer rounded-xl px-2 py-1.5 text-left text-xs font-semibold text-zinc-700 hover:bg-utfpr-500/15 dark:text-zinc-200"
                              >
                                {nomeLegivel(alt.nome)}
                                <span className="ml-1.5 font-mono text-[10px] text-zinc-400">
                                  {alt.codigo} · {alt.horas.total}h
                                </span>
                              </button>
                            ))}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Botão de importação para Planejamento (quando o semestre tem oferta disponível, ex: 2026-2) */}
                {ofertaDoSemestre && props.onImportarGrade && (
                  <div className="mt-4 border-t border-zinc-200/60 pt-3.5 dark:border-zinc-800">
                    {!menuOpen ? (
                      <button
                        type="button"
                        onClick={() => setMenuImportacaoSemestre(s.semestre)}
                        className="inline-flex items-center gap-2 rounded-xl bg-utfpr-500/15 border border-utfpr-500/40 px-3.5 py-2 font-display text-xs font-bold text-zinc-900 transition-colors hover:bg-utfpr-500/25 dark:bg-utfpr-500/10 dark:text-amber-300 cursor-pointer"
                      >
                        <IconDownload className="h-4 w-4 text-utfpr-600 dark:text-utfpr-400 shrink-0" />
                        <span>Importar para Planejamento de Matrícula ({s.semestre.replace("-", "/")})</span>
                      </button>
                    ) : (
                      <div className="rounded-xl border-2 border-utfpr-500/40 bg-white p-3.5 dark:border-utfpr-500/40 dark:bg-zinc-900 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between gap-2 border-b border-zinc-200/80 pb-2.5 mb-3 dark:border-zinc-800">
                          <div className="flex items-center gap-2">
                            <IconCalendar className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
                            <span className="font-display text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100">
                              Selecione para qual Grade de {s.semestre.replace("-", "/")} deseja importar:
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setMenuImportacaoSemestre(null)}
                            className="rounded-lg p-1 text-xs font-bold text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                            title="Cancelar importação"
                          >
                            <IconX className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {["A", "B", "C"].map((g) => {
                            const selecaoExistente = props.todasCestasPorSemestre?.[s.semestre]?.[g] ?? [];
                            const temMatrias = selecaoExistente.length > 0;

                            return (
                              <button
                                key={g}
                                type="button"
                                onClick={() => {
                                  const novaSelecao = converterParaSelecao(s.disciplinas, ofertaDoSemestre, matriz);
                                  props.onImportarGrade?.(s.semestre, g, novaSelecao);
                                  setMenuImportacaoSemestre(null);
                                }}
                                className={`group flex flex-col items-start justify-between rounded-xl border p-3 text-left transition-colors duration-200 cursor-pointer ${
                                  temMatrias
                                    ? "border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 hover:border-amber-500 dark:border-amber-500/40 dark:bg-amber-950/40 dark:hover:bg-amber-900/60"
                                    : "border-zinc-200/90 bg-white hover:border-emerald-500/60 hover:bg-emerald-500/10 dark:border-zinc-800 dark:bg-zinc-800/60 dark:hover:border-emerald-500/50 dark:hover:bg-emerald-950/40"
                                }`}
                              >
                                <div className="flex w-full items-center justify-between gap-2">
                                  <span className="font-display text-sm font-bold text-zinc-900 dark:text-white group-hover:text-utfpr-600 dark:group-hover:text-utfpr-400 transition-colors">
                                    Grade {g}
                                  </span>
                                  <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                    temMatrias
                                      ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                                      : "bg-zinc-100 text-zinc-500 dark:bg-zinc-700 dark:text-zinc-300 group-hover:bg-emerald-500/20 group-hover:text-emerald-700 dark:group-hover:text-emerald-300"
                                  }`}>
                                    {temMatrias ? "Ocupada" : "Vazia"}
                                  </span>
                                </div>

                                <div className="mt-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 leading-tight">
                                  {temMatrias ? (
                                    <span className="text-amber-700 dark:text-amber-300 font-semibold flex items-center gap-1">
                                      <IconWarning className="h-3.5 w-3.5 shrink-0 inline align-[-0.1em]" />
                                      Sobrescrever ({selecaoExistente.length} {selecaoExistente.length === 1 ? "turma" : "turmas"})
                                    </span>
                                  ) : (
                                    <span className="text-zinc-500 dark:text-zinc-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                      Pronta para receber a grade projetada
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </section>

      {resultado.trilhasFechadas.length > 0 && (
        <section className="rounded-xl border border-indigo-300/60 bg-indigo-50/60 p-4 dark:border-indigo-800/60 dark:bg-indigo-950/30">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xs font-medium text-indigo-700 dark:text-indigo-300">
              Trilhas validadas ao fim da projeção
            </h3>
            <span
              className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                resultado.trilhasFechadas.length >= resultado.trilhasExigidas
                  ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                  : "bg-red-500/20 text-red-800 dark:text-red-300"
              }`}
            >
              {resultado.trilhasFechadas.length} de {resultado.trilhasExigidas}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-indigo-900/70 dark:text-indigo-200/70">
            O bloco optativo exige {resultado.trilhasExigidas} {resultado.trilhasExigidas === 1 ? "trilha validada" : "trilhas validadas"} e a carga horária
            total definida pela matriz. Horas acima do mínimo de uma trilha continuam contando para
            esse bloco.
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {resultado.trilhasFechadas.map((t) => (
              <li
                key={t.conjunto}
                className="rounded-lg border border-indigo-300/60 bg-white px-2.5 py-1 font-display text-xs font-bold text-indigo-900 dark:border-indigo-800/60 dark:bg-zinc-900 dark:text-indigo-200"
              >
                {nomeLegivel(t.nome)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="pb-4 text-center text-xs leading-relaxed text-zinc-400 dark:text-zinc-500">
        Projeção baseada na matriz {matriz.matriz} e na oferta observada em{" "}
        {ofertas.map((o) => formatarSemestre(o.semestre)).join(" e ")}. Cada semestre futuro herda
        os horários da oferta real mais recente de mesma paridade (2027.1 espelha 2026.1, 2027.2
        espelha 2026.2), e o motor só agenda uma disciplina se houver turma sem choque com as que
        já entraram no mesmo semestre. Disciplinas de trilha sem oferta registrada ficam fora do
        plano. Confirme sempre no Portal do Aluno.
      </p>

      <ModalExplicacaoCalculos
        aberto={explicacaoAberta}
        onFechar={() => setExplicacaoAberta(false)}
        id="modalExplicacaoCalculosSimulador"
      />

      {/* Etiqueta que segue o ponteiro durante o arrasto (TASK-50). No toque ela
          é o único retorno visual do gesto: o dedo cobre a origem, e sem isso o
          aluno não saberia que está arrastando alguma coisa. `pointer-events-none`
          é essencial — do contrário ela mesma seria o alvo de elementFromPoint. */}
      {arrasto && (
        <div
          className="pointer-events-none fixed z-50 max-w-[70vw] truncate rounded-xl border-2 border-utfpr-500 bg-white px-2.5 py-1 font-display text-xs font-bold text-zinc-900 shadow-lg dark:bg-zinc-900 dark:text-white"
          style={{ left: arrasto.x + 12, top: arrasto.y + 12 }}
        >
          {nomeLegivel(arrasto.nome)}
        </div>
      )}

      {/* Prévia da grade de um semestre projetado. Fica sempre
          montado e só alterna `aberto`, como o ModalExplicacaoCalculos: nascer
          já aberto faz o StrictMode repetir o efeito da camada de histórico, e o
          "voltar" falso fecha o modal na mesma hora. */}
      {(() => {
        const s = resultado.semestres.find((x) => x.semestre === gradeAberta);
        const itens = s ? gradePorSemestre.get(s.semestre) ?? [] : [];
        const naGrade = new Set(itens.map((x) => x.codigoMatriz));
        return (
          <ModalGradeProjetada
            aberto={Boolean(s)}
            semestre={s?.semestre ?? ""}
            semestreReferencia={s?.semestreReferencia ?? null}
            itens={itens}
            semHorario={(s?.disciplinas ?? [])
              .filter((d) => !naGrade.has(d.codigo) && !d.codigo.startsWith("PLACEHOLDER_") && d.codigo !== "EXTENSAO")
              .map((d) => ({
                codigo: d.codigo,
                nome: d.nome,
                motivo: d.ocupaVaga
                  ? "Sem turma com horário na oferta usada como base"
                  : "Fora da grade, não ocupa horário de aula",
              }))}
            vocabulario={vocabularioDocentes}
            onFechar={() => setGradeAberta(null)}
          />
        );
      })()}
    </div>
  );
}
