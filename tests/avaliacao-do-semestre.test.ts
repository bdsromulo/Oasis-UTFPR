import { describe, expect, it } from "vitest";
import { BSI, carregarOfertasDoCurso, ENG_COMP } from "../src/domain/dadosCurso";
import { parseHistorico } from "../src/domain/historico/parser";
import { criarMapaIdentidade } from "../src/domain/motor/identidade";
import { codigosJaAvaliadosPor } from "../src/domain/reviews/acervo";
import { alvoDaFicha } from "../src/domain/reviews/alvos";
import { lerEnviadas, registrarEnviada } from "../src/domain/reviews/enviadas";
import {
  cursadasParaAvaliacao,
  itemJaAvaliado,
  itensDeOutrosSemestres,
  itensDoSemestre,
  professoresDaMatricula,
  semestreDeReferencia,
} from "../src/domain/reviews/semestre";
import type { Review } from "../src/domain/reviews/tipos";
import type { DisciplinaCursada, PerfilAluno } from "../src/domain/tipos";

/** Aluno fictício, com a tabela de matriculadas de 2026/2. */
const perfilCom = (cabecalho: string | null, ...linhas: string[]): PerfilAluno =>
  parseHistorico([
    "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
    "Curso: 236 - Sist De Informação Período: 3",
    "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
    ...(cabecalho ? [cabecalho, "Código Disciplina Turma Situação", ...linhas] : []),
  ]);

const cursada = (codigo: string, ano: number, semestre: number): DisciplinaCursada => ({
  codigo,
  nome: "",
  situacao: "aprovado",
  origem: "obrigatoria",
  media: 8,
  frequencia: 90,
  cht: 60,
  ano,
  semestre,
});

/** Aluno fictício da 844, com a tabela de matriculadas de 2026/2. */
const perfil844 = (...linhas: string[]): PerfilAluno =>
  parseHistorico([
    "Aluno: 0000000 - ALUNO FICTICIO DA SILVA Identidade-UF: PR",
    "Curso: 212 - Eng De Computação Período: 7",
    "Matriz: 844 - Matriz 3 De Eng De Computação",
    "Disciplinas Matriculadas - 2026/2",
    "Código Disciplina Turma Situação",
    ...linhas,
  ]);

const review = (parcial: Partial<Review>): Review => ({
  id: "r1",
  professorId: "docente-ficticio",
  codigo: "ICSA30",
  semestre: "2026/1",
  autor: "Aluno Ficticio da Silva",
  personalidade: 4,
  didatica: 4,
  dificuldade: 3,
  cargaTrabalho: 3,
  comentario: "",
  ...parcial,
});

const perfilMisto = (): PerfilAluno => {
  const p = perfilCom(
    "Disciplinas Matriculadas - 2026/2",
    "GEE7E1 Fundamentos De Empreendedorismo S73 Aprovado Por Nota/Frequência",
    "ICSO30 Sistemas Operacionais S73 Cursando",
  );
  p.cursadas.push(cursada("ICSE30", 2026, 1), cursada("ICSR30", 2025, 2));
  return p;
};

const armazenamentoEmMemoria = (): Storage => {
  const dados = new Map<string, string>();
  return {
    get length() { return dados.size; },
    clear: () => dados.clear(),
    getItem: (k) => dados.get(k) ?? null,
    key: (i) => [...dados.keys()][i] ?? null,
    removeItem: (k) => void dados.delete(k),
    setItem: (k, v) => void dados.set(k, v),
  };
};

