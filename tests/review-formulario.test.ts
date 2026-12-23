// Formulário da avaliação de professor e a entrada dele na ficha (TASK-65, fase 2).
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BSI } from "../src/domain/dadosCurso";
import { apagarRascunhos } from "../src/domain/feedback/rascunho";
import {
  RASCUNHO_REVIEW_VAZIO, apagarRascunhoReview, chaveDaReview, guardarRascunhoReview, lerRascunhoReview,
} from "../src/domain/feedback/rascunhoReview";
import { esquecerConta, guardarConta } from "../src/domain/feedback/login";
import { avaliacaoAberta } from "../src/domain/reviews/config";
import { alvoDaFicha } from "../src/domain/reviews/alvos";
import type { DisciplinaCursada } from "../src/domain/tipos";
import FormularioReview, { CamposReview } from "../src/ui/feedback/FormularioReview";
import { BlocoAvaliacoes } from "../src/ui/feedback/BlocoAvaliacoes";

const cursada = (extra: Partial<DisciplinaCursada> = {}): DisciplinaCursada => ({
  codigo: "ICSE20", nome: "Técnicas De Programação", situacao: "aprovado", origem: "obrigatoria",
  media: 9, frequencia: 90, cht: 60, ano: 2025, semestre: 2, ...extra,
});

let gaveta: Map<string, string>;
beforeEach(() => {
  gaveta = new Map();
  vi.stubGlobal("sessionStorage", {
    get length() { return gaveta.size; },
    key: (i: number) => [...gaveta.keys()][i] ?? null,
    getItem: (k: string) => gaveta.get(k) ?? null,
    setItem: (k: string, v: string) => void gaveta.set(k, v),
    removeItem: (k: string) => void gaveta.delete(k),
  });
});

describe("quem pode avaliar", () => {
  it("só quem concluiu a matéria", () => {
    expect(alvoDaFicha([cursada()], "ICSE20", BSI)?.semestre).toBe("2025/2");
    for (const situacao of ["reprovado", "dispensado", "cursando", "cancelado"] as const) {
      expect(alvoDaFicha([cursada({ situacao })], "ICSE20", BSI)).toBeNull();
    }
    expect(alvoDaFicha([cursada()], "ICSD20", BSI)).toBeNull();
    expect(alvoDaFicha(null, "ICSE20", BSI)).toBeNull();
  });
  it("matéria em curso presumida como aprovada não conta", () => {
    expect(alvoDaFicha([cursada({ presumida: true })], "ICSE20", BSI)).toBeNull();
  });
  it("com mais de um registro, vale o mais recente", () => {
    const lista = [cursada({ ano: 2026, semestre: 1 }), cursada()];
    expect(alvoDaFicha(lista, "ICSE20", BSI)?.semestre).toBe("2026/1");
  });
});

describe("rascunho da avaliação", () => {
  const r = { ...RASCUNHO_REVIEW_VAZIO, didatica: 4 as const, comentario: "oi" };
  it("separa por matéria e semestre e volta igual", () => {
    const a = chaveDaReview({ codigo: "A1", semestre: "2025/2" });
    guardarRascunhoReview(a, r);
    expect(lerRascunhoReview(a)).toEqual(r);
    expect(lerRascunhoReview(chaveDaReview({ codigo: "A1", semestre: "2026/1" }))).toEqual(RASCUNHO_REVIEW_VAZIO);
  });
  it("ignora valor estragado, campo a campo", () => {
    guardarRascunhoReview("k", r);
    const [chave] = [...gaveta.keys()];
    gaveta.set(chave, JSON.stringify({ didatica: 9, tags: ["inventada"], comentario: "fica" }));
    expect(lerRascunhoReview("k")).toEqual({ ...RASCUNHO_REVIEW_VAZIO, comentario: "fica" });
  });
  it("sai no envio e ao limpar os dados", () => {
    guardarRascunhoReview("k", r);
    apagarRascunhoReview("k");
    expect(gaveta.size).toBe(0);
    guardarRascunhoReview("k", r);
    apagarRascunhos();
    expect(gaveta.size).toBe(0);
  });
});

