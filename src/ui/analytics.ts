// Google Analytics com consentimento (TASK-112).
//
// O GoatCounter conta todo acesso, sem cookies. O Google Analytics só entra
// depois que a pessoa aceita, porque usa cookies para reconhecer quem volta.
// Antes disso, ou se ela recusar, nenhum arquivo do Google é baixado.
//
// O endereço enviado é montado aqui e nunca é o da aba. A volta do login do
// Google traz a credencial no endereço, e ela não pode chegar à medição.

export const ID_GA = "G-7HCS6RG7LY";
const DOMINIO = "oasisutfpr.com.br";
const CHAVE = "oasis.medicao.v1";
/** Validade dos cookies, em segundos. São 395 dias, os 13 meses ditos na política. */
const VALIDADE_COOKIES = 395 * 24 * 60 * 60;

export type Escolha = "aceito" | "recusado" | null;
type Comando = (...args: unknown[]) => void;

/** Só no site oficial. O beta, o build local e o desenvolvimento não medem nem perguntam. */
export function medicaoDisponivel(): boolean {
  return typeof window !== "undefined" && !__OASIS_BETA__ && window.location.hostname === DOMINIO;
}

/** Endereço virtual da tela. Do endereço real só passam as marcas de campanha (`utm_`). */
export function enderecoDaTela(caminho: string, busca = ""): string {
  const campanha = new URLSearchParams();
  for (const [chave, valor] of new URLSearchParams(busca)) {
    if (chave.startsWith("utm_")) campanha.set(chave, valor);
  }
  const texto = campanha.toString();
  return `https://${DOMINIO}${caminho}${texto ? `?${texto}` : ""}`;
}

/** O Google não aceita barra no nome do evento, então `curso/bsi-981` vira nome e valor. */
export function traduzirEvento(nome: string): { evento: string; campo: string; valor: string } | null {
  const corte = nome.indexOf("/");
  const campo = nome.slice(0, corte);
  const valor = nome.slice(corte + 1);
  const evento = { curso: "curso_em_uso", entrada: "forma_de_entrada", janela: "abrir_janela" }[campo];
  return evento && valor ? { evento, campo, valor } : null;
}

export function criarAnalytics(deps: {
  disponivel: () => boolean;
  ler: () => string | null;
  gravar: (escolha: Escolha) => void;
  /** Baixa o script e devolve a função de comandos do Google. */
  carregar: () => Comando;
  /** Liga ou desliga o envio de um script já baixado. */
  bloquear: (bloqueado: boolean) => void;
  apagarCookies: () => void;
  busca: () => string;
}) {
  let gtag: Comando | null = null;
  let escolha: Escolha | undefined;
  let telaAtual: string | null = null;
  // Curso e entrada em uso. Quem aceita no meio da visita ainda conta com eles.
  const perfil = new Map<string, string>();
  const ouvintes = new Set<() => void>();

  function ler(): Escolha {
    if (escolha === undefined) {
      const salvo = deps.ler();
      escolha = salvo === "aceito" || salvo === "recusado" ? salvo : null;
    }
    return escolha;
  }

  const ativo = () => deps.disponivel() && ler() === "aceito";

  function comando(): Comando {
    if (gtag) return gtag;
    gtag = deps.carregar();
    gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted",
    });
    // A ordem importa. O comando `js` já inicia a propriedade, e o que vier depois
    // dele chega tarde. O Google mandaria sozinho uma visualização com o endereço real.
    gtag("set", {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: VALIDADE_COOKIES,
    });
    definirTela(telaAtual ?? "/");
    gtag("js", new Date());
    gtag("config", ID_GA);
    return gtag;
  }

  // `set` vale para todos os eventos seguintes, inclusive os que o Google cria sozinho.
  function definirTela(caminho: string) {
    gtag?.("set", { page_location: enderecoDaTela(caminho, deps.busca()), page_title: caminho });
  }

  function enviarTela(caminho: string) {
    const enviar = comando();
    definirTela(caminho);
    enviar("event", "page_view");
  }

  function enviarEvento(nome: string) {
    const t = traduzirEvento(nome);
    if (!t) return;
    const enviar = comando();
    if (t.campo !== "janela") enviar("set", "user_properties", { [t.campo]: t.valor });
    enviar("event", t.evento, { [t.campo]: t.valor });
  }

  function mudar(nova: Escolha) {
    const antes = ler();
    escolha = nova;
    deps.gravar(nova);
    if (nova === "aceito" && antes !== "aceito" && deps.disponivel()) {
      deps.bloquear(false);
      if (telaAtual) enviarTela(telaAtual);
      for (const [campo, valor] of perfil) enviarEvento(`${campo}/${valor}`);
    }
    if (nova !== "aceito" && deps.disponivel()) {
      deps.bloquear(true);
      deps.apagarCookies();
    }
    for (const avisar of ouvintes) avisar();
  }

  return {
    disponivel: deps.disponivel,
    escolha: ler,
    aceitar: () => mudar("aceito"),
    recusar: () => mudar("recusado"),
    /** Volta a perguntar. Usado ao limpar os dados e ao trocar de usuário. */
    esquecer() {
      perfil.clear();
      gtag?.("set", "user_properties", { curso: null, entrada: null });
      mudar(null);
    },
    assinar(avisar: () => void) {
      ouvintes.add(avisar);
      return () => {
        ouvintes.delete(avisar);
      };
    },
    tela(caminho: string) {
      if (caminho === telaAtual) return;
      telaAtual = caminho;
      if (ativo()) enviarTela(caminho);
    },
    evento(nome: string) {
      const t = traduzirEvento(nome);
      if (t && t.campo !== "janela") perfil.set(t.campo, t.valor);
      if (ativo()) enviarEvento(nome);
    },
  };
}

type JanelaGoogle = { dataLayer?: unknown[] } & Record<string, unknown>;
const janela = () => window as unknown as JanelaGoogle;

export const analytics = criarAnalytics({
  disponivel: medicaoDisponivel,
  ler() {
    try {
      return localStorage.getItem(CHAVE);
    } catch {
      return null;
    }
  },
  gravar(escolha) {
    try {
      if (escolha) localStorage.setItem(CHAVE, escolha);
      else localStorage.removeItem(CHAVE);
    } catch {
      // Sem armazenamento, a escolha vale só até a página fechar.
    }
  },
  carregar() {
    const fila = (janela().dataLayer ??= []);
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${ID_GA}`;
    document.head.appendChild(script);
    // O script do Google só reconhece o objeto `arguments`, e não um array comum.
    return function gtag() {
      // eslint-disable-next-line prefer-rest-params
      fila.push(arguments);
    };
  },
  bloquear(bloqueado) {
    janela()[`ga-disable-${ID_GA}`] = bloqueado;
  },
  apagarCookies() {
    for (const par of document.cookie.split(";")) {
      const nome = par.split("=")[0].trim();
      if (!/^_ga(_|$)/.test(nome)) continue;
      for (const dominio of ["", `; domain=${DOMINIO}`]) {
        document.cookie = `${nome}=; path=/; max-age=0${dominio}`;
      }
    }
  },
  busca: () => window.location.search,
});
