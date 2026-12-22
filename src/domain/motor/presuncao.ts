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
import type { DisciplinaCursada, Matriz, PerfilAluno, ResumoConjunto } from "../tipos";
import type { CargasDoCampus } from "../cargasDoCampus";
import { chextCreditavel, contaNoBlocoOptativo, descricaoDoCurso, exigeExtensao, linhagem } from "../cursos";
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

  const curso = descricaoDoCurso(matriz);
  const aprovadas = new Set(perfil.aprovadas);
  const cursadas = [...perfil.cursadas];
  const conjuntos: ResumoConjunto[] = perfil.resumoConjuntos.map((r) => ({ ...r }));
  const resumoGeral = perfil.resumoGeral
    ? {
        obrigatorias: { ...perfil.resumoGeral.obrigatorias },
        optativas: { ...perfil.resumoGeral.optativas },
        eletivas: { ...perfil.resumoGeral.eletivas },
      }
    : null;
  const eletivas = perfil.eletivas ? { ...perfil.eletivas } : null;
  const extensao = perfil.extensao ? { ...perfil.extensao } : null;

  /** Soma horas numa linha do Resumo Optativas, criando-a se o histórico não a trouxe. */
  function somarNoConjunto(codigo: string, horas: number) {
    let linha = conjuntos.find((c) => c.conjunto === codigo);
    if (!linha) {
      // Com a carga exigida, o painel mostra as horas da linha criada aqui.
      const ch = matriz.conjuntos[codigo]?.ch ?? 0;
      linha = {
        conjunto: codigo,
        nome: matriz.conjuntos[codigo]?.nome ?? codigo,
        chObrigatoria: ch,
        chCursadaAprovada: 0,
        chFaltante: ch,
        chValidada: 0,
      };
      conjuntos.push(linha);
    }
    linha.chCursadaAprovada += horas;
    if (typeof linha.chFaltante === "number") {
      linha.chFaltante = Math.max(0, linha.chFaltante - horas);
    }
  }

  /** Quanto a linha ainda pede. O Portal escreve "Faltantes" quando não dá o número. */
  function faltaNoConjunto(codigo: string): number {
    const linha = conjuntos.find((c) => c.conjunto === codigo);
    if (typeof linha?.chFaltante === "number") return linha.chFaltante;
    const exigida = linha?.chObrigatoria || matriz.conjuntos[codigo]?.ch || 0;
    return Math.max(0, exigida - (linha?.chCursadaAprovada ?? 0));
  }

  /**
   * Soma horas no bloco de eletivas. O Portal só integraliza até a exigência,
   * então o que passa dela fica na carga cursada e não vira progresso.
   */
  function somarEmEletivas(horas: number) {
    if (eletivas) {
      const validas = Math.min(horas, eletivas.chFaltante);
      eletivas.chCursadaAprovada += horas;
      eletivas.chValidada += validas;
      eletivas.chFaltante -= validas;
    }
    if (resumoGeral) {
      const r = resumoGeral.eletivas;
      const validas = Math.min(horas, r.faltante);
      r.aprovada += validas;
      r.faltante -= validas;
      if (r.cursada !== undefined) r.cursada += horas;
      if (r.aprovadaTotal !== undefined) r.aprovadaTotal += horas;
    }
  }

  for (const m of alvos) {
    aprovadas.add(m.codigo);

    const dm = disciplinaCanonicaDaOferta(matriz, m.codigo, m.nome);
    const horas = dm?.horas?.total ?? cargasDoCampus?.get(m.codigo) ?? 0;
    // Só o CHEXT que a matriz credita de fato. Em Design e na 978 as optativas
    // imprimem CHEXT que não cumpre exigência nenhuma (ver `chextCreditavel`).
    const chext = chextCreditavel(matriz, dm);
    const conjunto = dm?.conjunto ?? null;
    const origem = origemDaMatricula(matriz, m.codigo, m.nome);
    const ehEletiva = origem === "eletiva";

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

    if (horas > 0) {
      if (ehEletiva) {
        somarEmEletivas(horas);
      } else if (conjunto === null) {
        if (resumoGeral) {
          resumoGeral.obrigatorias.aprovada += horas;
          resumoGeral.obrigatorias.faltante = Math.max(
            0,
            resumoGeral.obrigatorias.faltante - horas,
          );
          if (resumoGeral.obrigatorias.cursada !== undefined) {
            resumoGeral.obrigatorias.cursada += horas;
          }
          if (resumoGeral.obrigatorias.aprovadaTotal !== undefined) {
            resumoGeral.obrigatorias.aprovadaTotal += horas;
          }
        }
      } else {
        // O grupo pai recebe junto com a subárea. O simulador lê a linha
        // AGREGADORA das trilhas quando o curso tem uma (o conjunto 1160 da
        // 981, por exemplo) e a tela de Situação lê as linhas por trilha. O Set
        // soma uma vez só quando o agregador também é o pai.
        const caminho = linhagem(curso, conjunto);
        const agregador = contaNoBlocoOptativo(curso, conjunto) ? curso.agregadorTrilhas : null;
        const linhas = new Set(agregador ? [...caminho, agregador] : caminho);
        // Só avança o total optativo o que o requisito ainda pede. Ele é a
        // linha agregadora para trilha e o topo da linhagem para o resto.
        const requisito = agregador ?? caminho[caminho.length - 1];
        const validas = Math.min(horas, faltaNoConjunto(String(requisito)));
        linhas.forEach((c) => somarNoConjunto(String(c), horas));
        if (resumoGeral) {
          resumoGeral.optativas.aprovada += validas;
          resumoGeral.optativas.faltante = Math.max(0, resumoGeral.optativas.faltante - validas);
          if (resumoGeral.optativas.cursada !== undefined) {
            resumoGeral.optativas.cursada += horas;
          }
          if (resumoGeral.optativas.aprovadaTotal !== undefined) {
            resumoGeral.optativas.aprovadaTotal += horas;
          }
        }
      }
    }

    // Extensão embutida na disciplina: é carga que o aluno cumpre assistindo à
    // aula, e some da conta de projeto próprio assim que ela é dada por feita.
    if (chext > 0 && extensao) {
      extensao.chCursada += chext;
      extensao.chFaltante = Math.max(0, extensao.chFaltante - chext);
    }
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
    aprovadas,
    cursadas,
    resumoConjuntos: conjuntos,
    resumoGeral,
    eletivas,
    extensao,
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
