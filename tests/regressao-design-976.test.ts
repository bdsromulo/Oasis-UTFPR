import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { noAcervo } from "./material";
import matriz976Json from "../data/design/matriz-976.json";
import oferta20262Json from "../data/design/turmas/2026-2.json";
import oferta20261Json from "../data/design/turmas/2026-1.json";
import {
  DESIGN_976,
  chextCreditavel,
  contaNoBlocoOptativo,
  descricaoDoCurso,
  ehGrupoOpcao,
  ehTrilha,
  trilhasDaMatriz,
} from "../src/domain/cursos";
import { DESIGN, dadosDoCursoPorMatriz, semestresReaisDoCurso } from "../src/domain/dadosCurso";
import { extrairLinhas } from "../src/domain/historico/extrair-linhas";
import { parseHistorico } from "../src/domain/historico/parser";
import { montarPainel, progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import { perfilComPresuncao } from "../src/domain/motor/presuncao";
import { simularFormatura } from "../src/domain/motor/simuladorFormatura";
import { reviewsHabilitadasPara } from "../src/domain/reviews/config";
import type { Matriz, OfertaSemestre, PerfilAluno, ResumoConjunto } from "../src/domain/tipos";

/**
 * Rede de proteção do Bacharelado em Design, matriz 976.
 *
 * Três pontos fora da curva em relação aos cursos anteriores. A Consulta saiu em
 * A4 retrato, com nomes que começam acima do código e terminam abaixo do
 * "Turmas" (ver `tools/validate_matriz_976.py`, A1). As 420h optativas são duas
 * exigências separadas, 120h gerais e 300h de projeto. E a extensão vem de
 * atividades, não de disciplina.
 */
const matriz = matriz976Json as unknown as Matriz;
const ofertas = [oferta20262Json, oferta20261Json] as unknown as OfertaSemestre[];

function resumo(conjunto: string, nome: string, exigido: number, cursado: number, validado: number): ResumoConjunto {
  return {
    conjunto,
    nome,
    chObrigatoria: exigido,
    chCursadaAprovada: cursado,
    chFaltante: Math.max(0, exigido - validado),
    chValidada: validado,
  };
}

/** Aluno fictício no meio do curso, com excedente nas gerais e projeto em aberto. */
function perfil976(): PerfilAluno {
  return {
    nome: "ALUNO FICTÍCIO",
    matricula: "0000000",
    curso: "213 - Design",
    matriz: 976,
    periodo: 6,
    coefAbsoluto: 0.8,
    coefNormalizado: 0.7,
    ingresso: "1/2024",
    cursadas: [],
    aprovadas: new Set<string>(),
    matriculadas: [],
    obrigatoriasFaltantes: [],
    dependencias: [],
    resumoConjuntos: [
      resumo("1128", "Optativas Gerais", 120, 165, 120),
      resumo("1129", "Optativas Específicas Projeto De Design", 300, 60, 0),
    ],
    eletivas: null,
    extensao: { chTotal: 300, chCursada: 100, chFaltante: 200 },
    resumoGeral: {
      obrigatorias: { total: 2160, cursada: 1500, aprovada: 1440, faltante: 720, aprovadaTotal: 1440 },
      optativas: { total: 420, cursada: 225, aprovada: 120, faltante: 300, aprovadaTotal: 225 },
      eletivas: { total: 0, aprovada: 0, faltante: 0 },
    },
    avisos: [],
  };
}

describe("matriz 976 — integridade da fonte", () => {
  it("preserva os totais declarados no rodapé", () => {
    expect(matriz.matriz).toBe(976);
    expect(matriz.campus).toBe("Curitiba");
    expect(matriz.disciplinas).toHaveLength(174);
    expect(matriz.cargas).toMatchObject({
      obrigatorias: 2160,
      optativas: 420,
      extensao: 300,
      eletiva: 0,
      ch_total_ppc: 2880,
    });
    expect(
      matriz.disciplinas.filter((d) => d.conjunto === null).reduce((t, d) => t + d.horas.total, 0),
    ).toBe(2160);
  });

  it("declara os dois conjuntos de topo com as cargas da legenda", () => {
    expect(Object.keys(matriz.conjuntos)).toEqual(["1128", "1129"]);
    expect(matriz.conjuntos["1128"]).toMatchObject({ ch: 120, pai: null });
    expect(matriz.conjuntos["1129"]).toMatchObject({ ch: 300, pai: null });
    const porConjunto = (c: number) => matriz.disciplinas.filter((d) => d.conjunto === c).length;
    expect(porConjunto(1128)).toBe(73);
    expect(porConjunto(1129)).toBe(65);
  });

  it("não deixa código, conjunto ou pré-requisito órfão", () => {
    const codigos = new Set(matriz.disciplinas.map((d) => d.codigo));
    expect(codigos.size).toBe(matriz.disciplinas.length);
    for (const d of matriz.disciplinas) {
      if (d.conjunto !== null) expect(matriz.conjuntos[String(d.conjunto)]).toBeDefined();
      for (const requisito of d.prerequisitos) expect(codigos.has(requisito), `${d.codigo} → ${requisito}`).toBe(true);
      if (!d.codigo.startsWith("ENADE")) expect(d.horas.total, d.codigo).toBeGreaterThan(0);
    }
  });

  it("lê os nomes sem sobra de cabeçalho nem da célula vizinha", () => {
    // Na extração ingênua, "Ergonomia" virava "Modelos Digitais Ergonomia" e o
    // fim de DIN7HT ia para DIN7HU. Os nomes abaixo cobrem os dois sentidos.
    const nome = (codigo: string) => matriz.disciplinas.find((d) => d.codigo === codigo)?.nome;
    expect(nome("DIN72A")).toBe("Desenho De Fabricação E Modelos Digitais");
    expect(nome("DIN72B")).toBe("Ergonomia");
    expect(nome("DIN7HT")).toBe("Produção De Imagens De Estudos De Gênero");
    expect(nome("DIN7HU")).toBe("Projetos Para Pessoas: Laboratório De Design E Inovação Social");
    expect(nome("DIN75D")).toBe("Design E Cultura");
    for (const d of matriz.disciplinas) {
      expect(d.nome, d.codigo).not.toMatch(/Turmas|Código|Disciplina|Formação/);
    }
  });

  it("preserva estágio, atividades complementares e os dois TCC", () => {
    const d = (codigo: string) => matriz.disciplinas.find((x) => x.codigo === codigo)!;
    expect(d("DIN70A")).toMatchObject({ modelo: "Estágio", periodo: 5 });
    expect(d("DIN70A").horas.total).toBe(360);
    expect(d("DIN70B")).toMatchObject({ modelo: "Atividades Complementares" });
    expect(d("DIN70B").horas.total).toBe(120);
    expect(d("DIN77A").periodo).toBe(7);
    expect(d("DIN78A")).toMatchObject({ modelo: "Trabalho De Conclusão", periodo: 8 });
    expect(DESIGN_976.estagios).toEqual([{ codigo: "DIN70A", rotulo: "Estágio Obrigatório", ch: 360 }]);
  });
});

describe("descrição e motores da matriz 976", () => {
  it("liga a matriz às duas ofertas próprias, sem avaliações por enquanto", () => {
    expect(dadosDoCursoPorMatriz(976)?.id).toBe("design-976");
    expect(descricaoDoCurso(976)).toBe(DESIGN_976);
    expect(semestresReaisDoCurso(DESIGN)).toEqual(["2026-2", "2026-1"]);
    expect(ofertas.map((o) => o.semestre)).toEqual(["2026-2", "2026-1"]);
    expect(reviewsHabilitadasPara(976)).toBe(false);
  });

  it("modela gerais e projeto como duas exigências, não como trilhas", () => {
    expect(trilhasDaMatriz(matriz)).toEqual([]);
    for (const conjunto of [1128, 1129]) {
      expect(ehTrilha(DESIGN_976, conjunto)).toBe(false);
      expect(ehGrupoOpcao(DESIGN_976, conjunto)).toBe(true);
      expect(contaNoBlocoOptativo(DESIGN_976, conjunto)).toBe(false);
    }
  });

  it("não credita extensão em disciplina nenhuma", () => {
    // As 360h de CHEXT impressas em quatro optativas não cumprem exigência. O
    // Quadro Resumo põe as 300h nos componentes extensionistas.
    const comChext = matriz.disciplinas.filter((d) => d.horas.chext > 0).map((d) => d.codigo).sort();
    expect(comChext).toEqual(["DIN7HU", "FCH7XA", "SMCHAL", "SMPROJ"]);
    for (const d of matriz.disciplinas) expect(chextCreditavel(matriz, d), d.codigo).toBe(0);
  });

  it("monta o painel limitando cada conjunto à própria carga", () => {
    const painel = montarPainel(perfil976(), matriz);
    expect(painel.inconsistencias).toEqual([]);
    expect(painel.trilhas).toEqual([]);
    expect(painel.blocoOptativo).toBeNull();
    expect(painel.opcoes).toMatchObject({ exigido: 420, cumprido: 180, gruposCumpridos: 1 });
    expect(painel.extensao).toEqual({ exigido: 300, cumprido: 100 });
  });

  it("projeta a formatura cobrindo o que falta em projeto", () => {
    const sim = simularFormatura(perfil976(), matriz, ofertas, {
      ritmo: 6,
      semestreInicial: "2027-1",
      horizonte: 20,
    });
    const por = (id: string) => sim.requisitos.find((r) => r.id === id);
    // o estágio de 360h saiu das horas e virou pendência (TASK-22)
    expect(por("obrigatorias")).toMatchObject({ exigido: 2160 - 360 });
    expect(por("opcoes")).toMatchObject({ exigido: 420 });
    expect(por("trilhas")).toBeUndefined();
    expect(por("eletivas")).toBeUndefined();
    expect(por("extensao")).toBeUndefined();
    expect(sim.pendencias.find((p) => p.tipo === "extensao")).toMatchObject({ exigido: 300, cumprido: 100 });
    expect(sim.pendencias.find((p) => p.tipo === "estagio")).toMatchObject({ codigo: "DIN70A", exigido: 360 });
    // as 240h que faltam em 1129 entram no plano, mesmo com sobra nas gerais
    const deProjeto = sim.semestres
      .flatMap((s) => s.disciplinas)
      .filter((d) => matriz.disciplinas.find((m) => m.codigo === d.codigo)?.conjunto === 1129 || d.codigo.includes("1129"));
    expect(deProjeto.reduce((t, d) => t + d.horas, 0)).toBeGreaterThanOrEqual(240);
  });
});

describe("progresso global de Design", () => {
  it("conta o projeto em andamento e a extensão feita em atividades", () => {
    // 1440 obrigatórias + 180 optativas (120 gerais + 60 de projeto, que o Portal
    // ainda não validou) + 100h de extensão, parcela que o PPC soma por fora
    const p = progressoGlobalDoCurso(perfil976(), matriz);
    expect(p).toMatchObject({ cumprido: 1720, total: 2880 });
  });

  it("com as matérias em curso marcadas, só sobra o que de fato falta", () => {
    // Caso do primeiro teste no beta: TCC 2 e dois projetos em curso, AC pendente
    const perfil: PerfilAluno = {
      ...perfil976(),
      resumoConjuntos: [
        resumo("1128", "Optativas Gerais", 120, 405, 120),
        resumo("1129", "Optativas Específicas Projeto De Design", 300, 180, 0),
      ],
      extensao: { chTotal: 300, chCursada: 362, chFaltante: 0 },
      resumoGeral: {
        obrigatorias: { total: 2160, cursada: 2040, aprovada: 1980, faltante: 180, aprovadaTotal: 1980 },
        optativas: { total: 420, cursada: 705, aprovada: 120, faltante: 300, aprovadaTotal: 585 },
        eletivas: { total: 0, aprovada: 0, faltante: 0 },
      },
      obrigatoriasFaltantes: [
        { periodo: 2, codigo: "DIN70B", nome: "Atividades Integradoras Complementartes" },
        { periodo: 8, codigo: "DIN78A", nome: "Tcc 2" },
      ],
      matriculadas: ["DIN78A", "DIN7BL", "DIN7BR"].map((codigo) => ({
        codigo,
        nome: "",
        turma: "S01",
        situacao: "Cursando",
        semestre: "2026-2",
      })),
    } as PerfilAluno;
    // sem marcar: faltam AC (120h), TCC 2 (60h) e 120h de projeto
    expect(progressoGlobalDoCurso(perfil, matriz).cumprido).toBe(2880 - 300);

    const marcado = perfilComPresuncao(perfil, ["DIN78A", "DIN7BL", "DIN7BR"], matriz)!;
    expect(progressoGlobalDoCurso(marcado, matriz).cumprido).toBe(2880 - 120);
    expect(marcado.obrigatoriasFaltantes.map((f) => f.codigo)).toEqual(["DIN70B"]);
  });
});

describe("ofertas de Design", () => {
  it("preserva as contagens auditadas das duas ofertas", () => {
    const contagens = ofertas.map((oferta) => ({
      semestre: oferta.semestre,
      disciplinas: oferta.disciplinas.length,
      turmas: oferta.disciplinas.reduce((t, d) => t + d.turmas.length, 0),
      horarios: oferta.disciplinas.reduce((t, d) => t + d.turmas.reduce((s, x) => s + x.horarios.length, 0), 0),
    }));
    expect(contagens).toEqual([
      { semestre: "2026-2", disciplinas: 69, turmas: 129, horarios: 446 },
      { semestre: "2026-1", disciplinas: 77, turmas: 151, horarios: 501 },
    ]);
  });

  it("lê o tipo de reserva de toda turma da oferta oficial", () => {
    // com o gabarito largo comum, 128 das 129 turmas saíam sem reserva
    const reservas = new Set(oferta20262Json.disciplinas.flatMap((d) => d.turmas.map((t) => t.reserva)));
    expect([...reservas].sort()).toEqual(["Aberta", "Fechada", "Sem Reserva"]);
  });
});

/**
 * Auditoria opt-in com histórico real. O PDF fica fora do repositório, e este
 * bloco não fixa nenhum número do aluno: compara os motores com o Quadro Resumo
 * que o próprio parser lê do documento.
 */
const PASTA_REFERENCIA =
  process.env.OASIS_MATERIAL_DESIGN_976 ?? noAcervo("Material Referência Design Nova 976") ?? "materiais-referencia/Design-976";
const HISTORICOS = existsSync(PASTA_REFERENCIA)
  ? readdirSync(PASTA_REFERENCIA)
      .filter((nome) => /^Histórico do Aluno.*\.pdf$/i.test(nome))
      .map((nome) => join(PASTA_REFERENCIA, nome))
  : [];

describe.skipIf(HISTORICOS.length === 0)("histórico real da matriz 976", () => {
  it("reproduz o Quadro Resumo do Portal no painel", async () => {
    const perfis: PerfilAluno[] = [];
    for (const caminho of HISTORICOS) {
      const arquivo = readFileSync(caminho);
      const linhas = await extrairLinhas(
        arquivo.buffer.slice(arquivo.byteOffset, arquivo.byteOffset + arquivo.byteLength) as ArrayBuffer,
      );
      const perfil = parseHistorico(linhas.map((linha) => linha.texto));
      if (perfil.matriz === 976 && perfil.cursadas.length > 0) perfis.push(perfil);
    }
    expect(perfis.length).toBeGreaterThan(0);
    for (const perfil of perfis) {
      expect(perfil.avisos).toEqual([]);
      expect(perfil.resumoGeral?.obrigatorias.total).toBe(2160);
      expect(perfil.resumoGeral?.optativas.total).toBe(420);
      expect(perfil.extensao?.chTotal).toBe(300);
      expect(perfil.resumoConjuntos.map((r) => r.conjunto).sort()).toEqual(["1128", "1129"]);

      const painel = montarPainel(perfil, matriz);
      expect(painel.inconsistencias).toEqual([]);
      expect(painel.obrigatorias).toEqual(perfil.resumoGeral?.obrigatorias);
      expect(painel.extensao).toEqual({ exigido: 300, cumprido: perfil.extensao!.chCursada });
      for (const grupo of painel.opcoes!.grupos) {
        const linha = perfil.resumoConjuntos.find((r) => r.conjunto === grupo.conjunto)!;
        expect(grupo.exigido, grupo.conjunto).toBe(linha.chObrigatoria);
        expect(grupo.cumprido, grupo.conjunto).toBe(Math.min(linha.chCursadaAprovada, linha.chObrigatoria));
        expect(grupo.validado, grupo.conjunto).toBe(linha.chFaltante === 0);
      }
    }
  });
});
