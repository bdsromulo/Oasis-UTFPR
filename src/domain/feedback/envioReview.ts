// Validação e envio da avaliação de professor (TASK-65, desenho §7 e §8). Sem dependência de tela.
// O site confere para ajudar o aluno. Quem decide é o receptor.
import { dadoPessoalEm } from "../reviews/dadosPessoais";
import { etiquetasCoerentes, type Tag } from "../reviews/etiquetas";
import { REGUAS, type CampoNota } from "../reviews/reguas";
import { LIMITE_COMENTARIO, MAX_AVALIACOES_NO_SEMESTRE, type Estrelas, type SistemaAvaliativo } from "../reviews/tipos";
import { postarNoReceptor, type RespostaReceptor } from "./envio";
import { URL_RECEPTOR } from "./receptor";

export interface EnvioReview extends Record<CampoNota, Estrelas | null> {
  tipo: "review";
  /** Igual em toda nova tentativa, para o receptor reconhecer repetição. */
  id: string;
  ambiente: "sandbox" | "producao";
  /** Credencial do Google. Fica só na memória da aba e vai só para o receptor. */
  credencial: string;
  codigo: string;
  disciplina: string;
  /** "2026/1" */
  semestre: string;
  matriz: number;
  professor: string;
  /** Falso quando o aluno digitou o nome em "Não está na lista". */
  professorNaLista: boolean;
  /** Nome público, escrito pelo aluno. */
  autor: string;
  /** O nome é igual ao do histórico. Serve só de pista para a moderação. */
  nomeConfere: boolean;
  avaliacao: SistemaAvaliativo | null;
  qtdProvas: number | null;
  qtdTrabalhos: number | null;
  tags: Tag[];
  comentario: string;
  consentimento: boolean;
  versao: string;
  /** campo isca contra robôs, deve chegar vazio */
  isca: string;
  abertoEm: number;
  enviadoEm: number;
}

/** "login" quer dizer que a credencial venceu ou não é da UTFPR. */
export type RespostaReview = RespostaReceptor | { ok: false; motivo: "login"; detalhe?: string };

/** Mensagens para o aluno, lista vazia quando a avaliação está pronta para enviar. */
export function validarReview(e: EnvioReview): string[] {
  const erros: string[] = [];
  if (!e.credencial) erros.push("Entre com a sua conta da UTFPR.");
  if (e.professor.trim() === "") erros.push("Escolha ou escreva o professor.");

  const semNota = REGUAS.filter((r) => e[r.campo] === null).map((r) => r.rotulo);
  if (semNota.length > 0) erros.push(`Falta a nota de ${semNota.join(", ")}.`);

  const quantidadeRuim = [e.qtdProvas, e.qtdTrabalhos].some(
    (q) => q !== null && (!Number.isInteger(q) || q < 0 || q > MAX_AVALIACOES_NO_SEMESTRE),
  );
  if (quantidadeRuim) {
    erros.push(`A quantidade de provas e de trabalhos vai de 0 a ${MAX_AVALIACOES_NO_SEMESTRE}.`);
  }
  if (!etiquetasCoerentes(e.tags)) erros.push("Há etiquetas que se contradizem. Deixe só uma de cada par.");

  if (e.comentario.trim().length > LIMITE_COMENTARIO) {
    erros.push(`O comentário passou de ${LIMITE_COMENTARIO} caracteres. Encurte um pouco.`);
  }
  const pessoal = dadoPessoalEm(e.comentario);
  if (pessoal) erros.push(`O comentário parece ter ${pessoal}. Apague, porque ele será público.`);

  if (e.autor.trim().length < 3) erros.push("O histórico não trouxe o nome que assina a avaliação.");
  if (!e.consentimento) erros.push("Marque a confirmação para enviar.");
  return erros;
}

/** Nunca lança. Toda falha vira `{ ok: false, motivo }`. */
export function enviarReview(
  e: EnvioReview,
  url: string = URL_RECEPTOR,
  fetchImpl: typeof fetch = fetch,
): Promise<RespostaReview> {
  return postarNoReceptor(e, url, fetchImpl);
}
