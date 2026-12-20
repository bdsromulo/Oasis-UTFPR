// Regras da avaliação de professor no site (TASK-65, fase 2, tarefa 1).
import { describe, expect, it, vi } from "vitest";
import { alternarEtiqueta, CATEGORIAS_TAG, DESCRICAO_TAG, TAGS, TAGS_OPOSTAS } from "../src/domain/reviews/etiquetas";
import { REGUAS } from "../src/domain/reviews/reguas";
import { agregar } from "../src/domain/reviews/acervo";
import type { Review } from "../src/domain/reviews/tipos";
import { enviarReview, validarReview, type EnvioReview } from "../src/domain/feedback/envioReview";

export const envio = (extra: Partial<EnvioReview> = {}): EnvioReview => ({
  tipo: "review", id: "abc", ambiente: "sandbox", credencial: "a.b.c",
  codigo: "ICSE20", disciplina: "Técnicas de Programação", semestre: "2026/1", matriz: 981,
  professor: "Fulano De Tal", professorNaLista: true, autor: "Pessoa Fictícia", nomeConfere: true,
  personalidade: 4, didatica: 5, dificuldade: 3, cargaTrabalho: 2,
  avaliacao: null, qtdProvas: null, qtdTrabalhos: null, tags: [], comentario: "",
  consentimento: true, versao: "teste", isca: "", abertoEm: 0, enviadoEm: 10000, ...extra,
});

describe("etiquetas e réguas", () => {
  it("toda etiqueta tem rótulo e uma categoria só", () => {
    expect(CATEGORIAS_TAG.flatMap((c) => c.tags).sort()).toEqual([...TAGS].sort());
    for (const t of TAGS) expect(DESCRICAO_TAG[t].rotulo).toBeTruthy();
  });
  it("marcar uma etiqueta tira a oposta, e marcar de novo desmarca", () => {
    for (const [a, b] of TAGS_OPOSTAS) expect(alternarEtiqueta([a], b)).toEqual([b]);
    expect(alternarEtiqueta(["aula-pratica"], "aula-pratica")).toEqual([]);
  });
  it("as quatro notas têm cinco degraus", () => {
    expect(REGUAS.map((r) => r.campo)).toEqual(["personalidade", "didatica", "cargaTrabalho", "dificuldade"]);
    for (const r of REGUAS) expect(r.degraus).toHaveLength(5);
  });
});

describe("validarReview", () => {
  it("aceita o mínimo, sem detalhes nem comentário", () => {
    expect(validarReview(envio())).toEqual([]);
  });
  it.each([
    ["credencial", { credencial: "" }],
    ["nota em falta", { didatica: null }],
    ["professor vazio", { professor: " " }],
    ["nome vazio", { autor: "" }],
    ["sem consentimento", { consentimento: false }],
    ["comentário longo", { comentario: "a".repeat(1001) }],
    ["RA no comentário", { comentario: "meu RA é 1234567" }],
    ["e-mail no comentário", { comentario: "fale em a@b.com" }],
    ["telefone no comentário", { comentario: "(41) 99999-1234" }],
    ["etiquetas opostas", { tags: ["acessivel", "pouco-acessivel"] }],
    ["provas demais", { qtdProvas: 21 }],
  ] as [string, Partial<EnvioReview>][])("recusa %s", (_, extra) => {
    expect(validarReview(envio(extra))).toHaveLength(1);
  });
});

describe("enviarReview", () => {
  it("manda em text/plain e repassa a recusa do login", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ ok: false, motivo: "login" })));
    expect(await enviarReview(envio(), "https://x", f as unknown as typeof fetch)).toMatchObject({ motivo: "login" });
    const [, opcoes] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.stringify(opcoes.headers)).toContain("text/plain");
    expect(JSON.parse(opcoes.body as string).tipo).toBe("review");
  });
});

describe("agregar com os campos novos", () => {
  const r = (extra: Partial<Review>): Review => ({
    id: "1", codigo: "X", semestre: "2026/1", autor: "A", comentario: "",
    personalidade: 4, didatica: 4, dificuldade: 4, cargaTrabalho: 4, ...extra,
  });
  it("conta etiquetas e não inventa sistema para quem não informou", () => {
    const a = agregar([r({ tags: ["aula-pratica"] }), r({ tags: ["aula-pratica", "aula-gravada"] }), r({ avaliacao: "provas" })]);
    expect(a.tags).toEqual([{ tag: "aula-pratica", n: 2 }, { tag: "aula-gravada", n: 1 }]);
    expect(a.avaliacao).toEqual([{ sistema: "provas", n: 1 }]);
  });
});
