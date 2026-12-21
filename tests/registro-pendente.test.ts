import { describe, expect, it } from "vitest";
import matriz981Json from "../data/matriz-981.json";
import matriz806Json from "../data/matriz-806.json";
import matriz844Json from "../data/eng-comp/matriz-844.json";
import matriz962Json from "../data/eng-comp/matriz-962.json";
import matriz968Json from "../data/eng-eletronica/matriz-968.json";
import matriz978Json from "../data/eng-controle/matriz-978.json";
import matriz823Json from "../data/eng-mecatronica/matriz-823.json";
import matriz973Json from "../data/eng-mecatronica/matriz-973.json";
import matriz976Json from "../data/design/matriz-976.json";
import { descricaoDoCurso } from "../src/domain/cursos";
import { matrizVazia } from "../src/domain/dadosCurso";
import {
  componentesDeRegistro,
  declaradoNoPerfil,
  estagiosDaMatriz,
  extensaoDeclaravel,
  MARCACOES_VAZIAS,
  normalizarMarcacoes,
  reconciliarMarcacoes,
  type MarcacoesRegistro,
} from "../src/domain/motor/componentesRegistro";
import { perfilComPresuncao, perfilComRegistros } from "../src/domain/motor/presuncao";
import { progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import { criarSavefile, lerSavefile } from "../src/domain/savefile";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";

/**
 * TASK-64: estágio, atividades complementares, ENADE e extensão concluídos e
 * ainda não registrados no histórico. O perfil é fictício, como em todos os
 * testes do motor.
 */

const m981 = matriz981Json as unknown as Matriz;
const m806 = matriz806Json as unknown as Matriz;
const m844 = matriz844Json as unknown as Matriz;
const m962 = matriz962Json as unknown as Matriz;
const m968 = matriz968Json as unknown as Matriz;
const m978 = matriz978Json as unknown as Matriz;
const TODAS = [
  m981,
  m806,
  m844,
  m962,
  m968,
  m978,
  matriz823Json as unknown as Matriz,
  matriz973Json as unknown as Matriz,
  matriz976Json as unknown as Matriz,
];

function perfilFicticio(matriz: Matriz, over: Partial<PerfilAluno> = {}): PerfilAluno {
  const ext = matriz.cargas.extensao;
  return {
    nome: "ALUNO FICTÍCIO",
    matricula: "0000000",
    curso: "curso fictício",
    matriz: matriz.matriz,
    periodo: 6,
    coefAbsoluto: null,
    coefNormalizado: null,
    ingresso: "2023/1",
    cursadas: [],
    aprovadas: new Set<string>(),
    matriculadas: [],
    obrigatoriasFaltantes: [],
    dependencias: [],
    resumoConjuntos: [],
    eletivas: null,
    extensao: ext > 0 ? { chTotal: ext, chCursada: 0, chFaltante: ext } : null,
    resumoGeral: {
      obrigatorias: {
        total: matriz.cargas.obrigatorias,
        aprovada: 0,
        faltante: matriz.cargas.obrigatorias,
        cursada: 0,
        aprovadaTotal: 0,
      },
      optativas: { total: matriz.cargas.optativas, aprovada: 0, faltante: matriz.cargas.optativas },
      eletivas: { total: matriz.cargas.eletiva, aprovada: 0, faltante: matriz.cargas.eletiva },
    },
    avisos: [],
    ...over,
  };
}

const codigos = (m: Matriz, tipo: string) =>
  componentesDeRegistro(m)
    .filter((c) => c.tipo === tipo)
    .map((c) => c.codigo);

describe("componentes lidos da matriz de cada curso", () => {
  it("BSI 981", () => {
    expect(codigos(m981, "estagio")).toEqual(["ICSX51", "ICSX52"]);
    expect(codigos(m981, "complementares")).toEqual(["ICSX50"]);
    expect(codigos(m981, "enade")).toEqual(["ENADEI", "ENADEC"]);
  });

  it("BSI 806, com nomes e modelos diferentes da 981", () => {
    expect(codigos(m806, "estagio")).toEqual(["CSX51", "CSX52"]);
    expect(codigos(m806, "complementares")).toEqual(["CSX50"]);
    expect(componentesDeRegistro(m806).filter((c) => c.tipo === "enade").map((c) => c.rotulo)).toEqual([
      "ENADE ingressante",
      "ENADE concluinte",
    ]);
  });

  it("Eng. Comp. 844 e 962, com um estágio só", () => {
    expect(codigos(m844, "estagio")).toEqual(["CSX54"]);
    expect(codigos(m844, "complementares")).toEqual(["CSX53"]);
    expect(codigos(m962, "estagio")).toEqual(["ICSXG2"]);
    expect(codigos(m962, "complementares")).toEqual(["ICSXG3"]);
  });

  it("engenharias do DAELT", () => {
    expect(codigos(m968, "estagio")).toEqual(["ELS02"]);
    expect(codigos(m968, "complementares")).toEqual(["ELS03"]);
    expect(codigos(m978, "estagio")).toEqual(["ELT78C"]);
    expect(codigos(m978, "complementares")).toEqual(["ELT78E"]);
    // as Oficinas de Integração, Pesquisa e Extensão são aula, não registro
    expect(componentesDeRegistro(m978).map((c) => c.codigo)).not.toContain("ELT74F");
  });

  it("o rótulo das atividades complementares não repete a palavra da fonte", () => {
    const ac = componentesDeRegistro(m981).find((c) => c.tipo === "complementares")!;
    expect(ac.nome).toBe("Atividades Complementares Complementares");
    expect(ac.rotulo).toBe("Atividades Complementares");
    expect(ac.horas).toBe(90);
  });

  it("concorda com os estágios declarados em cursos.ts em todas as matrizes", () => {
    for (const m of TODAS) {
      expect(
        estagiosDaMatriz(m).map((e) => ({ codigo: e.codigo, ch: e.horas })),
        `matriz ${m.matriz}`,
      ).toEqual(descricaoDoCurso(m).estagios.map((e) => ({ codigo: e.codigo, ch: e.ch })));
    }
  });

  it("toda matriz tem as duas provas do ENADE e uma atividade complementar", () => {
    for (const m of TODAS) {
      expect(codigos(m, "enade"), `matriz ${m.matriz}`).toHaveLength(2);
      expect(codigos(m, "complementares"), `matriz ${m.matriz}`).toHaveLength(1);
    }
  });
});

describe("perfil com a declaração do aluno", () => {
  it("sem marcação, devolve o próprio perfil", () => {
    const perfil = perfilFicticio(m981);
    expect(perfilComRegistros(perfil, MARCACOES_VAZIAS, m981)).toBe(perfil);
  });

  it("o Estágio 1 marcado conta como cumprido, com carga e selo, e o 2 segue pendente", () => {
    const perfil = perfilFicticio(m981, {
      obrigatoriasFaltantes: [
        { periodo: 4, codigo: "ICSX51", nome: "Estágio 1" },
        { periodo: 5, codigo: "ICSX52", nome: "Estágio 2" },
      ],
    });
    const derivado = perfilComRegistros(perfil, { componentes: ["ICSX51"], extensao: null }, m981)!;

    expect(derivado.aprovadas.has("ICSX51")).toBe(true);
    expect(derivado.aprovadas.has("ICSX52")).toBe(false);
    expect(derivado.resumoGeral!.obrigatorias.aprovada).toBe(200);
    expect(derivado.obrigatoriasFaltantes.map((f) => f.codigo)).toEqual(["ICSX52"]);
    expect(declaradoNoPerfil("ICSX51", derivado)).toBe(true);
    expect(declaradoNoPerfil("ICSX52", derivado)).toBe(false);
    // o perfil real não muda
    expect(perfil.aprovadas.has("ICSX51")).toBe(false);
    expect(perfil.resumoGeral!.obrigatorias.aprovada).toBe(0);
  });

  it("o ENADE tira a pendência sem somar hora", () => {
    const perfil = perfilFicticio(m844);
    const derivado = perfilComRegistros(perfil, { componentes: ["ENADEC"], extensao: null }, m844)!;
    expect(derivado.aprovadas.has("ENADEC")).toBe(true);
    expect(derivado.resumoGeral!.obrigatorias.aprovada).toBe(0);
  });

  it("componente que o histórico já registra não soma duas vezes", () => {
    const perfil = perfilFicticio(m981, { aprovadas: new Set(["ICSX50"]) });
    expect(perfilComRegistros(perfil, { componentes: ["ICSX50"], extensao: null }, m981)).toBe(perfil);
  });

  it("as horas de extensão somam ao registrado até o teto e ficam à vista", () => {
    const perfil = perfilFicticio(m981, {
      extensao: { chTotal: 330, chCursada: 300, chFaltante: 30 },
    });
    const derivado = perfilComRegistros(
      perfil,
      { componentes: [], extensao: { horas: 90, registradasAoDeclarar: 300 } },
      m981,
    )!;
    expect(derivado.extensao).toEqual({ chTotal: 330, chCursada: 330, chFaltante: 0, chDeclarada: 30 });
    expect(extensaoDeclaravel(perfil, m981)).toBe(30);
  });

  it("a extensão declarada move a régua global, como a presunção move a dela", () => {
    const perfil = perfilFicticio(m981);
    const antes = progressoGlobalDoCurso(perfil, m981).cumprido;
    const derivado = perfilComRegistros(
      perfil,
      { componentes: [], extensao: { horas: 120, registradasAoDeclarar: 0 } },
      m981,
    )!;
    expect(progressoGlobalDoCurso(derivado, m981).cumprido).toBeGreaterThan(antes);
  });

  it("curso sem extensão ignora horas declaradas", () => {
    const perfil = perfilFicticio(m844);
    expect(
      perfilComRegistros(perfil, { componentes: [], extensao: { horas: 50, registradasAoDeclarar: 0 } }, m844),
    ).toBe(perfil);
  });

  it("compõe com a aprovação presumida", () => {
    const perfil = perfilFicticio(m968);
    const presumido = perfilComPresuncao(perfil, [], m968);
    const derivado = perfilComRegistros(presumido, { componentes: ["ELS02", "ELS03"], extensao: null }, m968)!;
    expect(derivado.resumoGeral!.obrigatorias.aprovada).toBe(360 + 15);
  });
});

describe("fim natural da marcação", () => {
  const marcadas: MarcacoesRegistro = {
    componentes: ["ICSX51", "ICSX52", "ENADEI"],
    extensao: { horas: 100, registradasAoDeclarar: 60 },
  };

  it("histórico sem registro novo não muda nada", () => {
    const perfil = perfilFicticio(m981, { extensao: { chTotal: 330, chCursada: 60, chFaltante: 270 } });
    const r = reconciliarMarcacoes(marcadas, perfil, m981);
    expect(r.mudou).toBe(false);
    expect(r.marcacoes).toBe(marcadas);
    expect(r.avisos).toEqual([]);
  });

  it("tira o estágio que o Portal registrou e avisa uma vez", () => {
    const perfil = perfilFicticio(m981, {
      aprovadas: new Set(["ICSX51"]),
      extensao: { chTotal: 330, chCursada: 60, chFaltante: 270 },
    });
    const r = reconciliarMarcacoes(marcadas, perfil, m981);
    expect(r.marcacoes.componentes).toEqual(["ICSX52", "ENADEI"]);
    expect(r.avisos).toEqual(["O Portal registrou o seu Estágio 1."]);
    // aplicar de novo não repete o aviso
    expect(reconciliarMarcacoes(r.marcacoes, perfil, m981).avisos).toEqual([]);
  });

  it("extensão lançada em parte mantém a diferença declarada", () => {
    const perfil = perfilFicticio(m981, { extensao: { chTotal: 330, chCursada: 100, chFaltante: 230 } });
    const r = reconciliarMarcacoes(marcadas, perfil, m981);
    expect(r.marcacoes.extensao).toEqual({ horas: 60, registradasAoDeclarar: 100 });
    expect(r.avisos).toEqual(["O Portal registrou mais 40h de extensão. Seguem declaradas por você 60h."]);
  });

  it("extensão lançada por inteiro tira a declaração", () => {
    const perfil = perfilFicticio(m981, { extensao: { chTotal: 330, chCursada: 160, chFaltante: 170 } });
    const r = reconciliarMarcacoes(marcadas, perfil, m981);
    expect(r.marcacoes.extensao).toBeNull();
    expect(r.avisos).toContain("O Portal registrou as suas horas de extensão.");
  });

  it("guarda marcação de outra matriz, porque o aluno pode só ter trocado de curso", () => {
    const perfil = perfilFicticio(m844);
    const r = reconciliarMarcacoes({ componentes: ["ICSX51"], extensao: null }, perfil, m844);
    expect(r.mudou).toBe(false);
  });

  it("não apaga nada enquanto a matriz do curso ainda está chegando (TASK-102)", () => {
    // Até o chunk da matriz baixar, o App recebe a matriz vazia de dadosCurso.ts.
    const perfil = perfilFicticio(m981, {
      aprovadas: new Set(["ICSX51"]),
      extensao: { chTotal: 330, chCursada: 300, chFaltante: 30 },
    });
    const r = reconciliarMarcacoes(marcadas, perfil, matrizVazia(981));
    expect(r.mudou).toBe(false);
    expect(r.avisos).toEqual([]);
  });
});

describe("marcações no savefile", () => {
  it("normaliza o que vem de fora e descarta lixo", () => {
    expect(normalizarMarcacoes(null)).toEqual(MARCACOES_VAZIAS);
    expect(normalizarMarcacoes({ componentes: ["ICSX51", 3, "ICSX51"], extensao: { horas: "40" } })).toEqual({
      componentes: ["ICSX51"],
      extensao: { horas: 40, registradasAoDeclarar: 0 },
    });
    expect(normalizarMarcacoes({ componentes: [], extensao: { horas: 0 } }).extensao).toBeNull();
  });

  it("viaja em campo opcional, sem mudar a versão", () => {
    const base = {
      perfil: null,
      preferencias: {},
      cestasPorSemestre: {},
      exclusoesPorSemestre: {},
      gradeAtiva: "A",
      gradeParaSimulador: null,
      ritmoSimulador: 5,
      exclusoesSimulador: null,
    };
    const com = lerSavefile(
      JSON.stringify(
        criarSavefile({ ...base, marcacoesRegistro: { componentes: ["ICSX51"], extensao: null } }),
      ),
    );
    expect(normalizarMarcacoes(com.dados.marcacoesRegistro)).toEqual({ componentes: ["ICSX51"], extensao: null });

    const sem = lerSavefile(JSON.stringify(criarSavefile(base)));
    expect(sem.dados.marcacoesRegistro).toBeUndefined();
    expect(normalizarMarcacoes(sem.dados.marcacoesRegistro)).toEqual(MARCACOES_VAZIAS);
  });
});
