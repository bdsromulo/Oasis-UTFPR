// Endereço do receptor dos reportes (Apps Script), separado de envio.ts. O
// botão flutuante precisa saber se o endereço existe já no JS inicial. A
// validação e o envio ficam em envio.ts, que chega junto com o formulário.

/** Endereço do app da web do Apps Script. Fica vazio até o passo D2 do dono. */
export const URL_RECEPTOR = "";

export function receptorConfigurado(url: string = URL_RECEPTOR): boolean {
  return (url ?? "").trim() !== "";
}
