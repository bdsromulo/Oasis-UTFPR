import "./comOfertas";
// TASK-20: o bloco da grade traz o nome da matéria, não só o código, para a grade
// (e a imagem baixada dela) se explicar sem a lista de baixo.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BSI, ofertaDoSemestre } from "../src/domain/dadosCurso";
import { ProvedorFicha } from "../src/ui/feedback/abrirFicha";
import { TelaGrade } from "../src/ui/telas/Grade";
import { nomeLegivel } from "../src/ui/textos";
import { ProvedorToasts } from "../src/ui/toasts/contexto";

const nada = () => undefined;
const oferta = ofertaDoSemestre(BSI, "2026-1");
const disciplina = oferta.disciplinas.find((d) => d.turmas.some((t) => t.horarios.length > 0))!;
const turma = disciplina.turmas.find((t) => t.horarios.length > 0)!;

/** Só o trecho exportado como imagem: a região com a tabela da grade. */
function regiaoDaGrade(): string {
  const html = renderToStaticMarkup(
    createElement(
      ProvedorToasts,
      null,
      createElement(ProvedorFicha, {
        abrir: nada,
        children: createElement(TelaGrade, {
          oferta,
          selecao: [{ codDisciplina: disciplina.codigo, codTurma: turma.codigo }],
          setSelecao: nada,
          matriz: BSI.matriz,
        }),
      }),
    ),
  );
  const inicio = html.indexOf('aria-label="Grade horária com rolagem horizontal"');
  return html.slice(inicio, html.indexOf("</table>", inicio));
}

describe("nome da matéria no bloco da grade", () => {
  it("cada aula ocupada mostra o código e o nome legível", () => {
    const regiao = regiaoDaGrade();
    const nome = nomeLegivel(disciplina.nome).replace(/&/g, "&amp;");
    const blocos = regiao.split(`>${nome}</div>`).length - 1;
    expect(blocos).toBe(turma.horarios.length);
    // inteiro, sem corte: a imagem baixada não desenha reticências
    expect(regiao).not.toMatch(/line-clamp|truncate[^"]*text-\[11px\]/);
  });
});
