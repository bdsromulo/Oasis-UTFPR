// Modal "Turma de outro curso" do Planejamento (TASK-79, etapa 2 do desenho da
// fase da turma).
//
// Lista as turmas de todos os cursos do câmpus. A fase de cada matéria sai de
// `faseDoCodigo`, como na lista do curso. Código na matriz é de matrícula, o
// resto só da inclusão. O dono pediu em 21/12/2026 que as turmas do câmpus do
// aluno fiquem separadas das dos outros câmpus, que pouca gente usa.
import { useEffect, useMemo, useRef, useState } from "react";
import type { DisciplinaOfertada, Matriz, OfertaSemestre, SelecaoTurma } from "../../domain/tipos";
import { faseDoCodigo } from "../../domain/motor/faseDaTurma";
import { haveriaConflito, horariosUnicos, itensDaSelecao } from "../../domain/motor/grade";
import { ROTULO_SEM_HORARIO, tipoSemHorario } from "../../domain/motor/semHorario";
import {
  CAMPI_COM_TURMAS,
  campusDoCurso,
  carregarTurmasDoCampus,
  estaNaListaDoCurso,
  nomesDasRelacoes,
  selecaoDaTurma,
  semestreDaBase,
  turmaDaOferta,
  type DisciplinaDoCampus,
  type TurmaDoCampus,
  type TurmasDoCampus,
} from "../../domain/ofertas/turmasDoCampus";
import {
  abriuVaga,
  carregarVagasRestantes,
  historicoDaMateria,
  textoDoHistorico,
  type HistoricoDeVagas,
  type VagasRestantesDoSemestre,
} from "../../domain/ofertas/vagasRestantes";
import { formatarSemestre } from "../../domain/semestres";
import { escDaCamada, useCamadaHistorico } from "../hooks/useCamadaHistorico";
import { normalizarBusca } from "../comandos";
import { AbasSegmentadas, Badge, Botao, CarregadorPontos, Chevron, EtiquetaSoInclusao } from "../componentes";
import { IconCheck, IconX } from "../icons";
import { nomeLegivel } from "../textos";
import { resumoHorarios } from "./ModalGradeProjetada";
import { FiltroHorario, useFiltroHorario } from "./FiltroHorario";

const POR_VEZ = 30;

type Parte = "meu" | "outros";

interface LinhaTurma {
  t: TurmaDoCampus;
  conflito: boolean;
}

interface LinhaMateria {
  d: DisciplinaDoCampus;
  inclusao: boolean;
  /** a matéria também tem turma na lista do curso do aluno */
  naLista: boolean;
  /** vagas que sobraram no último relatório, só para matéria de inclusão */
  historico: HistoricoDeVagas | null;
  turmas: LinhaTurma[];
}

