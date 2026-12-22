// Lê o PDF do envio de curso só para conferir o cabeçalho (TASK-108). Nada do que sai daqui é enviado.
import { semTextoIndexavel } from "../../domain/historico/semTexto";

export interface ParaConferir {
  linhas: string[];
  semTexto: boolean;
  /** Veio de OCR, que pode trocar letra. */
  incerto: boolean;
}

/** Primeira página de um PDF sem texto. Vazia quando a leitura não funciona, e quem chama explica o que fazer. */
export async function lerPrimeiraPagina(dados: ArrayBuffer, sinal: AbortSignal): Promise<ParaConferir> {
  try {
    const { lerSemTexto } = await import("../../domain/historico/ler-sem-texto");
    const lida = await lerSemTexto(dados, { aoProgredir: () => {}, sinal, ate: 1 });
    return { linhas: lida.linhas, semTexto: true, incerto: lida.porImagem };
  } catch (e) {
    if (sinal.aborted) throw e;
    return { linhas: [], semTexto: true, incerto: true };
  }
}

export async function lerParaConferir(arquivo: File, sinal: AbortSignal): Promise<ParaConferir> {
  const { extrairLinhas } = await import("../../domain/historico/extrair-pdf-browser");
  const linhas = await extrairLinhas(await arquivo.arrayBuffer());
  if (semTextoIndexavel(linhas)) return lerPrimeiraPagina(await arquivo.arrayBuffer(), sinal);
  return { linhas: linhas.map((l) => l.texto), semTexto: false, incerto: false };
}
