// Extrai as palavras, com posição, de um PDF do Portal que não tem camada de texto (o "Microsoft
// Print to PDF" desenha cada letra). Usa o mesmo leitor por contorno do site. A saída alimenta
// `parse_matriz.py --palavras=`, que continua lendo as bordas da tabela direto do PDF.
//
// Uso: npx tsx tools/palavras_sem_texto.ts "matriz.pdf" palavras.json
// Histórico escolar tem dados pessoais. A saída dele não entra no repositório.
import { readFileSync, writeFileSync } from "node:fs";
import * as pdfjs from "../tests/pdfjs-node";
import {
  desenhosDaPagina,
  prepararTabela,
  reconhecer,
  trechosDosContornos,
  type CodigosPdf,
  type TabelaBruta,
} from "../src/domain/historico/contornos";

/** Altura aproximada da letra do Portal, em pontos. Basta para agrupar linhas e achar a célula. */
const ALTURA = 4.8;

const [arquivo, saida] = process.argv.slice(2);
if (!arquivo || !saida) {
  console.error('uso: npx tsx tools/palavras_sem_texto.ts "matriz.pdf" palavras.json');
  process.exit(1);
}
const tabela = prepararTabela(JSON.parse(readFileSync("data/formas-letras.json", "utf8")) as TabelaBruta);
const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(arquivo)) }).promise;
const paginas = [];
for (let i = 1; i <= doc.numPages; i++) {
  const pagina = await doc.getPage(i);
  const altura = pagina.getViewport({ scale: 1 }).height;
  const ops = await pagina.getOperatorList();
  const { letras, semLeitura } = reconhecer(desenhosDaPagina(ops as never, pdfjs.OPS as unknown as CodigosPdf), tabela);
  if (semLeitura) console.error(`página ${i}: ${semLeitura} desenhos sem leitura`);
  // Letras da mesma linha saem com a base a centésimos uma da outra. Sem igualar, o
  // agrupamento do parser parte a linha e troca a ordem das palavras do nome.
  const trechos = trechosDosContornos(letras).filter((t) => t.str.trim());
  let base = Number.NEGATIVE_INFINITY;
  for (const t of [...trechos].sort((a, b) => a.y - b.y)) {
    if (t.y - base > 0.5) base = t.y;
    else t.y = base;
  }
  paginas.push(
    trechos.map((t) => ({
        text: t.str,
        x0: Math.round(t.x * 100) / 100,
        x1: Math.round((t.x + t.largura) * 100) / 100,
        top: Math.round((altura - t.y - ALTURA) * 100) / 100,
        bottom: Math.round((altura - t.y) * 100) / 100,
      })),
  );
}
writeFileSync(saida, JSON.stringify(paginas), "utf8");
console.error(`${paginas.length} páginas salvas em ${saida}`);
