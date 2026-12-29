// Componentes que só entram no histórico quando a coordenação lança o registro
// (TASK-64): estágio, atividades complementares, ENADE e as horas de extensão.
//
// O aluno cumpre a atividade e espera semanas ou meses pelo lançamento. Nesse
// intervalo o histórico ainda os dá como pendentes, e o planejamento cobraria de
// novo o que já está feito. A marcação aqui é a declaração do aluno sobre esse
// intervalo. Ela é aplicada uma vez, num perfil derivado (`perfilComRegistros`,
// em `presuncao.ts`), e some sozinha quando um histórico novo traz o registro.
//
// A identificação sai da matriz de cada curso, nunca de lista de códigos. O
// código muda a cada matriz (as atividades complementares são CSX50 na 806,
// ICSX50 na 981, CSX53 na 844, ICSXG3 na 962 e ELS03 na 968), mas o modelo e o
// nome da disciplina dizem o que ela é.
import type { Matriz, PerfilAluno } from "../tipos";
import { exigeExtensao } from "../cursos";
import { cumpre } from "./elegiveis";
import { criarMapaIdentidade } from "./identidade";

export type TipoComponenteRegistro = "estagio" | "complementares" | "enade";

export interface ComponenteRegistro {
  codigo: string;
  /** nome como a matriz o imprime */
  nome: string;
  /** nome curto para a tela, sem as repetições que a fonte às vezes traz */
  rotulo: string;
  tipo: TipoComponenteRegistro;
  /** carga horária na matriz. O ENADE não tem. */
  horas: number;
  periodo: number;
}

const RE_ESTAGIO = /est[áa]gio/i;
const RE_COMPLEMENTARES = /atividades?\s+complementares/i;

function rotuloDoEnade(texto: string): string {
  if (/concluinte/i.test(texto)) return "Enade concluinte";
  if (/ingressante/i.test(texto)) return "Enade ingressante";
  return "Enade";
}

/**
 * Estágios, atividades complementares e provas do ENADE da matriz, nesta ordem.
 *
 * Os estágios saem na ordem da matriz (período e depois código), que é a ordem
 * em que o aluno os cumpre: o Estágio 1 antes do Estágio 2. Só a disciplina
 * obrigatória entra. Uma optativa com "estágio" no nome seria outra coisa.
 */
export function componentesDeRegistro(matriz: Matriz): ComponenteRegistro[] {
  const estagios: ComponenteRegistro[] = [];
  const complementares: ComponenteRegistro[] = [];
  const enade: ComponenteRegistro[] = [];

  for (const d of matriz.disciplinas) {
    const texto = `${d.nome} ${d.modelo ?? ""}`;
    if (d.codigo.toUpperCase().startsWith("ENADE")) {
      enade.push({
        codigo: d.codigo,
        nome: d.nome,
        rotulo: rotuloDoEnade(texto),
        tipo: "enade",
        horas: 0,
        periodo: d.periodo,
      });
      continue;
    }
    if (d.conjunto !== null) continue;
    if (RE_COMPLEMENTARES.test(texto)) {
      complementares.push({
        codigo: d.codigo,
        nome: d.nome,
        rotulo: "Atividades Complementares",
        tipo: "complementares",
        horas: d.horas.total,
        periodo: d.periodo,
      });
    } else if (RE_ESTAGIO.test(texto)) {
      estagios.push({
        codigo: d.codigo,
        nome: d.nome,
        rotulo: d.nome,
        tipo: "estagio",
        horas: d.horas.total,
        periodo: d.periodo,
      });
    }
  }

  estagios.sort((a, b) => a.periodo - b.periodo || a.codigo.localeCompare(b.codigo));
  // ingressante antes de concluinte, que é a ordem em que as provas acontecem
  enade.sort((a, b) => Number(/concluinte/i.test(a.rotulo)) - Number(/concluinte/i.test(b.rotulo)));
  return [...estagios, ...complementares, ...enade];
}

/** Só os estágios da matriz, na ordem em que o aluno os cumpre. */
export function estagiosDaMatriz(matriz: Matriz): ComponenteRegistro[] {
  return componentesDeRegistro(matriz).filter((c) => c.tipo === "estagio");
}

// ------------------------------------------------------------- marcações

/**
 * O que o aluno declarou como concluído e ainda não registrado.
 *
 * Persistem só estas marcações, nunca o perfil derivado. Gravar o perfil já com
 * elas o tornaria indistinguível do histórico real no carregamento seguinte.
 */
export interface MarcacoesRegistro {
  /** códigos da matriz de estágio, atividades complementares e ENADE */
  componentes: string[];
  /**
   * Horas de extensão cumpridas e ainda não lançadas. `registradasAoDeclarar`
   * guarda quanto o histórico registrava quando o aluno declarou. É com ela que
   * um histórico novo diz quanto do declarado o Portal já lançou.
   */
  extensao: { horas: number; registradasAoDeclarar: number } | null;
}

export const MARCACOES_VAZIAS: MarcacoesRegistro = { componentes: [], extensao: null };