describe("campos do formulário", () => {
  const carga = { email: "a@alunos.utfpr.edu.br", hd: "alunos.utfpr.edu.br", email_verified: true, exp: 9e9, name: "Nome Civil" };
  const desenhar = () => {
    guardarConta(`c.${Buffer.from(JSON.stringify(carga)).toString("base64url")}.a`);
    const html = renderToStaticMarkup(createElement(CamposReview, {
      alvo: { codigo: "ICSE20", codigoCanonico: "ICSE20", nome: "Técnicas De Programação", semestre: "2025/2" },
      matriz: 981, nomeHistorico: "NOME SOCIAL", professores: ["Fulano De Tal"], professorInicial: "Fulano De Tal",
      conta: { credencial: "c", email: carga.email }, onLoginVencido: () => {}, onEnviado: () => {},
    }));
    esquecerConta();
    return html;
  };
  it("assina com o nome do histórico, sem campo para trocar, e nunca com o da conta Google (TASK-105)", () => {
    const html = desenhar();
    expect(html).toContain("Assinado como");
    expect(html).toContain(">NOME SOCIAL</p>");
    expect(html).not.toContain("Usar nome do histórico");
    expect(html).not.toMatch(/id="[^"]*-autor"/);
    expect(html).not.toMatch(/<input[^>]*value="NOME SOCIAL"/);
    expect(html).not.toContain("Nome Civil");
    expect(html).toContain("assinada com o meu nome, como está no histórico");
  });
  it("envia como autor o nome do histórico, marcado como conferido", () => {
    const fonte = readFileSync(new URL("../src/ui/feedback/FormularioReview.tsx", import.meta.url), "utf8");
    expect(fonte).toContain("autor: props.nomeHistorico.trim(),");
    expect(fonte).toContain("nomeConfere: true,");
  });
  it("sem nome no histórico, explica e não abre o formulário", () => {
    const html = renderToStaticMarkup(createElement(FormularioReview, {
      retornoLogin: null,
      alvo: { codigo: "ICSE20", codigoCanonico: "ICSE20", nome: "Técnicas De Programação", semestre: "2025/2" },
      matriz: 981, nomeHistorico: "  ", onVoltar: () => {}, onEnviado: () => {}, onFechar: () => {},
    }));
    expect(html).toContain("O seu histórico não trouxe o seu nome.");
    expect(html).not.toContain("Entre com a conta Google");
    expect(html).not.toContain("Assinado como");
  });
  it("traz o professor do histórico, as quatro notas sem escolha e os detalhes fechados", () => {
    const html = desenhar();
    expect(html).toContain("Não está na lista");
    expect(html.match(/type="radio"/g)).toHaveLength(20);
    expect(html).not.toMatch(/type="radio"[^>]*checked/);
    expect(html).toContain('aria-expanded="false"');
  });
});

describe("leitura na ficha", () => {
  const review = (i: number) => ({
    id: String(i), professorId: "fulano", codigo: "ICSE20", semestre: "2025/2", autor: "Autora", comentario: `c${i}`,
    personalidade: 4, didatica: 4, dificuldade: 4, cargaTrabalho: 4,
  } as const);
  const desenhar = (n: number) => renderToStaticMarkup(createElement(BlocoAvaliacoes, {
    reviews: Array.from({ length: n }, (_, i) => review(i)), nomeDoProfessor: () => "Fulano De Tal",
    todasDoProfessor: () => Array.from({ length: n }, (_, i) => review(i)),
  }));
  it("mostra as médias desde a primeira avaliação e avisa quando são poucas", () => {
    expect(desenhar(2)).toContain("2 avaliações");
    expect(desenhar(2)).toContain("4,0");
    expect(desenhar(2)).toContain("poucas avaliações ainda");
    expect(desenhar(3)).toContain("4,0");
    expect(desenhar(3)).not.toContain("poucas avaliações ainda");
  });
});

describe("chave de abertura", () => {
  it("a avaliação abre também no site oficial, nos cursos habilitados", () => {
    const config = readFileSync(new URL("../src/domain/reviews/config.ts", import.meta.url), "utf8");
    expect(config).not.toContain("__OASIS_BETA__");
    expect(avaliacaoAberta(981)).toBe(true);
    expect(avaliacaoAberta(976)).toBe(true);
    expect(avaliacaoAberta(970)).toBe(true);
    expect(avaliacaoAberta(999)).toBe(false);
    expect(avaliacaoAberta(null)).toBe(false);
    const ficha = readFileSync(new URL("../src/ui/feedback/FichaMateria.tsx", import.meta.url), "utf8");
    expect(ficha).toContain("avaliacaoAberta(");
  });
});
