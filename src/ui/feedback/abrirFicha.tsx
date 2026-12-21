// Abre a ficha da matéria (TASK-65, desenho §5) a partir de qualquer tela.
//
// Este arquivo fica no JS inicial porque é pequeno. Ele guarda o contexto que
// as telas usam para pedir a ficha, o contêiner (gaveta no computador, folha no
// celular) e a espera enquanto a ficha chega. A ficha e o formulário de reporte
// chegam com import(), pelo `carregar` que o App passa. O reporte geral
// (abrirReporte.tsx) usa o mesmo contêiner e a mesma espera.
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent as EventoTeclado,
  type ReactNode,
} from "react";
import type { TelaOrigem } from "../../domain/feedback/contexto";
import { Botao, BotaoIconeComDica, CarregadorPontos } from "../componentes";
import { escDaCamada, useCamadaHistorico } from "../hooks/useCamadaHistorico";
import { IconWarning, IconX } from "../icons";
import type { PropsFichaMateria } from "./FichaMateria";

export type AbrirFicha = (
  codigo: string,
  origem: TelaOrigem,
  opcoes?: { avaliar?: boolean },
) => void;

const ContextoFicha = createContext<AbrirFicha | null>(null);

export function ProvedorFicha(props: { abrir: AbrirFicha; children: ReactNode }) {
  return <ContextoFicha.Provider value={props.abrir}>{props.children}</ContextoFicha.Provider>;
}

export function useAbrirFicha(): AbrirFicha {
  const abrir = useContext(ContextoFicha);
  if (!abrir) throw new Error("useAbrirFicha precisa estar dentro do ProvedorFicha.");
  return abrir;
}

const SELETOR_FOCAVEL =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Controles que o Tab alcança dentro do painel, sem os escondidos. */
export function focaveis(painel: HTMLElement): HTMLElement[] {
  return Array.from(painel.querySelectorAll<HTMLElement>(SELETOR_FOCAVEL)).filter(
    (el) => el.tabIndex >= 0 && el.getClientRects().length > 0,
  );
}

/**
 * Contêiner da ficha e do reporte geral. No computador é uma gaveta à direita
 * com a altura da janela. Abaixo de `lg` é uma folha que sobe do rodapé, ocupa
 * quase a tela toda e cobre a barra de abas (z-40) e a pílula de contato (z-30). Os avisos
 * (z-90) continuam por cima, para o "Desfazer" do anexo aparecer.
 *
 * O painel não rola. Quem rola é o conteúdo, para o rodapé dele ficar preso no
 * fim com `sticky bottom-0`.
 */
export function PainelFicha(props: {
  rotulo: string;
  onFechar: () => void;
  children: ReactNode;
  /** Gaveta mais larga no computador, para formulário. A ficha fica estreita. */
  largo?: boolean;
  /**
   * Clique no fundo escuro fecha o painel. Vale para a ficha, que é consulta.
   * O reporte desliga, porque um clique errado fechava o formulário no meio do texto.
   */
  fechaComCliqueFora?: boolean;
}) {
  const fechaComCliqueFora = props.fechaComCliqueFora ?? true;
  const painelRef = useRef<HTMLDivElement>(null);
  // Lido na renderização, antes de qualquer efeito mover o foco para dentro.
  const [origemDoFoco] = useState(() =>
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );

  useEffect(() => {
    const painel = painelRef.current;
    // A ficha já pode ter posto o foco no título. Se não pôs, vai para o primeiro controle.
    if (painel && !painel.contains(document.activeElement)) focaveis(painel)[0]?.focus();
    return () => {
      if (origemDoFoco?.isConnected) origemDoFoco.focus();
    };
  }, [origemDoFoco]);

  // O Tab circula dentro do painel enquanto ele está aberto.
  function prenderTab(e: EventoTeclado<HTMLDivElement>) {
    if (e.key !== "Tab" || !painelRef.current) return;
    const lista = focaveis(painelRef.current);
    if (lista.length === 0) return;
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    const ativo = document.activeElement;
    const dentro = ativo instanceof HTMLElement && lista.includes(ativo);
    if (e.shiftKey && (ativo === primeiro || !dentro)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && (ativo === ultimo || !dentro)) {
      e.preventDefault();
      primeiro.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-black/50 lg:items-stretch lg:justify-end"
      onClick={(e) => {
        if (fechaComCliqueFora && e.target === e.currentTarget) props.onFechar();
      }}
    >
      <div
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-label={props.rotulo}
        onKeyDown={prenderTab}
        className={`flex h-[calc(100dvh-max(1.5rem,env(safe-area-inset-top)))] w-full flex-col overflow-hidden rounded-t-2xl border-t border-zinc-200 bg-white text-zinc-900 shadow-2xl lg:h-full ${props.largo ? "lg:w-[36rem]" : "lg:w-[26rem]"} lg:rounded-none lg:border-t-0 lg:border-l dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100`}
      >
        {props.children}
      </div>
    </div>
  );
}

type Modulo<P> = { default: ComponentType<P> };

/** Guarda o componente depois da primeira carga, para ele abrir direto da segunda vez. */
export type CacheDeModulo<P> = { componente: ComponentType<P> | null };

/**
 * Pede o módulo com import() e guarda o resultado no cache. Devolve o
 * componente quando ele chega, ou a falha e o jeito de tentar de novo.
 * `carregar` precisa ser estável (definido fora do componente que renderiza).
 */
export function useModuloSobDemanda<P>(carregar: () => Promise<Modulo<P>>, cache: CacheDeModulo<P>) {
  const [Componente, setComponente] = useState<ComponentType<P> | null>(() => cache.componente);
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (Componente) return;
    let ativo = true;
    setFalhou(false);
    carregar()
      .then((m) => {
        cache.componente = m.default;
        if (ativo) setComponente(() => m.default);
      })
      .catch(() => {
        if (ativo) setFalhou(true);
      });
    return () => {
      ativo = false;
    };
  }, [Componente, carregar, cache, tentativa]);

  return { Componente, falhou, tentarDeNovo: () => setTentativa((t) => t + 1) };
}

