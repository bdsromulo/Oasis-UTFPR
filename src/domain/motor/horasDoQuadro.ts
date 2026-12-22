// Conta que move horas entre os blocos do Quadro Resumo (TASK-109).
//
// A presunção soma a matéria em curso e o ajuste manual tira de um bloco para
// pôr em outro. As duas passam por aqui, para nunca divergirem. As fórmulas são
// as do próprio Portal, conferidas nos históricos do acervo (seção 2 de
// docs/superpowers/specs/2026-12-22-ajuste-do-historico-design.md).
import type { DisciplinaCursada, Matriz, PerfilAluno, ResumoConjunto, Situacao } from "../tipos";
import { conjuntoDeEletivas, contaNoBlocoOptativo, descricaoDoCurso, linhagem } from "../cursos";
import { disciplinaCanonicaDaOferta } from "./identidade";

/** Onde as horas de uma matéria contam. */
export type Bloco =
  | { tipo: "obrigatorias" }
  | { tipo: "eletivas" }
  | { tipo: "conjunto"; conjunto: number }
  /** optativa cujo conjunto a matriz não informa */
  | { tipo: "optativas" };

export type QuadroDeHoras = Pick<
  PerfilAluno,
  "resumoConjuntos" | "resumoGeral" | "eletivas" | "extensao"
>;

/** Cópia que pode ser alterada sem tocar no perfil. */
export function copiarQuadro(perfil: PerfilAluno): QuadroDeHoras {
  const { resumoGeral, eletivas, extensao } = perfil;
  return {
    resumoConjuntos: perfil.resumoConjuntos.map((r) => ({ ...r })),
    resumoGeral: resumoGeral && {
      obrigatorias: { ...resumoGeral.obrigatorias },
      optativas: { ...resumoGeral.optativas },
      eletivas: { ...resumoGeral.eletivas },
    },
    eletivas: eletivas && { ...eletivas },
    extensao: extensao && { ...extensao },
  };
}

/** Soma com piso zero. */
const somar = (atual: number, horas: number) => Math.max(0, atual + horas);

/**
 * Faltante depois de mover as horas. A soma desconta do que o Portal escreveu.
 * A subtração refaz pela fórmula, porque o que passava do exigido não volta a faltar.
 */
function faltanteApos(faltante: number, exigido: number, cursado: number, horas: number): number {
  return horas > 0 ? Math.max(0, faltante - horas) : Math.max(0, exigido - cursado);
}

/** Colunas B e E do Quadro Resumo, que guardam toda a carga cursada. */
function moverCursado(linha: { cursada?: number; aprovadaTotal?: number }, horas: number): void {
  if (linha.cursada !== undefined) linha.cursada = somar(linha.cursada, horas);
  if (linha.aprovadaTotal !== undefined) linha.aprovadaTotal = somar(linha.aprovadaTotal, horas);
}

function moverObrigatorias(q: QuadroDeHoras, horas: number): void {
  const r = q.resumoGeral?.obrigatorias;
  if (!r) return;
  r.aprovada = somar(r.aprovada, horas);
  r.faltante = faltanteApos(r.faltante, r.total, r.aprovada, horas);
  moverCursado(r, horas);
}

/**
 * O Portal só integraliza eletiva até a exigência. O que passa dela fica na
 * carga cursada e não vira progresso.
 */
function moverEletivas(q: QuadroDeHoras, horas: number): void {
  const e = q.eletivas;
  if (e) {
    const antes = e.chFaltante;
    e.chCursadaAprovada = somar(e.chCursadaAprovada, horas);
    e.chFaltante = faltanteApos(antes, e.chTotal, e.chCursadaAprovada, horas);
    e.chValidada = horas > 0 ? e.chValidada + antes - e.chFaltante : e.chTotal - e.chFaltante;
  }
  const r = q.resumoGeral?.eletivas;
  if (r) {
    const antes = r.faltante;
    moverCursado(r, horas);
    // Perfil salvo antes da coluna E usa a carga cursada do bloco de eletivas.
    const cursado = r.aprovadaTotal ?? e?.chCursadaAprovada ?? somar(r.aprovada, horas);
    r.faltante = faltanteApos(antes, r.total, cursado, horas);
    r.aprovada = horas > 0 ? r.aprovada + antes - r.faltante : r.total - r.faltante;
  }
}

/** `creditadas` é o quanto as horas mudam o que o requisito aproveita. */
function moverOptativas(q: QuadroDeHoras, horas: number, creditadas: number): void {
  const r = q.resumoGeral?.optativas;
  if (!r) return;
  r.aprovada = somar(r.aprovada, creditadas);
  r.faltante = Math.min(r.total, Math.max(0, r.faltante - creditadas));
  moverCursado(r, horas);
}

/** Quanto as horas mudam o total optativo quando o requisito delas não aparece no quadro. */
function creditoNoTotal(q: QuadroDeHoras, horas: number): number {
  const r = q.resumoGeral?.optativas;
  if (!r) return 0;
  const cursado = r.aprovadaTotal ?? r.aprovada;
  return Math.min(r.total, somar(cursado, horas)) - Math.min(r.total, cursado);
}

const linhaDo = (q: QuadroDeHoras, conjunto: number) =>
  q.resumoConjuntos.find((r) => r.conjunto === String(conjunto));

