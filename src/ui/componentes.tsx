import { useState, useRef, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  IconSortUpDown,
  IconCheck,
  IconCheckCircle,
  IconHourglass,
  IconStar,
  IconTrophy,
  IconTrendUp,
  IconMonitor,
  IconCalendar,
  IconWarning,
} from "./icons";
import {
  EXPLICACAO_SEM_HORARIO,
  ROTULO_SEM_HORARIO,
  type TipoSemHorario,
} from "../domain/motor/semHorario";
import { ROTULO_ONLINE } from "../domain/motor/modalidade";
import { origemOnline, origemSemHorario } from "../domain/motor/origemClassificacao";
import { explicacaoInclusao, ROTULO_SO_INCLUSAO } from "../domain/motor/faseDaTurma";
import { calcularProgressoMateria, type StatusIcone } from "../domain/motor/progressoGrade";
import type { Matriz, PerfilAluno } from "../domain/tipos";
import { nomeLegivel } from "./textos";

/**
 * Carregador de pontos 3x3, que acende em diagonal. Inspirado nos loaders de
 * matriz de pontos: comunica "trabalhando" sem o anel girando de sempre. É só
 * CSS (opacidade com atraso por ponto), sem JavaScript por quadro.
 */
export function CarregadorPontos(props: { classe?: string; rotulo?: string }) {
  return (
    <span
      role="status"
      aria-label={props.rotulo ?? "Carregando"}
      className={`inline-grid shrink-0 grid-cols-3 gap-[3px] ${props.classe ?? ""}`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="carregador-ponto h-[4px] w-[4px] rounded-[1px] bg-current"
          style={{ animationDelay: `${((i % 3) + Math.floor(i / 3)) * 110}ms` }}
        />
      ))}
    </span>
  );
}

/**
 * Seta de abrir e fechar. Substitui os triângulos de texto (▲ ▼), que mudavam
 * de tamanho conforme a fonte e liam como emoji em alguns celulares.
 */
export function Chevron(props: { aberto: boolean; classe?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${props.aberto ? "rotate-180" : ""} ${props.classe ?? ""}`}
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

export function Card({
  titulo,
  children,
  classe,
  ...resto
}: {
  titulo?: ReactNode;
  children: ReactNode;
  classe?: string;
  /**
   * O que sobra é repassado ao elemento raiz. O simulador marca o cartão do
   * semestre com `data-semestre` para o arrasto localizar o destino sob o dedo
   * (TASK-50); sem o repasse o Card engoliria o atributo.
   */
} & Omit<React.ComponentPropsWithoutRef<"div">, "className" | "children">) {
  const props = { titulo, children, classe };
  return (
    <div
      {...resto}
      className={`rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 ${props.classe ?? ""}`}
    >
      {props.titulo && (
        <div className="mb-3 font-display text-sm font-semibold text-zinc-600 dark:text-zinc-400">
          {props.titulo}
        </div>
      )}
      {props.children}
    </div>
  );
}

/**
 * Controle segmentado para alternar seções irmãs dentro de uma tela.
 *
 * Um padrão só para todas as sub-abas: antes cada uma tinha botões grandes com
 * degradê, anel e escala próprios, e a seção ativa disputava atenção com o
 * conteúdo. Aqui a ativa é a que parece "levantada" (fundo branco), as outras
 * ficam no trilho. Ocupa a largura toda no celular e encolhe ao conteúdo no
 * desktop, sem cortar rótulo.
 */
export function AbasSegmentadas<T extends string>(props: {
  rotulo: string;
  valor: T;
  onMudar: (v: T) => void;
  opcoes: { id: T; rotulo: string; contagem?: number }[];
  classe?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={props.rotulo}
      className={`flex w-full gap-1 rounded-xl bg-zinc-200/60 p-1 sm:w-fit dark:bg-zinc-900 ${props.classe ?? ""}`}
    >
      {props.opcoes.map((op) => {
        const ativo = op.id === props.valor;
        return (
          <button
            key={op.id}
            type="button"
            role="tab"
            aria-selected={ativo}
            onClick={() => props.onMudar(op.id)}
            className={`flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors sm:flex-none ${
              ativo
                ? "bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white"
                : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            }`}
          >
            <span>{op.rotulo}</span>
            {op.contagem !== undefined && (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">{op.contagem}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Badge(props: {
  children: ReactNode;
  tom?: "neutro" | "ok" | "alerta" | "acento" | "aviso";
  icon?: ReactNode;
  classe?: string;
  onClick?: () => void;
}) {
  const tons = {
    neutro:
      "bg-zinc-100 text-zinc-700 border border-zinc-200/80 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700/80",
    ok: "bg-emerald-500/10 text-emerald-800 border border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    alerta:
      "bg-red-500/10 text-red-800 border border-red-500/20 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30",
    aviso:
      "bg-orange-500/10 text-orange-800 border border-orange-500/20 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30",
    acento:
      "bg-utfpr-500/15 text-zinc-900 border border-utfpr-500/40 dark:bg-utfpr-500/15 dark:text-zinc-100 dark:border-utfpr-500/40",
  };
  return (
    <span
      onClick={props.onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${tons[props.tom ?? "neutro"]} ${props.onClick ? "cursor-pointer" : ""} ${props.classe ?? ""}`}
    >
      {props.icon}
      {props.children}
    </span>
  );
}

