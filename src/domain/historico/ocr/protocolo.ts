// Mensagens entre a página e o worker de preparo do OCR (TASK-107).
import type { DocumentoLido } from "./leitor";
import type { PalavraLida } from "./montagem";

export type ParaWorker =
  | { tipo: "pagina"; rgba: ArrayBuffer; larguraPx: number; alturaPx: number; pontos: { largura: number; altura: number } }
  | { tipo: "palavras"; id: number; palavras: PalavraLida[] }
  | { tipo: "terminar"; conhecidos: string[] };

export type DoWorker =
  | { tipo: "ler"; id: number; pgm: Uint8Array }
  | { tipo: "pagina-pronta" }
  | { tipo: "documento"; lido: DocumentoLido }
  | { tipo: "erro"; mensagem: string };
