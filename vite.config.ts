import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ajustarToleranciaDeEspaco } from "./scripts/worker-pdf";

// Hash curto do commit, mostrado no reporte para o dono saber qual versão do site
// gerou o problema. Sem git (ou fora de repositório) cai em "dev".
function versaoDoSite(): string {
  try {
    return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || "dev";
  } catch {
    return "dev";
  }
}

// Exceções de medição na CSP. A primeira é o GoatCounter (analytics sem cookies nem
// dados pessoais). O count.js vem do CDN gc.zgo.at e registra o hit tentando
// navigator.sendBeacon() (cai em connect-src) com fallback para um <img>
// (cai em img-src) — por isso o host do painel precisa aparecer nas duas.
const GC_SCRIPT = "https://gc.zgo.at";
const GC_ENDPOINT = "https://oasisutfpr.goatcounter.com";
// A segunda é o Google Analytics, que só baixa depois do aceite (TASK-112).
// Lista do guia do Google para uso sem anúncios.
const GA_SCRIPT = "https://www.googletagmanager.com";
const GA_IMG = `${GA_SCRIPT} https://*.google-analytics.com`;
const GA_CONNECT = `${GA_IMG} https://*.google.com`;

// Injeta uma Content-Security-Policy restritiva apenas no build de produção
// (o servidor de dev do Vite usa HMR/eval e seria bloqueado por ela).
// O hash SHA-256 de cada <script> inline (o anti-flicker de tema em index.html)
// é calculado automaticamente, então a CSP nunca fica dessincronizada.
function csp(): Plugin {
  return {
    name: "oasis-csp",
    apply: "build",
    enforce: "post",
    transformIndexHtml(html) {
      const hashes: string[] = [];
      const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(html)) !== null) {
        // O navegador lê a quebra do Windows como \n, e o hash precisa bater com o que ele lê.
        const codigo = m[1].replace(/\r\n/g, "\n");
        if (!codigo.trim()) continue;
        hashes.push(`'sha256-${createHash("sha256").update(codigo, "utf8").digest("base64")}'`);
      }
      // No beta o GoatCounter é removido do HTML (ver `beta()`), então a CSP
      // não precisa abrir exceção nenhuma para ele.
      const scriptExtra = BETA ? "" : ` ${GC_SCRIPT} ${GA_SCRIPT}`;
      const imgExtra = BETA ? "" : ` ${GC_ENDPOINT} ${GA_IMG}`;
      const connectExtra = BETA ? "" : ` ${GC_ENDPOINT} ${GA_CONNECT}`;
      const politica = [
        "default-src 'self'",
        `script-src 'self'${scriptExtra} ${hashes.join(" ")}`.trim(),
        // React/Tailwind aplicam estilos inline em runtime (baixo risco vs. script)
        "style-src 'self' 'unsafe-inline'",
        `img-src 'self' data:${imgExtra}`,
        "font-src 'self'",
        // script.google.com e script.googleusercontent.com: Apps Script que recebe os reportes (redireciona para o segundo)
        `connect-src 'self'${connectExtra} https://script.google.com https://script.googleusercontent.com`,
        "frame-src 'none'",
        // worker do pdf.js: mesma origem (bundle) e, em alguns navegadores, via blob:
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ].join("; ");
      return html.replace(
        "</title>",
        `</title>\n    <meta http-equiv="Content-Security-Policy" content="${politica}" />`,
      );
    },
  };
}

/**
 * Ambiente de testes aberto, servido por outro repositório no GitHub Pages.
 *
 * Ligado por `OASIS_BETA=1` no build. Muda três coisas e nada mais, para que o
 * beta continue sendo o mesmo código do site — um beta que diverge do produto
 * deixa de testar o produto.
 */
const BETA = process.env.OASIS_BETA === "1";

/**
 * Prefixo do caminho servido.
 *
 * A produção vive na raiz do domínio próprio (oasisutfpr.com.br via
 * public/CNAME). Um repositório comum no GitHub Pages serve em SUBPASTA
 * (usuario.github.io/repo/), e nesse caso `base` precisa ser essa subpasta com
 * as barras nas duas pontas — senão o HTML carrega e todo o JS e CSS dá 404,
 * resultando numa página em branco sem erro visível.
 */
const BASE = process.env.OASIS_BASE ?? "/";
const URL_PUBLICA = BETA
  ? `https://bdsromulo.github.io${BASE}`
  : "https://oasisutfpr.com.br/";

