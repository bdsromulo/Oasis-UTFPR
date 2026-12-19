// Endereço do receptor dos reportes (Apps Script), separado de envio.ts. O
// botão flutuante precisa saber se o endereço existe já no JS inicial. A
// validação e o envio ficam em envio.ts, que chega junto com o formulário.

/** Endereço do app da web do Apps Script, publicado pelo dono no passo D2. */
export const URL_RECEPTOR =
  "https://script.google.com/macros/s/AKfycbzFN9dCP6pxliHrdHuuBgyONeq9AAK0AXVUuBKhd6DZSEMHsHNm4TzyD43m4ZCsz1ksgA/exec";

export function receptorConfigurado(url: string = URL_RECEPTOR): boolean {
  return (url ?? "").trim() !== "";
}
