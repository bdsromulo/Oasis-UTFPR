import { describe, expect, it } from "vitest";
import { criarSavefile, desserializarPerfil } from "../src/domain/savefile";
import type { SavefileOasis } from "../src/domain/savefile";
import { criarMapaIdentidade } from "../src/domain/motor/identidade";
import {
  FREQUENCIA_MINIMA,
  MEDIA_MINIMA_LIBERACAO,
  liberadoPorDesempenho,
} from "../src/domain/motor/prerequisitos";
import { NOME_SUBSTITUTO, conferirLimpeza, limparSavefile } from "../src/domain/feedback/savefileLimpo";
import type { DisciplinaCursada, Matriz, PerfilAluno } from "../src/domain/tipos";

const NOME = "Estudante Fictício";
const RA = "1234567";

function disciplina(codigo: string, nome: string, prerequisitos: string[] = []) {
  return {
    codigo,
    nome,
    periodo: 1,
    conjunto: null,
    modelo: "Padrão",
    aulas_semanais: { teoricas: 2, praticas: 2, total: 4, aps: 0, apcc: 0 },
    horas: { ad: 60, chext: 0, chead: 0, total: 60 },
    prerequisitos,
    equivalentes: [],
  };
}

const matriz = {
  matriz: 981,
  curso: "Sistemas de Informação",
  campus: "Curitiba",
  cargas: {
    obrigatorias: 240, optativas: 0, extensao: 0, eletiva: 0, soma: 240, soma_sem_ext: 240,
    chext_disc_obrigatorias: 0, chext_disc_optativas: 0, ch_total_ppc: 240,
  },
  conjuntos: {},
  eletiva: { ch: 0, periodo_inicial: 1, periodo_final: 8, prereq_periodo: 1 },
  disciplinas: [
    disciplina("ICSE40", "Engenharia de Software 2"),
    disciplina("IF61C", "Fundamentos de Programação 1"),
    disciplina("IF62C", "Fundamentos de Programação 2"),
    disciplina("IF63C", "Estrutura de Dados 1"),
  ],
} as unknown as Matriz;
const mapa = criarMapaIdentidade(matriz);

function cursada(over: Partial<DisciplinaCursada>): DisciplinaCursada {
  return {
    codigo: "ICSE40",
    nome: "Engenharia de Software 2",
    situacao: "aprovado",
    origem: "obrigatoria",
    media: null,
    frequencia: null,
    cht: 60,
    ano: 2025,
    semestre: 1,
    ...over,
  };
}

function perfilFicticio(): PerfilAluno {
  const cursadas = [
    cursada({ codigo: "ICSE40", media: 8.2, frequencia: 95 }),
    cursada({ codigo: "IF61C", situacao: "reprovado", media: 4.6, frequencia: 90 }),
    cursada({ codigo: "IF62C", situacao: "reprovado", media: 3.1, frequencia: 88 }),
    cursada({ codigo: "IF63C", situacao: "reprovado", media: 6.0, frequencia: 60 }),
  ];
  return {
    nome: NOME,
    matricula: RA,
    curso: "Sistemas de Informação",
    matriz: 981,
    periodo: 3,
    coefAbsoluto: 7.5,
    coefNormalizado: 0.75,
    ingresso: "2024/1",
    cursadas,
    aprovadas: new Set(["ICSE40"]),
    matriculadas: [],
    obrigatoriasFaltantes: [],
    dependencias: [],
    resumoConjuntos: [],
    eletivas: null,
    extensao: null,
    resumoGeral: null,
    avisos: ["linha estranha: ICSE40 8,2 90%"],
  };
}

function savefile(perfil: PerfilAluno | null): SavefileOasis {
  return criarSavefile({
    perfil,
    preferencias: { curso: "bsi-981", matriz: "981", semestreAtivo: "2026-2" },
    cestasPorSemestre: {},
    exclusoesPorSemestre: {},
    gradeAtiva: "A",
    gradeParaSimulador: null,
    ritmoSimulador: 5,
    exclusoesSimulador: { disciplinas: [], professores: [] },
  });
}