/**
 * Etiqueta de classificação feita por regra, com a dica que diz de onde ela
 * veio (TASK-98). Abre ao passar o mouse, ao tocar e ao receber foco, porque
 * `title` não existe no toque. O clique não sobe, já que a etiqueta vive dentro
 * de linhas e cartões clicáveis.
 *
 * No celular não há cursor de ajuda. O sublinhado pontilhado do rótulo, o mesmo
 * dos códigos de disciplina, avisa que há explicação, e o `after` aumenta a
 * altura do alvo sem mexer no desenho.
 *
 * A dica vai para o `body` porque as listas usam `content-visibility`, que
 * recorta o que sai da linha.
 */
export function EtiquetaComOrigem(props: { children: ReactNode; dica: string; classe?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const aberta = pos !== null;

  const abrir = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - LARGURA_DICA - 8));
    setPos(
      r.bottom + 120 > window.innerHeight
        ? { left, bottom: window.innerHeight - r.top + 6 }
        : { left, top: r.bottom + 6 },
    );
  };
  const fechar = () => setPos(null);

  useEffect(() => {
    if (!aberta) return;
    const aoTocarFora = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setPos(null);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPos(null);
    };
    // Acompanha a etiqueta em vez de fechar: chegar por Tab rola a página.
    const aoRolar = () => abrir();
    document.addEventListener("pointerdown", aoTocarFora);
    document.addEventListener("keydown", aoTeclar);
    window.addEventListener("scroll", aoRolar, true);
    window.addEventListener("resize", aoRolar);
    return () => {
      document.removeEventListener("pointerdown", aoTocarFora);
      document.removeEventListener("keydown", aoTeclar);
      window.removeEventListener("scroll", aoRolar, true);
      window.removeEventListener("resize", aoRolar);
    };
  }, [aberta]);

  return (
    <button
      type="button"
      ref={ref}
      onMouseEnter={abrir}
      onMouseLeave={fechar}
      onFocus={abrir}
      onBlur={fechar}
      onClick={(e) => {
        e.stopPropagation();
        abrir();
      }}
      className={`relative cursor-help after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] sm:after:hidden ${props.classe ?? "inline-flex font-sans"}`}
    >
      {props.children}
      <span className="sr-only">. {props.dica}</span>
      {pos &&
        createPortal(
          <span
            aria-hidden
            style={{ ...pos, width: "max-content", maxWidth: LARGURA_DICA }}
            className="pointer-events-none fixed z-[90] rounded-md bg-zinc-900 px-2.5 py-1.5 text-left font-sans text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
          >
            {/* hífen sem quebra, para "D-PTO" não partir em duas linhas */}
            {props.dica.replace("D-PTO", "D\u2011PTO")}
          </span>,
          document.body,
        )}
    </button>
  );
}