function Filtro(props: { ativo: boolean; onMudar: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={props.ativo}
      onClick={() => props.onMudar(!props.ativo)}
      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors max-sm:min-h-11 ${
        props.ativo
          ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
          : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
      }`}
    >
      {props.ativo && <IconCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {props.children}
    </button>
  );
}

function ComoFunciona() {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
      <p>
        Código na sua matriz entra na matrícula. O resto só na inclusão, se sobrar vaga.{" "}
        <button
          type="button"
          aria-expanded={aberto}
          onClick={() => setAberto(!aberto)}
          className="inline-flex cursor-pointer items-center gap-1 font-semibold text-zinc-700 underline underline-offset-2 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
        >
          Como funciona
          <Chevron aberto={aberto} />
        </button>
      </p>
      {aberto && (
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            A fase depende só do código da turma. Se ele está escrito na sua matriz, você pede a turma na matrícula,
            mesmo sendo de outro curso. Confirme no Portal, porque ela pode não aparecer na lista do seu curso.
          </li>
          <li>
            Código fora da sua matriz só entra na inclusão. A vaga é a que sobrou depois da matrícula, por ordem de
            chegada, e pode não existir.
          </li>
          <li>
            A matéria de inclusão mostra se abriu vaga na inclusão do último semestre verificado, pelo relatório de
            vagas restantes da secretaria. Isso dá uma ideia da chance, mas não garante vaga no seu semestre. O filtro
            Com histórico de vagas esconde as matérias sem registro.
          </li>
          <li>O que a matéria vale para a sua formatura não muda por ela vir de outro curso.</li>
        </ul>
      )}
    </div>
  );
}

export function InclusaoOutroCurso(props: {
  aberto: boolean;
  onFechar: () => void;
  /** semestre que o aluno está planejando */
  semestre: string;
  oferta: OfertaSemestre;
  matriz: Matriz;
  selecao: SelecaoTurma[];
  setSelecao: (s: SelecaoTurma[]) => void;
}) {
  const { aberto, onFechar, matriz, oferta, selecao } = props;
  const ehTopo = useCamadaHistorico(aberto, onFechar, "modalOutroCurso");

  const meuCampus = campusDoCurso(matriz.campus);
  const outrosCampi = CAMPI_COM_TURMAS.filter((c) => c.id !== meuCampus);
  const [parte, setParte] = useState<Parte>("meu");
  const [outro, setOutro] = useState<string | null>(outrosCampi[0]?.id ?? null);
  const campus = parte === "meu" ? meuCampus : outro;
  const nomeCampus = CAMPI_COM_TURMAS.find((c) => c.id === campus)?.nome ?? matriz.campus;
  const base = campus ? semestreDaBase(campus, oferta.semestre) : null;

  const [dados, setDados] = useState<TurmasDoCampus | null>(null);
  const [erro, setErro] = useState(false);
  // Vagas que sobraram depois da matrícula em semestres passados. Sem relatório do
  // câmpus, a lista fica vazia e a matéria não mostra histórico.
  const [relatorios, setRelatorios] = useState<VagasRestantesDoSemestre[]>([]);
  const [tentativa, setTentativa] = useState(0);
  const [busca, setBusca] = useState("");
  const [soCabe, setSoCabe] = useState(true);
  const [soMatricula, setSoMatricula] = useState(false);
  // Ligado por padrão, como pediu o dono em 21/12/2026. Só vale quando o câmpus
  // tem relatório de vagas, e nunca esconde matéria de matrícula.
  const [soHistorico, setSoHistorico] = useState(true);
  // Turno e janela de aulas, o mesmo filtro da lista de matérias abertas. Serve a
  // quem quer preencher um horário livre com eletivas.
  const filtroHorario = useFiltroHorario();
  const { ativo: horarioFiltrado, turmaNoHorario } = filtroHorario;
  const [mostrarHorario, setMostrarHorario] = useState(false);
  const [limite, setLimite] = useState(POR_VEZ);
  const fecharRef = useRef<HTMLButtonElement>(null);

  // `onFechar` por referência: o App passa uma função nova a cada render, e o
  // efeito não pode roubar o foco a cada atualização.
  const onFecharRef = useRef(onFechar);
  onFecharRef.current = onFechar;
  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    fecharRef.current?.focus();
    const tecla = (e: KeyboardEvent) => escDaCamada(e, ehTopo, () => onFecharRef.current());
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("keydown", tecla);
      anterior?.focus?.();
    };
  }, [aberto, ehTopo]);

  useEffect(() => {
    if (!aberto || !campus || !base) return;
    let atual = true;
    setDados(null);
    setErro(false);
    carregarTurmasDoCampus(campus, base).then(
      (d) => atual && setDados(d),
      () => atual && setErro(true),
    );
    return () => {
      atual = false;
    };
  }, [aberto, campus, base, tentativa]);

  useEffect(() => {
    if (!aberto) return;
    let atual = true;
    setRelatorios([]);
    carregarVagasRestantes(campus).then(
      (r) => atual && setRelatorios(r),
      () => undefined,
    );
    return () => {
      atual = false;
    };
  }, [aberto, campus]);

  useEffect(() => setLimite(POR_VEZ), [busca, soCabe, soMatricula, soHistorico, campus, horarioFiltrado, turmaNoHorario]);

  const itens = useMemo(() => (aberto ? itensDaSelecao(oferta, selecao) : []), [aberto, oferta, selecao]);
  const escolhidas = useMemo(() => new Set(selecao.map((s) => `${s.codDisciplina}/${s.codTurma}`)), [selecao]);
  const codigosNaGrade = useMemo(() => new Set(selecao.map((s) => s.codDisciplina)), [selecao]);

  // Fase e choque de cada turma, uma vez por grade. A busca só filtra. Turma que
  // já está na lista do curso fica de fora, porque ela se escolhe em Matérias abertas.
  const materias = useMemo<LinhaMateria[]>(() => {
    if (!aberto || !dados) return [];
    return dados.disciplinas
      .map((d) => {
        const outrosItens = itens.filter((i) => i.disciplina.codigo !== d.codigo);
        const naLista = (t: TurmaDoCampus) => parte === "meu" && estaNaListaDoCurso(oferta, d.codigo, t.codigo);
        const turmas = d.turmas
          .filter((t) => !naLista(t))
          .map((t) => {
            const turma = turmaDaOferta(t);
            const disciplina: DisciplinaOfertada = { ...d, turmas: [turma] };
            return {
              t,
              conflito: !escolhidas.has(`${d.codigo}/${t.codigo}`) && haveriaConflito(outrosItens, disciplina, turma),
            };
          });
        const inclusao = faseDoCodigo(matriz, d.codigo) === "inclusao";
        return {
          d,
          inclusao,
          naLista: d.turmas.some(naLista),
          historico: inclusao ? historicoDaMateria(relatorios, d.codigo, props.semestre) : null,
          turmas,
        };
      })
      .filter((m) => m.turmas.length > 0)
      .sort(
        (a, b) => Number(a.inclusao) - Number(b.inclusao) || nomeLegivel(a.d.nome).localeCompare(nomeLegivel(b.d.nome), "pt-BR"),
      );
  }, [aberto, dados, itens, escolhidas, matriz, oferta, parte, relatorios, props.semestre]);

  const temHistorico = materias.some((m) => m.historico);

  const lista = useMemo(() => {
    const termo = normalizarBusca(busca);
    // "Cabe na minha grade" esconde a turma que choca, e não só a matéria em que
    // nenhuma turma cabe.
    return materias
      .filter(
        (m) =>
          (!termo || normalizarBusca(`${m.d.codigo} ${m.d.nome}`).includes(termo)) &&
          (!soMatricula || !m.inclusao) &&
          (!soHistorico || !temHistorico || !m.inclusao || abriuVaga(m.historico)),
      )
      .map((m) =>
        soCabe || horarioFiltrado
          ? {
              ...m,
              turmas: m.turmas.filter(
                (t) => (!soCabe || !t.conflito) && (!horarioFiltrado || turmaNoHorario(turmaDaOferta(t.t))),
              ),
            }
          : m,
      )
      .filter((m) => m.turmas.length > 0);
  }, [materias, busca, soMatricula, soHistorico, temHistorico, soCabe, horarioFiltrado, turmaNoHorario]);

  const adicionar = (d: DisciplinaDoCampus, t: TurmaDoCampus) => {
    if (!dados) return;
    props.setSelecao([
      ...selecao.filter((s) => s.codDisciplina !== d.codigo),
      selecaoDaTurma(oferta, dados, d, t, nomeCampus),
    ]);
  };

  if (!aberto) return null;

  const semDadosAqui = !campus || !base;
  const projetado = !!base && base !== props.semestre;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
      onClick={onFechar}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-outro-curso"
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 border-b border-zinc-100 px-4 pb-3 pt-3 dark:border-zinc-800 sm:px-6 sm:pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 id="titulo-outro-curso" className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Turma de outro curso
              </h3>
              <ComoFunciona />
            </div>
            <button
              ref={fecharRef}
              type="button"
              onClick={onFechar}
              aria-label="Fechar"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-900 sm:h-8 sm:w-8 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-white"
            >
              <IconX className="h-4 w-4" />
            </button>
          </div>

          <AbasSegmentadas
            classe="mt-3"
            rotulo="Câmpus das turmas"
            valor={parte}
            onMudar={setParte}
            opcoes={[
              { id: "meu", rotulo: meuCampus ? `Câmpus ${matriz.campus}` : "Seu câmpus" },
              { id: "outros", rotulo: "Outros câmpus" },
            ]}
          />

          {parte === "outros" && outrosCampi.length > 1 && (
            <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              Câmpus
              <select
                value={outro ?? ""}
                onChange={(e) => setOutro(e.target.value)}
                className="min-h-9 rounded-lg border border-zinc-200 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 max-sm:min-h-11"
              >
                {outrosCampi.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>
          )}

          {!semDadosAqui && dados && !erro && (
            <>
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por nome ou código"
                aria-label="Buscar matéria"
                className="mt-3 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <Filtro ativo={soCabe} onMudar={setSoCabe}>
                  Cabe na minha grade
                </Filtro>
                {temHistorico && (
                  <Filtro ativo={soHistorico} onMudar={setSoHistorico}>
                    Com histórico de vagas
                  </Filtro>
                )}
                <Filtro ativo={soMatricula} onMudar={setSoMatricula}>
                  Só de matrícula
                </Filtro>
                <button
                  type="button"
                  aria-expanded={mostrarHorario}
                  onClick={() => setMostrarHorario(!mostrarHorario)}
                  className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors max-sm:min-h-11 ${
                    horarioFiltrado
                      ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
                      : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  }`}
                >
                  Turno e horário
                  <Chevron aberto={mostrarHorario} />
                </button>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {lista.length} {lista.length === 1 ? "matéria" : "matérias"} em{" "}
                  {parte === "outros" ? `${nomeCampus}, ` : ""}
                  {formatarSemestre(dados.semestre)}
                  {projetado ? `, base para ${formatarSemestre(props.semestre)}` : ""}
                </span>
              </div>
              {mostrarHorario && (
                <div className="mt-3">
                  <FiltroHorario filtro={filtroHorario} />
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-6">
          {semDadosAqui ? (
            <p className="py-10 text-center text-sm text-zinc-600 dark:text-zinc-300">
              {parte === "outros"
                ? "Ainda não temos as Turmas Abertas dos outros câmpus."
                : `Ainda não temos as Turmas Abertas do câmpus ${matriz.campus}.`}
            </p>
          ) : erro ? (
            <div className="py-10 text-center text-sm text-zinc-600 dark:text-zinc-300">
              <p>Não conseguimos baixar as turmas do câmpus.</p>
              <Botao variante="sutil" onClick={() => setTentativa((n) => n + 1)} classe="mt-3">
                Tentar de novo
              </Botao>
            </div>
          ) : !dados ? (
            <div className="flex justify-center py-10 text-zinc-500">
              <CarregadorPontos rotulo={`Baixando as turmas do câmpus ${nomeCampus}`} />
            </div>
          ) : lista.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-600 dark:text-zinc-300">
              Nenhuma matéria com esses filtros.
            </p>
          ) : (
            <>
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {lista.slice(0, limite).map((m) => (
                  <li key={m.d.codigo} className="item-lista-longa py-3">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">{m.d.codigo}</span>
                      <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{nomeLegivel(m.d.nome)}</span>
                      {m.d.carga_horaria != null && (
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">{m.d.carga_horaria}h</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {m.inclusao ? (
                        <EtiquetaSoInclusao codigo={m.d.codigo} matriz={matriz} />
                      ) : (
                        <Badge tom="neutro">Na sua matriz</Badge>
                      )}
                      {m.naLista && <Badge tom="neutro">Também na lista do seu curso</Badge>}
                    </div>
                    {m.historico && (
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{textoDoHistorico(m.historico)}</p>
                    )}
                    {!m.inclusao && (
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                        Fora da lista do seu curso, confirme no Portal.
                      </p>
                    )}
                    <ul className="mt-2 space-y-1.5">
                      {m.turmas.map(({ t, conflito }) => {
                        const escolhida = escolhidas.has(`${m.d.codigo}/${t.codigo}`);
                        const trocar = !escolhida && codigosNaGrade.has(m.d.codigo);
                        const semHorario = horariosUnicos(turmaDaOferta(t)).length === 0;
                        const tipo = semHorario ? tipoSemHorario(m.d, turmaDaOferta(t)) : null;
                        const relacoes = nomesDasRelacoes(dados, t).map(nomeLegivel);
                        return (
                          <li
                            key={t.codigo}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-800/50"
                          >
                            <div className="min-w-0 text-xs text-zinc-600 dark:text-zinc-300">
                              <p>
                                <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{t.codigo}</span>
                                {" · "}
                                {tipo ? ROTULO_SEM_HORARIO[tipo] : resumoHorarios(horariosUnicos(turmaDaOferta(t)))}
                                {" · "}
                                {t.professores.join(", ") || "Professor não informado"}
                              </p>
                              <p className="text-zinc-500 dark:text-zinc-400">
                                Na lista de {relacoes.slice(0, 2).join(", ")}
                                {relacoes.length > 2 ? ` e mais ${relacoes.length - 2}` : ""}
                              </p>
                            </div>
                            {escolhida ? (
                              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Na grade</span>
                            ) : conflito ? (
                              <span className="text-xs font-semibold text-red-700 dark:text-red-300">Choca com a grade</span>
                            ) : (
                              <Botao variante="sutil" onClick={() => adicionar(m.d, t)} classe="!py-1 !text-xs max-sm:min-h-11">
                                {trocar ? "Trocar para esta" : "Adicionar"}
                              </Botao>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
              {lista.length > limite && (
                <div className="mt-3 flex justify-center">
                  <Botao variante="sutil" onClick={() => setLimite((l) => l + POR_VEZ)}>
                    Mostrar mais {Math.min(POR_VEZ, lista.length - limite)}
                  </Botao>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