/** Lê marcações vindas do navegador ou do savefile, descartando o que não for válido. */
export function normalizarMarcacoes(valor: unknown): MarcacoesRegistro {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) return MARCACOES_VAZIAS;
  const bruto = valor as Record<string, unknown>;
  const componentes = Array.isArray(bruto.componentes)
    ? [...new Set(bruto.componentes.filter((c): c is string => typeof c === "string"))]
    : [];
  let extensao: MarcacoesRegistro["extensao"] = null;
  const ext = bruto.extensao as Record<string, unknown> | null | undefined;
  if (ext && typeof ext === "object") {
    const horas = Number(ext.horas);
    const registradas = Number(ext.registradasAoDeclarar);
    if (Number.isFinite(horas) && horas > 0) {
      extensao = {
        horas: Math.round(horas),
        registradasAoDeclarar: Number.isFinite(registradas) && registradas > 0 ? registradas : 0,
      };
    }
  }
  return { componentes, extensao };
}

export function totalDeMarcacoes(m: MarcacoesRegistro): number {
  return m.componentes.length + (m.extensao && m.extensao.horas > 0 ? 1 : 0);
}

/** Horas de extensão que o histórico registra, sem nenhuma declaração. */
export function extensaoRegistrada(perfil: PerfilAluno | null): number {
  return perfil?.extensao?.chCursada ?? 0;
}

/** Horas de extensão exigidas do aluno. Vale o histórico, e a matriz quando ele não traz o total. */
export function extensaoExigida(perfil: PerfilAluno | null, matriz: Matriz): number {
  return perfil?.extensao?.chTotal || matriz.cargas.extensao;
}

/** Quanto de extensão o aluno ainda pode declarar sem passar da exigência do curso. */
export function extensaoDeclaravel(perfil: PerfilAluno | null, matriz: Matriz): number {
  if (!exigeExtensao(matriz)) return 0;
  return Math.max(0, extensaoExigida(perfil, matriz) - extensaoRegistrada(perfil));
}

/** O componente já consta no histórico, sem depender de marcação nenhuma? */
export function registradoNoHistorico(
  codigo: string,
  perfil: PerfilAluno | null,
  matriz: Matriz,
): boolean {
  return cumpre(codigo, perfil, criarMapaIdentidade(matriz));
}

/**
 * O componente está cumprido no perfil derivado só por declaração do aluno?
 * É o que pede o selo "Concluído, aguardando registro" nas telas.
 */
export function declaradoNoPerfil(codigo: string, perfil: PerfilAluno | null): boolean {
  return Boolean(perfil?.cursadas.some((c) => c.declarada && c.codigo === codigo));
}

/**
 * Fim natural da marcação: o histórico novo já traz o registro.
 *
 * Recebe o perfil REAL, sem presunção nem declaração. Tira a marcação do
 * componente que o histórico já registra e devolve um aviso para cada um, para
 * a tela mostrar uma vez. Na extensão, o que o histórico registrou a mais desde
 * a declaração é abatido do declarado. Se o Portal lançou menos do que o aluno
 * declarou, a diferença continua declarada, agora contra a nova base.
 */
export function reconciliarMarcacoes(
  marcacoes: MarcacoesRegistro,
  perfil: PerfilAluno | null,
  matriz: Matriz,
): { marcacoes: MarcacoesRegistro; avisos: string[]; mudou: boolean } {
  if (!perfil) return { marcacoes, avisos: [], mudou: false };
  const avisos: string[] = [];
  const doCurso = new Map(componentesDeRegistro(matriz).map((c) => [c.codigo, c]));

  const componentes = marcacoes.componentes.filter((codigo) => {
    const comp = doCurso.get(codigo);
    // código de outra matriz fica guardado: o aluno pode ter só trocado de curso
    if (!comp) return true;
    if (!registradoNoHistorico(codigo, perfil, matriz)) return true;
    avisos.push(
      comp.tipo === "complementares"
        ? "O Portal registrou as suas Atividades Complementares."
        : `O Portal registrou o seu ${comp.rotulo}.`,
    );
    return false;
  });

  let extensao = marcacoes.extensao;
  if (extensao && exigeExtensao(matriz)) {
    const agora = extensaoRegistrada(perfil);
    const lancadas = agora - extensao.registradasAoDeclarar;
    if (lancadas > 0) {
      const restantes = Math.max(0, extensao.horas - lancadas);
      // A declaração nunca passa do que ainda falta. Se o Portal fechou a
      // exigência por outro caminho, não sobra o que declarar.
      const cabem = Math.min(restantes, extensaoDeclaravel(perfil, matriz));
      if (cabem === 0) {
        avisos.push("O Portal registrou as suas horas de extensão.");
        extensao = null;
      } else {
        avisos.push(
          `O Portal registrou mais ${lancadas}h de extensão. Seguem declaradas por você ${cabem}h.`,
        );
        extensao = { horas: cabem, registradasAoDeclarar: agora };
      }
    }
  }

  const mudou = componentes.length !== marcacoes.componentes.length || extensao !== marcacoes.extensao;
  return { marcacoes: mudou ? { componentes, extensao } : marcacoes, avisos, mudou };
}
