/** Hash curto do commit do build, ou "dev" quando o git não responde. Injetado pelo vite.config.ts. */
declare const __OASIS_VERSAO__: string;

/** Verdadeiro no build do sandbox. Injetado pelo vite.config.ts. */
declare const __OASIS_BETA__: boolean;

/** Endereço do worker do pdf.js ajustado, gerado pelo plugin em `vite.config.ts`. */
declare module "virtual:worker-pdf" {
  const url: string;
  export default url;
}
