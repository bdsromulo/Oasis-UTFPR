// Validação e envio do reporte para o receptor (Apps Script). Sem dependência de tela.
import type { ContextoReporte } from "./contexto";
import { URL_RECEPTOR, receptorConfigurado } from "./receptor";

// O endereço mora em receptor.ts, para o botão flutuante não puxar este arquivo para o JS inicial.
export { URL_RECEPTOR, receptorConfigurado };

declare const __OASIS_BETA__: boolean;

export const LIMITES = {
  comentario: 2000,
  anexos: 3,
  bytesPorAnexo: 5 * 1024 * 1024,
  bytesSavefile: 2 * 1024 * 1024,
  tipos: ["image/png", "image/jpeg", "image/webp", "application/pdf"],
  tempoMinimoMs: 3000,
  /** caracteres no nome de cada anexo */
  nomeAnexo: 200,
} as const;

export const CATEGORIAS_MATERIA: { id: string; rotulo: string }[] = [
  { id: "classificacao", rotulo: "Obrigatória, optativa ou eletiva" },
  { id: "equivalencia", rotulo: "Equivalência ou convalidação" },
  { id: "prerequisito", rotulo: "Pré-requisito" },
  { id: "turma", rotulo: "Turma, horário ou professor" },
  { id: "outra", rotulo: "Outra coisa" },
];

export const CATEGORIAS_GERAL: { id: string; rotulo: string }[] = [
  { id: "erro", rotulo: "Algo está errado" },
  { id: "sugestao", rotulo: "Sugestão" },
  { id: "outra", rotulo: "Outra coisa" },
];

export interface AnexoCodificado {
  nome: string;
  tipo: string;
  bytes: number;
  base64: string;
}

export interface EnvioReporte {
  tipo: "reporte";
  /** crypto.randomUUID() gerado ao abrir o formulário, igual em toda nova tentativa */
  id: string;
  ambiente: "sandbox" | "producao";
  contexto: ContextoReporte;
  categoria: string;
  comentario: string;
  email: string | null;
  anexos: AnexoCodificado[];
  /** JSON do savefile já limpo, ou nulo quando o aluno não ligou a opção */
  savefile: string | null;
  /** campo isca contra robôs, deve chegar vazio */
  isca: string;
  abertoEm: number;
  enviadoEm: number;
}

export type RespostaReceptor =
  | { ok: true; id: string; duplicado?: boolean }
  | { ok: false; motivo: "rede" | "teto" | "invalido" | "servidor"; detalhe?: string };

export function ambienteAtual(): "sandbox" | "producao" {
  return __OASIS_BETA__ ? "sandbox" : "producao";
}

/** Entrada da seleção que marca o reporte feito no sandbox. */
export const MARCA_SANDBOX = { chave: "Ambiente", valor: "Site de testes (sandbox)" } as const;

/**
 * No sandbox o contexto ganha a marca do ambiente de testes na seleção. A
 * pessoa a vê no quadro "Enviado junto com o reporte" e a planilha a guarda na
 * coluna da seleção, ao lado da coluna `ambiente` e da versão (commit). Na
 * produção o contexto sai igual.
 */
export function contextoComAmbiente(
  contexto: ContextoReporte,
  ambiente: "sandbox" | "producao",
): ContextoReporte {
  if (ambiente !== "sandbox") return contexto;
  return { ...contexto, selecao: { [MARCA_SANDBOX.chave]: MARCA_SANDBOX.valor, ...contexto.selecao } };
}

const MB = LIMITES.bytesPorAnexo / (1024 * 1024);

function emailValido(email: string): boolean {
  const partes = email.split("@");
  return partes.length === 2 && partes[0].trim() !== "" && partes[1].trim() !== "";
}

/** Motivo para recusar o e-mail, ou nulo quando ele serve. Vale para o reporte e para o envio de curso. */
export function recusaDoEmail(valor: string | null): string | null {
  const email = (valor ?? "").trim();
  if (email === "") return "Informe o seu e-mail para resposta.";
  return emailValido(email) ? null : "O e-mail parece incompleto. Confira se ele tem o @ e o domínio.";
}

/** Mensagens para o aluno, lista vazia quando o reporte está pronto para enviar. */
export function validarReporte(e: EnvioReporte): string[] {
  const erros: string[] = [];

  const comentario = e.comentario.trim();
  if (comentario.length === 0) {
    erros.push("Escreva o que você encontrou no comentário.");
  } else if (comentario.length > LIMITES.comentario) {
    erros.push(`O comentário passou de ${LIMITES.comentario} caracteres. Encurte um pouco.`);
  }

  const categorias = e.contexto.materia ? CATEGORIAS_MATERIA : CATEGORIAS_GERAL;
  if (!categorias.some((c) => c.id === e.categoria)) {
    erros.push("Escolha o tipo do reporte.");
  }

  const recusaEmail = recusaDoEmail(e.email);
  if (recusaEmail) erros.push(recusaEmail);

  if (e.anexos.length > LIMITES.anexos) {
    erros.push(`Envie no máximo ${LIMITES.anexos} anexos.`);
  }
  for (const a of e.anexos) {
    if (/heic|heif/i.test(a.tipo) || /\.(heic|heif)$/i.test(a.nome)) {
      erros.push(
        `O arquivo ${a.nome} está em HEIC, formato do iPhone que o site não aceita. Envie como JPEG ou PNG.`,
      );
    } else if (!(LIMITES.tipos as readonly string[]).includes(a.tipo)) {
      erros.push(`O arquivo ${a.nome} não é aceito. Use PNG, JPEG, WebP ou PDF.`);
    }
    if (a.bytes > LIMITES.bytesPorAnexo) {
      erros.push(`O arquivo ${a.nome} passou de ${MB} MB.`);
    }
  }

  if (e.savefile !== null && e.savefile.length > LIMITES.bytesSavefile) {
    erros.push("A cópia do Oásis ficou grande demais para enviar. Desligue essa opção e envie só o comentário.");
  }

  return erros;
}

function respostaValida(x: unknown): x is RespostaReceptor {
  return typeof x === "object" && x !== null && typeof (x as { ok?: unknown }).ok === "boolean";
}

/** Nunca lança. Toda falha vira `{ ok: false, motivo }`. */
export function enviarReporte(
  e: EnvioReporte,
  url: string = URL_RECEPTOR,
  fetchImpl: typeof fetch = fetch,
): Promise<RespostaReceptor> {
  return postarNoReceptor(e, url, fetchImpl);
}

/** Transporte comum ao reporte e à avaliação de professor. */
export async function postarNoReceptor(
  corpo: object,
  url: string,
  fetchImpl: typeof fetch,
): Promise<RespostaReceptor> {
  if (!receptorConfigurado(url)) {
    return { ok: false, motivo: "rede", detalhe: "receptor não configurado" };
  }
  let resposta: Response;
  try {
    resposta = await fetchImpl(url, {
      method: "POST",
      // text/plain evita a pré-checagem CORS que o Apps Script não responde
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(corpo),
    });
  } catch (erro) {
    return { ok: false, motivo: "rede", detalhe: erro instanceof Error ? erro.message : undefined };
  }
  try {
    const json: unknown = await resposta.json();
    if (respostaValida(json)) return json;
  } catch {
    // corpo que não é JSON cai no retorno abaixo
  }
  return { ok: false, motivo: "servidor", detalhe: `HTTP ${resposta.status}` };
}
