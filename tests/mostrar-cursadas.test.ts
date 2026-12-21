import "./comOfertas";
// Matérias já cursadas ou convalidadas em Matérias abertas (TASK-99). Escondidas por padrão.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BSI } from "../src/domain/dadosCurso";
import { listarElegiveis } from "../src/domain/motor/elegiveis";
import type { DisciplinaCursada, PerfilAluno } from "../src/domain/tipos";

const oferta = BSI.ofertas["2026-1"];
const cursada = (codigo: string, extra: Partial<DisciplinaCursada> = {}): DisciplinaCursada => ({
  codigo, nome: BSI.matriz.disciplinas.find((d) => d.codigo === codigo)?.nome ?? "", situacao: "aprovado",
  origem: "obrigatoria", media: 8, frequencia: 90, cht: 60, ano: 2025, semestre: 1, ...extra,
});
const perfil = (cursadas: DisciplinaCursada[]): PerfilAluno => ({
  nome: "Fictício", matricula: null, curso: "BSI", matriz: 981, periodo: 4, coefAbsoluto: null, coefNormalizado: null,
  ingresso: null, cursadas,
  aprovadas: new Set(cursadas.filter((c) => c.situacao === "aprovado" || c.situacao === "consignado").map((c) => c.codigo)),
  matriculadas: [], obrigatoriasFaltantes: [], dependencias: [], resumoConjuntos: [], eletivas: null, extensao: null,
  resumoGeral: null, avisos: [],
});
const p = perfil([
  cursada("ICSF20"), cursada("ICSE20", { situacao: "consignado" }),
  cursada("ZZZ99", { nome: "Eletiva Fictícia", origem: "eletiva", cht: 45 }),
  cursada("ICSD20", { situacao: "reprovado" }),
]);
const incluir = { incluirConcluidas: true };

describe("matérias já cursadas na lista", () => {
  it("ficam de fora por padrão, e nada do resto muda quando entram", () => {
    const padrao = listarElegiveis(p, BSI.matriz, oferta);
    const codigos = padrao.map((e) => e.disciplina.codigo);
    for (const c of ["ICSF20", "ICSE20", "ZZZ99"]) expect(codigos).not.toContain(c);
    expect(padrao.every((e) => e.conclusao === null)).toBe(true);
    const todas = listarElegiveis(p, BSI.matriz, oferta, incluir);
    expect(todas.filter((e) => !e.conclusao)).toEqual(padrao);
  });

  it("entram a aprovada, a convalidada e a eletiva fora da matriz, sem repetir código", () => {
    const todas = listarElegiveis(p, BSI.matriz, oferta, incluir);
    const concluidas = todas.filter((e) => e.conclusao).map((e) => e.disciplina.codigo);
    expect(concluidas.sort()).toEqual(["ICSE20", "ICSF20", "ZZZ99"]);
    const eletiva = todas.find((e) => e.disciplina.codigo === "ZZZ99")!;
    expect(eletiva.categoria).toBe("eletiva");
    expect(eletiva.disciplina.horas.total).toBe(45);
    expect(new Set(todas.map((e) => e.disciplina.codigo)).size).toBe(todas.length);
  });

  it("concluída nunca aparece com pré-requisito pendente, e reprovada segue como pendente", () => {
    const todas = listarElegiveis(p, BSI.matriz, oferta, incluir);
    expect(todas.filter((e) => e.conclusao).every((e) => e.motivoBloqueio === null)).toBe(true);
    expect(todas.find((e) => e.disciplina.codigo === "ICSD20")?.conclusao).toBeNull();
  });

  it("separa a matéria em curso contada como aprovada da que já foi concluída", () => {
    const comPresumida = perfil([cursada("ICSF20"), cursada("ICSE20", { presumida: true })]);
    const todas = listarElegiveis(comPresumida, BSI.matriz, oferta, incluir);
    expect(todas.find((e) => e.disciplina.codigo === "ICSE20")?.conclusao).toBe("presumida");
    expect(todas.find((e) => e.disciplina.codigo === "ICSF20")?.conclusao).toBe("concluida");
  });

  it("a tela começa com a opção desligada e só a oferece a quem tem histórico", () => {
    const tela = readFileSync(new URL("../src/ui/telas/PossoCursar.tsx", import.meta.url), "utf8");
    expect(tela).toContain("const [mostrarConcluidas, setMostrarConcluidas] = useState(false)");
    expect(tela).toContain("Mostrar já cursadas ou convalidadas");
    expect(tela).toMatch(/\{perfil && \(\s*<label/);
  });

  it("a sugestão de grade não pede as concluídas", () => {
    const magica = readFileSync(new URL("../src/domain/motor/grade-magica.ts", import.meta.url), "utf8");
    expect(magica).not.toContain("incluirConcluidas");
  });
});
