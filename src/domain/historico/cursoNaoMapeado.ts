// Histórico válido de um curso ou de uma matriz que o Oásis não tem (TASK-113).
//
// O histórico não traz o câmpus. O código e o nome do curso bastam em quase todos os casos, e
// quando mais de um câmpus serve o curso fica nulo para a pessoa escolher.
import { idDoCurso } from "../catalogo";
import { duvidaDeCurso, lerCabecalho } from "../feedback/cabecalho";

export interface CursoNaoMapeado {
  /** id do catálogo, como `curitiba-39`. Nulo quando não deu para ter certeza. */
  cursoId: string | null;
  /** Nome do curso como está no histórico. */
  lido: string | null;
  matriz: number | null;
  /** O curso inteiro falta, ou só a matriz de um curso que já existe aqui. */
  falta: "curso" | "matriz";
}

/** `incerto` vale para o texto que veio de OCR. */
export function identificarNaoMapeado(linhas: string[], matriz: number | null, incerto = false): CursoNaoMapeado {
  const cabecalho = lerCabecalho(linhas);
  const duvida = duvidaDeCurso(cabecalho, null, incerto);
  const achado = duvida?.sugerido ?? null;
  return {
    cursoId: achado && idDoCurso(achado.campus.id, achado.curso.codigo),
    lido: cabecalho.curso,
    matriz,
    falta: duvida?.completo ? "matriz" : "curso",
  };
}

/** Interrompe a importação para a tela de curso não mapeado abrir no lugar. */
export class HistoricoNaoMapeado extends Error {
  constructor(readonly caso: CursoNaoMapeado) {
    super("O Oásis ainda não tem este curso.");
    this.name = "HistoricoNaoMapeado";
  }
}