/** Espera dentro do painel enquanto o módulo chega, com "Tentar de novo" se a rede falhar. */
export function EsperaNoPainel(props: {
  falhou: boolean;
  textoEspera: string;
  textoFalha: string;
  onTentarDeNovo: () => void;
  onFechar: () => void;
}) {
  return (
    <>
      <div className="flex justify-end px-2 py-1.5">
        <BotaoIconeComDica dica="Fechar" onClick={props.onFechar}>
          <IconX className="h-5 w-5" aria-hidden="true" />
        </BotaoIconeComDica>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 pb-12 text-center text-sm text-zinc-600 dark:text-zinc-300">
        {props.falhou ? (
          <>
            <p role="alert" className="flex items-start gap-2">
              <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>{props.textoFalha}</span>
            </p>
            <Botao variante="sutil" onClick={props.onTentarDeNovo} classe="min-h-11">
              Tentar de novo
            </Botao>
          </>
        ) : (
          <p className="flex items-center gap-3">
            <CarregadorPontos rotulo={props.textoEspera} classe="text-zinc-500 dark:text-zinc-400" />
            <span>{props.textoEspera}</span>
          </p>
        )}
      </div>
    </>
  );
}

// Depois da primeira carga a ficha abre direto, sem passar pela espera.
const cacheFicha: CacheDeModulo<PropsFichaMateria> = { componente: null };

/**
 * Mostra a espera enquanto a ficha chega e "Tentar de novo" se a rede falhar.
 * `carregar` precisa ser estável (definido fora do componente que renderiza).
 *
 * A camada da ficha no histórico fica aqui, no JS inicial, e existe desde o
 * primeiro quadro. Na espera ou depois da falha, o voltar do Android fecha a
 * ficha. Trocar a matéria pelo Ctrl+K com a ficha aberta mantém a mesma camada.
 */
export function FichaSobDemanda(
  props: PropsFichaMateria & { carregar: () => Promise<Modulo<PropsFichaMateria>> },
) {
  const { carregar, ...ficha } = props;
  const { onFechar } = ficha;
  const { Componente: Ficha, falhou, tentarDeNovo } = useModuloSobDemanda(carregar, cacheFicha);

  const ehTopoFicha = useCamadaHistorico(true, onFechar, "fichaMateria");

  // Com o formulário de reporte na tela, a gaveta segue a do reporte geral.
  // Trocar de matéria pelo Ctrl+K monta outra ficha, que avisa false.
  const [reportando, setReportando] = useState(false);

  // Esc fecha a ficha só quando ela é o topo. Com o formulário aberto, o topo
  // é ele, e quem trata o Esc é a FichaMateria, que volta para a ficha.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => escDaCamada(e, ehTopoFicha, onFechar);
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [ehTopoFicha, onFechar]);

  return (
    <PainelFicha
      rotulo={`Ficha da matéria ${ficha.codigo}`}
      largo={reportando}
      fechaComCliqueFora={!reportando}
      onFechar={onFechar}
    >
      {Ficha ? (
        <Ficha key={ficha.codigo} {...ficha} aoMudarReporte={setReportando} />
      ) : (
        <EsperaNoPainel
          falhou={falhou}
          textoEspera="Abrindo a ficha"
          textoFalha="Não deu para abrir a ficha. Confira a conexão."
          onTentarDeNovo={tentarDeNovo}
          onFechar={onFechar}
        />
      )}
    </PainelFicha>
  );
}
