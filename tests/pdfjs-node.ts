// pdf.js para os testes: o build legacy, que roda em Node, com o mesmo ajuste de
// tolerância que o site recebe no build (scripts/worker-pdf.ts).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import { ajustarToleranciaDeEspaco } from "../scripts/worker-pdf";

const original = createRequire(import.meta.url).resolve("pdfjs-dist/legacy/build/pdf.worker.min.mjs");
const codigo = ajustarToleranciaDeEspaco(readFileSync(original, "utf8"));
const pasta = join(process.cwd(), "node_modules", ".cache", "oasis");
const destino = join(pasta, `pdf.worker-${createHash("sha256").update(codigo).digest("hex").slice(0, 12)}.mjs`);
if (!existsSync(destino)) {
  mkdirSync(pasta, { recursive: true });
  // As suítes rodam em paralelo. Grava à parte e renomeia, para nenhuma ler pela metade.
  const temporario = `${destino}.${process.pid}`;
  writeFileSync(temporario, codigo);
  renameSync(temporario, destino);
}
GlobalWorkerOptions.workerSrc = pathToFileURL(destino).href;

export * from "pdfjs-dist/legacy/build/pdf.mjs";
