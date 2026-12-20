// Rascunho do formulário de reporte (TASK-65).
//
// Um por matéria e um do reporte geral. O texto fica no sessionStorage, que sobrevive a
// recarregar a página e some com a aba do navegador. Os anexos ficam só na memória,
// porque não cabem ali. Nada sai do navegador antes do envio.
import type { ContextoReporte } from "./contexto";
import type { AnexoCodificado } from "./envio";

export interface Rascunho {
  categoria: string;
  comentario: string;
  email: string;
  incluirCopia: boolean;
  anexos: AnexoCodificado[];
  /** Quantos anexos havia antes de a página recarregar. O formulário pede para anexar de novo. */
  anexosPerdidos: number;
}

export const RASCUNHO_VAZIO: Rascunho = {
  categoria: "", comentario: "", email: "", incluirCopia: false, anexos: [], anexosPerdidos: 0,
};

/** Também é o começo da chave dos rascunhos da avaliação (rascunhoReview.ts). */
export const PREFIXO_RASCUNHO = "oasis.reporte_rascunho.";
const PREFIXO = PREFIXO_RASCUNHO;
const memoria = new Map<string, Rascunho>();
const ouvintes = new Map<string, Set<() => void>>();

/** A tela de origem fica de fora. A mesma matéria aberta pela Grade ou pelo Catálogo é um rascunho só. */
export function chaveDoRascunho(contexto: ContextoReporte): string {
  const m = contexto.materia;
  return m ? `materia.${contexto.cursoId ?? ""}.${contexto.matriz ?? ""}.${m.codigo}` : "geral";
}

const texto = (v: unknown) => (typeof v === "string" ? v : "");

export function lerRascunho(chave: string): Rascunho {
  const guardado = memoria.get(chave);
  if (guardado) return guardado;
  try {
    const d = JSON.parse(sessionStorage.getItem(PREFIXO + chave) ?? "null");
    if (!d || typeof d !== "object") return RASCUNHO_VAZIO;
    return {
      categoria: texto(d.categoria),
      comentario: texto(d.comentario),
      email: texto(d.email),
      incluirCopia: d.incluirCopia === true,
      anexos: [],
      anexosPerdidos: typeof d.anexos === "number" ? d.anexos : 0,
    };
  } catch {
    return RASCUNHO_VAZIO;
  }
}

function remover(chave: string) {
  memoria.delete(chave);
  try {
    sessionStorage.removeItem(PREFIXO + chave);
  } catch {
    // Armazenamento bloqueado. A memória já foi limpa.
  }
}

export function guardarRascunho(chave: string, r: Rascunho) {
  if (!r.categoria && !r.comentario && !r.email && !r.incluirCopia && r.anexos.length + r.anexosPerdidos === 0) {
    remover(chave);
    return;
  }
  memoria.set(chave, r);
  try {
    const { categoria, comentario, email, incluirCopia } = r;
    const anexos = r.anexos.length + r.anexosPerdidos;
    sessionStorage.setItem(PREFIXO + chave, JSON.stringify({ categoria, comentario, email, incluirCopia, anexos }));
  } catch {
    // Armazenamento cheio ou bloqueado. O rascunho vale enquanto a página estiver aberta.
  }
}

function iguais(a: Rascunho, b: Rascunho): boolean {
  return (
    a.categoria === b.categoria &&
    a.comentario === b.comentario &&
    a.email === b.email &&
    a.incluirCopia === b.incluirCopia &&
    a.anexos.length === b.anexos.length &&
    a.anexos.every((x, i) => x === b.anexos[i])
  );
}

/**
 * Apaga o rascunho que acabou de ser enviado. Se a pessoa fechou o painel durante o envio,
 * reabriu e escreveu outra coisa, o texto novo fica.
 */
export function descartarRascunho(chave: string, enviado: Rascunho) {
  if (!iguais(lerRascunho(chave), enviado)) return;
  remover(chave);
  ouvintes.get(chave)?.forEach((avisar) => avisar());
}

/** Avisa o formulário aberto quando o rascunho dele é enviado. Devolve a função que para de ouvir. */
export function aoDescartarRascunho(chave: string, avisar: () => void): () => void {
  const grupo = ouvintes.get(chave) ?? new Set<() => void>();
  ouvintes.set(chave, grupo.add(avisar));
  return () => void grupo.delete(avisar);
}

/** Apaga todos. Usado ao limpar os dados e ao trocar de usuário, porque o rascunho pode ter e-mail. */
export function apagarRascunhos() {
  memoria.clear();
  try {
    const chaves = Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i));
    for (const c of chaves) if (c?.startsWith(PREFIXO)) sessionStorage.removeItem(c);
  } catch {
    // Armazenamento bloqueado, nada a apagar.
  }
}
