import { describe, expect, it } from "vitest";
import matriz968Json from "../data/eng-eletronica/matriz-968.json";
import matriz973Json from "../data/eng-mecatronica/matriz-973.json";
import matriz978Json from "../data/eng-controle/matriz-978.json";
import matriz981Json from "../data/matriz-981.json";
import { descricaoDoCurso } from "../src/domain/cursos";
import { perfilComPresuncao } from "../src/domain/motor/presuncao";
import { montarPainel, progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import { SEMESTRE_CORRENTE } from "../src/domain/semestres";
import type { Matriz, PerfilAluno, ResumoConjunto } from "../src/domain/tipos";

/**
 * BUG-17: a matéria em curso soma no conjunto dela e nos grupos acima, e só
 * avança o total optativo pelo que o requisito ainda pede. Perfis fictícios.
 */

const m968 = matriz968Json as unknown as Matriz;
const m973 = matriz973Json as unknown as Matriz;
const m978 = matriz978Json as unknown as Matriz;
const m981 = matriz981Json as unknown as Matriz;

/** Linha do Resumo Optativas com a carga exigida da matriz. */
function linha(matriz: Matriz, conjunto: string, cursada = 0): ResumoConjunto {
  const { ch, nome } = matriz.conjuntos[conjunto];
  return {
    conjunto,
    nome,
    chObrigatoria: ch,
    chCursadaAprovada: cursada,
    chFaltante: Math.max(0, ch - cursada),
    chValidada: 0,
  };
}

function perfilCom(
  matriz: Matriz,
  codigos: string[],
  resumoConjuntos: ResumoConjunto[] = [],
  optativasAprovada = 0,
): PerfilAluno {
  const { optativas } = matriz.cargas;
  return {
    nome: "FULANO DE TAL",
    matricula: "0000000",
    curso: "Curso Fictício",
    matriz: matriz.matriz,
    periodo: 5,
    coefAbsoluto: 0.8,
    coefNormalizado: 0.75,
    ingresso: "2023/1",
    cursadas: [],
    aprovadas: new Set<string>(),
    matriculadas: codigos.map((codigo) => ({
      codigo,
      nome: matriz.disciplinas.find((d) => d.codigo === codigo)!.nome,
      turma: "S73",
      situacao: "Cursando",
      semestre: SEMESTRE_CORRENTE,
    })),
    obrigatoriasFaltantes: [],
    dependencias: [],
    resumoConjuntos,
    eletivas: null,
    extensao: null,
    resumoGeral: {
      obrigatorias: { total: matriz.cargas.obrigatorias, aprovada: 0, faltante: matriz.cargas.obrigatorias },
      optativas: {
        total: optativas,
        aprovada: optativasAprovada,
        faltante: optativas - optativasAprovada,
        cursada: optativasAprovada,
        aprovadaTotal: optativasAprovada,
      },
      eletivas: { total: matriz.cargas.eletiva, aprovada: 0, faltante: matriz.cargas.eletiva },
    },
    avisos: [],
  };
}

const horasDe = (matriz: Matriz, codigo: string) =>
  matriz.disciplinas.find((d) => d.codigo === codigo)!.horas.total;

const presumir = (perfil: PerfilAluno, matriz: Matriz) =>
  perfilComPresuncao(perfil, perfil.matriculadas.map((m) => m.codigo), matriz)!;

/** Horas que o painel mostra no grupo ou categoria de topo. */
function noPainel(perfil: PerfilAluno, matriz: Matriz, conjunto: string) {
  const painel = montarPainel(perfil, matriz);
  if (painel.humanidades?.conjunto === conjunto) return painel.humanidades.cumprido;
  return painel.opcoes?.grupos.find((g) => g.conjunto === conjunto)?.cumprido ?? 0;
}

const cursadaEm = (perfil: PerfilAluno, conjunto: string) =>
  perfil.resumoConjuntos.find((r) => r.conjunto === conjunto)?.chCursadaAprovada;

describe.each([
  { matriz: m978, codigo: "ELT76B", filho: "1146", pai: "1140" },
  { matriz: m968, codigo: "CAART02", filho: "1215", pai: "1174" },
  { matriz: m968, codigo: "ELP31TP", filho: "1188", pai: "1187" },
  { matriz: m973, codigo: "ELO91", filho: "1135", pai: "1122" },
])("matriz $matriz.matriz, subárea $filho do grupo $pai", ({ matriz, codigo, filho, pai }) => {
  const horas = horasDe(matriz, codigo);

  it.each([
    ["com a linha do pai no histórico", [linha(matriz, pai)]],
    ["sem linha nenhuma no histórico", []],
  ])("mostra as horas no pai e soma na filha, %s", (_, linhas) => {
    const presumido = presumir(perfilCom(matriz, [codigo], linhas), matriz);

    expect(noPainel(presumido, matriz, pai)).toBe(horas);
    expect(cursadaEm(presumido, filho)).toBe(horas);
    expect(cursadaEm(presumido, pai)).toBe(horas);
  });

  it("conta a carga uma vez no progresso global", () => {
    // Como o Portal, o Resumo traz a linha do agregador zerada quando o curso tem um.
    const { agregadorTrilhas } = descricaoDoCurso(matriz);
    const linhas = [linha(matriz, pai)];
    if (agregadorTrilhas) linhas.push(linha(matriz, String(agregadorTrilhas)));
    const perfil = perfilCom(matriz, [codigo], linhas);

    expect(progressoGlobalDoCurso(presumir(perfil, matriz), matriz).cumprido).toBe(
      progressoGlobalDoCurso(perfil, matriz).cumprido + horas,
    );
  });
});

describe("trilha cujo grupo pai é o agregador", () => {
  it("soma uma única vez na linha agregadora", () => {
    // 1230 sobe por 1228 e 1226 até o 1180, que também é o agregador da 968
    const presumido = presumir(perfilCom(m968, ["ELTF02"]), m968);
    const horas = horasDe(m968, "ELTF02");

    for (const conjunto of ["1230", "1228", "1226", "1180"]) {
      expect(cursadaEm(presumido, conjunto)).toBe(horas);
    }
  });
});

describe("requisito optativo que já está completo", () => {
  const horas = horasDe(m981, "ICSV30");

  /** 981 com o 2º estrato no ponto pedido e os outros dois blocos intocados. */
  const perfil981 = (noSegundoEstrato: number, aprovada: number) =>
    perfilCom(
      m981,
      ["ICSV30"],
      [
        linha(m981, "1159", noSegundoEstrato),
        linha(m981, "1160"),
        { ...linha(m981, "1161"), chObrigatoria: 0, chFaltante: 0 },
      ],
      aprovada,
    );

  it("não avança o progresso com o conjunto em 360 de 360h", () => {
    const perfil = perfil981(360, 360);
    const presumido = presumir(perfil, m981);

    expect(progressoGlobalDoCurso(perfil, m981).cumprido).toBe(360);
    expect(progressoGlobalDoCurso(presumido, m981).cumprido).toBe(360);
    expect(presumido.resumoGeral!.optativas.aprovada).toBe(360);
    expect(presumido.resumoGeral!.optativas.faltante).toBe(480);
    // o que foi cursado continua inteiro
    expect(presumido.resumoGeral!.optativas.cursada).toBe(360 + horas);
    expect(presumido.resumoGeral!.optativas.aprovadaTotal).toBe(360 + horas);
    expect(cursadaEm(presumido, "1159")).toBe(360 + horas);
  });

  it("avança de 300 para 360h quando ainda faltava", () => {
    const presumido = presumir(perfil981(300, 0), m981);

    expect(progressoGlobalDoCurso(presumido, m981).cumprido).toBe(360);
    expect(presumido.resumoGeral!.optativas.aprovada).toBe(horas);
  });

  it("credita só o que falta quando a matéria é maior que o saldo", () => {
    const presumido = presumir(perfil981(330, 330), m981);

    expect(presumido.resumoGeral!.optativas.aprovada).toBe(360);
    expect(presumido.resumoGeral!.optativas.faltante).toBe(480);
  });

  it("sem a linha no histórico, usa a carga da matriz para o saldo", () => {
    // 973: ELO91 e FCH7FA somam 75h, e o Ciclo de Humanidades pede 60h
    const presumido = presumir(perfilCom(m973, ["ELO91", "FCH7FA"]), m973);

    expect(presumido.resumoGeral!.optativas.aprovada).toBe(60);
    expect(presumido.resumoGeral!.optativas.aprovadaTotal).toBe(75);
  });
});
