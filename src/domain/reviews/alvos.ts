import type { DadosCurso } from "../dadosCurso";
import { descricaoDoCurso } from "../cursos";
import type { DisciplinaCursada, Matriz } from "../tipos";
import { criarMapaIdentidade } from "../motor/identidade";
import { nomeDeEletiva } from "../eletivas";
import { podeSerAvaliada, type AlvoAvaliacao } from "./forms";
import { fonteGlobal, type ConsultaGlobal } from "./indiceGlobal";

/**
 * Onde olhar os outros cursos. A lista de cursos serve aos testes e à ingestão,
 * que têm tudo carregado. No site vale o índice global (TASK-103), por `fonteGlobal`.
 */
export type FonteGlobal = DadosCurso[] | ConsultaGlobal;

/**
 * Uma eletiva só entra na coleta quando existe uma oferta versionada que também
 * alimenta o roster de docentes. A tabela de eletivas do Histórico Escolar não
 * traz professor; aceitar apenas o nome digitado criaria uma resposta que a
 * ingestão deixaria pendente e que nunca apareceria no acervo público.
 */
function temDocenteVersionado(codigos: readonly string[], fonte: FonteGlobal): boolean {
  if (!Array.isArray(fonte)) return fonte.temDocente(codigos);
  const cursos = fonte;
  const procurados = new Set(codigos);
  for (const curso of cursos) {
    for (const oferta of Object.values(curso.ofertas)) {
      for (const disciplina of oferta.disciplinas) {
        if (!procurados.has(disciplina.codigo)) continue;
        if (disciplina.turmas.some((turma) =>
          !!turma.professores_raw?.trim() || !!turma.professores?.some((nome) => nome.trim()),
        )) return true;
      }
    }
  }
  return false;
}

/** Procura o nome público de um código em matrizes e ofertas versionadas. */
export function nomeDaDisciplinaParaAvaliacao(
  codigo: string,
  matrizDoAluno: Matriz,
  fonte: FonteGlobal,
): string | undefined {
  const naMatrizDoAluno = matrizDoAluno.disciplinas.find((d) => d.codigo === codigo)?.nome;
  if (naMatrizDoAluno) return naMatrizDoAluno;
  if (!Array.isArray(fonte)) return fonte.nome(codigo) ?? nomeDeEletiva(codigo) ?? undefined;
  const cursos = fonte;

  for (const curso of cursos) {
    const naMatriz = curso.matriz.disciplinas.find((d) => d.codigo === codigo)?.nome;
    if (naMatriz) return naMatriz;
  }
  for (const curso of cursos) {
    for (const oferta of Object.values(curso.ofertas)) {
      const naOferta = oferta.disciplinas.find((d) => d.codigo === codigo)?.nome;
      if (naOferta) return naOferta;
    }
  }
  return nomeDeEletiva(codigo) ?? undefined;
}

const semAcento = (palavra: string) => palavra.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Limpa o docente lido do histórico. O Portal imprime o nome da matéria e o do
 * docente no mesmo parágrafo, e o fim de um nome longo sai grudado na frente
 * ("Design Gráfico Fulana De Tal"). Na leitura por contorno o "l" também pode
 * sair como "I" no meio da palavra.
 */
function limparDocente(docente: string, nomeDaMateria: string): string {
  const palavras = docente.replace(/(?<=\p{Ll})I(?=\p{Ll})/gu, "l").split(" ");
  const materia = nomeDaMateria.split(/\s+/).map(semAcento);
  // Sobram pelo menos duas palavras, para nunca reduzir o docente a um nome solto.
  for (let n = Math.min(materia.length, palavras.length - 2); n > 0; n--) {
    if (materia.slice(-n).every((p, i) => p === semAcento(palavras[i]))) return palavras.slice(n).join(" ");
  }
  return palavras.join(" ");
}

/**
 * Converte uma linha do histórico no alvo usado pela coleta.
 *
 * A experiência é identificada pelo código efetivamente cursado; o código da
 * matriz continua ao lado para o acervo e o Planejamento resolverem equivalência.
 */
export function criarAlvoAvaliacao(
  cursada: DisciplinaCursada,
  matrizDoAluno: Matriz,
  cursos: FonteGlobal,
  codigosDeEstagio: readonly string[] = [],
): AlvoAvaliacao | null {
  const mapa = criarMapaIdentidade(matrizDoAluno);
  const codigoReal = cursada.codigoOriginal ?? cursada.codigo;
  const nome =
    nomeDaDisciplinaParaAvaliacao(codigoReal, matrizDoAluno, cursos) ??
    nomeDaDisciplinaParaAvaliacao(cursada.codigo, matrizDoAluno, cursos) ??
    cursada.nome?.trim();

  // Um código sozinho não identifica publicamente a experiência e fazia o
  // formulário aceitar exatamente os alvos quebrados que esta camada deveria
  // impedir. Eletivas observadas entram pela pool versionada; uma desconhecida
  // fica fora até ter nome confirmado por matriz, oferta, PDF ou curadoria.
  if (!nome || nome === codigoReal || nome === cursada.codigo) return null;

  if (
    cursada.origem === "eletiva" &&
    !temDocenteVersionado([codigoReal, cursada.codigo], cursos)
  ) return null;

  if (!podeSerAvaliada({ ...cursada, nome }, codigosDeEstagio)) return null;

  return {
    codigo: codigoReal,
    codigoCanonico: mapa.resolver(cursada.codigo),
    nome,
    semestre: `${cursada.ano}/${cursada.semestre}`,
    situacao: cursada.situacao as "aprovado" | "consignado",
    professoresHistorico: cursada.professores?.map((p) => limparDocente(p, nome)),
  };
}

/** O que o aluno pode avaliar a partir da ficha de uma matéria, ou nulo. Vale a conclusão mais recente. */
export function alvoDaFicha(
  cursadas: readonly DisciplinaCursada[] | null,
  codigo: string,
  curso: DadosCurso,
): AlvoAvaliacao | null {
  if (!cursadas) return null;
  const mapa = criarMapaIdentidade(curso.matriz);
  const canonico = mapa.resolver(codigo);
  const estagios = descricaoDoCurso(curso.matriz).estagios.map((e) => e.codigo);
  return (
    cursadas
      .filter((c) => !c.presumida && mapa.resolver(c.codigo) === canonico)
      .map((c) => criarAlvoAvaliacao(c, curso.matriz, fonteGlobal(), estagios))
      .filter((a): a is AlvoAvaliacao => a !== null)
      .sort((a, b) => b.semestre.localeCompare(a.semestre))[0] ?? null
  );
}
