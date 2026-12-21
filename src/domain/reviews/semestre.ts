// O que o aluno pode avaliar: o semestre de referência e os anteriores.
//
// Quem já tem a nota lançada na tabela de matriculadas ("Aprovado Por
// Nota/Frequência") ainda não aparece nas cursadas do histórico, então ganha uma
// cursada sintética aqui. Quem segue "Cursando" entra como pendente.
//
// Como na consignação do histórico, a experiência fica sob o código da turma
// cursada (ELEC20) e o progresso sob o da matriz (EEC21). Assim a matéria guarda
// o mesmo código quando o PDF seguinte a traz como cursada.
import type { DadosCurso } from "../dadosCurso";
import { descricaoDoCurso } from "../cursos";
import { criarMapaIdentidade, disciplinaCanonicaDaOferta } from "../motor/identidade";
import { matriculasAtivas } from "../motor/matriculas";
import { matriculadasPresumiveis, origemDaMatricula } from "../motor/presuncao";
import { chaveSemestre } from "../semestres";
import type { DisciplinaCursada, PerfilAluno } from "../tipos";
import { criarAlvoAvaliacao } from "./alvos";
import { fonteGlobal } from "./indiceGlobal";
import { docentesDaTurma } from "./professores";

export interface ItemAvaliacao {
  /** Código da turma cursada, o mesmo que a avaliação grava. */
  codigo: string;
  /** Código da matriz do aluno. Abre a ficha e casa com o acervo. */
  codigoCanonico: string;
  nome: string;
  /** "2026-2" */
  semestre: string;
  professores?: string[];
  estado: "avaliavel" | "pendente";
}

const ehAprovadaNaTabela = (situacao: string) => /Aprovado/i.test(situacao);

/** Semestre mais recente do perfil, no formato "2026-2". */
export function semestreDeReferencia(perfil: PerfilAluno): string | null {
  const datadas = (perfil.matriculadas ?? [])
    .map((m) => m.semestre)
    .filter((s): s is string => !!s)
    .sort();
  if (datadas.length > 0) return datadas[datadas.length - 1];

  let melhor: string | null = null;
  for (const c of perfil.cursadas) {
    if (c.presumida || !c.ano || !c.semestre) continue;
    const chave = `${c.ano}-${c.semestre}`;
    if (!melhor || chave > melhor) melhor = chave;
  }
  return melhor;
}

/**
 * Professores da turma do aluno na oferta do semestre, ou nada.
 *
 * Só olha a oferta publicada daquele semestre, sem projetar outra: na dúvida
 * o formulário pede o nome em vez de sugerir um professor errado. Antes de as
 * ofertas do curso chegarem, todas estão vazias e a resposta é nada.
 */
export function professoresDaMatricula(
  curso: DadosCurso,
  codigo: string,
  turma: string,
  semestre: string,
): string[] | undefined {
  const oferta = curso.ofertas[chaveSemestre(semestre)];
  if (!oferta || !turma) return undefined;
  for (const d of oferta.disciplinas) {
    for (const t of d.turmas) {
      const mesma =
        (d.codigo === codigo && t.codigo === turma) ||
        (t.codDisciplinaOriginal === codigo && t.codTurmaOriginal === turma);
      if (!mesma) continue;
      const docentes = docentesDaTurma(t);
      return docentes.length > 0 ? docentes : undefined;
    }
  }
  return undefined;
}

/** Cursadas do histórico mais as matriculadas já aprovadas. Nunca inclui presumidas. */
export function cursadasParaAvaliacao(perfil: PerfilAluno, curso: DadosCurso): DisciplinaCursada[] {
  const { matriz } = curso;
  const reais = perfil.cursadas.filter((c) => !c.presumida);
  const sinteticas: DisciplinaCursada[] = [];
  for (const m of matriculasAtivas(perfil)) {
    if (!ehAprovadaNaTabela(m.situacao) || !m.semestre) continue;
    const [ano, semestre] = m.semestre.split("-").map(Number);
    if (!ano || !semestre) continue;
    const dm = disciplinaCanonicaDaOferta(matriz, m.codigo, m.nome);
    const codigo = dm?.codigo ?? m.codigo;
    const jaTem = [...reais, ...sinteticas].some(
      (c) =>
        (c.codigo === m.codigo || c.codigo === codigo || c.codigoOriginal === m.codigo) &&
        c.ano === ano &&
        c.semestre === semestre,
    );
    if (jaTem) continue;
    const professores = professoresDaMatricula(curso, m.codigo, m.turma, m.semestre);
    sinteticas.push({
      codigo,
      ...(codigo !== m.codigo ? { codigoOriginal: m.codigo } : {}),
      nome: dm?.nome ?? m.nome,
      situacao: "aprovado",
      origem: origemDaMatricula(matriz, m.codigo, m.nome),
      media: null,
      frequencia: null,
      cht: null,
      ano,
      semestre,
      ...(professores ? { professores } : {}),
    });
  }
  return [...reais, ...sinteticas];
}

