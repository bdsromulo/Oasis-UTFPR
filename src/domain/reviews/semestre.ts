// O que o aluno pode avaliar: o semestre de referência e os anteriores.
//
// Quem já tem a nota lançada na tabela de matriculadas ("Aprovado Por
// Nota/Frequência") ainda não aparece nas cursadas do histórico, então ganha uma
// cursada sintética aqui. Quem segue "Cursando" entra como pendente.
import { CURSOS, type DadosCurso } from "../dadosCurso";
import { descricaoDoCurso } from "../cursos";
import { disciplinaCanonicaDaOferta } from "../motor/identidade";
import { matriculasAtivas } from "../motor/matriculas";
import { matriculadasPresumiveis, origemDaMatricula } from "../motor/presuncao";
import type { DisciplinaCursada, Matriz, PerfilAluno } from "../tipos";
import { criarAlvoAvaliacao } from "./alvos";

export interface ItemAvaliacao {
  codigo: string;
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

/** Cursadas do histórico mais as matriculadas já aprovadas. Nunca inclui presumidas. */
export function cursadasParaAvaliacao(perfil: PerfilAluno, matriz: Matriz): DisciplinaCursada[] {
  const reais = perfil.cursadas.filter((c) => !c.presumida);
  const sinteticas: DisciplinaCursada[] = [];
  for (const m of matriculasAtivas(perfil)) {
    if (!ehAprovadaNaTabela(m.situacao) || !m.semestre) continue;
    const [ano, semestre] = m.semestre.split("-").map(Number);
    if (!ano || !semestre) continue;
    const jaTem = [...reais, ...sinteticas].some(
      (c) => c.codigo === m.codigo && c.ano === ano && c.semestre === semestre,
    );
    if (jaTem) continue;
    const dm = disciplinaCanonicaDaOferta(matriz, m.codigo, m.nome);
    sinteticas.push({
      codigo: dm?.codigo ?? m.codigo,
      nome: dm?.nome ?? m.nome,
      situacao: "aprovado",
      origem: origemDaMatricula(matriz, m.codigo, m.nome),
      media: null,
      frequencia: null,
      cht: null,
      ano,
      semestre,
    });
  }
  return [...reais, ...sinteticas];
}

function avaliaveis(perfil: PerfilAluno, curso: DadosCurso): ItemAvaliacao[] {
  const estagios = descricaoDoCurso(curso.matriz).estagios.map((e) => e.codigo);
  const vistos = new Set<string>();
  const itens: ItemAvaliacao[] = [];
  for (const c of cursadasParaAvaliacao(perfil, curso.matriz)) {
    const alvo = criarAlvoAvaliacao(c, curso.matriz, CURSOS, estagios);
    if (!alvo) continue;
    const semestre = alvo.semestre.replace("/", "-");
    const chave = `${alvo.codigo}@${semestre}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    itens.push({
      codigo: alvo.codigo,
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
  for (const m of matriculadasPresumiveis(perfil)) {
    if (m.semestre !== semestre || codigos.has(m.codigo)) continue;
    const dm = disciplinaCanonicaDaOferta(curso.matriz, m.codigo, m.nome);
    codigos.add(m.codigo);
    itens.push({ codigo: m.codigo, nome: dm?.nome ?? m.nome, semestre, estado: "pendente" });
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
