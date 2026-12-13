import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import matrizJson from "../data/matriz-981.json";
import { parseHistorico } from "../src/domain/historico/parser";
import { SEMESTRE_CORRENTE } from "../src/domain/semestres";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";
import { PainelAprovacaoPresumida } from "../src/ui/telas/PainelAprovacaoPresumida";

/**
 * Matéria já aprovada que continua em "Disciplinas Matriculadas".
 *
 * Caso real (matriz 981): a matéria de meio semestre tem nota lançada antes das
 * outras, e o Portal a imprime na tabela como "Aprovado Por Nota/Frequência".
 * O quadro a escondia, e quem se matriculou em 8 via "7 de 7".
 */

const matriz = matrizJson as unknown as Matriz;

const APROVADA = "GEE7E1"; // Fundamentos de Empreendedorismo
const CURSANDO = "ICSO30"; // Sistemas Operacionais

const [ano, sem] = SEMESTRE_CORRENTE.split("-");

/** Aluno fictício, com as linhas no formato em que o Portal as imprime. */
const perfil = (): PerfilAluno =>
  parseHistorico([
    "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
    "Curso: 236 - Sist De Informação Período: 3",
    "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
    `Disciplinas Matriculadas - ${ano}/${sem}`,
    "Código Disciplina Turma Situação",
    `${APROVADA} Fundamentos De Empreendedorismo S73 Aprovado Por Nota/Frequência`,
    `${CURSANDO} Sistemas Operacionais S73 Cursando`,
  ]);

const quadro = (p: PerfilAluno, presumidas: string[], compacto = false) =>
  renderToStaticMarkup(
    createElement(PainelAprovacaoPresumida, {
      perfil: p,
      matriz,
      presumidas,
      onMudar: () => undefined,
      compacto,
    }),
  );

const linhaDe = (html: string, codigo: string) =>
  html.match(/<li>(?:(?!<\/li>).)*<\/li>/g)!.find((li) => li.includes(codigo))!;

describe("matéria já aprovada no quadro de matérias em curso", () => {
  it.each([false, true])("aparece marcada, travada e com a etiqueta (compacto: %s)", (compacto) => {
    // a marcação salva no navegador nunca traz a aprovada: ela não é uma escolha
    const linha = linhaDe(quadro(perfil(), [CURSANDO], compacto), APROVADA);
    const caixa = linha.match(/<input[^>]*>/)![0];

    expect(linha).toContain("Já aprovada");
    expect(caixa).toContain("checked");
    expect(caixa).toContain("disabled");
    expect(linha).not.toContain("line-through");
  });

  it.each([false, true])("entra na contagem (compacto: %s)", (compacto) => {
    const comTudo = quadro(perfil(), [CURSANDO], compacto);
    const semNada = quadro(perfil(), [], compacto);

    expect(comTudo).toContain(compacto ? "2 de 2 matérias contam como aprovadas" : ">2/2<");
    expect(semNada).toContain(compacto ? "1 de 2 matérias contam como aprovadas" : ">1/2<");
  });

  it("continua visível quando todas já têm nota", () => {
    const p = perfil();
    p.matriculadas = p.matriculadas.filter((m) => m.codigo === APROVADA);

    expect(quadro(p, [])).toContain("Já aprovada");
  });

  it("não aparece a etiqueta na que ainda está sendo cursada", () => {
    const linha = linhaDe(quadro(perfil(), [CURSANDO]), CURSANDO);

    expect(linha).not.toContain("Já aprovada");
    expect(linha.match(/<input[^>]*>/)![0]).not.toContain("disabled");
  });
});
