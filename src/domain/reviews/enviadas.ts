// Avaliações que o aluno já enviou, guardadas só neste navegador para a lista
// do semestre saber o que já foi feito. Cada item é "CODIGO@2026/2".
const CHAVE = "oasis:avaliacoes-enviadas";

function armazenamentoPadrao(): Storage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** Conjunto vazio quando o armazenamento falha ou traz lixo. */
export function lerEnviadas(armazenamento: Storage | undefined = armazenamentoPadrao()): Set<string> {
  try {
    const bruto = armazenamento?.getItem(CHAVE);
    if (!bruto) return new Set();
    const lista: unknown = JSON.parse(bruto);
    if (!Array.isArray(lista)) return new Set();
    return new Set(lista.filter((x): x is string => typeof x === "string"));
  } catch {
    return new Set();
  }
}

export function registrarEnviada(
  codigo: string,
  semestre: string,
  armazenamento: Storage | undefined = armazenamentoPadrao(),
): void {
  try {
    const enviadas = lerEnviadas(armazenamento);
    enviadas.add(`${codigo}@${semestre}`);
    armazenamento?.setItem(CHAVE, JSON.stringify([...enviadas]));
  } catch {
    // sem armazenamento a avaliação segue enviada, só não fica lembrada
  }
}
