import "./comOfertas";
import { describe, expect, it } from "vitest";
import type { DisciplinaOfertada, PerfilAluno, Turma } from "../src/domain/tipos";
import { ehTccOuEstagio, tipoSemHorario } from "../src/domain/motor/semHorario";
import {
  buscarOfertaParaPlanejamento,
  estadoDaOfertaNaMatriz,
  listarElegiveis,
} from "../src/domain/motor/elegiveis";
import { criarMapaIdentidade } from "../src/domain/motor/identidade";
import {
  BSI,
  ENG_CONTROLE,
  ENG_MECATRONICA_823,
  ofertaDoSemestre,
} from "../src/domain/dadosCurso";

/**
 * Turma sem horário (TASK-91). Decisão do dono em 16/12/2026: ela vale no
 * histórico, não ocupa a grade e entra no planejamento como item à parte. Os
 * subtipos foram nomeados em 17/12/2026 a partir do cenário completo de
 * 2026/2, conferido no texto cru dos PDFs.
 */
function turma(enquadramento: string, horarios: Turma["horarios"] = []): Turma {
  return {
    codigo: "S01",
    enquadramento,
    vagas_total: 40,
    vagas_calouros: 0,
    reserva: "Sem Reserva",
    prioridade_cursos: [],
    horarios,
    professores_raw: "",
    optativa_matrizes: [],
    optativa: false,
  };
}

function disciplina(nome: string, presenciais: number | null, assincronas: number | null): DisciplinaOfertada {
  return {
    codigo: "X",
    nome,
    aulas_semanais_presenciais: presenciais,
    aulas_semanais_assincronas: assincronas,
    horas_semestrais_extensionistas: 0,
    turmas: [],
  };
}

describe("subtipo da turma sem horário", () => {
  it("turma com horário não tem subtipo", () => {
    const t = turma("Presencial", [{ dia: 2, turno: "M", aula: 1, sala: "CB-101", sede: "Centro" }]);
    expect(tipoSemHorario(disciplina("Cálculo 1", 4, 0), t)).toBeNull();
  });

  it("EaD com 0 aulas presenciais e aulas assíncronas é assíncrona", () => {
    expect(tipoSemHorario(disciplina("Introdução À Estatística", 0, 4), turma("EaD"))).toBe("assincrona");
  });

  it("EaD sem o cabeçalho de aulas assíncronas não é assíncrona confirmada", () => {
    // backup do Grade na Hora não traz o cabeçalho: só o enquadramento não basta
    expect(tipoSemHorario(disciplina("Introdução À Estatística", null, null), turma("EaD"))).toBe("nao-informado");
  });

  it("TCC e estágio sem horário são sem aula fixa, mesmo declarando aulas presenciais", () => {
    expect(tipoSemHorario(disciplina("Trabalho De Conclusão De Curso 1", 4, 0), turma("Presencial"))).toBe("sem-aula-fixa");
    expect(tipoSemHorario(disciplina("Tcc 2", 1, 0), turma("Presencial"))).toBe("sem-aula-fixa");
    expect(tipoSemHorario(disciplina("Estágio Curricular Obrigatório", 0, 0), turma("Presencial"))).toBe("sem-aula-fixa");
  });

  it("o modelo da matriz também marca TCC", () => {
    expect(tipoSemHorario(disciplina("Projeto Final", 2, 0), turma("Presencial"), "Trabalho De Conclusão")).toBe("sem-aula-fixa");
  });

  it("Metodologia Aplicada ao TCC não conta como TCC", () => {
    expect(ehTccOuEstagio("Metodologia Aplicada Ao Tcc")).toBe(false);
  });

  it("disciplina comum presencial sem horário fica com horário não informado", () => {
    expect(tipoSemHorario(disciplina("Qualidade E Meio Ambiente", 4, 0), turma("Presencial"))).toBe("nao-informado");
  });
});

describe("cenário real de 2026/2", () => {
  it("EST70A e EST70B da BSI são assíncronas", () => {
    const oferta = ofertaDoSemestre(BSI, "2026-2");
    for (const codigo of ["EST70A", "EST70B"]) {
      const d = oferta.disciplinas.find((x) => x.codigo === codigo);
      expect(d, codigo).toBeDefined();
      for (const t of d!.turmas) expect(tipoSemHorario(d!, t), `${codigo} ${t.codigo}`).toBe("assincrona");
    }
  });

  it("os TCCs de Controle e Automação sem horário são sem aula fixa", () => {
    const oferta = ofertaDoSemestre(ENG_CONTROLE, "2026-2");
    for (const codigo of ["ET79I", "ET79L", "ET70I", "ELT79A"]) {
      const d = oferta.disciplinas.find((x) => x.codigo === codigo);
      expect(d, codigo).toBeDefined();
      for (const t of d!.turmas) expect(tipoSemHorario(d!, t), `${codigo} ${t.codigo}`).toBe("sem-aula-fixa");
    }
  });

  it("ME79B S01 da Mecatrônica é o único horário não informado", () => {
    const oferta = ofertaDoSemestre(ENG_MECATRONICA_823, "2026-2");
    const d = oferta.disciplinas.find((x) => x.codigo === "ME79B");
    expect(d).toBeDefined();
    expect(tipoSemHorario(d!, d!.turmas[0])).toBe("nao-informado");
  });
});

