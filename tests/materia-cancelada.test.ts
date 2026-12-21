import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import matrizJson from "../data/matriz-981.json";
import turmas20262 from "../data/turmas/2026-2.json";
import { parseHistorico } from "../src/domain/historico/parser";
import { listarElegiveis } from "../src/domain/motor/elegiveis";
import { matriculadasPresumiveis, perfilComPresuncao } from "../src/domain/motor/presuncao";
import { calcularProgressoMateria } from "../src/domain/motor/progressoGrade";
import { SEMESTRE_CORRENTE } from "../src/domain/semestres";
import type { Matriz, OfertaSemestre, PerfilAluno } from "../src/domain/tipos";
import { PainelAprovacaoPresumida } from "../src/ui/telas/PainelAprovacaoPresumida";

/**
 * Matéria cancelada no semestre em curso.
 *
 * O Portal não tira a matéria de "Disciplinas Matriculadas": ela continua na
 * tabela, com a situação "Cancelado" no lugar de "Cursando". Quem lê a tabela
 * sem olhar a situação dá a matéria por cursada, presume a aprovação e a tira
 * da grade do semestre seguinte, que é justamente onde o aluno precisa dela.
 */

const matriz = matrizJson as unknown as Matriz;
const oferta = turmas20262 as unknown as OfertaSemestre;

const CANCELADA = "ICSE30"; // Engenharia de Software
const CURSANDO = "ICSO30"; // Sistemas Operacionais

const [ano, sem] = SEMESTRE_CORRENTE.split("-");

/** Aluno fictício, com as linhas no formato em que o Portal as imprime. */
const perfil = (): PerfilAluno =>
  parseHistorico([
    "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
    "Curso: 236 - Sist De Informação Período: 5",
    "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
    `Disciplinas Matriculadas - ${ano}/${sem}`,
    "Código Disciplina Turma Situação",
    `${CANCELADA} Engenharia De Software S73 Cancelado`,
    `${CURSANDO} Sistemas Operacionais S73 Cursando`,
    "Quadro Resumo disciplinas",
    "CHT Disciplinas Obrigatórias 2.005 0 0 2.005 0",
    "CHT Disciplinas Optativas 840 0 0 840 0",
    "CHT Disciplinas Eletivas 105 0 0 105 0",
  ]);

describe("matéria cancelada: não conta como em curso", () => {
  it("fica fora das que podem ser presumidas aprovadas", () => {
    expect(matriculadasPresumiveis(perfil()).map((m) => m.codigo)).toEqual([CURSANDO]);
  });

  it("não vira aprovada nem com a marcação antiga salva no navegador", () => {
    // quem importou antes da correção tem o código cancelado na lista salva
    const efetivo = perfilComPresuncao(perfil(), [CANCELADA, CURSANDO], matriz)!;

    expect(efetivo.aprovadas.has(CANCELADA)).toBe(false);
    expect(efetivo.aprovadas.has(CURSANDO)).toBe(true);
    const horas = matriz.disciplinas.find((d) => d.codigo === CURSANDO)!.horas.total;
    expect(efetivo.resumoGeral!.obrigatorias.aprovada).toBe(horas);
  });

  it("volta a ser oferecida na grade, sem a etiqueta de matriculada", () => {
    const elegiveis = listarElegiveis(perfil(), matriz, oferta);
    const de = (codigo: string) => elegiveis.find((e) => e.disciplina.codigo === codigo)!;

    expect(de(CANCELADA).jaMatriculada).toBe(false);
    expect(de(CURSANDO).jaMatriculada).toBe(true);
  });

  it("não aparece como em curso no progresso da grade", () => {
    const de = (codigo: string) => calcularProgressoMateria(codigo, "", 60, perfil(), matriz);

    expect(de(CANCELADA).emCursoNoHistorico).toBe(false);
    expect(de(CURSANDO).emCursoNoHistorico).toBe(true);
  });

  it("continua em curso quando há outra turma ativa do mesmo código", () => {
    const p = perfil();
    p.matriculadas.push({ ...p.matriculadas[0], turma: "S71", situacao: "Cursando" });

    expect(
      matriculadasPresumiveis(p)
        .filter((m) => m.codigo === CANCELADA)
        .map((m) => m.turma),
    ).toEqual(["S71"]);
  });
});

describe("matéria cancelada: o quadro mostra que foi reconhecida", () => {
  const quadro = (p: PerfilAluno, compacto = false) =>
    renderToStaticMarkup(
      createElement(PainelAprovacaoPresumida, {
        perfil: p,
        matriz,
        presumidas: [CANCELADA, CURSANDO],
        onMudar: () => undefined,
        compacto,
      }),
    );

  it.each([false, true])("lista a cancelada desmarcada e sem permitir marcar (compacto: %s)", (compacto) => {
    const html = quadro(perfil(), compacto);

    expect(html).toContain("Matéria Cancelada");
    const caixas = html.match(/<input[^>]*>/g)!;
    expect(caixas).toHaveLength(2);
    const travadas = caixas.filter((c) => c.includes("disabled"));
    expect(travadas).toHaveLength(1);
    expect(travadas[0]).not.toContain("checked");
    // vermelho na cancelada, para não se confundir com o verde das que contam
    const linha = html.match(/<li>(?:(?!<\/li>).)*Matéria Cancelada(?:(?!<\/li>).)*<\/li>/)![0];
    expect(linha).toContain("border-red-");
    expect(linha).not.toContain("emerald");
  });

  it("sem pendente, o quadro some mesmo com matéria cancelada", () => {
    const p = perfil();
    p.matriculadas = p.matriculadas.filter((m) => m.codigo === CANCELADA);

    expect(quadro(p)).toBe("");
  });

  it("pede para desmarcar o que a pessoa acha que não vai passar", () => {
    expect(quadro(perfil())).toContain("Desmarque as que você acha que não vai passar");
    expect(quadro(perfil(), true)).toContain("Desmarque as que você acha que não vai passar");
  });
});

describe("matéria cancelada nas cursadas", () => {
  it("reconhece a situação escrita no feminino", () => {
    const p = parseHistorico([
      "Disciplinas Obrigatórias Cursadas",
      "1 ICSD20 Introdução À Lógica S73 R 3 45 0 0,0 0,0 1 2025 Cancelada",
    ]);

    expect(p.cursadas.map((c) => [c.codigo, c.situacao])).toEqual([["ICSD20", "cancelado"]]);
  });
});
