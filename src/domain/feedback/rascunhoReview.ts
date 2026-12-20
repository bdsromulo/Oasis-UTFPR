// Rascunho da avaliação de professor, um por matéria e semestre. Segue a regra do rascunho do
// reporte (rascunho.ts). Fica no sessionStorage até o envio dar certo. O login não entra aqui.
import { etiquetasCoerentes, type Tag } from "../reviews/etiquetas";
import type { CampoNota } from "../reviews/reguas";
import type { Estrelas, SistemaAvaliativo } from "../reviews/tipos";
import { PREFIXO_RASCUNHO } from "./rascunho";

export interface RascunhoReview extends Record<CampoNota, Estrelas | null> {
  /** Nome da lista, ou o digitado quando `foraDaLista`. */
  professor: string;
  foraDaLista: boolean;
  avaliacao: SistemaAvaliativo | null;
  qtdProvas: string;
  qtdTrabalhos: string;
  tags: Tag[];
  comentario: string;
  autor: string;
}

export const RASCUNHO_REVIEW_VAZIO: RascunhoReview = {
  professor: "",
  foraDaLista: false,
  personalidade: null,
  didatica: null,
  cargaTrabalho: null,
  dificuldade: null,
  avaliacao: null,
  qtdProvas: "",
  qtdTrabalhos: "",
  tags: [],
  comentario: "",
  autor: "",
};

export function chaveDaReview(alvo: { codigo: string; semestre: string }): string {
  return `${alvo.codigo}.${alvo.semestre}`;
}

const enderecoDe = (chave: string) => `${PREFIXO_RASCUNHO}review.${chave}`;
const texto = (v: unknown) => (typeof v === "string" ? v : "");
const nota = (v: unknown) => ([1, 2, 3, 4, 5].includes(v as number) ? (v as Estrelas) : null);

export function lerRascunhoReview(chave: string): RascunhoReview {
  try {
    const d = JSON.parse(sessionStorage.getItem(enderecoDe(chave)) ?? "null");
    if (!d || typeof d !== "object") return RASCUNHO_REVIEW_VAZIO;
    return {
      professor: texto(d.professor),
      foraDaLista: d.foraDaLista === true,
      personalidade: nota(d.personalidade),
      didatica: nota(d.didatica),
      cargaTrabalho: nota(d.cargaTrabalho),
      dificuldade: nota(d.dificuldade),
      avaliacao: ["provas", "trabalhos", "misto"].includes(d.avaliacao) ? d.avaliacao : null,
      qtdProvas: texto(d.qtdProvas),
      qtdTrabalhos: texto(d.qtdTrabalhos),
      tags: Array.isArray(d.tags) && etiquetasCoerentes(d.tags) ? d.tags : [],
      comentario: texto(d.comentario),
      autor: texto(d.autor),
    };
  } catch {
    return RASCUNHO_REVIEW_VAZIO;
  }
}

export function guardarRascunhoReview(chave: string, r: RascunhoReview) {
  try {
    sessionStorage.setItem(enderecoDe(chave), JSON.stringify(r));
  } catch {
    // Armazenamento cheio ou bloqueado. O formulário segue funcionando sem rascunho.
  }
}

export function apagarRascunhoReview(chave: string) {
  try {
    sessionStorage.removeItem(enderecoDe(chave));
  } catch {
    // Armazenamento bloqueado, nada a apagar.
  }
}
