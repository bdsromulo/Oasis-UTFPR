// "O que posso cursar": cruza matriz (pré-requisitos e equivalências) com o
// perfil do aluno e a oferta do semestre.
import type { DisciplinaMatriz, DisciplinaOfertada, Matriz, OfertaSemestre, PerfilAluno } from "../tipos";
import { ADIANTAMENTO_MAXIMO_PERIODOS, foraDaJanelaDePeriodo, rotuloDoConjunto } from "../cursos";
import { criarMapaIdentidade, type MapaIdentidade } from "./identidade";
import { liberadoPorDesempenho } from "./prerequisitos";
import { matriculasAtivas } from "./matriculas";
import { codigosDeclarados } from "./faseDaTurma";

export interface Elegivel {
  disciplina: DisciplinaMatriz;
  oferta: DisciplinaOfertada | null;
  categoria: "obrigatória" | "2º estrato" | "humanidades" | string; // trilhas usam o nome
  motivoBloqueio: string | null; // null = liberada
  jaMatriculada: boolean;
  /**
   * Nulo na matéria pendente. "presumida" é a que o aluno está cursando e mandou
   * contar como aprovada. Só vem preenchido com `incluirConcluidas`.
   */
  conclusao: "concluida" | "presumida" | null;
}

/** aluno cumpre `codigo`? (aprovação direta ou por equivalente declarada na matriz) */
export function cumpre(codigo: string, perfil: PerfilAluno | null, mapa: MapaIdentidade): boolean {
  if (!perfil) return false;
  
  const canonico = mapa.resolver(codigo);
  
  for (const aprovada of perfil.aprovadas) {
    if (mapa.mesmaExigencia(canonico, aprovada)) return true;
  }
  
  for (const c of perfil.cursadas) {
    if ((c.situacao === "aprovado" || c.situacao === "consignado" || c.situacao === "dispensado") && c.nome) {
      const canonicoPeloNome = mapa.resolverPorNome(c.nome);
      if (canonicoPeloNome && mapa.mesmaExigencia(canonico, canonicoPeloNome)) return true;
    }
  }
  return false;
}

/** Como uma matéria já cumprida aparece na lista. */
function conclusaoDe(codigo: string, perfil: PerfilAluno | null, mapa: MapaIdentidade): "concluida" | "presumida" {
  const canonico = mapa.resolver(codigo);
  return perfil?.cursadas.some((c) => c.presumida && mapa.mesmaExigencia(canonico, c.codigo))
    ? "presumida"
    : "concluida";
}

function bloqueio(d: DisciplinaMatriz, perfil: PerfilAluno | null, matriz: Matriz, mapa: MapaIdentidade): string | null {
  if (!perfil) return null; // Modo livre sem histórico: todas liberadas para simulação de grade

  // Adiantamento além da janela (TASK-48): a matrícula é recusada, então é
  // bloqueio da mesma natureza que o pré-requisito, e não aviso. Vem antes
  // porque explica melhor: dizer que falta o pré-requisito de uma disciplina do
  // 9º período a quem está no 6º é responder à pergunta errada.
  if (foraDaJanelaDePeriodo(d.periodo, perfil.periodo)) {
    return `abre a partir do ${d.periodo - ADIANTAMENTO_MAXIMO_PERIODOS}º período`;
  }

  const pendentes: string[] = [];
  for (const p of d.prerequisitos) {
    const mPer = p.match(/^Período:(\d)$/);
    if (mPer) {
      if ((perfil.periodo ?? 0) < parseInt(mPer[1])) pendentes.push(`estar no ${mPer[1]}º período`);
    } else if (!cumpre(p, perfil, mapa) && !liberadoPorDesempenho(p, perfil, mapa)) {
      const dep = matriz.disciplinas.find((x) => x.codigo === p);
      pendentes.push(dep ? `${p} (${dep.nome})` : p);
    }
  }
  return pendentes.length ? `falta: ${pendentes.join(", ")}` : null;
}

