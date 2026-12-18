// Preparo dos anexos do reporte no navegador. Recusa o que o receptor não aceita,
// reduz imagem grande e codifica em base64. Nenhum arquivo sai daqui sem o envio.
import { LIMITES, type AnexoCodificado } from "../../domain/feedback/envio";

const UM_MB = 1024 * 1024;
const MB_POR_ANEXO = LIMITES.bytesPorAnexo / UM_MB;
const TIPOS_REDUZIVEIS = ["image/png", "image/jpeg", "image/webp"];

const TIPO_POR_EXTENSAO: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
};

/**
 * Tipo do arquivo. Alguns navegadores e gerenciadores de arquivo entregam o
 * tipo vazio, e aí vale a extensão do nome.
 */
export function tipoDoArquivo(arquivo: { type: string }, nome: string): string {
  if (arquivo.type !== "") return arquivo.type;
  const extensao = /\.([^.]+)$/.exec(nome)?.[1].toLowerCase() ?? "";
  return TIPO_POR_EXTENSAO[extensao] ?? "";
}

function ehHeic(arquivo: File): boolean {
  return /heic|heif/i.test(arquivo.type) || /\.(heic|heif)$/i.test(arquivo.name);
}

/**
 * Motivo para recusar o arquivo antes de qualquer leitura, ou nulo quando ele
 * pode seguir para a redução. O tamanho final é conferido depois da redução,
 * porque um print grande quase sempre cabe nos 5 MB em JPEG.
 */
export function recusaDoArquivo(arquivo: File, jaAnexados: number): string | null {
  if (jaAnexados >= LIMITES.anexos) {
    return `O arquivo ${arquivo.name} ficou de fora. Cabem até ${LIMITES.anexos} anexos por reporte.`;
  }
  if (ehHeic(arquivo)) {
    return `O arquivo ${arquivo.name} está em HEIC, formato do iPhone que o site não aceita. Envie como JPEG ou PNG.`;
  }
  const tipo = tipoDoArquivo(arquivo, arquivo.name);
  if (!(LIMITES.tipos as readonly string[]).includes(tipo)) {
    return `O arquivo ${arquivo.name} não é aceito. Use PNG, JPEG, WebP ou PDF.`;
  }
  if (tipo === "application/pdf" && arquivo.size > LIMITES.bytesPorAnexo) {
    return `O arquivo ${arquivo.name} passou de ${MB_POR_ANEXO} MB.`;
  }
  return null;
}

/** Mensagem para anexo que continua grande depois da redução. */
export function recusaPorTamanho(nome: string, bytes: number): string | null {
  return bytes > LIMITES.bytesPorAnexo ? `O arquivo ${nome} passou de ${MB_POR_ANEXO} MB.` : null;
}

async function desenharEmJpeg(bitmap: ImageBitmap, largura: number, altura: number): Promise<Blob | null> {
  const qualidade = 0.85;
  if (typeof OffscreenCanvas !== "undefined") {
    const tela = new OffscreenCanvas(largura, altura);
    const ctx = tela.getContext("2d");
    if (!ctx) return null;
    // JPEG não tem transparência. Fundo branco evita print com fundo preto.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, largura, altura);
    ctx.drawImage(bitmap, 0, 0, largura, altura);
    return tela.convertToBlob({ type: "image/jpeg", quality: qualidade });
  }
  const tela = document.createElement("canvas");
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largura, altura);
  ctx.drawImage(bitmap, 0, 0, largura, altura);
  return new Promise((resolver) => tela.toBlob(resolver, "image/jpeg", qualidade));
}

/**
 * Reduz imagem PNG, JPEG ou WebP acima de 1 MB para no máximo `ladoMaximo` no
 * maior lado, em JPEG 0,85. PDF, imagem pequena e qualquer falha do navegador
 * devolvem o arquivo como veio. Também devolve o original quando a redução não
 * ganha nada.
 */
export async function reduzirImagem(arquivo: File, ladoMaximo = 1920): Promise<Blob> {
  const tipo = tipoDoArquivo(arquivo, arquivo.name);
  if (!TIPOS_REDUZIVEIS.includes(tipo) || arquivo.size <= UM_MB) return arquivo;
  if (typeof createImageBitmap !== "function") return arquivo;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(arquivo);
    const escala = Math.min(1, ladoMaximo / Math.max(bitmap.width, bitmap.height));
    const largura = Math.max(1, Math.round(bitmap.width * escala));
    const altura = Math.max(1, Math.round(bitmap.height * escala));
    const reduzida = await desenharEmJpeg(bitmap, largura, altura);
    return reduzida && reduzida.size < arquivo.size ? reduzida : arquivo;
  } catch {
    return arquivo;
  } finally {
    bitmap?.close();
  }
}

/**
 * Nome do anexo depois da redução. Imagem que virou JPEG ganha a extensão .jpg.
 * Nome acima do limite do script é cortado no fim da base, com a extensão
 * guardada, porque o script recusa o reporte inteiro por um nome longo.
 */
export function nomeDoAnexo(original: string, tipoOriginal: string, tipoFinal: string): string {
  const nome = tipoOriginal === tipoFinal ? original : `${original.replace(/\.[^.]+$/, "")}.jpg`;
  if (nome.length <= LIMITES.nomeAnexo) return nome;
  const extensao = /\.[^.]{1,10}$/.exec(nome)?.[0] ?? "";
  let base = nome.slice(0, LIMITES.nomeAnexo - extensao.length);
  // Não deixa metade de um emoji ou de outro caractere de dois códigos no fim.
  if (/[\uD800-\uDBFF]$/.test(base)) base = base.slice(0, -1);
  return base + extensao;
}

/**
 * Lê o arquivo como base64 puro, sem o prefixo `data:...;base64,`. Blob sem
 * tipo recebe o tipo pela extensão do nome.
 */
export async function codificarArquivo(arquivo: Blob, nome: string): Promise<AnexoCodificado> {
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  // Em blocos, porque String.fromCharCode com milhões de argumentos estoura a pilha.
  const PASSO = 0x8000;
  let binario = "";
  for (let i = 0; i < bytes.length; i += PASSO) {
    binario += String.fromCharCode(...bytes.subarray(i, i + PASSO));
  }
  return {
    nome,
    tipo: tipoDoArquivo(arquivo, nome),
    bytes: arquivo.size,
    base64: btoa(binario),
  };
}
