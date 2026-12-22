// Leitura de uma página pelo contorno das letras (TASK-107). Módulo puro, sem pdf.js.
import { agruparEmLinhas, type LinhaPdf } from "./extrair-linhas";
import {
  desenhosDaPagina,
  reconhecer,
  trechosDosContornos,
  type CodigosPdf,
  type Operacoes,
  type TabelaDeFormas,
} from "./contornos";

/** Página do histórico tem mais de mil letras. A última, com o resumo, tem algumas centenas. */
const MINIMO_DE_LETRAS = 150;
const MAXIMO_SEM_LEITURA = 0.05;

export interface PaginaPorContorno {
  linhas: LinhaPdf[];
  semLeitura: number;
}

/**
 * Lê a página pelo contorno das letras. Nula quando a página é imagem ou usa uma fonte fora da
 * tabela, casos em que o OCR assume.
 */
export function lerPorContorno(pagina: number, ops: Operacoes, OPS: CodigosPdf, tabela: TabelaDeFormas): PaginaPorContorno | null {
  const { letras, semLeitura } = reconhecer(desenhosDaPagina(ops, OPS), tabela);
  if (letras.length < MINIMO_DE_LETRAS || semLeitura > letras.length * MAXIMO_SEM_LEITURA) return null;
  return { linhas: agruparEmLinhas(pagina, trechosDosContornos(letras)), semLeitura };
}
