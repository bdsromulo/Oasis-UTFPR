// Avaliações na ficha da matéria: nota geral, quesitos, etiquetas e notas por comentário (TASK-101).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { agregar } from "../src/domain/reviews/acervo";
import type { Review } from "../src/domain/reviews/tipos";
import { BlocoAvaliacoes, PainelProfessor, resumoDaTurma } from "../src/ui/feedback/BlocoAvaliacoes";

let seq = 0;
function review(parcial: Partial<Review> = {}): Review {
  seq += 1;
  return {
    id: `r${seq}`,
    professorId: "fulano",
    codigo: "ICSD20",
    semestre: "2025/2",
    autor: "Alguem Ficticio",
    personalidade: 4,
    didatica: 4,
    dificuldade: 3,
    cargaTrabalho: 3,
    comentario: "",
    ...parcial,
  };
}

const nomeDe = (id: string) => `Professor ${id.toUpperCase()}`;

function painel(reviews: Review[], todas: Review[] = reviews, aberto = true): string {
  return renderToStaticMarkup(
    createElement(PainelProfessor, { nome: "Fulano De Tal", reviews, todas, abertoInicial: aberto }),
  );
}

function bloco(reviews: Review[], todas: Record<string, Review[]>): string {
  return renderToStaticMarkup(
    createElement(BlocoAvaliacoes, {
      reviews,
      nomeDoProfessor: nomeDe,
      todasDoProfessor: (id: string) => todas[id] ?? reviews.filter((r) => r.professorId === id),
    }),
  );
}

describe("avaliações na ficha", () => {
  const uma = review({ personalidade: 5, didatica: 4, dificuldade: 2, cargaTrabalho: 3, tags: ["chamada-flexivel"] });

  it("mostra nota geral e quesitos com uma avaliação só", () => {
    const html = painel([uma]);
    expect(html).toContain("4,5");
    expect(html).toContain("poucas avaliações ainda");
    expect(html).toContain("Relação com a turma");
    expect(html).toContain("Como é a aula");
    expect(html).toContain("Quanto exige");
  });

  it("o bloco da nota geral é amarelo com texto escuro, e quesitos têm número em destaque", () => {
    const html = painel([uma]);
    expect(html).toMatch(/bg-utfpr-500[^"]*text-zinc-950|text-zinc-950[^"]*bg-utfpr-500/);
    expect(html).toContain("text-xl font-bold");
    expect(html).toContain("/5");
    expect(html).toContain("leve");
    expect(html).toContain("pesada");
  });

  it("com três avaliações ou mais some o aviso de poucas", () => {
    expect(painel([review(), review(), review()])).not.toContain("poucas avaliações ainda");
  });

  it("etiquetas com contagem e polaridade", () => {
    const html = painel([uma]);
    expect(html).toContain("O que a turma marcou");
    expect(html).toContain("Chamada flexível");
    expect(html).toContain("1 de 1");
    expect(html).toContain("emerald");
  });

  it("etiqueta negativa usa vermelho e neutra usa zinc, cada uma com ícone", () => {
    const html = painel([review({ tags: ["corrige-devagar"] }), review({ tags: ["aula-pratica"] })]);
    expect(html).toContain("Corrige devagar");
    expect(html).toContain("1 de 2");
    expect(html).toContain("text-red-");
    expect(html).toContain('aria-label="ponto de atenção"');
    expect(html).toContain('aria-label="estilo da matéria"');
  });

  it("comentário traz as notas da pessoa e não tem faixa à esquerda", () => {
    const html = painel([uma]);
    expect(html).toContain("Comentários");
    expect(html).toContain("Didática 4");
    expect(html).not.toContain("border-l-2");
  });

  it("comentário corta em quatro linhas", () => {
    const html = painel([review({ comentario: "Texto da avaliação." })]);
    expect(html).toContain("line-clamp-4");
  });

  it("alterna entre esta matéria e todas", () => {
    const html = painel([uma], [uma, review({ codigo: "OUTRA1" })]);
    expect(html).toContain("Nesta matéria (1)");
    expect(html).toContain("Todas as matérias (2)");
  });

  it("resumo da turma", () => {
    expect(resumoDaTurma(agregar([uma]))).toBe("1 avaliação · nota geral 4,5");
    expect(resumoDaTurma(agregar([uma, review()]))).toBe("2 avaliações · nota geral 4,3");
  });

  it("professor recolhido resume o quanto exige", () => {
    const pesada = review({ dificuldade: 4, cargaTrabalho: 4 });
    const html = painel([pesada], [pesada], false);
    expect(html).toContain("exigente, carga pesada");
    expect(html).toContain("1 avaliação");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("Como é a aula");
  });

  it("professor sem avaliação nesta matéria não aparece", () => {
    const html = bloco([review({ professorId: "a" })], { b: [review({ professorId: "b", codigo: "OUTRA1" })] });
    expect(html).toContain(nomeDe("a"));
    expect(html).not.toContain(nomeDe("b"));
  });
});