/** Largura máxima da dica de origem, em px. Cabe em 320px com folga. */
const LARGURA_DICA = 260;

export const ROTULO_COM_DICA = "underline decoration-dotted decoration-current/50 underline-offset-2";

/** "Online" deduzido da sala D-PTO. `classe` segue a etiqueta de sede da tela. */
export function EtiquetaOnline(props: { fonte?: string; classe?: string; rotulo?: string }) {
  return (
    <EtiquetaComOrigem dica={origemOnline(props.fonte)} classe={props.classe}>
      <span>
        <IconMonitor className="inline h-4 w-4 shrink-0 align-[-0.2em]" />{" "}
        <span className={ROTULO_COM_DICA}>{props.rotulo ?? ROTULO_ONLINE}</span>
      </span>
    </EtiquetaComOrigem>
  );
}

/**
 * Etiqueta da turma sem horário na grade (TASK-91): assíncrona, sem aula fixa
 * ou horário não informado. A dica traz o efeito na grade e a origem. Só o
 * horário não informado leva cor, porque pode virar choque depois.
 */
export function EtiquetaSemHorario({ tipo, fonte }: { tipo: TipoSemHorario; fonte?: string }) {
  const icone =
    tipo === "assincrona" ? (
      <IconMonitor className="h-3.5 w-3.5 shrink-0" />
    ) : tipo === "sem-aula-fixa" ? (
      <IconCalendar className="h-3.5 w-3.5 shrink-0" />
    ) : (
      <IconWarning className="h-3.5 w-3.5 shrink-0" />
    );
  return (
    <EtiquetaComOrigem dica={`${EXPLICACAO_SEM_HORARIO[tipo]} ${origemSemHorario(tipo, fonte)}`}>
      <Badge tom={tipo === "nao-informado" ? "aviso" : "neutro"} icon={icone}>
        <span className={ROTULO_COM_DICA}>{ROTULO_SEM_HORARIO[tipo]}</span>
      </Badge>
    </EtiquetaComOrigem>
  );
}

/** Amostra da hachura, para quem lê o selo reconhecer o desenho na grade. */
function AmostraInclusao() {
  return <span aria-hidden="true" className="hachura-inclusao h-3 w-3 shrink-0 rounded-[3px]" />;
}

/**
 * Selo da turma que só pode ser pedida na inclusão (TASK-77). Sem a dica, para
 * caber dentro de cabeçalho que já é botão. Ali a explicação vem escrita ao abrir.
 */
export function SeloSoInclusao(props: { children?: ReactNode }) {
  return (
    <Badge tom="aviso" icon={<AmostraInclusao />}>
      {props.children ?? ROTULO_SO_INCLUSAO}
    </Badge>
  );
}

/**
 * O mesmo selo com a explicação ao passar o mouse, tocar ou focar. `classe`
 * troca o selo por texto simples, para as casas da grade e a lista da prévia.
 */
export function EtiquetaSoInclusao(props: { codigo: string; matriz: Matriz; classe?: string }) {
  const rotulo = <span className={ROTULO_COM_DICA}>{ROTULO_SO_INCLUSAO}</span>;
  return (
    <EtiquetaComOrigem dica={explicacaoInclusao(props.codigo, props.matriz)} classe={props.classe}>
      {props.classe ? rotulo : <SeloSoInclusao>{rotulo}</SeloSoInclusao>}
    </EtiquetaComOrigem>
  );
}