describe("turma sem horário no planejamento", () => {
  it("a busca de oferta acha o TCC da 978, que só abre turma sem horário", () => {
    const oferta = ofertaDoSemestre(ENG_CONTROLE, "2026-2");
    const ofertadas = new Map(oferta.disciplinas.map((d) => [d.codigo, d]));
    const mapa = criarMapaIdentidade(ENG_CONTROLE.matriz);
    const tcc = ENG_CONTROLE.matriz.disciplinas.find((d) => d.codigo === "ELT79A");
    expect(tcc).toBeDefined();
    const achada = buscarOfertaParaPlanejamento(tcc!, ofertadas, mapa);
    expect(achada?.codigo).toBe("ELT79A");
    expect(achada!.turmas.map((t) => t.codigo)).toEqual(["E01"]);
    expect(tipoSemHorario(achada!, achada!.turmas[0], tcc!.modelo)).toBe("sem-aula-fixa");
  });

  it("a EST70A entra como alternativa à EST70C, com a categoria herdada", () => {
    const el = listarElegiveis(null, BSI.matriz, ofertaDoSemestre(BSI, "2026-2"));
    const est70a = el.find((x) => x.disciplina.codigo === "EST70A");
    const est70c = el.find((x) => x.disciplina.codigo === "EST70C");
    expect(est70a).toBeDefined();
    expect(est70a!.oferta!.turmas.length).toBe(10);
    expect(est70a!.categoria).toBe(est70c!.categoria);
  });
});

describe("estado da oferta na matriz, no layout Grade na Hora", () => {
  // Até a TASK-91 o layout Grade na Hora procurava só o código exato na matriz.
  // A EST70A, equivalente declarada da EST70C na 981, aparecia como "Eletiva /
  // Outro Curso" lá e como obrigatória no layout Oásis.
  const oferta = ofertaDoSemestre(BSI, "2026-2");
  const mapa = criarMapaIdentidade(BSI.matriz);
  const est70a = oferta.disciplinas.find((d) => d.codigo === "EST70A")!;

  it("a equivalente declarada é reconhecida como da matriz", () => {
    expect(estadoDaOfertaNaMatriz(est70a, BSI.matriz, null, mapa)).toEqual({
      naMatriz: true,
      pendente: true,
      codigoMatriz: "EST70C",
    });
  });

  it("quem já cumpriu a EST70C vê a EST70A como concluída", () => {
    const perfil = { aprovadas: new Set(["EST70C"]), cursadas: [] } as unknown as PerfilAluno;
    expect(estadoDaOfertaNaMatriz(est70a, BSI.matriz, perfil, mapa).pendente).toBe(false);
  });

  it("disciplina de fora da matriz continua de fora", () => {
    const fora = { ...est70a, codigo: "ZZZ99", nome: "Disciplina Inexistente" };
    expect(estadoDaOfertaNaMatriz(fora, BSI.matriz, null, mapa)).toEqual({
      naMatriz: false,
      pendente: false,
      codigoMatriz: null,
    });
  });
});

describe("carga da turma aberta sob equivalente", () => {
  // Regra conferida em histórico (18/12/2026). A convalidação entra com a carga
  // da disciplina da matriz do aluno. A EST70B abre com 2 aulas (30h) e cumpre
  // a EST70C (60h) da 981, então soma 60h no planejamento, como no simulador.
  const elegiveis = listarElegiveis(null, BSI.matriz, ofertaDoSemestre(BSI, "2026-2"));

  it("usa a carga da disciplina da matriz", () => {
    const est70b = elegiveis.find((e) => e.disciplina.codigo === "EST70B");
    expect(est70b).toBeDefined();
    expect(est70b!.disciplina.horas.total).toBe(60);
  });

  it("eletiva sem disciplina na matriz fica com a carga da oferta", () => {
    const eletiva = elegiveis.find((e) => e.categoria === "eletiva");
    if (!eletiva) return;
    const of = ofertaDoSemestre(BSI, "2026-2").disciplinas.find((d) => d.codigo === eletiva.disciplina.codigo)!;
    expect(eletiva.disciplina.horas.total).toBe(
      ((of.aulas_semanais_presenciais ?? 4) + (of.aulas_semanais_assincronas ?? 0)) * 15,
    );
  });
});

describe("carga de equivalência em grupo", () => {
  // Na 823, EL72F (75h) é cumprida por ELN72A e ELN73A juntas (grupo 77). A
  // carga de cada uma não está definida, então fica a da oferta.
  const elegiveis = listarElegiveis(
    null,
    ENG_MECATRONICA_823.matriz,
    ofertaDoSemestre(ENG_MECATRONICA_823, "2026-2"),
  );

  it("parte de grupo fica com a carga da oferta", () => {
    // A ELN72A já aparece na linha da própria EL72F. A ELN73A vira linha à parte.
    const eln73a = elegiveis.find((e) => e.oferta?.codigo === "ELN73A" && e.disciplina.codigo === "ELN73A");
    expect(eln73a?.disciplina.horas.total).toBe(60);
  });

  it("equivalente sozinha fica com a carga da matriz", () => {
    const est70a = elegiveis.find((e) => e.disciplina.codigo === "EST70A");
    expect(est70a?.disciplina.horas.total).toBe(30);
  });
});