/** Horas do conjunto que o requisito aproveita, até a exigência. */
function aproveitadas(q: QuadroDeHoras, conjunto: number): number {
  const linha = linhaDo(q, conjunto);
  return linha ? Math.min(linha.chCursadaAprovada, linha.chObrigatoria) : 0;
}

/** Linha do Resumo Optativas com a carga da matriz, para o painel mostrar as horas dela. */
function criarLinha(q: QuadroDeHoras, matriz: Matriz, conjunto: number): ResumoConjunto {
  const naMatriz = matriz.conjuntos[String(conjunto)];
  const ch = naMatriz?.ch ?? 0;
  const linha: ResumoConjunto = {
    conjunto: String(conjunto),
    nome: naMatriz?.nome ?? String(conjunto),
    chObrigatoria: ch,
    chCursadaAprovada: 0,
    chFaltante: ch,
    chValidada: 0,
  };
  q.resumoConjuntos.push(linha);
  return linha;
}

function moverConjunto(q: QuadroDeHoras, matriz: Matriz, conjunto: number, horas: number): void {
  const curso = descricaoDoCurso(matriz);
  // O grupo pai recebe junto com a subárea. O simulador lê a linha AGREGADORA
  // das trilhas quando o curso tem uma (o conjunto 1160 da 981, por exemplo) e a
  // tela de Situação lê as linhas por trilha. O Set move uma vez só quando o
  // agregador também é o pai.
  const caminho = linhagem(curso, conjunto);
  const agregador = contaNoBlocoOptativo(curso, conjunto) ? curso.agregadorTrilhas : null;
  // Quem credita o total optativo é a linha agregadora para trilha e o topo da
  // linhagem para o resto.
  const requisito = agregador ?? caminho[caminho.length - 1];
  // Subtrair sem a linha do requisito, como no Resumo Optativas lido pela metade,
  // desce o total. Sem isso as horas ficariam contadas em dois blocos.
  const semLinha = horas < 0 && !linhaDo(q, requisito) ? creditoNoTotal(q, horas) : null;
  const antes = aproveitadas(q, requisito);

  for (const c of new Set([...caminho, requisito])) {
    // Sem linha não há o que subtrair.
    const linha = linhaDo(q, c) ?? (horas > 0 ? criarLinha(q, matriz, c) : null);
    if (!linha) continue;
    linha.chCursadaAprovada = somar(linha.chCursadaAprovada, horas);
    if (typeof linha.chFaltante === "number") {
      linha.chFaltante = faltanteApos(linha.chFaltante, linha.chObrigatoria, linha.chCursadaAprovada, horas);
    }
    // O agregador mantém a validação, porque o Portal o valida em partes.
    if (horas < 0 && c !== curso.agregadorTrilhas && linha.chCursadaAprovada < linha.chObrigatoria) {
      linha.chValidada = 0;
    }
  }
  moverOptativas(q, horas, semLinha ?? aproveitadas(q, requisito) - antes);
}

/** A pool de eletivas que a matriz declara como conjunto conta em eletivas. */
function blocoDoConjunto(matriz: Matriz, conjunto: number): Bloco {
  return conjunto === conjuntoDeEletivas(descricaoDoCurso(matriz))
    ? { tipo: "eletivas" }
    : { tipo: "conjunto", conjunto };
}

/** Altera `q`. Horas negativas subtraem. */
export function moverHoras(q: QuadroDeHoras, matriz: Matriz, bloco: Bloco, horas: number): void {
  if (horas === 0) return;
  const destino = bloco.tipo === "conjunto" ? blocoDoConjunto(matriz, bloco.conjunto) : bloco;
  switch (destino.tipo) {
    case "obrigatorias":
      return moverObrigatorias(q, horas);
    case "eletivas":
      return moverEletivas(q, horas);
    case "conjunto":
      return moverConjunto(q, matriz, destino.conjunto, horas);
    case "optativas":
      return moverOptativas(q, horas, creditoNoTotal(q, horas));
  }
}

/** Altera a extensão de `q`. Horas negativas subtraem. */
export function moverExtensao(q: QuadroDeHoras, horas: number): void {
  const e = q.extensao;
  if (!e || horas === 0) return;
  e.chCursada = somar(e.chCursada, horas);
  e.chFaltante = faltanteApos(e.chFaltante, e.chTotal, e.chCursada, horas);
}

/** Bloco em que o Portal contou a linha, pela origem lida no histórico. */
export function blocoDaLinha(
  matriz: Matriz,
  c: Pick<DisciplinaCursada, "codigo" | "origem">,
): Bloco {
  if (c.origem === "eletiva") return { tipo: "eletivas" };
  if (c.origem === "obrigatoria") return { tipo: "obrigatorias" };
  const conjunto = disciplinaCanonicaDaOferta(matriz, c.codigo)?.conjunto ?? null;
  return conjunto === null ? { tipo: "optativas" } : blocoDoConjunto(matriz, conjunto);
}

/** Situações em que a carga da matéria conta para o curso. */
export function contaComoCumprida(situacao: Situacao): boolean {
  return situacao === "aprovado" || situacao === "consignado" || situacao === "dispensado";
}
