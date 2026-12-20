import { localDoHorario, ROTULO_ONLINE } from "../../domain/motor/modalidade";
import { useMemo, useState, useRef } from "react";
import type { Matriz, OfertaSemestre, PerfilAluno, Turma } from "../../domain/tipos";
import { listarElegiveis, type Elegivel } from "../../domain/motor/elegiveis";
import {
  horariosUnicos,
  rotuloSlot,
  haveriaConflito,
  verificarChoqueAoAdicionar,
  type ItemGrade,
} from "../../domain/motor/grade";
import { useToasts } from "../toasts/contexto";
import { avisarChoque } from "../toasts/avisos";
import {
  faixaDoSlot,
  PRIMEIRO_SLOT,
  rotuloDoSlot,
  SLOTS_ORDENADOS,
  ULTIMO_SLOT,
} from "../../domain/horarios";
import { turmaViolaJanela, turmaViolaTurnos } from "../../domain/motor/grade-magica";
import type { SelecaoTurma } from "../App";
import { itensDaSelecao, type PreviewTurma } from "../MiniGrade";
import { EXIGE_HISTORICO } from "../SidebarNavegacao";
import { Badge, Botao, Card, EtiquetaOnline, EtiquetaSemHorario, MenuOrdenacao, BalaoProgressoHover, SeloSoInclusao, useIsMobile } from "../componentes";
import { explicacaoInclusao, faseDoCodigo } from "../../domain/motor/faseDaTurma";
import { tipoSemHorario } from "../../domain/motor/semHorario";
import { obterCargaHoraria } from "../../domain/motor/progressoGrade";
import {
  IconBarChart,
  IconCheck,
  IconEye,
  IconFilter,
  IconLock,
  IconPin,
  IconPlus,
  IconTrash,
  IconWarning,
  IconGrade,
} from "../icons";
import { renderizarTextoComCodigos } from "./Situacao";
import {
  creditaExtensao,
  descricaoDoCurso,
  ehGrupoOpcao,
  ehTrilha,
  categoriaSimples,
} from "../../domain/cursos";
import { nomeLegivel } from "../textos";
import { useAbrirFicha } from "../feedback/abrirFicha";

type Grupo = "todas" | "obrigatorias" | "estrato2" | "opcoes" | "trilhas" | "humanidades";

function grupoDe(e: Elegivel, matriz: Matriz): Grupo {
  const c = e.disciplina.conjunto;
  if (c === null) return "obrigatorias";
  const curso = descricaoDoCurso(matriz);
  const cat = categoriaSimples(curso, c);
  if (cat?.id === "segundoEstrato") return "estrato2";
  if (cat?.id === "humanidades") return "humanidades";
  // grupo de escolha não é trilha: sem esta linha, as 168 optativas de escolha
  // da 968 apareceriam no sub-filtro de trilhas, que é do 3º estrato
  if (ehGrupoOpcao(curso, c)) return "opcoes";
  return "trilhas";
}

