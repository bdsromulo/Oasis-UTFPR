import type { Matriz, PerfilAluno } from "../../domain/tipos";
import type { CargasDoCampus } from "../../domain/cargasDoCampus";
import { matriculadasPresumiveis } from "../../domain/motor/presuncao";
import {
  matriculasAtivas,
  matriculasCanceladas,
  matriculasReprovadas,
} from "../../domain/motor/matriculas";
import { disciplinaCanonicaDaOferta } from "../../domain/motor/identidade";
import {
  formatarSemestre,
  SEMESTRE_CORRENTE,
  SEMESTRE_PLANEJAMENTO,
} from "../../domain/semestres";
import { Badge, Card } from "../componentes";
import { IconCheck, IconWarning } from "../icons";
import { nomeLegivel } from "../textos";

/**
 * As matérias pendentes, com a escolha de contá-las ou não como aprovadas.
 *
 * Pendente é a matéria da tabela "Disciplinas Matriculadas" que o histórico ainda
 * não registra como finalizada. As que já saíram aprovadas ficam recolhidas num
 * bloco à parte, para não inflar o quadro com o que não exige decisão.
 *
 * O padrão é contar: quem abre o Oásis para montar a grade de 2027.1 espera
 * planejar a partir de onde vai estar, e não de onde o histórico o deixou. Mas
 * a escolha é por matéria, porque quem já sabe que vai reprovar numa delas
 * precisa ver a projeção honesta — e é justamente essa pessoa que mais precisa
 * do simulador.
 *
 * Três situações do Portal não admitem escolha. A matéria cancelada e a reprovada
 * ficam travadas em vermelho e desmarcadas. A que já saiu com aprovação (nota
 * lançada antes das outras) fica marcada, dentro do bloco recolhido. Sumir com
 * qualquer uma delas deixaria a pessoa sem saber se o Oásis a leu.
 */

type Matricula = PerfilAluno["matriculadas"][number];

type PropsDasLinhas = {
  perfil: PerfilAluno;
  matriz: Matriz;
  presumidas: string[];
  cargasDoCampus?: CargasDoCampus | null;
};

