// Pedido para um curso ganhar a matriz no Oásis, com histórico opcional (TASK-106). O histórico vai
// coberto pelo Oásis ou como a pessoa quiser.
// Validação e envio, sem dependência de tela. O receptor é tools/apps-script/curso.js.
import type { PerfilAluno } from "../tipos";
import { postarNoReceptor, recusaDoEmail, type AnexoCodificado, type RespostaReceptor } from "./envio";
import { URL_RECEPTOR } from "./receptor";

export const LIMITES_CURSO = {
  bytesPorArquivo: 5 * 1024 * 1024,
  bytesDados: 200 * 1024,
  nome: 120,
  tempoMinimoMs: 3000,
} as const;

export interface EnvioCurso {
  tipo: "curso";
  id: string;
  ambiente: "sandbox" | "producao";
  versao: string;
  /** Nulo só enquanto a pessoa não escolheu. Não passa na validação. */
  curso: { id: string; nome: string; campus: string; codigo: string } | null;
  matriz: AnexoCodificado | null;
  /** PDF de imagens montado das telas que a pessoa revisou, ou o PDF dela como estava */
  historico: AnexoCodificado | null;
  /** JSON de dadosDoHistorico, ou DADOS_NAO_LIDOS. Presente só com o histórico */
  dados: string | null;
  /** Conferiu a cobertura, ou autorizou o envio do arquivo como está */
  revisou: boolean;
  /** O histórico é o PDF da própria pessoa, sem cobertura nem leitura do Oásis */
  comoEsta: boolean;
  nome: string | null;
  /** Aceita aparecer nos agradecimentos. Só vale com o nome. */
  agradecer: boolean;
  email: string | null;
  isca: string;
  abertoEm: number;
  enviadoEm: number;
}

export type RespostaCurso =
  | { ok: true; id: string; duplicado?: boolean }
  | { ok: false; motivo: Extract<RespostaReceptor, { ok: false }>["motivo"] | "fechado" };

const COMO_GERAR =
  "No Portal do Aluno, abra Matrizes Curriculares e use a impressão do navegador com o destino Salvar como PDF.";

/** Códigos diferentes que uma matriz de verdade tem de sobra. A menor do acervo passa de 100. */
const MINIMO_DE_CODIGOS = 20;

/** Motivo para recusar o PDF da matriz, ou nulo quando ele serve. */
export function recusaDaMatriz(linhas: string[]): string | null {
  if (linhas.length === 0) return `Este PDF não tem texto que o Oásis consiga ler. ${COMO_GERAR}`;
  const texto = linhas.join("\n");
  if (/Hist[óo]rico Escolar|Aluno:\s*\d|p_pesscodnr/i.test(texto)) {
    return "Este arquivo parece ser um histórico. Ele não foi aceito aqui porque seguiria sem cobrir seus dados. Use o campo do histórico, mais abaixo.";
  }
  if (linhas.slice(0, 12).some((l) => /Turmas Abertas/i.test(l))) {
    return `Este é o PDF de Turmas Abertas, que o Oásis já tem. ${COMO_GERAR}`;
  }
  const codigos = new Set(texto.match(/\b[A-Z]{1,6}\d[A-Z0-9]{1,5}\b/g));
  if (!/Matriz Curricular/i.test(texto) || codigos.size < MINIMO_DE_CODIGOS) {
    return `Não reconheci a matriz curricular neste PDF. ${COMO_GERAR}`;
  }
  return null;
}

/** O que o Oásis precisa para conferir as contas do curso. Lista fechada, para campo novo do perfil não vazar. */
export function dadosDoHistorico(p: PerfilAluno): string {
  const boa = (s: string) => s === "aprovado" || s === "consignado" || s === "dispensado";
  const horas = (h: { total: number; aprovada: number; faltante: number }) => ({
    total: h.total,
    aprovada: h.aprovada,
    faltante: h.faltante,
  });
  const geral = p.resumoGeral;
  return JSON.stringify({
    curso: p.curso,
    matriz: p.matriz,
    cursadas: p.cursadas
      .filter((c) => boa(c.situacao))
      .map(({ codigo, codigoOriginal, situacao, origem, cht, ano, semestre }) => ({
        codigo, codigoOriginal, situacao, origem, cht, ano, semestre,
      })),
    matriculadas: p.matriculadas
      .filter((m) => /cursando|^$|aprovado por/i.test(m.situacao) && !/reprovado/i.test(m.situacao))
      .map(({ codigo, nome, semestre }) => ({ codigo, nome, semestre })),
    obrigatoriasFaltantes: p.obrigatoriasFaltantes.map(({ periodo, codigo, nome }) => ({ periodo, codigo, nome })),
    resumoConjuntos: p.resumoConjuntos,
    eletivas: p.eletivas,
    extensao: p.extensao && { chTotal: p.extensao.chTotal, chCursada: p.extensao.chCursada, chFaltante: p.extensao.chFaltante },
    resumoGeral: geral && {
      obrigatorias: horas(geral.obrigatorias),
      optativas: horas(geral.optativas),
      eletivas: horas(geral.eletivas),
    },
  });
}

