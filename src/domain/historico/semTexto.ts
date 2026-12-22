// Reconhece o PDF sem texto e define o que a leitura dele devolve (TASK-107).
//
// Fica no carregamento inicial da aplicação. Por isso só importa tipos, e o leitor de verdade
// (`ler-sem-texto.ts`) chega sob demanda.
import type { LinhaPdf } from "./extrair-linhas";

/** Abaixo disto a página não tem o histórico em texto. O cabeçalho do navegador sozinho dá menos. */
const MINIMO_DE_CARACTERES_POR_PAGINA = 100;

/** O PDF não tem o histórico como texto que dê para copiar. */
export function semTextoIndexavel(linhas: LinhaPdf[]): boolean {
  const caracteres = linhas.reduce((soma, l) => soma + l.texto.replace(/\s/g, "").length, 0);
  const paginas = Math.max(1, ...linhas.map((l) => l.pagina));
  return caracteres < MINIMO_DE_CARACTERES_POR_PAGINA * paginas;
}

/** O aluno fechou a leitura. Não é erro, e a tela volta ao que era. */
export class LeituraCancelada extends Error {
  constructor() {
    super("Leitura cancelada");
    this.name = "LeituraCancelada";
  }
}

export interface ProgressoDaLeitura {
  etapa: "preparando" | "lendo";
  pagina: number;
  paginas: number;
}

export interface LeituraSemTexto {
  linhas: string[];
  /** Verdadeiro quando alguma página precisou de OCR, que erra mais do que o contorno. */
  porImagem: boolean;
  /** Letras que ninguém reconheceu. */
  semLeitura: number;
}
