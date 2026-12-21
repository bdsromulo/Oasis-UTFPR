// Em que fase a turma pode ser pedida: matrícula ou inclusão (TASK-77).
//
// Regra do dono, em 20/12/2026: código escrito na matriz do aluno é matrícula, o
// resto é inclusão. "Escrito" quer dizer disciplina da matriz ou coluna
// Equivalentes do documento oficial. Equivalência da nossa curadoria,
// convalidação costumeira, nome igual e presença na lista de turmas do curso não
// contam.
//
// TCC é sempre de matrícula (decisão do dono, também em 20/12/2026). A turma de
// TCC não tem aula, então não tem vaga que sobre para a inclusão. Por isso o
// código ligado a uma disciplina de modelo "Trabalho De Conclusão" conta como
// matrícula, mesmo quando a ligação vem só da curadoria. Caso real na 981, a
// turma CSX41 S73, que a curadoria liga ao ICSX41.
//
// A fase não diz nada sobre crédito. Categoria e carga continuam saindo de
// `identidade.ts` e `elegiveis.ts`, que aceitam a curadoria de propósito.
import type { DisciplinaMatriz, DisciplinaOfertada, Matriz, Turma } from "../tipos";
import type { ItemGrade } from "./grade";
import { obterCargaHoraria } from "./progressoGrade";

export type FaseDaTurma = "matricula" | "inclusao";

const MODELO_TCC = "Trabalho De Conclusão";

export const ROTULO_SO_INCLUSAO = "Só na inclusão";

/** Códigos que a matriz oficial declara para esta disciplina, o próprio e os equivalentes. */
export function codigosDeclarados(d: DisciplinaMatriz): string[] {
  const proprio = d.origem === "curadoria" ? [] : [d.codigo];
  return [...proprio, ...d.equivalentes.filter((e) => e.origem !== "curadoria").map((e) => e.codigo)];
}

interface CodigosDaMatriz {
  declarados: Set<string>;
  tcc: Set<string>;
}

const codigosPorMatriz = new WeakMap<Matriz, CodigosDaMatriz>();

function codigosDaMatriz(matriz: Matriz): CodigosDaMatriz {
  let c = codigosPorMatriz.get(matriz);
  if (!c) {
    c = {
      declarados: new Set(matriz.disciplinas.flatMap(codigosDeclarados)),
      tcc: new Set(
        matriz.disciplinas
          .filter((d) => d.modelo === MODELO_TCC)
          .flatMap((d) => [d.codigo, ...d.equivalentes.map((e) => e.codigo)]),
      ),
    };
    codigosPorMatriz.set(matriz, c);
  }
  return c;
}

export function faseDoCodigo(matriz: Matriz, codigo: string): FaseDaTurma {
  // Curso sem matriz mapeada (Tier 3): não há código para comparar.
  if (matriz.disciplinas.length === 0) return "matricula";
  const c = codigosDaMatriz(matriz);
  return c.tcc.has(codigo) || c.declarados.has(codigo) ? "matricula" : "inclusao";
}

interface TurmaDaOferta {
  disciplina: Pick<DisciplinaOfertada, "codigo">;
  turma: Turma;
}

/** Código em que a turma foi aberta, e não o da linha em que ela aparece. */
export function codigoDaTurma({ disciplina, turma }: TurmaDaOferta): string {
  return turma.codDisciplinaOriginal ?? disciplina.codigo;
}

/** Sem matriz não há o que comparar, e a turma fica sem marca. */
export function soNaInclusao(item: TurmaDaOferta, matriz?: Matriz | null): boolean {
  return !!matriz && faseDoCodigo(matriz, codigoDaTurma(item)) === "inclusao";
}

export function explicacaoInclusao(codigo: string, matriz: Matriz): string {
  return `O código ${codigo} não está na matriz ${matriz.matriz}. A turma só pode ser pedida na inclusão, se sobrar vaga depois da matrícula.`;
}

/** Quantas matérias da grade são de cada fase e a carga que fica sem a inclusão. */
export function resumoDeFase(
  itens: ItemGrade[],
  matriz?: Matriz | null,
): { matricula: number; inclusao: number; cargaSemInclusao: number } {
  const daMatricula = itens.filter((i) => !soNaInclusao(i, matriz));
  return {
    matricula: daMatricula.length,
    inclusao: itens.length - daMatricula.length,
    cargaSemInclusao: daMatricula.reduce((s, i) => s + obterCargaHoraria(i.disciplina, matriz), 0),
  };
}

/** Frases do resumo, ou nulo quando a grade inteira é de matrícula. */
export function frasesDeFase(
  itens: ItemGrade[],
  matriz?: Matriz | null,
): { contagem: string; efeito: string } | null {
  const r = resumoDeFase(itens, matriz);
  if (r.inclusao === 0) return null;
  const materias = (n: number) => `${n} ${n === 1 ? "matéria" : "matérias"}`;
  if (r.matricula === 0) {
    return {
      contagem: `${materias(r.inclusao)}, só na inclusão`,
      efeito: "Sem a inclusão, a grade fica vazia.",
    };
  }
  return {
    contagem: `${materias(r.matricula)} na matrícula e ${r.inclusao} só na inclusão`,
    efeito: `Sem a inclusão, a grade fica com ${r.cargaSemInclusao}h.`,
  };
}