export function Barra(props: { valor: number; max: number; cor?: string; classe?: string; destaque?: boolean }) {
  const p = props.max > 0 ? Math.min(100, Math.max(0, (props.valor / props.max) * 100)) : 0;
  const corBarra = props.cor ?? (props.destaque ? "bg-emerald-500" : "bg-utfpr-500");
  return (
    <div className={`h-2.5 w-full overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-800/80 ${props.classe ?? ""}`}>
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${corBarra}`}
        style={{ width: `${p}%` }}
      />
    </div>
  );
}

/**
 * Rosca de progresso: o mesmo dado da <Barra>, porém com o percentual legível no
 * centro. O traço é desenhado por stroke-dasharray sobre um círculo, começando às
 * 12h (rotação de -90°), sem dependência de biblioteca de gráficos.
 */
export function Rosca(props: {
  valor: number;
  max: number;
  tamanho?: number;
  espessura?: number;
  cor?: string;
  rotuloCentro?: ReactNode;
  legenda?: ReactNode;
  classe?: string;
}) {
  const tamanho = props.tamanho ?? 128;
  const espessura = props.espessura ?? 12;
  const fracao = props.max > 0 ? Math.min(1, Math.max(0, props.valor / props.max)) : 0;
  const pct = Math.round(fracao * 100);

  const raio = (tamanho - espessura) / 2;
  const circunferencia = 2 * Math.PI * raio;
  const centro = tamanho / 2;
  const completo = fracao >= 1;

  return (
    <div className={`flex items-center gap-4 ${props.classe ?? ""}`}>
      <div className="relative shrink-0" style={{ width: tamanho, height: tamanho }}>
        <svg
          width={tamanho}
          height={tamanho}
          viewBox={`0 0 ${tamanho} ${tamanho}`}
          role="img"
          aria-label={`Progresso: ${pct}% (${props.valor} de ${props.max})`}
          className="-rotate-90"
        >
          <circle
            cx={centro}
            cy={centro}
            r={raio}
            fill="none"
            strokeWidth={espessura}
            className="stroke-zinc-200/80 dark:stroke-zinc-800/80"
          />
          <circle
            cx={centro}
            cy={centro}
            r={raio}
            fill="none"
            strokeWidth={espessura}
            strokeLinecap="round"
            strokeDasharray={circunferencia}
            strokeDashoffset={circunferencia * (1 - fracao)}
            className={`transition-[stroke-dashoffset] duration-500 ${
              props.cor ?? (completo ? "stroke-emerald-500" : "stroke-utfpr-500")
            }`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-bold leading-none tracking-tight text-zinc-900 dark:text-zinc-100">
            {pct}
            <span className="text-sm font-bold text-zinc-400">%</span>
          </span>
          {props.rotuloCentro && (
            <span className="mt-0.5 text-xs font-medium text-zinc-400 dark:text-zinc-500">
              {props.rotuloCentro}
            </span>
          )}
        </div>
      </div>
      {props.legenda && <div className="min-w-0">{props.legenda}</div>}
    </div>
  );
}

/**
 * Botão só com ícone que revela o rótulo ao passar o mouse ou ao receber foco
 * pelo teclado.
 *
 * A dica é controlada por estado, e não pelo variante `group-hover`, para que
 * o teclado receba a mesma affordance do mouse: quem navega por Tab também
 * precisa ler o rótulo do botão que só tem ícone.
 */
export function BotaoIconeComDica(props: {
  children: ReactNode;
  dica: string;
  onClick: () => void;
  classe?: string;
  /**
   * "fechar" pinta o botão de vermelho com o ícone preto. O guia reserva o
   * vermelho para erro, e esta é uma exceção pedida pelo dono em 21/12/2026,
   * para quem está no formulário de reporte achar onde fecha.
   */
  tom?: "neutro" | "fechar";
}) {
  const [visivel, setVisivel] = useState(false);
  const cores =
    props.tom === "fechar"
      ? "bg-red-500 text-zinc-950 hover:bg-red-400"
      : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white";
  return (
    <div
      className="relative"
      onMouseEnter={() => setVisivel(true)}
      onMouseLeave={() => setVisivel(false)}
    >
      <button
        type="button"
        onClick={props.onClick}
        aria-label={props.dica}
        onFocus={() => setVisivel(true)}
        onBlur={() => setVisivel(false)}
        className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors max-sm:h-11 max-sm:w-11 ${cores} ${props.classe ?? ""}`}
      >
        {props.children}
      </button>
      {/* A opacidade vai no style, e não em `opacity-*`: é o único par de
          estados do componente e, inline, não depende de o utilitário ter sido
          gerado no build — falha aqui seria silenciosa (dica invisível). */}
      <span
        role="tooltip"
        aria-hidden={!visivel}
        style={{ opacity: visivel ? 1 : 0 }}
        className="pointer-events-none absolute right-0 top-full z-50 mt-1.5 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white transition-opacity duration-150 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {props.dica}
      </span>
    </div>
  );
}