function normalizarBusca(valor: string): string {
  return valor
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/** Busca pelo código curricular, pelo código real da oferta ou por equivalente. */
export function elegivelCorrespondeBusca(e: Elegivel, busca: string): boolean {
  const termo = normalizarBusca(busca);
  if (!termo) return true;

  const codigos = [
    e.disciplina.codigo,
    e.oferta?.codigo,
    ...e.disciplina.equivalentes.map((equivalente) => equivalente.codigo),
  ].filter((codigo): codigo is string => Boolean(codigo));
  if (codigos.some((codigo) => normalizarBusca(codigo).includes(termo))) return true;

  if (normalizarBusca(e.disciplina.nome).includes(termo)) return true;
  if (e.oferta && normalizarBusca(e.oferta.nome).includes(termo)) return true;
  return Boolean(
    e.oferta?.turmas.some((turma) =>
      normalizarBusca(turma.professores_raw || "").includes(termo),
    ),
  );
}

function CardDisciplinaPossoCursar({
  e,
  selecao,
  alternarTurma,
  onPreview,
  onAbrirMobilePreview,
  filtrarConflitos = false,
  itensSelecao = [],
  matriz,
  perfil,
  turmaNoHorario = () => true,
  fonte,
}: {
  e: Elegivel;
  /** fonte da oferta, para a etiqueta dizer de onde veio a classificação (TASK-98) */
  fonte?: string;
  selecao: SelecaoTurma[];
  alternarTurma: (codDisciplina: string, codTurma: string) => void;
  onPreview: (p: PreviewTurma | null) => void;
  onAbrirMobilePreview?: (p: PreviewTurma) => void;
  filtrarConflitos?: boolean;
  itensSelecao?: ItemGrade[];
  matriz?: Matriz;
  perfil?: PerfilAluno | null;
  /** filtro de turno e janela vindo do painel de filtros (TASK-49) */
  turmaNoHorario?: (t: Turma) => boolean;
}) {
  const isMobile = useIsMobile();
  const abrirFicha = useAbrirFicha();
  const temHistorico = Boolean(perfil && perfil.cursadas && perfil.cursadas.length > 0);
  const [statusHoverTurma, setStatusHoverTurma] = useState<string | null>(null);
  const [progressoCarregadoTurma, setProgressoCarregadoTurma] = useState<string | null>(null);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const iniciarHoverStatus = (chave: string) => {
    if (!temHistorico) return;
    setStatusHoverTurma(chave);
    setProgressoCarregadoTurma(null);
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => {
      setProgressoCarregadoTurma(chave);
    }, 1000);
  };

  const cancelarHoverStatus = () => {
    setStatusHoverTurma(null);
    setProgressoCarregadoTurma(null);
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
  };

  const [expandido, setExpandido] = useState(false);

  // Identidade usada em `selecao`: a mesma que a Grade Mágica já usa
  // (grade-magica.ts). Precisa ser o código da OFERTA, não o canônico da
  // matriz — em Eng. Comp. a turma quase sempre abre sob um código
  // equivalente (ex.: matriz declara CSW42, a turma só existe como ELEW33).
  // `itensDaSelecao` resolve por código exato contra `oferta.disciplinas`,
  // que não conhece o código canônico; gravar o canônico em `selecao` faz a
  // seleção marcar em Posso Cursar mas nunca aparecer na Grade.
  const codIdentificador = e.oferta?.codigo ?? e.disciplina.codigo;

  const { turmasBSI } = useMemo(() => {
    if (!e.oferta || e.oferta.turmas.length === 0) {
      return { turmasBSI: [] };
    }
    const todas = e.oferta.turmas.filter((t) => {
      const marcada = selecao.some(
        (s) => s.codDisciplina === codIdentificador && s.codTurma === t.codigo,
      );
      // turma já escolhida nunca some da lista: o aluno perderia de vista o que
      // ele mesmo marcou e não teria como desmarcar
      if (marcada) return true;
      if (!turmaNoHorario(t)) return false;
      if (!filtrarConflitos) return true;
      return !haveriaConflito(itensSelecao, e.oferta!, t);
    });

    return { turmasBSI: todas };
  }, [e.oferta, filtrarConflitos, selecao, itensSelecao, codIdentificador, turmaNoHorario]);

  // As turmas da linha vêm todas do mesmo código, então a fase vale para ela toda (TASK-77)
  const soInclusao =
    !!matriz && !!e.oferta && e.oferta.turmas.length > 0 && faseDoCodigo(matriz, codIdentificador) === "inclusao";

  return (
    <>
    <Card classe="item-lista-longa flex flex-col justify-start !p-0 overflow-hidden">
      {/* Alterna as turmas. Tem papel de botão e responde a Enter e espaço:
          como div clicável pura, ficava fora do alcance de quem usa teclado. */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expandido}
        onClick={() => setExpandido(!expandido)}
        onKeyDown={(ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            setExpandido(!expandido);
          }
        }}
        className="cursor-pointer select-none p-4 transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 group"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-utfpr-600 dark:group-hover:text-utfpr-400 transition-colors">
            <span
              title={`${e.disciplina.codigo} · ${nomeLegivel(e.disciplina.nome)}`}
              className="font-mono text-xs font-semibold text-zinc-400 mr-1.5 cursor-help underline decoration-dotted decoration-zinc-400"
            >
              {e.disciplina.codigo}
            </span>
            {nomeLegivel(e.disciplina.nome)}
          </div>
          {e.oferta && e.oferta.turmas.length > 0 && (
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors group-hover:bg-zinc-100 group-hover:text-zinc-900 dark:text-zinc-400 dark:group-hover:bg-zinc-800 dark:group-hover:text-white"
            >
              <svg
                viewBox="0 0 12 12"
                className={`h-3.5 w-3.5 transition-transform duration-150 ${expandido ? "rotate-180" : ""}`}
              >
                <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge tom={e.categoria === "obrigatória" ? "acento" : "neutro"}>
            {e.categoria}
          </Badge>
          {e.disciplina.periodo > 0 && <Badge>{e.disciplina.periodo}º período</Badge>}
          <Badge>{e.disciplina.horas.total}h</Badge>
          {creditaExtensao(matriz, e.disciplina) && (
            <Badge>extensionista</Badge>
          )}
          {e.conclusao && (
            <Badge tom="ok" icon={<IconCheck className="h-3 w-3" />}>
              {e.conclusao === "presumida" ? "contada como aprovada" : "já cursada"}
            </Badge>
          )}
          {e.jaMatriculada && (
            <Badge tom="acento" icon={<IconCheck className="h-3 w-3" />}>
              matriculada
            </Badge>
          )}
          {soInclusao && <SeloSoInclusao />}
          {e.motivoBloqueio && (
            <span title={e.motivoBloqueio} className="cursor-help">
              <Badge tom="alerta" icon={<IconWarning className="h-3 w-3" />}>pré-requisito pendente</Badge>
            </span>
          )}
        </div>
      </div>

      {expandido && (
        <div className="p-4 pt-0 border-t border-zinc-100 dark:border-zinc-800/80 space-y-2 mt-1">
          {soInclusao && (
            <div className="flex items-start gap-2 rounded-xl border border-zinc-200 bg-white p-2.5 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
              <IconWarning className="text-amber-600 dark:text-amber-400 h-4 w-4 shrink-0" />
              <span>{explicacaoInclusao(codIdentificador, matriz!)}</span>
            </div>
          )}
          {/* Aviso, e não mais bloqueio (TASK-45): a lista de turmas segue logo
              abaixo e a adição está liberada. O vermelho saiu junto com o
              bloqueio — quem lê precisa entender que é pendência a conferir no
              Portal, não porta fechada. */}
          {e.motivoBloqueio && (
            <div className="flex items-start gap-2 rounded-xl border border-zinc-200 bg-white p-2.5 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
              <IconWarning className="text-amber-600 dark:text-amber-400 h-4 w-4 shrink-0" />
              <span>{matriz ? renderizarTextoComCodigos(e.motivoBloqueio, matriz) : e.motivoBloqueio}</span>
            </div>
          )}
          {e.oferta ? (
            <>
              {turmasBSI.length > 0 ? (
                <ul className="space-y-2">
                  {turmasBSI.map((t) => {
                    const marcada = selecao.some(
                      (s) => s.codDisciplina === codIdentificador && s.codTurma === t.codigo,
                    );
                    return (
                      <li
                        key={t.codigo}
                        onMouseEnter={() => onPreview({ disciplina: e.oferta!, turma: t })}
                        onMouseLeave={() => onPreview(null)}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                          marcada
                            ? "border-utfpr-500/60 bg-utfpr-500/15 dark:bg-utfpr-500/10"
                            : "border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
                        }`}
                      >
                        <div
                          className="flex min-w-0 flex-1 basis-full cursor-pointer items-center gap-3 select-none sm:basis-0"
                          onClick={() => alternarTurma(codIdentificador, t.codigo)}
                        >
                          <input
                            type="checkbox"
                            checked={marcada}
                            onChange={() => {}}
                            className="h-4 w-4 rounded border-zinc-300 accent-utfpr-500 dark:border-zinc-700 pointer-events-none"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100">
                                {t.codigo}
                              </span>
                              <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                {t.professores_raw || "Professor a definir"}
                              </span>
                              {Array.from(new Set(horariosUnicos(t).map((h) => localDoHorario(h))))
                                .filter(Boolean)
                                .map((s) => s === ROTULO_ONLINE ? (
                                  <EtiquetaOnline
                                    key={s}
                                    fonte={fonte}
                                    classe="rounded bg-zinc-200 px-1.5 py-0.5 font-sans text-[10px] font-bold text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300"
                                  />
                                ) : (
                                  <span
                                    key={s}
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                      s === "Ecoville" || s === "Neoville"
                                        ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                                        : "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300"
                                    }`}
                                  >
                                    <IconPin className="inline h-4 w-4 shrink-0 align-[-0.2em]" /> {s}
                                  </span>
                                ))}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                              {(() => {
                                const tipo = tipoSemHorario(e.oferta!, t, e.disciplina.modelo);
                                return tipo ? <EtiquetaSemHorario tipo={tipo} fonte={fonte} /> : null;
                              })()}
                              {horariosUnicos(t).map((h, idx) => {
                                const f = faixaDoSlot(h.turno, h.aula);
                                return (
                                  <span
                                    key={idx}
                                    title={f ? `${f.inicio}–${f.fim}` : undefined}
                                    className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800"
                                  >
                                    {rotuloSlot(h)}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5">
                          {isMobile && (
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                const p = { disciplina: e.oferta!, turma: t };
                                onPreview(p);
                                if (onAbrirMobilePreview) onAbrirMobilePreview(p);
                              }}
                              className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-50 px-2.5 py-1 text-xs font-bold text-zinc-700 hover:bg-utfpr-500 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-utfpr-400 dark:hover:text-zinc-950 transition-colors cursor-pointer"
                              title="Espiar nesta turma na grade (ideal no celular ou para teste rápido)"
                            >
                              <IconEye className="h-4 w-4 shrink-0" />
                              <span>Espiar</span>
                            </button>
                          )}
                          {temHistorico && (
                            <div
                              className="relative inline-block"
                              onMouseEnter={() => iniciarHoverStatus(t.codigo)}
                              onMouseLeave={cancelarHoverStatus}
                            >
                              <button
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  if (statusHoverTurma === t.codigo) {
                                    cancelarHoverStatus();
                                  } else {
                                    setStatusHoverTurma(t.codigo);
                                    setProgressoCarregadoTurma(t.codigo);
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-50 px-2.5 py-1 text-xs font-bold text-zinc-700 hover:bg-utfpr-500 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-utfpr-400 dark:hover:text-zinc-950 transition-colors cursor-pointer"
                                title="Status de progresso desta matéria no currículo"
                              >
                                <IconBarChart className="h-4 w-4 shrink-0" />
                                <span>Status</span>
                              </button>
                              {statusHoverTurma === t.codigo && (
                                <BalaoProgressoHover
                                  codigoDisciplina={e.disciplina.codigo}
                                  nomeDisciplina={nomeLegivel(e.disciplina.nome)}
                                  cargaHoraria={obterCargaHoraria(e.disciplina, matriz)}
                                  perfil={perfil}
                                  matriz={matriz}
                                  posicao="superior"
                                  carregando={progressoCarregadoTurma !== t.codigo}
                                />
                              )}
                            </div>
                          )}
                          <Botao
                            variante={marcada ? "sutil" : "neutro"}
                            onClick={(evt) => {
                              evt.stopPropagation();
                              alternarTurma(codIdentificador, t.codigo);
                            }}
                            classe={`!px-2.5 !py-1 text-xs ${marcada ? "!text-red-600 hover:!bg-red-50 dark:hover:!bg-red-950/40" : ""}`}
                          >
                            {marcada ? (
                              <>
                                <IconTrash className="h-3.5 w-3.5" />
                                <span>remover</span>
                              </>
                            ) : (
                              <>
                                <IconPlus className="h-3.5 w-3.5" />
                                <span>adicionar</span>
                              </>
                            )}
                          </Botao>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-zinc-400 italic">Nenhuma turma exibida para seus filtros.</p>
              )}
            </>
          ) : (
            <p className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
              Sem turma ofertada no semestre ativo
            </p>
          )}
          {/* Fora do cabeçalho que expande, para não pôr um botão dentro do outro (TASK-65). */}
          <div className="flex justify-end pt-1">
            <Botao
              variante="sutil"
              onClick={() => abrirFicha(e.disciplina.codigo, "materias-abertas")}
              classe="min-h-11 text-xs"
            >
              Ver ficha
            </Botao>
          </div>
        </div>
      )}

    </Card>
    </>
  );
}

export function TelaPossoCursar(props: {
  perfil: PerfilAluno | null;
  matriz: Matriz;
  oferta: OfertaSemestre;
  selecao: SelecaoTurma[];
  setSelecao: (s: SelecaoTurma[]) => void;
  onPreview: (p: PreviewTurma | null) => void;
  onAbrirMobilePreview?: (p: PreviewTurma) => void;
  filtrarConflitos?: boolean;
  onAbrirGradeMagica?: () => void;
}) {
  const { perfil, matriz, oferta, selecao, setSelecao, onPreview, onAbrirMobilePreview, filtrarConflitos = false, onAbrirGradeMagica } = props;
  const [busca, setBusca] = useState("");
  const [ordenacao, setOrdenacao] = useState<string>("az");
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [soOfertadas, setSoOfertadas] = useState(true);
  const [soLiberadas, setSoLiberadas] = useState(true);
  const [mostrarConcluidas, setMostrarConcluidas] = useState(false);
  const [grupo, setGrupo] = useState<Grupo>("todas");
  const [trilha, setTrilha] = useState<string>("todas");
  // Turno e janela de aulas (TASK-49), as mesmas travas da Sugestão de Grade.
  const [naoManha, setNaoManha] = useState(false);
  const [naoTarde, setNaoTarde] = useState(false);
  const [naoNoite, setNaoNoite] = useState(false);
  const [aulaInicial, setAulaInicial] = useState(PRIMEIRO_SLOT);
  const [aulaFinal, setAulaFinal] = useState(ULTIMO_SLOT);
  const toasts = useToasts();
  const curso = descricaoDoCurso(matriz);
  const grupos = useMemo<[Grupo, string][]>(() => [
    ["todas", "Todas"],
    ["obrigatorias", "Obrigatórias"],
    ...curso.categorias.filter((c) => c.id === "segundoEstrato").map(() => ["estrato2", "2º Estrato"] as [Grupo, string]),
    ...(curso.gruposOpcao?.length ? [["opcoes", curso.rotuloOpcoes ?? "Opções"] as [Grupo, string]] : []),
    ["trilhas", curso.matriz === 981 ? "Trilhas" : "Optativas"],
    ...curso.categorias.filter((c) => c.id === "humanidades").map(() => ["humanidades", "Humanidades"] as [Grupo, string]),
  ], [curso]);

  const elegiveis = useMemo(
    () => listarElegiveis(perfil, matriz, oferta, { incluirConcluidas: mostrarConcluidas }),
    [perfil, matriz, oferta, mostrarConcluidas],
  );

  const itensSelecao = useMemo(() => itensDaSelecao(oferta, selecao), [oferta, selecao]);

  // progresso de horas por trilha (do próprio histórico) para o sub-filtro
  const horasTrilha = useMemo(() => {
    const m = new Map<string, { cursada: number; exigida: number }>();
    if (!perfil) return m;
    for (const r of perfil.resumoConjuntos) {
      if (ehTrilha(descricaoDoCurso(matriz), r.conjunto)) {
        m.set(r.conjunto, { cursada: r.chCursadaAprovada, exigida: r.chObrigatoria });
      }
    }
    return m;
  }, [perfil]);

  const trilhasDisponiveis = useMemo(() => {
    const vistos = new Map<string, string>(); // conjunto -> nome
    for (const e of elegiveis) {
      if (grupoDe(e, matriz) === "trilhas") {
        vistos.set(String(e.disciplina.conjunto), e.categoria);
      }
    }
    return [...vistos.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [elegiveis]);

  // Janela invertida é pedido incoerente, não filtro: ignorar é melhor que
  // devolver lista vazia sem o aluno entender por quê. O aviso na tela diz isso.
  const janelaInvertida =
    SLOTS_ORDENADOS.indexOf(aulaInicial) > SLOTS_ORDENADOS.indexOf(aulaFinal);
  const restricaoHorario = useMemo(
    () => ({
      naoManha,
      naoTarde,
      naoNoite,
      aulaInicial: janelaInvertida ? PRIMEIRO_SLOT : aulaInicial,
      aulaFinal: janelaInvertida ? ULTIMO_SLOT : aulaFinal,
    }),
    [naoManha, naoTarde, naoNoite, aulaInicial, aulaFinal, janelaInvertida],
  );
  const horarioFiltrado =
    naoManha || naoTarde || naoNoite || aulaInicial !== PRIMEIRO_SLOT || aulaFinal !== ULTIMO_SLOT;

  /** A turma cabe no turno e na janela que o aluno pediu? */
  const turmaNoHorario = useMemo(
    () => (t: Turma) =>
      !horarioFiltrado ||
      (!turmaViolaTurnos(t, restricaoHorario) && !turmaViolaJanela(t, restricaoHorario)),
    [horarioFiltrado, restricaoHorario],
  );

  const filtrados = useMemo(() => {
    const buscaLimpa = busca
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

    const lista = elegiveis.filter((e) => {
      // 1. Ofertadas
      if (soOfertadas && (!e.oferta || e.oferta.turmas.length === 0)) {
        return false;
      }
      // 2. Liberadas por pré-requisito
      if (soLiberadas && e.motivoBloqueio !== null) {
        return false;
      }
      // 3. Grupo curricular
      if (grupo !== "todas" && grupoDe(e, matriz) !== grupo) {
        return false;
      }
      if (grupo === "trilhas" && trilha !== "todas" && String(e.disciplina.conjunto) !== trilha) {
        return false;
      }
      // 4. Busca por código curricular, código da oferta, equivalente, nome ou professor
      if (buscaLimpa && !elegivelCorrespondeBusca(e, buscaLimpa)) return false;
      // 4.5. Turno e janela de aulas: some a matéria que não tem nenhuma turma
      // no horário pedido. Matéria sem turma nenhuma (TCC, estágio) não é
      // afetada — ela não tem horário para violar.
      if (horarioFiltrado && e.oferta && e.oferta.turmas.length > 0) {
        if (!e.oferta.turmas.some(turmaNoHorario)) return false;
      }
      // 5. Filtro de conflitos de horário (se ativo e a matéria tem turmas)
      if (filtrarConflitos && e.oferta && e.oferta.turmas.length > 0) {
        const temMarcada = selecao.some((s) => s.codDisciplina === (e.oferta?.codigo ?? e.disciplina.codigo));
        if (temMarcada) return true;
        const temCompativel = e.oferta.turmas.some((t) => !haveriaConflito(itensSelecao, e.oferta!, t));
        if (!temCompativel) return false;
      }
      return true;
    });

    // Ordenação (Item 14)
    return lista.sort((a, b) => {
      const nomeA = a.disciplina.nome;
      const nomeB = b.disciplina.nome;
      const chA = a.disciplina.horas.total;
      const chB = b.disciplina.horas.total;
      const perA = a.disciplina.periodo || 99;
      const perB = b.disciplina.periodo || 99;

      if (ordenacao === "az") return nomeA.localeCompare(nomeB, "pt-BR");
      if (ordenacao === "za") return nomeB.localeCompare(nomeA, "pt-BR");
      if (ordenacao === "ch_desc") return chB - chA || nomeA.localeCompare(nomeB, "pt-BR");
      if (ordenacao === "ch_asc") return chA - chB || nomeA.localeCompare(nomeB, "pt-BR");
      if (ordenacao === "per_asc") return perA - perB || nomeA.localeCompare(nomeB, "pt-BR");
      if (ordenacao === "per_desc") return perB - perA || nomeA.localeCompare(nomeB, "pt-BR");
      return 0;
    });
  }, [elegiveis, soOfertadas, soLiberadas, grupo, trilha, busca, filtrarConflitos, selecao, itensSelecao, ordenacao, horarioFiltrado, turmaNoHorario]);

  function alternarTurma(codDisciplina: string, codTurma: string) {
    const existe = selecao.find(
      (s) => s.codDisciplina === codDisciplina && s.codTurma === codTurma,
    );
    if (existe) {
      setSelecao(selecao.filter((s) => s !== existe));
      return;
    }

    // Trocar de turma dentro da mesma matéria substitui a anterior: ela sai da
    // conta antes de checar o choque, senão a matéria conflitaria consigo mesma.
    const semEssaDisciplina = selecao.filter((s) => s.codDisciplina !== codDisciplina);
    const bloqueio = verificarChoqueAoAdicionar(
      oferta,
      semEssaDisciplina,
      codDisciplina,
      codTurma,
    );
    if (bloqueio) {
      avisarChoque(toasts, bloqueio);
      return;
    }

    setSelecao([...semEssaDisciplina, { codDisciplina, codTurma }]);
  }

  return (
    <div className="space-y-4">
      {/* Busca e filtros no MESMO bloco: abrir os filtros expande este cartão
          para baixo, em vez de fazer nascer um segundo cartão solto. Eram duas
          caixas falando da mesma coisa. */}
      <div className="rounded-xl border border-zinc-200 bg-white text-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center gap-2 p-3">
        <div className="contents">
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar matéria, código ou professor…"
            aria-label="Buscar matéria, código ou professor"
            className="min-h-11 min-w-0 flex-1 basis-60 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm focus:border-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-300"
          />
          <button
            type="button"
            onClick={() => setFiltrosAbertos(!filtrosAbertos)}
            aria-expanded={filtrosAbertos}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors ${
              filtrosAbertos || grupo !== "todas" || !soOfertadas || !soLiberadas || (perfil && mostrarConcluidas) || horarioFiltrado
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            <IconFilter className="h-4 w-4" />
            <span>Filtros</span>
          </button>
          <MenuOrdenacao valor={ordenacao} onMudar={setOrdenacao} />
          {onAbrirGradeMagica && (
            /* A sugestão parte do que o aluno já cumpriu: em Modo Livre não há
               histórico para basear a recomendação, então fica travada. Volta a
               abrir assim que um histórico for importado nas Configurações. */
            <button
              onClick={() => perfil && onAbrirGradeMagica()}
              disabled={!perfil}
              type="button"
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-colors ${
                perfil
                  ? "bg-utfpr-500 text-zinc-950 hover:bg-utfpr-400 cursor-pointer"
                  : "border border-zinc-200 bg-zinc-100 text-zinc-400 cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-500"
              }`}
              title={perfil ? "Preenchimento com Sugestão de Grade" : EXIGE_HISTORICO}
            >
              {perfil ? <IconGrade className="h-4 w-4 shrink-0" /> : <IconLock className="h-4 w-4 shrink-0" />}
              <span className="hidden sm:inline">Sugestão de Grade</span>
              <span className="sm:hidden">Sugestão</span>
            </button>
          )}
        </div>

        <div className="ml-auto whitespace-nowrap px-1 text-xs text-zinc-500 dark:text-zinc-400" aria-live="polite">
          {filtrados.length} {filtrados.length === 1 ? "disciplina" : "disciplinas"}
        </div>
      </div>

      {filtrosAbertos && (
        <div className="animate-in fade-in space-y-3 border-t border-zinc-200/80 p-4 transition-colors dark:border-zinc-800/80">
          {/* grupos de categoria (Dropdown) */}
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="grupo-possocursar" className="font-display text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Categoria:
            </label>
            <select
              id="grupo-possocursar"
              value={grupo}
              onChange={(e) => {
                const id = e.target.value as Grupo;
                setGrupo(id);
                if (id !== "trilhas") setTrilha("todas");
              }}
              className="cursor-pointer rounded-xl border border-zinc-300 bg-white px-3.5 py-2 font-display text-xs font-bold text-zinc-900 transition-colors focus:border-utfpr-500 focus:outline-none focus:ring-2 focus:ring-utfpr-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white dark:focus:border-utfpr-400 min-w-[200px]"
            >
              {grupos.map(([id, rotulo]) => (
                <option key={id} value={id}>
                  {rotulo === "todas" ? "Todas as Categorias" : rotulo}
                </option>
              ))}
            </select>
          </div>

          {/* sub-filtro: só aparece com Trilhas selecionado */}
          {grupo === "trilhas" && (
            <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <span className="text-xs font-semibold text-zinc-400">
                {curso.matriz === 981 ? "Trilha:" : "Grupo optativo:"}
              </span>
              <select
                value={trilha}
                onChange={(e) => setTrilha(e.target.value)}
                className="cursor-pointer rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm font-semibold text-zinc-800 transition-colors focus:border-utfpr-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <option value="todas">
                  {curso.matriz === 981
                    ? `Todas as ${trilhasDisponiveis.length} trilhas`
                    : "Todas as trilhas e isoladas"}
                </option>
                {trilhasDisponiveis.map(([conjunto, nome]) => {
                  const h = horasTrilha.get(conjunto);
                  return (
                    <option key={conjunto} value={conjunto}>
                      {nome}
                      {h ? ` · ${Math.min(h.cursada, h.exigida)}/${h.exigida}h` : ""}
                    </option>
                  );
                })}
              </select>
              {trilha !== "todas" && horasTrilha.get(trilha) && (
                <Badge tom={horasTrilha.get(trilha)!.cursada >= horasTrilha.get(trilha)!.exigida ? "ok" : "acento"}>
                  {Math.min(horasTrilha.get(trilha)!.cursada, horasTrilha.get(trilha)!.exigida)}/
                  {horasTrilha.get(trilha)!.exigida}h cumpridas nesta trilha
                </Badge>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-5 border-t border-zinc-100 pt-3 text-sm font-medium dark:border-zinc-800">
            <label className="flex cursor-pointer items-center gap-2 text-zinc-700 select-none dark:text-zinc-300">
              <input
                type="checkbox"
                checked={soOfertadas}
                onChange={(e) => setSoOfertadas(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-utfpr-500 transition-colors dark:border-zinc-700"
              />
              <span>Com turma aberta em {oferta.semestre}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-zinc-700 select-none dark:text-zinc-300">
              <input
                type="checkbox"
                checked={soLiberadas}
                onChange={(e) => setSoLiberadas(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-utfpr-500 transition-colors dark:border-zinc-700"
              />
              <span>Liberadas (pré-requisitos cumpridos)</span>
            </label>
            {perfil && (
              <label className="flex cursor-pointer items-center gap-2 text-zinc-700 select-none dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={mostrarConcluidas}
                  onChange={(e) => setMostrarConcluidas(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 accent-utfpr-500 transition-colors dark:border-zinc-700"
                />
                <span>Mostrar já cursadas ou convalidadas</span>
              </label>
            )}
          </div>

          {/* Turnos e janela de aulas, as mesmas travas da Sugestão de Grade.
              Aqui elas agem em dois níveis: escondem a matéria que não tem
              nenhuma turma no horário pedido e, dentro do card, escondem as
              turmas que não servem — do contrário o aluno filtraria por noite e
              ainda veria turma de manhã na hora de escolher. */}
          <div className="space-y-2.5 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-display text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Turno:
              </span>
              {(
                [
                  ["M", "Manhã", naoManha, setNaoManha],
                  ["T", "Tarde", naoTarde, setNaoTarde],
                  ["N", "Noite", naoNoite, setNaoNoite],
                ] as const
              ).map(([id, rotulo, recusado, definir]) => (
                <label
                  key={id}
                  className="flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-700 select-none dark:text-zinc-300"
                >
                  <input
                    type="checkbox"
                    checked={!recusado}
                    onChange={(e) => definir(!e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 accent-utfpr-500 dark:border-zinc-700"
                  />
                  <span>{rotulo}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Horário:
              </span>
              <select
                value={aulaInicial}
                onChange={(e) => setAulaInicial(e.target.value)}
                className="cursor-pointer rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-bold text-zinc-900 focus:border-utfpr-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
              >
                {SLOTS_ORDENADOS.map((s) => (
                  <option key={s} value={s}>
                    A partir de {rotuloDoSlot(s)}
                  </option>
                ))}
              </select>
              <select
                value={aulaFinal}
                onChange={(e) => setAulaFinal(e.target.value)}
                className="cursor-pointer rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-bold text-zinc-900 focus:border-utfpr-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
              >
                {SLOTS_ORDENADOS.map((s) => (
                  <option key={s} value={s}>
                    Até {rotuloDoSlot(s)}
                  </option>
                ))}
              </select>
              {horarioFiltrado && (
                <button
                  type="button"
                  onClick={() => {
                    setNaoManha(false);
                    setNaoTarde(false);
                    setNaoNoite(false);
                    setAulaInicial(PRIMEIRO_SLOT);
                    setAulaFinal(ULTIMO_SLOT);
                  }}
                  className="cursor-pointer rounded-xl border border-zinc-300 px-3 py-1.5 font-display text-xs font-bold text-zinc-600 transition-colors hover:border-red-400 hover:text-red-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-red-300"
                >
                  Limpar horário
                </button>
              )}
            </div>
            {janelaInvertida && (
              <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
                A aula final vem antes da inicial, então a janela está sendo ignorada.
              </p>
            )}
          </div>
        </div>
      )}
      </div>

      <div className="space-y-4">
        {filtrados.map((e) => (
          <CardDisciplinaPossoCursar
            key={e.disciplina.codigo}
            fonte={oferta.fonte}
            e={e}
            selecao={selecao}
            alternarTurma={alternarTurma}
            onPreview={onPreview}
            onAbrirMobilePreview={onAbrirMobilePreview}
            filtrarConflitos={filtrarConflitos}
            itensSelecao={itensSelecao}
            matriz={matriz}
            perfil={perfil}
            turmaNoHorario={turmaNoHorario}
          />
        ))}
      </div>

    </div>
  );
}