describe("cópia limpa do savefile", () => {
  it("não deixa nome, RA, notas nem frequência no JSON", () => {
    const limpo = limparSavefile(savefile(perfilFicticio()));
    // A hora da exportação fica de fora, porque "33.154Z" contém "3.1" e o teste falhava ao acaso.
    expect(limpo.exportadoEm).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/);
    const json = JSON.stringify({ ...limpo, exportadoEm: "" });
    for (const proibido of ["Estudante", RA, "8,2", "8.2", "4.6", "3.1", "90%", "0.75"]) {
      expect(json).not.toContain(proibido);
    }
    expect(limpo.dados.perfil?.nome).toBe(NOME_SUBSTITUTO);
    expect(limpo.dados.perfil?.matricula).toBeNull();
    expect(limpo.dados.perfil?.coefAbsoluto).toBeNull();
    expect(limpo.dados.perfil?.coefNormalizado).toBeNull();
  });

  it("guarda só os limiares nas reprovadas e anula as demais", () => {
    const cursadas = limparSavefile(savefile(perfilFicticio())).dados.perfil!.cursadas;
    const por = Object.fromEntries(cursadas.map((c) => [c.codigo, c]));
    expect(por.ICSE40.media).toBeNull();
    expect(por.ICSE40.frequencia).toBeNull();
    expect(por.IF61C.media).toBe(MEDIA_MINIMA_LIBERACAO);
    expect(por.IF61C.frequencia).toBe(FREQUENCIA_MINIMA);
    expect(por.IF62C.media).toBe(0);
    expect(por.IF62C.frequencia).toBe(FREQUENCIA_MINIMA);
    expect(por.IF63C.media).toBe(MEDIA_MINIMA_LIBERACAO);
    expect(por.IF63C.frequencia).toBe(0);
  });

  it("troca decimais e percentuais dos avisos por #", () => {
    const limpo = limparSavefile(savefile(perfilFicticio()));
    expect(limpo.dados.perfil?.avisos).toEqual(["linha estranha: ICSE40 # #"]);
  });

  it("mascara percentual com decimal e números cortados no fim do aviso", () => {
    const base = perfilFicticio();
    base.avisos = ["freq 81,3%", "100,0%", "linha ... 3 45 0 7,", "... 9,0 100", "disciplina ICSE40"];
    const avisos = limparSavefile(savefile(base)).dados.perfil!.avisos;
    expect(avisos).toEqual(["freq #", "#", "linha ... 3 45 0 #", "... # #", "disciplina ICSE40"]);
    expect(conferirLimpeza({ nome: NOME, matricula: RA }, limparSavefile(savefile(base)))).toEqual([]);
  });

  it("mantém o resultado de liberadoPorDesempenho para toda cursada", () => {
    const original = perfilFicticio();
    const limpo = desserializarPerfil(limparSavefile(savefile(original)).dados.perfil);
    for (const c of original.cursadas) {
      expect(liberadoPorDesempenho(c.codigo, limpo, mapa)).toBe(liberadoPorDesempenho(c.codigo, original, mapa));
    }
  });

  it("não altera o savefile recebido", () => {
    const entrada = savefile(perfilFicticio());
    const antes = JSON.stringify(entrada);
    limparSavefile(entrada);
    expect(JSON.stringify(entrada)).toBe(antes);
  });

  it("mantém o que não é dado pessoal", () => {
    const entrada = savefile(perfilFicticio());
    const limpo = limparSavefile(entrada);
    expect(limpo.dados.perfil?.curso).toBe("Sistemas de Informação");
    expect(limpo.dados.perfil?.cursadas.map((c) => [c.codigo, c.situacao, c.ano, c.semestre]))
      .toEqual(entrada.dados.perfil!.cursadas.map((c) => [c.codigo, c.situacao, c.ano, c.semestre]));
    expect(limpo.dados.perfil?.aprovadas).toEqual(["ICSE40"]);
    expect(limpo.dados.preferencias).toEqual(entrada.dados.preferencias);
  });
});

describe("conferirLimpeza", () => {
  const original = { nome: NOME, matricula: RA };

  it("devolve lista vazia para uma cópia limpa", () => {
    expect(conferirLimpeza(original, limparSavefile(savefile(perfilFicticio())))).toEqual([]);
  });

  it("recusa quando o nome é recolocado à mão num aviso", () => {
    const limpo = limparSavefile(savefile(perfilFicticio()));
    limpo.dados.perfil!.avisos.push(`aluno ${NOME} sem vínculo`);
    const motivos = conferirLimpeza(original, limpo);
    expect(motivos.length).toBeGreaterThan(0);
    expect(motivos.join(" ")).toContain("nome");
  });

  it("recusa quando o RA reaparece", () => {
    const limpo = limparSavefile(savefile(perfilFicticio()));
    limpo.dados.perfil!.avisos.push(`RA ${RA}`);
    expect(conferirLimpeza(original, limpo).join(" ")).toContain("RA");
  });

  it("recusa aviso que ainda traz decimal, percentual ou número cortado", () => {
    for (const aviso of ["freq 81,3%", "nota 7,", "taxa 90 %"]) {
      const limpo = limparSavefile(savefile(perfilFicticio()));
      limpo.dados.perfil!.avisos.push(aviso);
      expect(conferirLimpeza(original, limpo).join(" ")).toContain("aviso");
    }
  });

  it("recusa quando o coeficiente sobra", () => {
    const limpo = limparSavefile(savefile(perfilFicticio()));
    limpo.dados.perfil!.coefAbsoluto = 7.5;
    expect(conferirLimpeza(original, limpo).join(" ")).toContain("coeficiente");
  });

  it("recusa quando sobra uma média real", () => {
    const limpo = limparSavefile(savefile(perfilFicticio()));
    limpo.dados.perfil!.cursadas[0].media = 8.2;
    expect(conferirLimpeza(original, limpo).join(" ")).toContain("média");
  });

  it("recusa quando sobra uma frequência real", () => {
    const limpo = limparSavefile(savefile(perfilFicticio()));
    limpo.dados.perfil!.cursadas[0].frequencia = 91;
    expect(conferirLimpeza(original, limpo).join(" ")).toContain("frequência");
  });

  it("aceita aluno sem histórico (Modo Livre)", () => {
    const limpo = limparSavefile(savefile(null));
    expect(limpo.dados.perfil).toBeNull();
    expect(conferirLimpeza(null, limpo)).toEqual([]);
  });
});