/** Página estática em public/privacidade. Abre em outra aba para não perder o que está na tela. */
export function LinkPrivacidade(props: { classe?: string }) {
  return (
    <a
      href={`${import.meta.env.BASE_URL}privacidade/`}
      target="_blank"
      rel="noopener"
      className={`underline underline-offset-2 ${props.classe ?? ""}`}
    >
      Política de privacidade
    </a>
  );
}

/** Link com cara de botão neutro, para quando o destino é outra página. */
export function LinkBotao(props: { href: string; children: ReactNode }) {
  return (
    <a
      href={props.href}
      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white"
    >
      {props.children}
    </a>
  );
}

export function Botao(props: {
  children: ReactNode;
  onClick?: (e?: any) => void;
  variante?: "primario" | "sutil" | "perigo" | "neutro" | "escuro";
  desabilitado?: boolean;
  classe?: string;
  title?: string;
  /** Nome para leitor de tela quando o texto visível se repete na lista. */
  rotuloAcessivel?: string;
}) {
  const variantes = {
    primario:
      "bg-utfpr-500 text-zinc-950 hover:bg-utfpr-400 font-semibold disabled:opacity-40",
    // Segunda ação forte de uma tela que já tem o amarelo (um amarelo por tela).
    escuro:
      "bg-zinc-900 text-white hover:bg-zinc-700 font-semibold dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-300 disabled:opacity-40",
    sutil:
      "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white disabled:opacity-40",
    neutro:
      "border border-zinc-200 bg-zinc-100 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 disabled:opacity-40",
    perigo:
      "border border-red-200/80 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/40 disabled:opacity-40",
  };
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.desabilitado}
      title={props.title}
      aria-label={props.rotuloAcessivel}
      // max-sm:min-h-11 dá o mínimo confortável de toque no celular sem mexer
      // na densidade do desktop, onde o cursor não erra 36px
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors duration-150 max-sm:min-h-11 ${variantes[props.variante ?? "sutil"]} ${props.classe ?? ""}`}
    >
      {props.children}
    </button>
  );
}

export interface OpcaoOrdenacao {
  id: string;
  rotulo: string;
}

export const OPCOES_ORDENACAO_PADRAO: OpcaoOrdenacao[] = [
  { id: "az", rotulo: "Ordem Alfabética (A-Z)" },
  { id: "za", rotulo: "Ordem Alfabética (Z-A)" },
  { id: "ch_desc", rotulo: "Mais Horas (90h, 75h, 60h...)" },
  { id: "ch_asc", rotulo: "Menos Horas (30h, 45h, 60h...)" },
  { id: "per_asc", rotulo: "Período, do 1º ao 8º" },
  { id: "per_desc", rotulo: "Período, do 8º ao 1º" },
];

export function MenuOrdenacao(props: {
  valor: string;
  onMudar: (v: string) => void;
  opcoes?: OpcaoOrdenacao[];
  classe?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const lista = props.opcoes ?? OPCOES_ORDENACAO_PADRAO;
  const opAtual = lista.find((x) => x.id === props.valor) ?? lista[0];

  useEffect(() => {
    function clickFora(e: Event) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", clickFora);
    // no toque o `mousedown` só chega depois de o dedo sair, e às vezes nem
    // chega (rolagem): sem isto o menu fica preso aberto no celular
    document.addEventListener("touchstart", clickFora);
    return () => {
      document.removeEventListener("mousedown", clickFora);
      document.removeEventListener("touchstart", clickFora);
    };
  }, []);

  return (
    <div ref={ref} className={`relative inline-block text-left ${props.classe ?? ""}`}>
      <button
        onClick={() => setAberto(!aberto)}
        title={`Ordenação atual: ${opAtual?.rotulo ?? "Padrão"}. Clique para alterar`}
        className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
      >
        <IconSortUpDown className="h-4.5 w-4.5" />
      </button>

      {aberto && (
        <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 z-50 animate-in fade-in duration-150">
          <div className="px-2 py-1.5 text-xs font-medium text-zinc-400 dark:text-zinc-500 border-b border-zinc-100 dark:border-zinc-800/80 mb-1">
            Opções de Ordenação
          </div>
          <div className="space-y-0.5">
            {lista.map((op) => {
              const selecionada = op.id === props.valor;
              return (
                <button
                  key={op.id}
                  onClick={() => {
                    props.onMudar(op.id);
                    setAberto(false);
                  }}
                  className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-left font-display text-xs transition-colors cursor-pointer ${
                    selecionada
                      ? "bg-utfpr-500/15 font-bold text-zinc-950 dark:bg-utfpr-500/10 dark:text-utfpr-400"
                      : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/80"
                  }`}
                >
                  <span className="truncate">{op.rotulo}</span>
                  {selecionada && <IconCheck className="h-3.5 w-3.5 shrink-0 text-utfpr-600 dark:text-utfpr-400 ml-2" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function BarraProgressoComPreview(props: {
  cumprido: number;
  preview: number;
  exigido: number;
  classe?: string;
  corCumprido?: string;
  corPreview?: string;
  corVazio?: string;
}) {
  const max = props.exigido > 0 ? props.exigido : 1;
  const pCumprido = Math.min(100, Math.max(0, (props.cumprido / max) * 100));
  const pPreview = Math.min(100 - pCumprido, Math.max(0, (props.preview / max) * 100));

  const cor1 = props.corCumprido ?? "bg-emerald-500 dark:bg-emerald-400";
  const cor2 = props.corPreview ?? "bg-utfpr-500 dark:bg-utfpr-500";
  const cor3 = props.corVazio ?? "bg-zinc-200/80 dark:bg-zinc-800/80";

  return (
    <div className={`h-2.5 w-full overflow-hidden rounded-full flex ${cor3} ${props.classe ?? ""}`}>
      {pCumprido > 0 && (
        <div
          className={`h-full transition-[width] duration-300 ${cor1}`}
          style={{ width: `${pCumprido}%` }}
          title={`Já cumprido: ${props.cumprido}h (${Math.round(pCumprido)}%)`}
        />
      )}
      {pPreview > 0 && (
        <div
          className={`h-full transition-[width] duration-300 ${cor2}`}
          style={{ width: `${pPreview}%` }}
          title={`Impulso previsto: +${props.preview}h (${Math.round(pPreview)}%)`}
        />
      )}
    </div>
  );
}

export function CardPreviewHoverMateria(props: {
  codigoDisciplina: string;
  nomeDisciplina?: string;
  perfil?: PerfilAluno | null;
  matriz?: Matriz | null;
  cargaHoraria?: number;
  classe?: string;
  tituloCustom?: string;
}) {
  const dados = calcularProgressoMateria(
    props.codigoDisciplina,
    props.nomeDisciplina ?? props.codigoDisciplina,
    props.cargaHoraria ?? 60,
    props.perfil,
    props.matriz
  );

  return (
    <div
      className={`rounded-xl border-2 border-utfpr-500/70 bg-white p-3.5 shadow-lg dark:border-utfpr-500/60 dark:bg-zinc-900 transition-colors animate-in fade-in duration-150 ${props.classe ?? ""}`}
    >
      <div className="flex items-start justify-between gap-2 border-b border-zinc-100 pb-2 dark:border-zinc-800">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-utfpr-700 dark:text-utfpr-400">
            <span className="inline-flex items-center gap-1.5">{props.tituloCustom ?? "Preview do Hover · Impacto na Categoria"}</span>
          </div>
          <div className="mt-0.5 font-display text-sm font-bold text-zinc-900 dark:text-zinc-100 leading-tight truncate">
            {props.codigoDisciplina} · {nomeLegivel(props.nomeDisciplina ?? dados.categoriaNome)}
          </div>
          <div className="mt-0.5 font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            {dados.categoriaNome}
          </div>
        </div>
        <span className="shrink-0 rounded-lg bg-utfpr-500/15 border border-utfpr-500/30 px-2 py-1 font-mono text-xs font-bold text-utfpr-800 dark:text-utfpr-300">
          +{dados.previewCarga}h
        </span>
      </div>

      <div className="mt-2.5 space-y-1.5">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-semibold text-zinc-600 dark:text-zinc-400">
            Progresso ({dados.categoriaNome}):{" "}
            <strong className="text-zinc-900 dark:text-zinc-100">{dados.cumpridoBase}h</strong>
            {dados.previewCarga > 0 && (
              <span className="text-utfpr-600 dark:text-utfpr-400 font-bold"> +{dados.previewCarga}h</span>
            )}
          </span>
          <span className="font-mono font-bold text-zinc-500 dark:text-zinc-400">
            {Math.min(dados.exigido, dados.cumpridoSimulado)} / {dados.exigido}h
          </span>
        </div>

        <BarraProgressoComPreview
          cumprido={dados.cumpridoBase}
          preview={dados.previewCarga}
          exigido={dados.exigido}
        />

        <div className="flex flex-wrap items-center justify-between text-[10px] pt-0.5 font-semibold text-zinc-500 dark:text-zinc-400 gap-2">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 shrink-0" /> Feito ({dados.cumpridoBase}h)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-utfpr-500 shrink-0" /> +{dados.previewCarga}h nesta
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-zinc-300 dark:bg-zinc-700 shrink-0" /> Faltante (
            {Math.max(0, dados.exigido - dados.cumpridoSimulado)}h)
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-bold text-utfpr-700 dark:text-utfpr-300 pt-1 border-t border-zinc-100 dark:border-zinc-800/80 mt-1">
          <IconeStatusProgresso status={dados.statusIcone} />
          <span>{dados.statusTexto}</span>
        </div>
      </div>
    </div>
  );
}

