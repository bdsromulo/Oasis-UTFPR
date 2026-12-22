// Gera data/codigos-conhecidos.json, a lista de códigos de disciplina que aparecem nos dados
// públicos do projeto. A leitura de histórico em imagem usa a lista para consertar código mal
// lido (TASK-107). Rode de novo quando entrar matriz ou oferta nova.
//   node scripts/gerar-codigos-conhecidos.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SAIDA = join("data", "codigos-conhecidos.json");
const codigos = new Set();
for (const nome of readdirSync("data", { recursive: true })) {
  const arquivo = join("data", String(nome));
  if (!arquivo.endsWith(".json") || arquivo === SAIDA || /reviews/.test(arquivo)) continue;
  for (const [, codigo] of readFileSync(arquivo, "utf8").matchAll(/"([A-Z]{2,5}\d[A-Z0-9]{0,3})"/g)) {
    if (codigo.length >= 5) codigos.add(codigo);
  }
}
const lista = [...codigos].sort();
writeFileSync(SAIDA, `${JSON.stringify({ codigos: lista.join(" ") })}\n`);
console.log(`${lista.length} códigos`);
