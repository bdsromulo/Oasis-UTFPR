import type { Matriz, PerfilAluno } from "../../domain/tipos";
import type { CargasDoCampus } from "../../domain/cargasDoCampus";
import { matriculadasPresumiveis } from "../../domain/motor/presuncao";
import { matriculasAtivas, matriculasCanceladas } from "../../domain/motor/matriculas";
import { disciplinaCanonicaDaOferta } from "../../domain/motor/identidade";
import {
  formatarSemestre,
  SEMESTRE_CORRENTE,
  SEMESTRE_PLANEJAMENTO,
} from "../../domain/semestres";
import { Badge, Card } from "../componentes";
import { IconCheck, IconWarning } from "../icons";

/**
 * As matérias em curso, com a escolha de contá-las ou não como aprovadas.
 *
 * O padrão é contar: quem abre o Oásis para montar a grade de 2027.1 espera
 * planejar a partir de onde vai estar, e não de onde o histórico o deixou. Mas
 * a escolha é por matéria, porque quem já sabe que vai reprovar numa delas
 * precisa ver a projeção honesta — e é justamente essa pessoa que mais precisa
 * do simulador.
 *
 * Duas situações do Portal não admitem escolha, e as duas aparecem travadas na
 * lista. A matéria cancelada fica em vermelho e desmarcada. A que já saiu com
 * aprovação (nota lançada antes das outras) fica marcada e entra na contagem.
 * Sumir com qualquer uma delas deixaria a pessoa sem saber se o Oásis a leu.
 */

