import { describe, expect, it } from "vitest";
import { BSI } from "../src/domain/dadosCurso";
import { parseHistorico } from "../src/domain/historico/parser";
import { alvoDaFicha } from "../src/domain/reviews/alvos";
import { lerEnviadas, registrarEnviada } from "../src/domain/reviews/enviadas";
import {
  cursadasParaAvaliacao,
  itensDeOutrosSemestres,
  itensDoSemestre,
  semestreDeReferencia,
} from "../src/domain/reviews/semestre";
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
    const cursadas = cursadasParaAvaliacao(perfilMisto(), BSI.matriz);
    expect(alvoDaFicha(cursadas, "GEE7E1", BSI)?.semestre).toBe("2026/2");
    expect(cursadas.find((c) => c.codigo === "GEE7E1")?.professores).toBeUndefined();
  });

  it("não duplica a que já está nas cursadas", () => {
    const p = perfilMisto();
    p.cursadas.push(cursada("GEE7E1", 2026, 2));
    const todas = cursadasParaAvaliacao(p, BSI.matriz).filter((c) => c.codigo === "GEE7E1");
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
