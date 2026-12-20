/**
 * Adaptador exclusivo do navegador.
 *
 * O `virtual:worker-pdf` vem do `vite.config.ts` e, por isso, não pertence ao
 * extrator puro usado pelos testes em Node. A UI importa este módulo sob demanda: pdf.js e o
 * endereço do worker ficam fora do carregamento inicial da aplicação.
 */
import * as pdfjs from "pdfjs-dist";
import workerUrl from "virtual:worker-pdf";
import { extrairLinhas } from "./extrair-linhas";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export { extrairLinhas };