function ListaDeMaterias(props: {
  perfil: PerfilAluno;
  matriz: Matriz;
  ativas: PerfilAluno["matriculadas"];
  canceladas: PerfilAluno["matriculadas"];
  presumidas: string[];
  cargasDoCampus?: CargasDoCampus | null;
  onAlternar: (codigo: string) => void;
}) {
  return (
    <ul className="space-y-1.5">
      {props.ativas.map((m) => {
        const aprovada = props.perfil.aprovadas.has(m.codigo);
        const marcada = aprovada || props.presumidas.includes(m.codigo);
        const dm = disciplinaCanonicaDaOferta(props.matriz, m.codigo, m.nome);
        const horas = dm?.horas?.total ?? props.cargasDoCampus?.get(m.codigo) ?? null;
        return (
          <li key={m.codigo}>
            <label
              className={`flex min-h-11 items-center gap-3 rounded-xl border p-2.5 text-xs transition-colors ${
                aprovada ? "" : "cursor-pointer "
              }${
                marcada
                  ? "border-emerald-400/60 bg-emerald-50/70 dark:border-emerald-800/70 dark:bg-emerald-950/40"
                  : "border-zinc-200/90 bg-white/60 dark:border-zinc-800 dark:bg-zinc-900/60"
              }`}
            >
              <input
                type="checkbox"
                checked={marcada}
                disabled={aprovada}
                onChange={() => props.onAlternar(m.codigo)}
                className={`h-4 w-4 shrink-0 accent-emerald-600 ${aprovada ? "" : "cursor-pointer"}`}
              />
              <span className="font-mono text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                {m.codigo}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate font-semibold ${
                    marcada
                      ? "text-zinc-900 dark:text-zinc-100"
                      : "text-zinc-500 line-through dark:text-zinc-500"
                  }`}
                >
                  {dm?.nome ?? m.nome}
                </span>
                {aprovada && (
                  <span className="block font-semibold text-emerald-700 dark:text-emerald-400">
                    Já aprovada
                  </span>
                )}
                {!aprovada && !dm && props.cargasDoCampus?.get(m.codigo) === null && (
                  <span className="block text-zinc-500 dark:text-zinc-400">
                    Carga não encontrada. Soma 0h no planejamento.
                  </span>
                )}
              </span>
              {horas !== null && (
                <span className="shrink-0 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                  {horas}h
                </span>
              )}
              <span className="shrink-0 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                {m.turma}
              </span>
            </label>
          </li>
        );
      })}
      {props.canceladas.map((m) => {
        const dm = disciplinaCanonicaDaOferta(props.matriz, m.codigo, m.nome);
        const horas = dm?.horas?.total ?? props.cargasDoCampus?.get(m.codigo) ?? null;
        return (
          <li key={`${m.codigo}-${m.turma}`}>
            <div className="flex min-h-11 items-center gap-3 rounded-xl border border-red-300 bg-red-50/70 p-2.5 text-xs dark:border-red-800/70 dark:bg-red-950/40">
              <input
                type="checkbox"
                checked={false}
                disabled
                readOnly
                aria-label={`${dm?.nome ?? m.nome}: matéria cancelada`}
                className="h-4 w-4 shrink-0"
              />
              <span className="font-mono text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                {m.codigo}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-zinc-500 line-through">
                  {dm?.nome ?? m.nome}
                </span>
                <span className="block font-semibold text-red-700 dark:text-red-400">
                  Matéria Cancelada
                </span>
              </span>
              {horas !== null && (
                <span className="shrink-0 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                  {horas}h
                </span>
              )}
              <span className="shrink-0 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                {m.turma}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function PainelAprovacaoPresumida(props: {
  perfil: PerfilAluno;
  matriz: Matriz;
  presumidas: string[];
  onMudar: (presumidas: string[]) => void;
  /** carga das matérias de fora da matriz; ausente enquanto não chega */
  cargasDoCampus?: CargasDoCampus | null;
  /** versão enxuta, para o topo do Simulador; abre no clique */
  compacto?: boolean;
}) {
  const ativas = matriculasAtivas(props.perfil);
  const candidatas = matriculadasPresumiveis(props.perfil);
  const canceladas = matriculasCanceladas(props.perfil);
  if (ativas.length === 0 && canceladas.length === 0) return null;

  // O semestre vem do cabeçalho da tabela do PDF. Quando ele não é o corrente,
  // o histórico foi emitido em outro período e presumir sobre ele seria contar
  // como futuro algo que já tem nota lançada em algum lugar.
  const semestreDoPdf =
    [...ativas, ...canceladas].find((m) => m.semestre)?.semestre ?? null;
  const desatualizado = semestreDoPdf !== null && semestreDoPdf !== SEMESTRE_CORRENTE;
  // a já aprovada conta sempre: não depende da marcação salva no navegador
  const temAprovada = candidatas.length < ativas.length;
  const marcadas = ativas.filter(
    (m) => props.perfil.aprovadas.has(m.codigo) || props.presumidas.includes(m.codigo),
  );

  function alternar(codigo: string) {
    props.onMudar(
      props.presumidas.includes(codigo)
        ? props.presumidas.filter((c) => c !== codigo)
        : [...props.presumidas, codigo],
    );
  }

  const resumo =
    ativas.length === 0
      ? "Nenhuma matéria conta como aprovada"
      : `${marcadas.length} de ${ativas.length} ${
          ativas.length === 1 ? "matéria conta como aprovada" : "matérias contam como aprovadas"
        }`;

  const aviso = desatualizado && (
    <div className="flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-white p-3 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
      <IconWarning className="text-amber-600 dark:text-amber-400 mt-0.5 h-4 w-4 shrink-0" />
      <span>
        Este histórico é de {formatarSemestre(semestreDoPdf!)}, e o semestre corrente é{" "}
        {formatarSemestre(SEMESTRE_CORRENTE)}. As matérias abaixo já devem ter nota lançada.
        Reimporte o PDF do Portal para o planejamento partir do quadro real.
      </span>
    </div>
  );

  const rodape = (
    <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-500">
      Esta é uma suposição sua, não um dado do Portal. O histórico guardado continua exatamente
      como o PDF o descreve. Desmarcar tudo devolve a plataforma ao quadro real.
    </p>
  );

  // No Simulador a premissa aparece recolhida, mas a lista abre e é editável ali
  // mesmo: mandar a pessoa a outra tela para mexer na suposição que sustenta a
  // data de formatura que ela está olhando é perder o fio.
  if (props.compacto) {
    return (
      <details className="group rounded-xl border border-emerald-400/60 bg-emerald-50/70 dark:border-emerald-800/70 dark:bg-emerald-950/40">
        <summary className="flex cursor-pointer list-none items-center gap-2.5 p-3 text-xs">
          <IconCheck className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span className="font-semibold text-emerald-900 dark:text-emerald-200">
            {resumo} nesta projeção
          </span>
          <span className="ml-auto shrink-0 text-xs font-medium text-emerald-900/70 dark:text-emerald-200/70">
            <span className="group-open:hidden">ajustar</span>
            <span className="hidden group-open:inline">ocultar</span>
          </span>
        </summary>

        <div className="space-y-3 px-3 pb-3">
          <p className="text-xs leading-relaxed text-emerald-900/80 dark:text-emerald-200/80">
            Você está cursando estas matérias agora. Marcadas, a projeção assume que você passa
            nelas e parte de {formatarSemestre(SEMESTRE_PLANEJAMENTO)} já com elas cumpridas.
            Desmarque as que você cancelou e ainda aparecem marcadas, ou acha que não vai passar.
            {temAprovada && " As que o histórico já dá por aprovadas ficam fixas."}
          </p>
          {aviso}
          <ListaDeMaterias
            perfil={props.perfil}
            matriz={props.matriz}
            ativas={ativas}
            canceladas={canceladas}
            presumidas={props.presumidas}
            cargasDoCampus={props.cargasDoCampus}
            onAlternar={alternar}
          />
          {rodape}
        </div>
      </details>
    );
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-bold tracking-tight text-zinc-900 dark:text-white">
            Matérias em curso
            {semestreDoPdf ? ` · ${formatarSemestre(semestreDoPdf)}` : ""}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            {temAprovada
              ? "As que o histórico já dá por aprovadas ficam fixas. As outras ainda não têm nota."
              : "Elas ainda não têm nota."}{" "}
            Marcadas, entram no planejamento como aprovadas. Liberam pré-requisitos, somam carga
            horária e saem da projeção de formatura. Desmarque as que você cancelou e ainda
            aparecem marcadas, ou acha que não vai passar.
          </p>
        </div>
        {ativas.length > 0 && (
          <Badge tom={marcadas.length > 0 ? "ok" : "neutro"}>
            {marcadas.length}/{ativas.length}
          </Badge>
        )}
      </div>

      {desatualizado && <div className="mt-3">{aviso}</div>}

      <div className="mt-3">
        <ListaDeMaterias
          perfil={props.perfil}
          matriz={props.matriz}
          ativas={ativas}
          canceladas={canceladas}
          presumidas={props.presumidas}
          cargasDoCampus={props.cargasDoCampus}
          onAlternar={alternar}
        />
      </div>

      <div className="mt-3">{rodape}</div>
    </Card>
  );
}