/** Resolve URLs absolutas usadas por leitores de Open Graph fora do navegador. */
function metadadosPublicos(): Plugin {
  return {
    name: "oasis-metadados-publicos",
    apply: "build",
    transformIndexHtml(html) {
      return html.replaceAll("__OASIS_URL_PUBLICA__", URL_PUBLICA);
    },
  };
}

/**
 * No beta, pede para os buscadores não indexarem e desliga a analytics, e troca o título da aba.
 *
 * O noindex importa porque o beta serve as mesmas avaliações, com nome completo
 * de gente real. Sem ele, o buscador indexa essas pessoas duas vezes, e o
 * consentimento que elas deram fala do site do Oásis, não de uma cópia paralela.
 *
 * O GoatCounter sai porque `data-goatcounter` em `index.html` aponta para a
 * conta única do site oficial — sem removê-lo aqui, todo acesso ao ambiente de
 * testes seria contado junto com o tráfego real, contaminando a métrica que a
 * produção usa para decisão.
 *
 * A remoção do `public/CNAME` — que reivindicaria oasisutfpr.com.br para o
 * repositório do beta — NÃO mora aqui: `public/` é copiado pelo Vite fora do
 * bundle e depois dos hooks, então o workflow apaga o arquivo do `dist`.
 */
function beta(): Plugin {
  return {
    name: "oasis-beta",
    apply: "build",
    enforce: "post",
    transformIndexHtml(html) {
      if (!BETA) return html;
      return html
        // Distingue as abas de quem deixa o sandbox e o site oficial abertos juntos.
        .replace(/<title>[^<]*<\/title>/, "<title>Sandbox Oásis UTFPR</title>")
        .replace(/\s*<script data-goatcounter[\s\S]*?<\/script>\n?/, "\n")
        .replace(
          "</head>",
          '  <meta name="robots" content="noindex, nofollow" />\n  </head>',
        );
    },
  };
}

/**
 * Serve o worker do pdf.js com a tolerância de espaço ajustada (scripts/worker-pdf.ts).
 *
 * `virtual:worker-pdf` exporta o endereço do arquivo. No build ele vira um asset
 * com hash, e no servidor de dev sai de um caminho fixo. Se uma atualização do
 * pdf.js mudar o trecho ajustado, o build falha.
 */
