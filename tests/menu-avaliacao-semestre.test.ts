import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BSI, DESIGN, type DadosCurso } from "../src/domain/dadosCurso";
import { parseHistorico } from "../src/domain/historico/parser";
import type { DisciplinaCursada, PerfilAluno } from "../src/domain/tipos";
import { ProvedorFicha } from "../src/ui/feedback/abrirFicha";
import { MenuAvaliacaoSemestre } from "../src/ui/feedback/MenuAvaliacaoSemestre";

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

const perfil = (): PerfilAluno => {
  const p = parseHistorico([
    "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
    "Curso: 236 - Sist De Informação Período: 3",
    "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
    "Disciplinas Matriculadas - 2026/2",
    "Código Disciplina Turma Situação",
    "GEE7E1 Fundamentos De Empreendedorismo S73 Aprovado Por Nota/Frequência",
    "ICSO30 Sistemas Operacionais S73 Cursando",
  ]);
  p.cursadas.push(cursada("ICSE30", 2026, 1));
  return p;
};

function menu(o: { aberto: boolean; curso?: DadosCurso }): string {
  return renderToStaticMarkup(
    createElement(
      ProvedorFicha,
      { abrir: () => undefined, children: null },
      createElement(MenuAvaliacaoSemestre, {
        perfil: perfil(),
        curso: o.curso ?? BSI,
        aberto: o.aberto,
        onAlternar: () => undefined,
      }),
    ),
  );
}

describe("MenuAvaliacaoSemestre", () => {
  it("recolhido mostra só o cabeçalho", () => {
    const html = menu({ aberto: false });
    expect(html).toContain("Avalie os professores de 2026.2");
    expect(html).not.toContain("Sistemas Operacionais");
  });
  it("aberto lista o semestre e o menu de outros semestres", () => {
    const html = menu({ aberto: true });
    expect(html).toContain("Libera quando sair no histórico");
    expect(html).toContain(">Avaliar<");
    expect(html).toContain("Avaliar matérias de outros semestres");
  });
  it("visual aprovado nos dois temas", () => {
    const html = menu({ aberto: false });
    expect(html).toContain("border-utfpr-600");
    expect(html).toContain("dark:border-utfpr-500");
    expect(html).toContain("dark:bg-zinc-900");
  });
  it("curso sem avaliação aberta não mostra o menu", () => {
    expect(menu({ aberto: true, curso: DESIGN })).toBe("");
  });
});
