import type { ReactNode } from "react";
import type { Matriz, PerfilAluno } from "../../domain/tipos";
import { exigeExtensao } from "../../domain/cursos";
import {
  componentesDeRegistro,
  extensaoDeclaravel,
  extensaoRegistrada,
  registradoNoHistorico,
  type ComponenteRegistro,
  type MarcacoesRegistro,
} from "../../domain/motor/componentesRegistro";
import { Badge } from "../componentes";
import { IconCheck, IconHourglass } from "../icons";
import { nomeLegivel } from "../textos";
import { LinkGuia, type AbrirGuia } from "./LinkGuia";

/**
 * O que o aluno concluiu e o histórico ainda não registra (TASK-64).
 *
 * Estágio, atividades complementares, ENADE e extensão só entram no histórico
 * quando a coordenação lança o registro, semanas ou meses depois. Sem esta
 * declaração, o planejamento cobraria de novo o que já está feito, e o
 * Simulador empurraria a formatura para um semestre sem nada a fazer.
 *
 * Desligado por padrão, ao contrário da aprovação presumida. Lá a suposição é
 * sobre matérias em curso que o histórico mostra. Aqui é a palavra do aluno
 * sobre algo que o histórico ainda não confirma. O painel nasce recolhido pelo
 * mesmo motivo: a maioria das pessoas não tem nada a declarar.
 *
 * Cada componente tem a sua forma de marcação. Um marcador por estágio, porque
 * o aluno pode ter feito só o primeiro. Um para as atividades complementares,
 * que o histórico registra inteiras ou nada. Um por prova do ENADE, que não tem
 * carga e tira só a pendência. E horas para a extensão, que costuma ser cumprida
 * aos pedaços, em vários projetos.
 */

/** Selo do que foi declarado pelo aluno. Nunca se confunde com o "concluído" do Portal. */
export function SeloAguardandoRegistro(props: { classe?: string }) {
  return (
    <Badge tom="neutro" icon={<IconHourglass className="h-3.5 w-3.5" />} classe={props.classe}>
      Concluído, aguardando registro
    </Badge>
  );
}

function detalheDe(c: ComponenteRegistro): string {
  if (c.tipo === "enade") return "Sem carga horária. Tira só a pendência da colação de grau.";
  return `${c.horas}h`;
}

function LinhaComponente(props: {
  componente: ComponenteRegistro;
  registrado: boolean;
  marcado: boolean;
  onAlternar: () => void;
  /** link do guia, fora do rótulo para o clique não marcar a caixa */
  guia?: ReactNode;
}) {
  const { componente: c, registrado, marcado } = props;
  return (
    <li>
      <label
        className={`flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border p-2.5 text-xs transition-colors ${
          registrado ? "" : "cursor-pointer "
        }${
          marcado && !registrado
            ? "border-zinc-400 bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800/60"
            : "border-zinc-200/90 bg-white/60 dark:border-zinc-800 dark:bg-zinc-900/60"
        }`}
      >
        <input
          type="checkbox"
          checked={registrado || marcado}
          disabled={registrado}
          onChange={props.onAlternar}
          className={`h-4 w-4 shrink-0 accent-zinc-700 dark:accent-zinc-300 ${registrado ? "" : "cursor-pointer"}`}
        />
        <span className="font-mono text-[11px] font-bold text-zinc-500 dark:text-zinc-400">{c.codigo}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-zinc-900 dark:text-zinc-100">{nomeLegivel(c.rotulo)}</span>
          <span className="block text-zinc-500 dark:text-zinc-400">{detalheDe(c)}</span>
        </span>
        {/* No celular o selo desce para a linha de baixo, para não espremer o nome. */}
        {registrado ? (
          <span className="inline-flex basis-full items-center gap-1 pl-7 font-semibold text-emerald-700 sm:basis-auto sm:pl-0 dark:text-emerald-400">
            <IconCheck className="h-3.5 w-3.5" />
            Registrado no histórico
          </span>
        ) : (
          marcado && (
            <span className="basis-full pl-7 sm:basis-auto sm:pl-0">
              <SeloAguardandoRegistro />
            </span>
          )
        )}
      </label>
      {props.guia}
    </li>
  );
}