/**
 * Disciplina ofertada vista pela matriz do aluno: se conta para a matriz, por
 * qual código curricular e se ainda está pendente. Segue a mesma regra de
 * `listarElegiveis`: código próprio, equivalente declarada e, por último, nome
 * igual. Antes da TASK-91 o layout Grade na Hora comparava só o código exato, e
 * a EST70A (equivalente da EST70C na 981) aparecia como de outro curso.
 */
export function estadoDaOfertaNaMatriz(
  of: Pick<DisciplinaOfertada, "codigo" | "nome">,
  matriz: Matriz,
  perfil: PerfilAluno | null,
  mapa: MapaIdentidade,
): { naMatriz: boolean; pendente: boolean; codigoMatriz: string | null } {
  const porCodigo = mapa.resolver(of.codigo);
  const codigoMatriz = matriz.disciplinas.some((x) => x.codigo === porCodigo)
    ? porCodigo
    : (mapa.resolverPorNome(of.nome) ?? null);
  if (!codigoMatriz || !matriz.disciplinas.some((x) => x.codigo === codigoMatriz)) {
    return { naMatriz: false, pendente: false, codigoMatriz: null };
  }
  return { naMatriz: true, pendente: !cumpre(codigoMatriz, perfil, mapa), codigoMatriz };
}

/**
 * Carga que a turma aberta sob o código `codOferta` soma para o aluno.
 *
 * A convalidação entra no histórico com a carga da disciplina da matriz do
 * aluno, e não com a carga cursada (conferido em histórico na TASK-91). Quando
 * a equivalência pede um grupo de disciplinas juntas, a carga de cada uma não
 * está definida, e a função devolve 0 para o chamador usar a carga da oferta.
 * Também devolve 0 quando não há disciplina de destino, caso da eletiva.
 */
export function cargaNaMatriz(discRef: DisciplinaMatriz | undefined, codOferta: string): number {
  if (!discRef) return 0;
  const eq = discRef.equivalentes.find((e) => e.codigo === codOferta);
  if (eq?.grupo && discRef.equivalentes.filter((e) => e.grupo === eq.grupo).length > 1) return 0;
  return discRef.horas.total;
}

export function categoriaDe(d: DisciplinaMatriz, matriz: Matriz): string {
  return rotuloDoConjunto(matriz, d.conjunto);
}

/**
 * Busca a oferta de turmas para o Planejamento de Grade:
 * 1. Turma sem horário entra (TASK-91). Decisão do dono em 16/12/2026: EaD
 *    assíncrona, TCC e estágio valem no histórico e aparecem como item à parte,
 *    fora da grade. O subtipo vem de `tipoSemHorario` (`semHorario.ts`).
 * 2. Anexa automaticamente turmas de disciplinas equivalentes (declaradas na matriz ou por nome exatamente igual).
 */