/** Linha com caixa: a pendente (escolha do aluno) e a já aprovada (fixa e marcada). */
function LinhaComCaixa(props: PropsDasLinhas & { m: Matricula; onAlternar: (codigo: string) => void }) {
  const { m } = props;
  const aprovada = props.perfil.aprovadas.has(m.codigo);
  const marcada = aprovada || props.presumidas.includes(m.codigo);
  const dm = disciplinaCanonicaDaOferta(props.matriz, m.codigo, m.nome);
  const horas = dm?.horas?.total ?? props.cargasDoCampus?.get(m.codigo) ?? null;
  return (
    <li>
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
            {nomeLegivel(dm?.nome ?? m.nome)}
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
}

/** Linha travada em vermelho: a cancelada e a reprovada não admitem escolha. */
function LinhaTravada(props: PropsDasLinhas & { m: Matricula; rotulo: string; aria: string }) {
  const { m } = props;
  const dm = disciplinaCanonicaDaOferta(props.matriz, m.codigo, m.nome);
  const horas = dm?.horas?.total ?? props.cargasDoCampus?.get(m.codigo) ?? null;
  return (
    <li>
      <div className="flex min-h-11 items-center gap-3 rounded-xl border border-red-300 bg-red-50/70 p-2.5 text-xs dark:border-red-800/70 dark:bg-red-950/40">
        <input
          type="checkbox"
          checked={false}
          disabled
          readOnly
          aria-label={`${nomeLegivel(dm?.nome ?? m.nome)}: ${props.aria}`}
          className="h-4 w-4 shrink-0"
        />
        <span className="font-mono text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
          {m.codigo}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-zinc-500 line-through">
            {nomeLegivel(dm?.nome ?? m.nome)}
          </span>
          <span className="block font-semibold text-red-700 dark:text-red-400">{props.rotulo}</span>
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
}

function ListaDeMaterias(
  props: PropsDasLinhas & {
    pendentes: Matricula[];
    aprovadas: Matricula[];
    reprovadas: Matricula[];
    canceladas: Matricula[];
    onAlternar: (codigo: string) => void;
  },
) {
  return (
    <div className="space-y-3">
      <ul className="space-y-1.5">
        {props.pendentes.map((m) => (
          <LinhaComCaixa key={`${m.codigo}-${m.turma}`} {...props} m={m} />
        ))}
        {props.reprovadas.map((m) => (
          <LinhaTravada
            key={`${m.codigo}-${m.turma}-reprovada`}
            {...props}
            m={m}
            rotulo="Reprovada"
            aria="matéria reprovada"
          />
        ))}
        {props.canceladas.map((m) => (
          <LinhaTravada
            key={`${m.codigo}-${m.turma}`}
            {...props}
            m={m}
            rotulo="Matéria Cancelada"
            aria="matéria cancelada"
          />
        ))}
      </ul>
      {props.aprovadas.length > 0 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            Ver as {props.aprovadas.length} já aprovadas no histórico
          </summary>
          <ul className="mt-2 space-y-1.5">
            {props.aprovadas.map((m) => (
              <LinhaComCaixa key={`${m.codigo}-${m.turma}`} {...props} m={m} />
            ))}
          </ul>
        </details>
      )}
    </div>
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
  const pendentes = matriculadasPresumiveis(props.perfil);
  const reprovadas = matriculasReprovadas(props.perfil);
  const canceladas = matriculasCanceladas(props.perfil);
  // sem pendente não há decisão a tomar: o quadro inteiro sai da tela
  if (pendentes.length === 0) return null;

  // O semestre vem do cabeçalho da tabela do PDF. Quando ele não é o corrente,
  // o histórico foi emitido em outro período e presumir sobre ele seria contar
  // como futuro algo que já tem nota lançada em algum lugar.
  const semestreDoPdf =
    [...ativas, ...reprovadas, ...canceladas].find((m) => m.semestre)?.semestre ?? null;
  const desatualizado = semestreDoPdf !== null && semestreDoPdf !== SEMESTRE_CORRENTE;
  const aprovadas = ativas.filter((m) => props.perfil.aprovadas.has(m.codigo));
  // o denominador inclui as reprovadas e deixa de fora as canceladas
  const total = ativas.length + reprovadas.length;

  function alternar(codigo: string) {
    props.onMudar(
      props.presumidas.includes(codigo)
        ? props.presumidas.filter((c) => c !== codigo)
        : [...props.presumidas, codigo],
    );
  }

  // o contador não depende da marcação: marcar ou desmarcar não o muda
  const resumo = `${pendentes.length} de ${total} pendentes`;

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
      // Moldura neutra: o resumo conta o que falta, e verde sugeriria tudo resolvido.
      // O verde fica nas linhas marcadas, como no quadro completo.
      <details className="group rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 p-3 text-xs">
          <IconCheck className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
            {resumo}
          </span>
          <span className="ml-auto shrink-0 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <span className="group-open:hidden">ajustar</span>
            <span className="hidden group-open:inline">ocultar</span>
          </span>
        </summary>

        <div className="space-y-3 px-3 pb-3">
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            O histórico ainda não registra estas como finalizadas. Marcadas, a projeção assume que
            você passa nelas e parte de {formatarSemestre(SEMESTRE_PLANEJAMENTO)} já com elas
            cumpridas. Desmarque as que você acha que não vai passar.
          </p>
          {aviso}
          <ListaDeMaterias
            perfil={props.perfil}
            matriz={props.matriz}
            pendentes={pendentes}
            aprovadas={aprovadas}
            reprovadas={reprovadas}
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
            Matérias pendentes
            {semestreDoPdf ? ` · ${formatarSemestre(semestreDoPdf)}` : ""}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            O histórico ainda não registra estas como finalizadas. Marcadas, entram no planejamento
            como aprovadas. Liberam pré-requisitos, somam carga horária e saem da projeção de
            formatura. Desmarque as que você acha que não vai passar.
          </p>
        </div>
        {/* Neutro sempre: o número conta o que falta, e verde sugeriria tudo resolvido. */}
        <Badge tom="neutro">{resumo}</Badge>
      </div>

      {desatualizado && <div className="mt-3">{aviso}</div>}

      <div className="mt-3">
        <ListaDeMaterias
          perfil={props.perfil}
          matriz={props.matriz}
          pendentes={pendentes}
          aprovadas={aprovadas}
          reprovadas={reprovadas}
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
