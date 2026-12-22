// Confere pelo cabeçalho se o arquivo enviado é o certo e de que curso ele é (TASK-108).
//
// Serve para avisar, nunca para decidir. Curso diferente do escolhido vira pergunta, e a pessoa
// pode enviar do mesmo jeito, porque o dono corrige isso na conferência.
import { CAMPI, CURSOS_MAPEADOS, idDoCurso, type CampusDoCatalogo, type CursoDoCatalogo } from "../catalogo";

export type TipoDeDocumento = "matriz" | "historico" | "diagrama" | "turmas";

export interface Cabecalho {
  tipo: TipoDeDocumento | null;
  /** Só a matriz traz o câmpus por extenso. */
  campus: string | null;
  codigo: string | null;
  /** Como o Portal escreve, muitas vezes abreviado. */
  curso: string | null;
  matriz: number | null;
}

const semAcento = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function tipoDoDocumento(linhas: string[]): TipoDeDocumento | null {
  const texto = semAcento(linhas.join("\n"));
  // O histórico vem primeiro. Ele tem dado pessoal e não pode passar por outra coisa.
  if (/historico escolar|aluno:\s*\d|p_pesscodnr|identidade-uf|coeficiente absoluto/.test(texto)) return "historico";
  if (linhas.slice(0, 12).some((l) => /turmas abertas/.test(semAcento(l)))) return "turmas";
  if (/consulta curso e matriz|matriz curricular\s*-\s*versao/.test(texto)) return "matriz";
  // O diagrama põe os períodos lado a lado, um por coluna.
  const colunas = linhas.some((l) => (semAcento(l).match(/periodo/g) ?? []).length >= 4);
  if (colunas) return "diagrama";
  return /matriz curricular/.test(texto) ? "matriz" : null;
}

export function lerCabecalho(linhas: string[]): Cabecalho {
  const achar = (re: RegExp) => {
    for (const l of linhas) {
      const m = re.exec(l);
      if (m) return m;
    }
    return null;
  };
  const daMatriz = achar(/Curso\s*\(s\)\s*[:;.]?\s*(.+?)\s*\((\d{1,3})\)/i);
  const doHistorico = achar(/Curso:\s*(\d{1,3})\s*-\s*(.+?)(?=\s+(?:Per[íi]odo|Turno|Ingresso|Coeficiente)|$)/i);
  const matriz = achar(/Matriz:\s*(\d{2,4})\b/i);
  return {
    tipo: tipoDoDocumento(linhas),
    campus: achar(/C[âa]mpus:\s*([A-Za-zÀ-ú ]+)/i)?.[1].trim() ?? null,
    codigo: daMatriz?.[2] ?? doHistorico?.[1] ?? null,
    curso: (daMatriz?.[1] ?? doHistorico?.[2])?.trim() ?? null,
    matriz: matriz ? Number(matriz[1]) : null,
  };
}

const SEM_PESO = new Set(["de", "da", "do", "das", "dos", "e", "em", "a", "o", "bach", "bacharelado"]);
const palavras = (nome: string) => semAcento(nome).split(/[^a-z]+/).filter((p) => p !== "" && !SEM_PESO.has(p));
const combina = (a: string, b: string) => a.startsWith(b) || b.startsWith(a);

/** "Eng Contr/Automação" cabe em "Engenharia de Controle e Automação". */
function cabe(abreviado: string, inteiro: string): boolean {
  const alvo = palavras(inteiro);
  const partes = palavras(abreviado);
  return partes.length > 0 && partes.every((p) => alvo.some((a) => combina(a, p)));
}

export interface CursoAchado {
  campus: CampusDoCatalogo;
  curso: CursoDoCatalogo;
}

const mesmo = (a: CursoAchado, b: CursoAchado) => a.campus.id === b.campus.id && a.curso.codigo === b.curso.codigo;

function procurar(cab: Cabecalho, escolhido: CursoAchado | null, incerto: boolean): CursoAchado | null {
  const { codigo, curso: nome } = cab;
  if (!nome) return null;
  const doArquivo = cab.campus && CAMPI.find((c) => semAcento(c.nome) === semAcento(cab.campus!));
  const preferido = doArquivo || escolhido?.campus || null;
  const campi = doArquivo ? [doArquivo] : [...CAMPI].sort((a, b) => Number(b === preferido) - Number(a === preferido));
  const porCodigo = campi.flatMap((campus) => campus.cursos.filter((c) => c.codigo === codigo).map((curso) => ({ campus, curso })));
  // O número do curso só é único dentro do câmpus, então o nome confirma.
  const confirmados = porCodigo.filter((a) => cabe(nome, a.curso.nome));
  if (confirmados.length > 0 && (confirmados.length === 1 || confirmados[0].campus === preferido)) return confirmados[0];
  if (doArquivo && porCodigo.length === 1 && !incerto) return porCodigo[0];
  if (!preferido) return null;
  const porNome = preferido.cursos.filter((c) => cabe(nome, c.nome) && cabe(c.nome, nome));
  return porNome.length === 1 ? { campus: preferido, curso: porNome[0] } : null;
}

export interface DuvidaDeCurso {
  /** Curso do catálogo que o arquivo parece ser. Nulo quando o catálogo não tem. */
  sugerido: CursoAchado | null;
  /** O sugerido já tem matriz no Oásis e não precisa de envio. */
  completo: boolean;
  /** O que está escrito no arquivo. */
  lido: string;
}

/**
 * O arquivo é de outro curso? Nulo quando bate ou quando não dá para saber. Sem curso escolhido,
 * o que foi lido vira sugestão.
 * `incerto` vale para o que veio de OCR, que só vira pergunta quando o catálogo confirma.
 */
export function duvidaDeCurso(cab: Cabecalho, escolhido: CursoAchado | null, incerto = false): DuvidaDeCurso | null {
  if (!cab.curso) return null;
  const achado = procurar(cab, escolhido, incerto);
  if (achado) {
    if (escolhido && mesmo(achado, escolhido)) return null;
    return { sugerido: achado, completo: !!CURSOS_MAPEADOS[idDoCurso(achado.campus.id, achado.curso.codigo)], lido: cab.curso };
  }
  if (incerto || !escolhido || cab.codigo === escolhido.curso.codigo || cabe(cab.curso, escolhido.curso.nome)) return null;
  return { sugerido: null, completo: false, lido: cab.curso };
}