function avaliaveis(perfil: PerfilAluno, curso: DadosCurso): ItemAvaliacao[] {
  const estagios = descricaoDoCurso(curso.matriz).estagios.map((e) => e.codigo);
  const vistos = new Set<string>();
  const itens: ItemAvaliacao[] = [];
  for (const c of cursadasParaAvaliacao(perfil, curso)) {
    const alvo = criarAlvoAvaliacao(c, curso.matriz, fonteGlobal(), estagios);
    if (!alvo) continue;
    const semestre = alvo.semestre.replace("/", "-");
    const chave = `${alvo.codigo}@${semestre}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    itens.push({
      codigo: alvo.codigo,
      codigoCanonico: alvo.codigoCanonico,
      nome: alvo.nome,
      semestre,
      professores: alvo.professoresHistorico,
      estado: "avaliavel",
    });
  }
  return itens;
}

/** Avaliáveis do semestre e as matérias ainda em curso, como pendentes. */
export function itensDoSemestre(perfil: PerfilAluno, curso: DadosCurso, semestre: string): ItemAvaliacao[] {
  const itens = avaliaveis(perfil, curso).filter((i) => i.semestre === semestre);
  const codigos = new Set(itens.map((i) => i.codigo));
  const mapa = criarMapaIdentidade(curso.matriz);
  for (const m of matriculadasPresumiveis(perfil)) {
    if (m.semestre !== semestre || codigos.has(m.codigo)) continue;
    const dm = disciplinaCanonicaDaOferta(curso.matriz, m.codigo, m.nome);
    codigos.add(m.codigo);
    const professores = professoresDaMatricula(curso, m.codigo, m.turma, semestre);
    // Mesma convenção da aprovada: código da turma cursada, canônico da matriz.
    itens.push({
      codigo: m.codigo,
      codigoCanonico: dm?.codigo ?? mapa.resolver(m.codigo),
      nome: dm?.nome ?? m.nome,
      semestre,
      ...(professores ? { professores } : {}),
      estado: "pendente",
    });
  }
  return itens;
}

/** Avaliáveis dos demais semestres, do mais novo para o mais antigo. */
export function itensDeOutrosSemestres(
  perfil: PerfilAluno,
  curso: DadosCurso,
  semestre: string,
): { semestre: string; itens: ItemAvaliacao[] }[] {
  const grupos = new Map<string, ItemAvaliacao[]>();
  for (const item of avaliaveis(perfil, curso)) {
    if (item.semestre === semestre) continue;
    grupos.set(item.semestre, [...(grupos.get(item.semestre) ?? []), item]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([sem, itens]) => ({ semestre: sem, itens }));
}

/** Chave "CODIGO@AAAA/S" que `registrarEnviada` grava para o item. */
export const chaveEnviada = (i: ItemAvaliacao) => `${i.codigo}@${i.semestre.replace("-", "/")}`;

/**
 * O item já foi avaliado? Vale o envio feito neste navegador, gravado sob o
 * código da turma, ou uma avaliação do acervo assinada pelo aluno. O acervo
 * resolve cada código para o da matriz, então ali a comparação usa o canônico.
 */
export function itemJaAvaliado(
  item: ItemAvaliacao,
  enviadas: ReadonlySet<string>,
  doAcervo: ReadonlySet<string>,
): boolean {
  return enviadas.has(chaveEnviada(item)) || doAcervo.has(item.codigoCanonico) || doAcervo.has(item.codigo);
}