/** Vai no lugar da lista de matérias quando o PDF segue como está, porque o Oásis não o lê. */
export const DADOS_NAO_LIDOS = JSON.stringify({ historico: "enviado como estava, sem leitura" });

/** Motivo para recusar o PDF que a pessoa quer enviar do jeito dela, ou nulo. O conteúdo não é lido. */
export function recusaDoHistoricoPronto(inicio: Uint8Array, bytes: number): string | null {
  if (bytes > LIMITES_CURSO.bytesPorArquivo) return "O PDF do histórico passou de 5 MB.";
  // O receptor confere os mesmos primeiros bytes.
  return String.fromCharCode(...inicio.subarray(0, 4)) === "%PDF" ? null : "Este arquivo não é um PDF.";
}

/** Aviso de que o histórico parece ser de outro curso. Não impede o envio. */
export function avisoDeOutroCurso(cursoDoHistorico: string, escolhido: EnvioCurso["curso"]): string | null {
  const codigo = /^\s*(\d+)/.exec(cursoDoHistorico)?.[1];
  if (!codigo || !escolhido || codigo === escolhido.codigo) return null;
  return `O histórico é de ${cursoDoHistorico.trim()}, e você está enviando ${escolhido.nome}. Confira o curso antes de enviar.`;
}

/** Mensagens para a pessoa, lista vazia quando o pedido pode seguir. */
export function validarEnvioCurso(e: EnvioCurso): string[] {
  const erros: string[] = [];
  const mb = LIMITES_CURSO.bytesPorArquivo / (1024 * 1024);
  if (!e.curso) erros.push("Escolha o câmpus e o curso.");
  if (!e.matriz) erros.push("Escolha o PDF da matriz curricular.");
  else if (e.matriz.bytes > LIMITES_CURSO.bytesPorArquivo) erros.push(`O PDF da matriz passou de ${mb} MB.`);
  if (e.historico) {
    if (!e.revisou) {
      erros.push(e.comoEsta
        ? "Marque que autoriza o envio do histórico como está, ou tire o histórico."
        : "Revise o histórico coberto e marque que conferiu, ou tire o histórico do envio.");
    }
    if (e.historico.bytes > LIMITES_CURSO.bytesPorArquivo) {
      erros.push(`O histórico passou de ${mb} MB. Tire o histórico e envie só a matriz.`);
    }
    if (!e.dados || e.dados.length > LIMITES_CURSO.bytesDados) erros.push("Não deu para ler as matérias do histórico. Escolha o arquivo de novo.");
  }
  if (e.agradecer && !e.nome?.trim()) erros.push("Escreva o nome que deve aparecer nos agradecimentos.");
  const recusaEmail = recusaDoEmail(e.email);
  if (recusaEmail) erros.push(recusaEmail);
  return erros;
}

export type EstadoDoEnvio = "aberto" | "fechado" | "falha";

/** O receptor já sabe receber curso? A pergunta não leva nada da pessoa. */
export async function consultarEnvioDeCurso(
  url: string = URL_RECEPTOR,
  fetchImpl: typeof fetch = fetch,
): Promise<EstadoDoEnvio> {
  const r = await postarNoReceptor({ tipo: "curso", consulta: true }, url, fetchImpl);
  if (r.ok) return "aberto";
  return r.motivo === "invalido" ? "fechado" : "falha";
}

/**
 * Nunca lança. Só transmite os arquivos depois que o receptor confirma que está aberto. A tela faz
 * essa pergunta quando a matriz é escolhida, para a pessoa não esperar por ela no fim.
 */
export async function enviarCurso(
  e: EnvioCurso,
  url: string = URL_RECEPTOR,
  fetchImpl: typeof fetch = fetch,
  consulta?: Promise<EstadoDoEnvio>,
): Promise<RespostaCurso> {
  const estado = (await consulta) === "aberto" ? "aberto" : await consultarEnvioDeCurso(url, fetchImpl);
  if (estado === "fechado") return { ok: false, motivo: "fechado" };
  if (estado === "falha") return { ok: false, motivo: "rede" };
  const r = await postarNoReceptor(e, url, fetchImpl);
  return r.ok ? r : { ok: false, motivo: r.motivo };
}