function LinhaExtensao(props: {
  perfil: PerfilAluno;
  matriz: Matriz;
  marcacoes: MarcacoesRegistro;
  onMudar: (m: MarcacoesRegistro) => void;
  onAbrirGuia?: AbrirGuia;
}) {
  const registradas = extensaoRegistrada(props.perfil);
  const exigida = props.perfil.extensao?.chTotal || props.matriz.cargas.extensao;
  const declaravel = extensaoDeclaravel(props.perfil, props.matriz);
  const declaradas = Math.min(props.marcacoes.extensao?.horas ?? 0, declaravel);

  function mudar(texto: string) {
    const valor = Math.max(0, Math.min(declaravel, Math.round(Number(texto) || 0)));
    props.onMudar({
      ...props.marcacoes,
      extensao: valor > 0 ? { horas: valor, registradasAoDeclarar: registradas } : null,
    });
  }

  return (
    <li>
      <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-zinc-200/90 bg-white/60 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
        <span className="min-w-0 basis-full sm:basis-auto sm:flex-1">
          <span className="block font-semibold text-zinc-900 dark:text-zinc-100">Extensão Universitária</span>
          <span className="block text-zinc-500 dark:text-zinc-400">
            {registradas}h de {exigida}h registradas no histórico
          </span>
        </span>
        {declaravel === 0 ? (
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
            <IconCheck className="h-3.5 w-3.5" />
            Registrada no histórico
          </span>
        ) : (
          <>
            <label className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
              <span>Horas feitas e não lançadas</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={declaravel}
                step={1}
                value={declaradas || ""}
                placeholder="0"
                onChange={(ev) => mudar(ev.target.value)}
                className="h-11 w-20 rounded-lg border border-zinc-300 bg-white px-2 text-right text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </label>
            {declaradas > 0 && <SeloAguardandoRegistro />}
          </>
        )}
      </div>
      <LinkGuia tipo="extensao" matriz={props.matriz.matriz} onAbrir={props.onAbrirGuia} noPainel />
    </li>
  );
}

export function PainelRegistrosPendentes(props: {
  /** histórico como o PDF o descreve, sem presunção nem declaração */
  perfil: PerfilAluno;
  matriz: Matriz;
  marcacoes: MarcacoesRegistro;
  onMudar: (marcacoes: MarcacoesRegistro) => void;
  onAbrirGuia?: AbrirGuia;
}) {
  const componentes = componentesDeRegistro(props.matriz).map((c) => ({
    componente: c,
    registrado: registradoNoHistorico(c.codigo, props.perfil, props.matriz),
    marcado: props.marcacoes.componentes.includes(c.codigo),
  }));
  const temExtensao = exigeExtensao(props.matriz);
  const extensaoAberta = temExtensao && extensaoDeclaravel(props.perfil, props.matriz) > 0;
  const declaradasExt = extensaoAberta ? (props.marcacoes.extensao?.horas ?? 0) : 0;

  // Tudo registrado e nada a declarar: o painel não tem função.
  if (componentes.every((c) => c.registrado) && !extensaoAberta) return null;

  const marcados = componentes.filter((c) => c.marcado && !c.registrado).length + (declaradasExt > 0 ? 1 : 0);

  function alternar(codigo: string) {
    const lista = props.marcacoes.componentes;
    props.onMudar({
      ...props.marcacoes,
      componentes: lista.includes(codigo) ? lista.filter((c) => c !== codigo) : [...lista, codigo],
    });
  }

  return (
    <details className="group rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 p-3 text-xs">
        <IconHourglass className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
          {marcados === 0
            ? "Concluiu estágio, atividades complementares, ENADE ou extensão e o histórico ainda não mostra?"
            : `${marcados} ${marcados === 1 ? "item concluído" : "itens concluídos"}, aguardando registro`}
        </span>
        <span className="ml-auto shrink-0 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <span className="group-open:hidden">{marcados === 0 ? "marcar" : "ajustar"}</span>
          <span className="hidden group-open:inline">ocultar</span>
        </span>
      </summary>

      <div className="space-y-3 px-3 pb-3">
        <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
          Esses componentes só entram no histórico quando a coordenação lança o registro, e isso
          pode levar meses. Marque o que você já concluiu para o planejamento não cobrar de novo.
        </p>
        <ul className="space-y-1.5">
          {componentes.map((c, i) => (
            <LinhaComponente
              key={c.componente.codigo}
              componente={c.componente}
              registrado={c.registrado}
              marcado={c.marcado}
              onAlternar={() => alternar(c.componente.codigo)}
              // Um link por guia, depois do último item do tipo.
              guia={
                componentes[i + 1]?.componente.tipo !== c.componente.tipo && (
                  <LinkGuia
                    tipo={c.componente.tipo}
                    matriz={props.matriz.matriz}
                    onAbrir={props.onAbrirGuia}
                    noPainel
                  />
                )
              }
            />
          ))}
          {temExtensao && (
            <LinhaExtensao
              perfil={props.perfil}
              matriz={props.matriz}
              marcacoes={props.marcacoes}
              onMudar={props.onMudar}
              onAbrirGuia={props.onAbrirGuia}
            />
          )}
        </ul>
        <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-500">
          Esta é uma declaração sua, não um dado do Portal. O histórico guardado continua como o PDF o
          descreve. Quando um histórico novo trouxer o registro, a marcação sai sozinha.
        </p>
      </div>
    </details>
  );
}