export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === "undefined") return false;
    const porRes = window.innerWidth < 768;
    const porUA = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const porTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    return porRes && (porUA || porTouch);
  });

  useEffect(() => {
    const check = () => {
      const porRes = window.innerWidth < 768;
      const porUA = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      const porTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
      setIsMobile(porRes && (porUA || porTouch));
    };
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  return isMobile;
}

export function BalaoProgressoHover(props: {
  codigoDisciplina: string;
  nomeDisciplina?: string;
  perfil?: PerfilAluno | null;
  matriz?: Matriz | null;
  cargaHoraria?: number;
  posicao?: "superior" | "inferior";
  classe?: string;
  carregando?: boolean;
  semHistorico?: boolean;
}) {
  const sup = (props.posicao ?? "superior") === "superior";

  if (!props.perfil || !props.perfil.cursadas?.length || props.semHistorico) {
    return (
      <div
        className={`absolute left-1/2 -translate-x-1/2 z-50 w-64 rounded-xl border border-zinc-200/95 bg-white/95 p-2.5 shadow-2xl dark:border-zinc-700/90 dark:bg-zinc-900/95 transition-colors animate-in fade-in zoom-in-95 duration-150 pointer-events-none ${
          sup ? "bottom-full mb-3" : "top-full mt-3"
        } ${props.classe ?? ""}`}
      >
        <div
          className={`absolute left-1/2 -translate-x-1/2 border-[7px] border-transparent ${
            sup
              ? "top-full border-t-white dark:border-t-zinc-900"
              : "bottom-full border-b-white dark:border-b-zinc-900"
          }`}
        />
        <div className="flex flex-col gap-0.5 text-left">
          <span className="font-mono text-[10px] font-bold text-zinc-500 dark:text-zinc-400">
            {props.codigoDisciplina}
          </span>
          <div className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
            {nomeLegivel(props.nomeDisciplina) || props.codigoDisciplina}
          </div>
        </div>
      </div>
    );
  }

  if (props.carregando) {
    return (
      <div
        className={`absolute left-1/2 -translate-x-1/2 z-50 w-64 rounded-xl border border-zinc-200/95 bg-white/95 p-2.5 shadow-2xl dark:border-zinc-700/90 dark:bg-zinc-900/95 transition-colors animate-in fade-in zoom-in-95 duration-150 pointer-events-none ${
          sup ? "bottom-full mb-3" : "top-full mt-3"
        } ${props.classe ?? ""}`}
      >
        {/* Seta do balão */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 border-[7px] border-transparent ${
            sup
              ? "top-full border-t-white dark:border-t-zinc-900"
              : "bottom-full border-b-white dark:border-b-zinc-900"
          }`}
        />

        <div className="flex items-center gap-2.5 text-left">
          <div className="relative shrink-0 flex items-center justify-center">
            <style>{`
              @keyframes radialPieProgress {
                0% { stroke-dashoffset: 100.53; }
                100% { stroke-dashoffset: 0; }
              }
            `}</style>
            <svg viewBox="0 0 36 36" className="w-6 h-6 -rotate-90">
              <circle cx="18" cy="18" r="16" fill="none" className="stroke-zinc-200 dark:stroke-zinc-700" strokeWidth="4" />
              <circle
                cx="18" cy="18" r="16" fill="none"
                className="stroke-utfpr-500" strokeWidth="4" strokeDasharray="100.53"
                style={{ animation: "radialPieProgress 1s linear forwards" }}
              />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 leading-snug truncate">
              {nomeLegivel(props.nomeDisciplina) || props.codigoDisciplina}
            </div>
            <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              Carregando progresso (1s)...
            </div>
          </div>
        </div>
      </div>
    );
  }

  const dados = calcularProgressoMateria(
    props.codigoDisciplina,
    props.nomeDisciplina ?? props.codigoDisciplina,
    props.cargaHoraria ?? 60,
    props.perfil,
    props.matriz
  );

  return (
    <div
      className={`absolute left-1/2 -translate-x-1/2 z-50 w-72 rounded-xl border border-zinc-200/95 bg-white/95 p-3 shadow-2xl dark:border-zinc-700/90 dark:bg-zinc-900/95 transition-colors animate-in fade-in zoom-in-95 duration-200 pointer-events-none ${
        sup ? "bottom-full mb-3" : "top-full mt-3"
      } ${props.classe ?? ""}`}
    >
      {/* Seta do balão */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 border-[7px] border-transparent ${
          sup
            ? "top-full border-t-white dark:border-t-zinc-900"
            : "bottom-full border-b-white dark:border-b-zinc-900"
        }`}
      />

      <div className="flex flex-col gap-1 text-left">
        <div className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 leading-snug truncate">
          {nomeLegivel(props.nomeDisciplina) || props.codigoDisciplina}
        </div>
        <div className="font-mono text-[11px] font-semibold text-utfpr-600 dark:text-utfpr-400 truncate">
          {dados.categoriaNome}
        </div>

        <div className="mt-1.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
            <span>Progresso</span>
            <span className="font-mono font-bold text-zinc-800 dark:text-zinc-200">
              {dados.cumpridoBase}h <span className="text-utfpr-600 dark:text-utfpr-400 font-bold">+{dados.previewCarga}h</span>
              {" / "}
              {dados.exigido}h
            </span>
          </div>
          <BarraProgressoComPreview
            cumprido={dados.cumpridoBase}
            preview={dados.previewCarga}
            exigido={dados.exigido}
            classe="h-2"
          />
        </div>
      </div>
    </div>
  );
}

/** Ícone correspondente ao status calculado pelo motor de progresso. */
export function IconeStatusProgresso(props: { status: StatusIcone; classe?: string }) {
  const c = props.classe ?? "h-3.5 w-3.5 shrink-0";
  switch (props.status) {
    case "concluida":
      return <IconCheckCircle className={c} />;
    case "emcurso":
      return <IconHourglass className={c} />;
    case "excedente":
      return <IconStar className={c} />;
    case "completa":
      return <IconTrophy className={c} />;
    case "impulso":
      return <IconTrendUp className={c} />;
    default:
      return null;
  }
}
