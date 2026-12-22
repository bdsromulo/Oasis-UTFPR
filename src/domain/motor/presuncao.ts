// Aprovação presumida: as matérias em curso contam como concluídas no plano.
//
// Quem monta a grade do próximo semestre não está no lugar em que o histórico o
// coloca. As matérias de 2026.2 ainda não têm nota, mas as subsequentes delas
// abrem em 2027.1 — e sem contá-las o planejamento devolve um semestre pobre,
// travado em pré-requisitos que na prática vão estar cumpridos.
//
// A presunção é aplicada UMA VEZ, na borda da interface, produzindo um perfil
// derivado. Todo o motor — `cumpre`, `bloqueio`, `listarElegiveis`,
// `progressoGrade`, `montarPainel`, `simularFormatura` — lê desse perfil e
// nenhum deles precisa saber que a presunção existe. Um interruptor dentro do
// simulador consertaria só o simulador, e Catálogo, Posso Cursar e o painel de
// Situação divergiriam.
import type { DisciplinaCursada, Matriz, PerfilAluno } from "../tipos";
import type { CargasDoCampus } from "../cargasDoCampus";
import { chextCreditavel, descricaoDoCurso, exigeExtensao } from "../cursos";
import { copiarQuadro, moverExtensao, moverHoras, type Bloco } from "./horasDoQuadro";
import { disciplinaCanonicaDaOferta } from "./identidade";
import { matriculasAtivas } from "./matriculas";
import {
  componentesDeRegistro,
  registradoNoHistorico,
  type MarcacoesRegistro,
} from "./componentesRegistro";

/** Matérias em curso que ainda podem ser presumidas: as já aprovadas não contam. */
export function matriculadasPresumiveis(perfil: PerfilAluno | null): PerfilAluno["matriculadas"] {
  if (!perfil) return [];
  return matriculasAtivas(perfil).filter((m) => !perfil.aprovadas.has(m.codigo));
}

/**
 * Classe da matéria da tabela de matriculadas na matriz do aluno. Fora da matriz
 * só existe eletiva. A 981 ainda declara a pool dela como conjunto.
 */
export function origemDaMatricula(
  matriz: Matriz,
  codigo: string,
  nome: string,
): DisciplinaCursada["origem"] {
  const dm = disciplinaCanonicaDaOferta(matriz, codigo, nome);
  const cjEletivas = descricaoDoCurso(matriz).categorias.find((c) => c.id === "eletivas")?.conjunto ?? null;
  const conjunto = dm?.conjunto ?? null;
  if (!dm || (cjEletivas !== null && conjunto === cjEletivas)) return "eletiva";
  return conjunto === null ? "obrigatoria" : "optativa";
}

/**
 * Perfil com as matérias escolhidas contadas como aprovadas.
 *
 * Devolve o próprio perfil quando não há nada a presumir, para o `useMemo` da
 * interface não invalidar a árvore inteira à toa.
 *
 * `cargasDoCampus` traz a carga das matérias de fora da matriz, que o histórico
 * não informa. Sem ela, a eletiva conta como cursada e soma 0h.
 */
export function perfilComPresuncao(
  perfil: PerfilAluno | null,
  presumidas: string[],
  matriz: Matriz,
  cargasDoCampus?: CargasDoCampus | null,
): PerfilAluno | null {
  if (!perfil) return null;

  // Código já aprovado no PDF não entra: `parser.ts` promove a matriculada com
  // situação "Aprovado" para `aprovadas`, e presumir de novo somaria a carga
  // horária dela duas vezes.
  const alvos = matriculasAtivas(perfil).filter(
    (m) => presumidas.includes(m.codigo) && !perfil.aprovadas.has(m.codigo),
  );
  if (alvos.length === 0) return perfil;

  const aprovadas = new Set(perfil.aprovadas);
  const cursadas = [...perfil.cursadas];
  const quadro = copiarQuadro(perfil);

  for (const m of alvos) {
    aprovadas.add(m.codigo);

    const dm = disciplinaCanonicaDaOferta(matriz, m.codigo, m.nome);
    const horas = dm?.horas?.total ?? cargasDoCampus?.get(m.codigo) ?? 0;
    // Só o CHEXT que a matriz credita de fato. Em Design e na 978 as optativas
    // imprimem CHEXT que não cumpre exigência nenhuma (ver `chextCreditavel`).
    const chext = chextCreditavel(matriz, dm);
    const conjunto = dm?.conjunto ?? null;
    const origem = origemDaMatricula(matriz, m.codigo, m.nome);

    // Uma cursada sintética para quem lê `perfil.cursadas` em vez de `aprovadas`
    // — o mapa do Catálogo e o fallback de `progressoGlobalDoCurso`.
    cursadas.push({
      codigo: dm?.codigo ?? m.codigo,
      nome: dm?.nome ?? m.nome,
      situacao: "aprovado",
      origem,
      media: null,
      frequencia: null,
      cht: horas || null,
      ano: null,
      semestre: null,
      presumida: true,
    });

    const bloco: Bloco =
      origem === "eletiva"
        ? { tipo: "eletivas" }
        : conjunto === null
          ? { tipo: "obrigatorias" }
          : { tipo: "conjunto", conjunto };
    moverHoras(quadro, matriz, bloco, horas);
    // Extensão embutida na disciplina: é carga que o aluno cumpre assistindo à
    // aula, e some da conta de projeto próprio assim que ela é dada por feita.
    moverExtensao(quadro, chext);
  }

  // A obrigatória presumida deixa de ser pendente. Sem isto, o cartão de
  // Obrigatórias somava o TCC 2 marcado e ainda o listava entre as pendentes.
  const presumidasNaMatriz = new Set(
    alvos.map((m) => disciplinaCanonicaDaOferta(matriz, m.codigo, m.nome)?.codigo ?? m.codigo),
  );
  const obrigatoriasFaltantes = perfil.obrigatoriasFaltantes.filter(
    (f) => !presumidasNaMatriz.has(f.codigo),
  );

  return {
    ...perfil,
    ...quadro,
    aprovadas,
    cursadas,
    obrigatoriasFaltantes,
  };
}