function workerPdf(): Plugin {
  const ID = "virtual:worker-pdf";
  const CAMINHO_DEV = "@worker-pdf.mjs";
  const codigo = () =>
    ajustarToleranciaDeEspaco(
      readFileSync(fileURLToPath(new URL("node_modules/pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)), "utf8"),
    );
  let emBuild = false;
  return {
    name: "oasis-worker-pdf",
    configResolved(config) {
      emBuild = config.command === "build";
    },
    resolveId: (id) => (id === ID ? `\0${ID}` : null),
    load(id) {
      if (id !== `\0${ID}`) return null;
      if (!emBuild) return `export default ${JSON.stringify(BASE + CAMINHO_DEV)};`;
      const ref = this.emitFile({ type: "asset", name: "pdf.worker.min.mjs", source: codigo() });
      return `export default import.meta.ROLLUP_FILE_URL_${ref};`;
    },
    configureServer(servidor) {
      servidor.middlewares.use((req, res, next) => {
        if (!req.url?.split("?")[0].endsWith(`/${CAMINHO_DEV}`)) return next();
        res.setHeader("Content-Type", "text/javascript");
        res.end(codigo());
      });
    },
  };
}

/**
 * Publica o envio de curso em endereço próprio (TASK-106). O GitHub Pages não redireciona rota
 * para o index.html, então a página é uma cópia dele com título e descrição próprios. O script
 * é o mesmo, e src/main.tsx escolhe a tela pelo endereço.
 */
function paginaDeEnvio(): Plugin {
  const TITULO = "Envie o seu curso para o Oásis UTFPR";
  const DESCRICAO = "Mande a matriz e o histórico para o seu curso ganhar o Simulador de Formatura, a matriz interativa e a Sugestão de Grade.";
  return {
    name: "oasis-pagina-de-envio",
    apply: "build",
    enforce: "post",
    generateBundle(_opcoes, bundle) {
      const inicio = bundle["index.html"];
      if (inicio?.type !== "asset") throw new Error("O index.html não foi gerado, e a página de envio depende dele.");
      const html = String(inicio.source)
        .replace(/<title>[^<]*<\/title>/, `<title>${BETA ? "Sandbox · " : ""}${TITULO}</title>`)
        .replace(/(<meta (?:name|property)="(?:og:|twitter:)title" content=")[^"]*/g, `$1${TITULO}`)
        .replace(/(<meta (?:name|property)="(?:og:|twitter:)?description" content=")[^"]*/g, `$1${DESCRICAO}`)
        .replace(/(<meta property="og:url" content="[^"]*)"/, '$1enviar-curso/"')
        .replace(/(<link rel="canonical" href="[^"]*)"/, '$1enviar-curso/"');
      this.emitFile({ type: "asset", fileName: "enviar-curso/index.html", source: html });
    },
  };
}

/**
 * Serve o motor de OCR e o modelo de português pelo próprio site, em `ocr/` (TASK-107).
 *
 * São quatro arquivos grandes, baixados só quando o aluno manda ler um PDF de imagem. O navegador
 * escolhe um dos três núcleos conforme o que o processador suporta. Os nomes não levam hash porque
 * o `tesseract.js` monta os endereços sozinho.
 */
function motorOcr(): Plugin {
  const NUCLEO = "node_modules/tesseract.js-core";
  const ARQUIVOS: Record<string, string> = {
    "worker.min.js": "node_modules/tesseract.js/dist/worker.min.js",
    "tesseract-core-lstm.wasm.js": `${NUCLEO}/tesseract-core-lstm.wasm.js`,
    "tesseract-core-simd-lstm.wasm.js": `${NUCLEO}/tesseract-core-simd-lstm.wasm.js`,
    "tesseract-core-relaxedsimd-lstm.wasm.js": `${NUCLEO}/tesseract-core-relaxedsimd-lstm.wasm.js`,
    "por.traineddata.gz": "node_modules/@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz",
  };
  const ler = (nome: string) => readFileSync(fileURLToPath(new URL(ARQUIVOS[nome], import.meta.url)));
  return {
    name: "oasis-motor-ocr",
    generateBundle() {
      for (const nome of Object.keys(ARQUIVOS)) this.emitFile({ type: "asset", fileName: `ocr/${nome}`, source: ler(nome) });
      // A licença Apache 2.0 pede que o texto dela acompanhe os arquivos.
      const licenca = readFileSync(fileURLToPath(new URL("node_modules/tesseract.js/LICENSE.md", import.meta.url)));
      this.emitFile({ type: "asset", fileName: "ocr/LICENSE.txt", source: licenca });
    },
    configureServer(servidor) {
      servidor.middlewares.use((req, res, next) => {
        const nome = /\/ocr\/([^/?]+)(?:\?|$)/.exec(req.url ?? "")?.[1];
        if (!nome || !(nome in ARQUIVOS)) return next();
        res.setHeader("Content-Type", nome.endsWith(".js") ? "text/javascript" : "application/octet-stream");
        res.end(ler(nome));
      });
    },
  };
}

export default defineConfig({
  base: BASE,
  // Fonte pequena não vira data: dentro do CSS. A CSP só aceita fonte do próprio
  // site, então as embutidas eram recusadas e enchiam o console de erro.
  build: { assetsInlineLimit: (arquivo: string) => (/\.woff2?$/.test(arquivo) ? false : undefined) },
  plugins: [react(), tailwindcss(), metadadosPublicos(), csp(), beta(), workerPdf(), motorOcr(), paginaDeEnvio()],
  // A interface precisa saber que está no beta para exibir o aviso de ambiente.
  // Constante trocada no build, e não variável de runtime: na produção o valor
  // vira `false` literal e o bloco inteiro sai do bundle.
  define: {
    __OASIS_BETA__: JSON.stringify(BETA),
    __OASIS_VERSAO__: JSON.stringify(versaoDoSite()),
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // ofertas de turma são carregadas sob demanda no site; nos testes, antes de tudo
    setupFiles: ["tests/setup-ofertas.ts"],
    // em Node, o pdf.js precisa do build legacy (fake worker), com o worker ajustado
    alias: [
      { find: /^pdfjs-dist$/, replacement: fileURLToPath(new URL("tests/pdfjs-node.ts", import.meta.url)) },
    ],
    // As suítes de histórico real abrem PDFs de centenas de páginas pelo pdf.js.
    // Isoladas levam ~2s, mas com a suíte inteira rodando em paralelo passavam
    // dos 5s padrão e falhavam por tempo — vermelho intermitente que não é
    // defeito nenhum do código.
    testTimeout: 30000,
  },
} as never);