export function buscarOfertaParaPlanejamento(
  d: DisciplinaMatriz,
  ofertadas: Map<string, DisciplinaOfertada>,
  mapa: MapaIdentidade
): DisciplinaOfertada | null {
  // A oferta pode estar sob o código do equivalente, e não sob o da matriz.
  // Em Eng. Comp. isso é a regra, não a exceção: a matriz identifica a
  // disciplina por CSD20 e o Portal abre a turma como ICSD20 — 84 das 236
  // disciplinas só têm turma por essa via. Sem procurar o equivalente, elas
  // apareceriam sem turma e a turma viria numa segunda linha duplicada.
  // A lista de equivalentes é histórica: traz códigos de matrizes antigas e de
  // outros cursos junto com o da oferta atual. Pegar o primeiro que tiver turma
  // erra — EEQ31 tem [EL65D, ELB66, ELEQ30] e só ELEQ30 é "Análise de Sistemas
  // Lineares". Por isso o equivalente de mesmo NOME tem prioridade; o primeiro
  // com turma fica como último recurso.
  
  const equivalentes = mapa.equivalentesDe(d.codigo).filter(e => e !== d.codigo);
  
  const comMesmoNome = equivalentes.filter(
    (codigo) => ofertadas.has(codigo) && mapa.resolverPorNome(ofertadas.get(codigo)!.nome) === d.codigo
  );
  
  const outrasOfertasComMesmoNome: string[] = [];
  for (const [codOf, of] of ofertadas.entries()) {
    if (mapa.resolverPorNome(of.nome) === d.codigo && codOf !== d.codigo && !equivalentes.includes(codOf)) {
      outrasOfertasComMesmoNome.push(codOf);
    }
  }

  const candidatos = [d.codigo, ...comMesmoNome, ...outrasOfertasComMesmoNome, ...equivalentes];
  // O código escrito na matriz vem antes do que só casa por nome ou curadoria,
  // porque é o que o aluno consegue pedir na matrícula (TASK-77). A ordenação é
  // estável e mantém a preferência acima dentro de cada grupo.
  const declarados = new Set(codigosDeclarados(d));
  const candidatosUnicos = Array.from(new Set(candidatos)).sort(
    (a, b) => Number(declarados.has(b)) - Number(declarados.has(a)),
  );

  for (const codigo of candidatosUnicos) {
    const encontrada = ofertadas.get(codigo);
    if (!encontrada) continue;
    const turmas = encontrada.turmas.map((t) => ({
      ...t,
      codDisciplinaOriginal: codigo,
      codTurmaOriginal: t.codigo,
    }));
    if (turmas.length === 0) continue;
    return { ...encontrada, turmas };
  }
  return null;
}

/**
 * Todas as disciplinas da matriz ainda não cumpridas e disciplinas ofertadas no semestre, com
 * estado de liberação e oferta. Com `incluirConcluidas` (TASK-99), as já cursadas ou convalidadas
 * entram também, marcadas em `conclusao`.
 */
