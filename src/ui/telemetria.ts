import type { TipoGuia } from "../domain/guias/tipos";
import { analytics } from "./analytics";
import type { AbaPrincipal } from "./SidebarNavegacao";

// Medição de telas e cursos no GoatCounter (TASK-92).
//
// O Oásis troca de tela só pelo estado do React, e o endereço do navegador fica
// sempre em "/". Sem isto o GoatCounter só enxergava o carregamento do site.
// Aqui cada tela vira um caminho virtual (`/planejamento/grade`) e o curso, a
// forma de entrada e as janelas viram eventos (`curso/bsi-981`). Nada do
// histórico sai do navegador: só esses nomes fixos e o id do curso.
//
// O `count.js` chega de outro domínio, com `async`, e pode nem chegar (beta sem
// script, bloqueador de anúncio). Os envios esperam numa fila curta e, se o
// script não aparecer, são descartados sem erro.
// Desenho em docs/superpowers/specs/2026-12-18-medicao-telas-design.md.

export type EstadoTela = {
  checkinVisivel: boolean;
  comoUsarAberta: boolean;
  sobreAberta: boolean;
  giAberta: boolean;
  /** tipo do guia aberto. A matriz fica de fora. */
  guia: TipoGuia | null;
  /** histórico de curso sem matriz (TASK-113). Vai só o nome da tela, nunca o curso lido */
  naoMapeadoAberto?: boolean;
  aba: AbaPrincipal;
  abaSituacao: "painel" | "catalogo" | "trilhas";
  abaPlanejamento: "cursar" | "grade";
};

/** Caminho virtual da tela visível. A precedência repete a do `App.tsx`. */
export function caminhoDaTela(e: EstadoTela): string {
  if (e.guia) return `/guia/${e.guia}`;
  if (e.comoUsarAberta) return "/como-usar";
  if (e.sobreAberta) return "/sobre";
  if (e.giAberta) return "/gestao-informacao";
  if (e.naoMapeadoAberto) return "/curso-nao-mapeado";
  if (e.checkinVisivel) return "/checkin";
  if (e.aba === "situacao") return `/situacao/${e.abaSituacao}`;
  if (e.aba === "planejamento") return `/planejamento/${e.abaPlanejamento}`;
  return `/${e.aba}`;
}

/**
 * Curso e forma de entrada que valem para a medição. Antes do check-in nada
 * conta, porque o curso em uso é só o padrão silencioso do site.
 */
export function medidasDeEntrada(e: {
  temPerfil: boolean;
  checkinConcluido: boolean;
  cursoDoPerfil: string | null;
  cursoPreferido: string | undefined;
}): { curso: string | null; entrada: "historico" | "modo-livre" | null } {
  if (e.temPerfil) {
    return { curso: e.cursoDoPerfil ?? e.cursoPreferido ?? null, entrada: "historico" };
  }
  if (e.checkinConcluido) return { curso: e.cursoPreferido ?? null, entrada: "modo-livre" };
  return { curso: null, entrada: null };
}

export type ContadorGoat = { count(v: { path: string; event?: boolean }): void };

const INTERVALO_MS = 500;
const MAX_TENTATIVAS = 40;
const MAX_FILA = 20;

export function criarTelemetria(deps: {
  obterContador: () => ContadorGoat | undefined;
  agendar: (fn: () => void, ms: number) => void;
}): { tela(caminho: string): void; evento(nome: string): void } {
  let ultimaTela: string | null = null;
  let fila: { path: string; event?: boolean }[] = [];
  let tentativas = 0;
  let agendado = false;
  let desistiu = false;

  function tentar() {
    agendado = false;
    const contador = deps.obterContador();
    if (contador) {
      const pendentes = fila;
      fila = [];
      for (const v of pendentes) contador.count(v);
      return;
    }
    if (tentativas >= MAX_TENTATIVAS) {
      fila = [];
      desistiu = true;
      return;
    }
    agendar();
  }

  function agendar() {
    if (agendado) return;
    agendado = true;
    tentativas++;
    deps.agendar(tentar, INTERVALO_MS);
  }

  function enviar(v: { path: string; event?: boolean }) {
    const contador = deps.obterContador();
    if (contador) {
      contador.count(v);
      return;
    }
    if (desistiu) return;
    fila.push(v);
    if (fila.length > MAX_FILA) fila.shift();
    agendar();
  }

  return {
    tela(caminho) {
      if (caminho === ultimaTela) return;
      ultimaTela = caminho;
      enviar({ path: caminho });
    },
    evento(nome) {
      enviar({ path: nome, event: true });
    },
  };
}

type JanelaComGoat = { goatcounter?: Partial<ContadorGoat> };

const goat = criarTelemetria({
  obterContador: () => {
    if (typeof window === "undefined") return undefined;
    const gc = (window as unknown as JanelaComGoat).goatcounter;
    return typeof gc?.count === "function" ? (gc as ContadorGoat) : undefined;
  },
  // Fora do navegador (testes) não há script a esperar.
  agendar: (fn, ms) => {
    if (typeof window !== "undefined") window.setTimeout(fn, ms);
  },
});

/** As telas chamam só isto. O GoatCounter conta sempre, e o Google só com consentimento. */
export const telemetria = {
  tela(caminho: string) {
    goat.tela(caminho);
    analytics.tela(caminho);
  },
  evento(nome: string) {
    goat.evento(nome);
    analytics.evento(nome);
  },
};