describe("avaliação do semestre", () => {
  it("matriculada aprovada vira alvo de avaliação", () => {
    const cursadas = cursadasParaAvaliacao(perfilMisto(), BSI);
    expect(alvoDaFicha(cursadas, "GEE7E1", BSI)?.semestre).toBe("2026/2");
  });

  it("matriculada aprovada sob código equivalente guarda o código da turma", () => {
    const p = perfil844("ELEC20 Controle 1 S71 Aprovado Por Nota/Frequência");
    const sintetica = cursadasParaAvaliacao(p, ENG_COMP).find((c) => c.codigo === "EEC21");
    expect(sintetica).toMatchObject({ codigo: "EEC21", codigoOriginal: "ELEC20", ano: 2026, semestre: 2 });

    // a avaliação fica sob a turma cursada, como na consignação do histórico
    const alvo = alvoDaFicha(cursadasParaAvaliacao(p, ENG_COMP), "EEC21", ENG_COMP);
    expect(alvo).toMatchObject({ codigo: "ELEC20", codigoCanonico: "EEC21", semestre: "2026/2" });

    const item = itensDoSemestre(p, ENG_COMP, "2026-2").find((i) => i.codigoCanonico === "EEC21");
    expect(item).toMatchObject({ codigo: "ELEC20", estado: "avaliavel" });
  });

  it("pendente sob código equivalente usa a mesma convenção da aprovada", () => {
    const p = perfil844("ELEC20 Controle 1 S71 Cursando");
    const item = itensDoSemestre(p, ENG_COMP, "2026-2").find((i) => i.codigoCanonico === "EEC21");
    expect(item).toMatchObject({ codigo: "ELEC20", estado: "pendente" });
  });

  it("sem a oferta do semestre, a aprovada fica sem professor", () => {
    // 2019/1 não tem oferta publicada: nada de adivinhar pelo semestre vizinho
    expect(professoresDaMatricula(ENG_COMP, "ELEC20", "S71", "2019-1")).toBeUndefined();
    const p = perfil844("ELEC20 Controle 1 S71 Aprovado Por Nota/Frequência");
    p.matriculadas = p.matriculadas.map((m) => ({ ...m, semestre: "2019-1" }));
    const sintetica = cursadasParaAvaliacao(p, ENG_COMP).find((c) => c.codigo === "EEC21");
    expect(sintetica).toBeDefined();
    expect(sintetica?.professores).toBeUndefined();
  });

  it("com a oferta carregada, a aprovada traz o professor da turma", async () => {
    await carregarOfertasDoCurso(ENG_COMP);
    const p = perfil844("ELEC20 Controle 1 S71 Aprovado Por Nota/Frequência");
    const sintetica = cursadasParaAvaliacao(p, ENG_COMP).find((c) => c.codigo === "EEC21");
    expect(sintetica?.professores).toEqual(["Lucia Valeria Ramos De Arruda"]);
    expect(alvoDaFicha(cursadasParaAvaliacao(p, ENG_COMP), "EEC21", ENG_COMP)?.professoresHistorico).toEqual([
      "Lucia Valeria Ramos De Arruda",
    ]);
    // turma que a oferta não tem continua sem professor
    expect(professoresDaMatricula(ENG_COMP, "ELEC20", "S99", "2026-2")).toBeUndefined();
  });

  it("marca como avaliada pelo envio deste navegador, sob o código da turma", () => {
    const p = perfil844("ELEC20 Controle 1 S71 Aprovado Por Nota/Frequência");
    const item = itensDoSemestre(p, ENG_COMP, "2026-2").find((i) => i.codigoCanonico === "EEC21")!;
    expect(itemJaAvaliado(item, new Set(), new Set())).toBe(false);
    expect(itemJaAvaliado(item, new Set(["ELEC20@2026/2"]), new Set())).toBe(true);
    expect(itemJaAvaliado(item, new Set(["ELEC20@2026/1"]), new Set())).toBe(false);
  });

  it("marca como avaliada pelo nome no acervo, também na consignação", () => {
    const p = perfil844();
    p.cursadas.push({ ...cursada("CSA30", 2026, 1), codigoOriginal: "ICSA30", situacao: "consignado" });
    const [grupo] = itensDeOutrosSemestres(p, ENG_COMP, "2026-2");
    const item = grupo.itens.find((i) => i.codigoCanonico === "CSA30")!;
    expect(item.codigo).toBe("ICSA30");

    const mapa = criarMapaIdentidade(ENG_COMP.matriz);
    const doAcervo = codigosJaAvaliadosPor([review({ codigo: "ICSA30" })], "ALUNO FICTICIO DA SILVA", mapa);
    expect(itemJaAvaliado(item, new Set(), doAcervo)).toBe(true);
    const deOutro = codigosJaAvaliadosPor([review({ codigo: "ICSA30", autor: "Outra Pessoa" })], "ALUNO FICTICIO DA SILVA", mapa);
    expect(itemJaAvaliado(item, new Set(), deOutro)).toBe(false);
  });

  it("não duplica a que já está nas cursadas", () => {
    const p = perfilMisto();
    p.cursadas.push(cursada("GEE7E1", 2026, 2));
    const todas = cursadasParaAvaliacao(p, BSI).filter((c) => c.codigo === "GEE7E1");
    expect(todas.length).toBe(1);
  });

  it("pendente aparece no semestre como pendente", () => {
    const itens = itensDoSemestre(perfilMisto(), BSI, "2026-2");
    expect(itens.find((i) => i.codigo === "ICSO30")?.estado).toBe("pendente");
    expect(itens.find((i) => i.codigo === "GEE7E1")?.estado).toBe("avaliavel");
  });

  it("sem tabela de matriculadas, o semestre vem das cursadas", () => {
    const p = perfilCom(null);
    p.cursadas.push(cursada("ICSE30", 2026, 1), cursada("ICSR30", 2025, 2));
    expect(semestreDeReferencia(p)).toBe("2026-1");
    expect(semestreDeReferencia(perfilMisto())).toBe("2026-2");
  });

  it("outros semestres vêm do mais novo para o mais antigo", () => {
    const grupos = itensDeOutrosSemestres(perfilMisto(), BSI, "2026-2");
    expect(grupos.map((g) => g.semestre)).toEqual(["2026-1", "2025-2"]);
    expect(grupos[0].itens[0].estado).toBe("avaliavel");
  });

  it("registra e lê envios", () => {
    const mem = armazenamentoEmMemoria();
    registrarEnviada("ICSO30", "2026/2", mem);
    expect(lerEnviadas(mem).has("ICSO30@2026/2")).toBe(true);
  });

  it("lixo no armazenamento vira conjunto vazio", () => {
    const mem = armazenamentoEmMemoria();
    mem.setItem("oasis:avaliacoes-enviadas", "{nao e json");
    expect(lerEnviadas(mem).size).toBe(0);
  });
});