/**
 * Perfil com o que o aluno declarou como concluído e ainda não registrado
 * (TASK-64): estágio, atividades complementares, ENADE e horas de extensão.
 *
 * Mesmo desenho da presunção, e aplicado depois dela. O componente marcado
 * entra em `aprovadas`, ganha uma cursada sintética com `declarada: true`, soma
 * a carga dele nas obrigatórias e sai das pendentes. As horas de extensão somam
 * ao registrado até o teto da exigência, e a parte declarada fica à vista em
 * `extensao.chDeclarada`, para a tela mostrar as duas contas.
 *
 * Marcação de componente que o histórico já registra não muda nada: somaria a
 * carga duas vezes. Devolve o próprio perfil quando não há o que aplicar.
 */
export function perfilComRegistros(
  perfil: PerfilAluno | null,
  marcacoes: MarcacoesRegistro,
  matriz: Matriz,
): PerfilAluno | null {
  if (!perfil) return null;

  const alvos = componentesDeRegistro(matriz).filter(
    (c) => marcacoes.componentes.includes(c.codigo) && !registradoNoHistorico(c.codigo, perfil, matriz),
  );
  const horasDeclaradas = exigeExtensao(matriz) ? (marcacoes.extensao?.horas ?? 0) : 0;
  if (alvos.length === 0 && horasDeclaradas <= 0) return perfil;

  const aprovadas = new Set(perfil.aprovadas);
  const cursadas = [...perfil.cursadas];
  const resumoGeral = perfil.resumoGeral
    ? { ...perfil.resumoGeral, obrigatorias: { ...perfil.resumoGeral.obrigatorias } }
    : null;

  for (const c of alvos) {
    aprovadas.add(c.codigo);
    cursadas.push({
      codigo: c.codigo,
      nome: c.nome,
      situacao: "aprovado",
      origem: "obrigatoria",
      media: null,
      frequencia: null,
      cht: c.horas || null,
      ano: null,
      semestre: null,
      declarada: true,
    });
    if (c.horas > 0 && resumoGeral) {
      const o = resumoGeral.obrigatorias;
      o.aprovada += c.horas;
      o.faltante = Math.max(0, o.faltante - c.horas);
      if (o.cursada !== undefined) o.cursada += c.horas;
      if (o.aprovadaTotal !== undefined) o.aprovadaTotal += c.horas;
    }
  }

  const marcados = new Set(alvos.map((c) => c.codigo));
  const obrigatoriasFaltantes = perfil.obrigatoriasFaltantes.filter((f) => !marcados.has(f.codigo));

  let extensao = perfil.extensao;
  if (horasDeclaradas > 0) {
    const base = perfil.extensao ?? {
      chTotal: matriz.cargas.extensao,
      chCursada: 0,
      chFaltante: matriz.cargas.extensao,
    };
    const exigida = base.chTotal || matriz.cargas.extensao;
    const somadas = Math.min(horasDeclaradas, Math.max(0, exigida - base.chCursada));
    if (somadas > 0) {
      extensao = {
        ...base,
        chCursada: base.chCursada + somadas,
        chFaltante: Math.max(0, base.chFaltante - somadas),
        chDeclarada: (base.chDeclarada ?? 0) + somadas,
      };
    }
  }

  return { ...perfil, aprovadas, cursadas, resumoGeral, obrigatoriasFaltantes, extensao };
}