export function listarElegiveis(
  perfil: PerfilAluno | null,
  matriz: Matriz,
  oferta: OfertaSemestre,
  opcoes: { incluirConcluidas?: boolean } = {},
): Elegivel[] {
  const incluirConcluidas = opcoes.incluirConcluidas === true;
  const mapa = criarMapaIdentidade(matriz);
  const ofertadas = new Map(oferta.disciplinas.map((d) => [d.codigo, d]));
  const matriculadas = new Set(matriculasAtivas(perfil).map((m) => m.codigo));
  const out: Elegivel[] = [];
  const codigosAdicionados = new Set<string>();

  for (const d of matriz.disciplinas) {
    if (d.codigo.startsWith("ENADE")) continue;
    const cumprida = cumpre(d.codigo, perfil, mapa);
    if (cumprida && !incluirConcluidas) continue;
    codigosAdicionados.add(d.codigo);
    const ofertaDaDisciplina = buscarOfertaParaPlanejamento(d, ofertadas, mapa);
    // quando a turma veio pelo equivalente, esse código já foi consumido: sem
    // isto ele reapareceria adiante como uma segunda linha para a mesma matéria
    if (ofertaDaDisciplina) codigosAdicionados.add(ofertaDaDisciplina.codigo);
    out.push({
      disciplina: d,
      oferta: ofertaDaDisciplina,
      categoria: categoriaDe(d, matriz),
      motivoBloqueio: cumprida ? null : bloqueio(d, perfil, matriz, mapa),
      jaMatriculada: matriculadas.has(d.codigo),
      conclusao: cumprida ? conclusaoDe(d.codigo, perfil, mapa) : null,
    });
  }

  // Adicionar disciplinas ofertadas no semestre que não estão diretamente na matriz (por equivalência ou optativas/eletivas)
  for (const [codOf, of] of ofertadas.entries()) {
    if (codigosAdicionados.has(codOf) || codOf.startsWith("ENADE")) continue;
    const cumprida = cumpre(codOf, perfil, mapa);
    if (cumprida && !incluirConcluidas) continue;

    const turmasDaOferta = of.turmas.map((t) => ({
      ...t,
      codDisciplinaOriginal: codOf,
      codTurmaOriginal: t.codigo,
    }));
    if (turmasDaOferta.length === 0) continue;

    // Verificar se esta disciplina ofertada é equivalente a alguma disciplina da matriz para herdar categoria, período e bloqueios
    let discRef: DisciplinaMatriz | undefined;
    const canonicoDaOferta = mapa.resolver(codOf);
    const canonicoPorNome = mapa.resolverPorNome(of.nome);
    const canonicoFinal = (canonicoDaOferta !== codOf) ? canonicoDaOferta : (canonicoPorNome || codOf);
    
    if (canonicoFinal) {
      discRef = matriz.disciplinas.find((x) => x.codigo === canonicoFinal);
    }

    if (discRef && cumpre(discRef.codigo, perfil, mapa)) continue;

    const aulasPresenciais = of.aulas_semanais_presenciais ?? 4;
    const aulasAssincronas = of.aulas_semanais_assincronas ?? 0;
    const chext = of.horas_semestrais_extensionistas ?? 0;

    const discSimulada: DisciplinaMatriz = {
      codigo: codOf,
      nome: of.nome,
      periodo: discRef?.periodo ?? 0,
      conjunto: discRef?.conjunto ?? null,
      modelo: discRef?.modelo ?? "padrão",
      horas: {
        ad: discRef?.horas.ad ?? (aulasPresenciais * 15),
        chext: chext,
        chead: discRef?.horas.chead ?? (aulasAssincronas * 15),
        total: cargaNaMatriz(discRef, codOf) || (aulasPresenciais + aulasAssincronas) * 15,
      },
      aulas_semanais: {
        teoricas: aulasPresenciais,
        praticas: 0,
        total: aulasPresenciais + aulasAssincronas,
        aps: 0,
        apcc: 0,
      },
      prerequisitos: discRef?.prerequisitos ?? [],
      equivalentes: [],
    };

    codigosAdicionados.add(codOf);
    out.push({
      disciplina: discSimulada,
      oferta: {
        ...of,
        turmas: turmasDaOferta,
      },
      categoria: discRef ? categoriaDe(discRef, matriz) : "eletiva",
      motivoBloqueio: discRef ? bloqueio(discRef, perfil, matriz, mapa) : null,
      jaMatriculada: matriculadas.has(codOf),
      conclusao: cumprida ? conclusaoDe(codOf, perfil, mapa) : null,
    });
  }

  // Eletiva cursada que não é da matriz nem tem turma neste semestre.
  if (incluirConcluidas) {
    for (const c of perfil?.cursadas ?? []) {
      if (c.situacao !== "aprovado" && c.situacao !== "consignado" && c.situacao !== "dispensado") continue;
      const nome = c.nome?.trim();
      if (!nome || nome === c.codigo || c.codigo.startsWith("ENADE") || codigosAdicionados.has(c.codigo)) continue;
      const canonico = mapa.resolver(c.codigo);
      const daMatriz = matriz.disciplinas.some((d) => d.codigo === canonico || mapa.mesmaExigencia(d.codigo, c.codigo));
      if (daMatriz || mapa.resolverPorNome(nome)) continue;
      codigosAdicionados.add(c.codigo);
      out.push({
        disciplina: {
          codigo: c.codigo,
          nome,
          periodo: 0,
          conjunto: null,
          modelo: "padrão",
          horas: { ad: c.cht ?? 0, chext: 0, chead: 0, total: c.cht ?? 0 },
          aulas_semanais: { teoricas: 0, praticas: 0, total: 0, aps: 0, apcc: 0 },
          prerequisitos: [],
          equivalentes: [],
        },
        oferta: null,
        categoria: "eletiva",
        motivoBloqueio: null,
        jaMatriculada: false,
        conclusao: c.presumida ? "presumida" : "concluida",
      });
    }
  }

  // liberadas e ofertadas primeiro; depois por período na matriz
  out.sort(
    (a, b) =>
      Number(!!b.oferta && !b.motivoBloqueio) - Number(!!a.oferta && !a.motivoBloqueio) ||
      a.disciplina.periodo - b.disciplina.periodo ||
      a.disciplina.codigo.localeCompare(b.disciplina.codigo),
  );
  return out;
}
