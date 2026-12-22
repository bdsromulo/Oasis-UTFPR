import { describe, expect, it, vi } from "vitest";
import type { ContextoReporte } from "../src/domain/feedback/contexto";
import {
  CATEGORIAS_GERAL,
  CATEGORIAS_MATERIA,
  LIMITES,
  enviarReporte,
  receptorConfigurado,
  validarReporte,
  type EnvioReporte,
} from "../src/domain/feedback/envio";

const materia: ContextoReporte["materia"] = {
  codigo: "BCC31A",
  nome: "Algoritmos",
  naMatriz: true,
  categoria: "Obrigatória",
  periodo: 1,
  cargaHoraria: 60,
  prerequisitos: [],
  equivalentes: [],
};

function contexto(comMateria: boolean): ContextoReporte {
  return {
    origem: comMateria ? "catalogo" : "outra",
    cursoId: "si",
    matriz: 981,
    materia: comMateria ? materia : null,
    selecao: {},
    versao: "teste",
    geradoEm: "2026-12-17T10:00:00.000Z",
  };
}

function envio(parcial: Partial<EnvioReporte> = {}): EnvioReporte {
  return {
    tipo: "reporte",
    id: "11111111-1111-4111-8111-111111111111",
    ambiente: "sandbox",
    contexto: contexto(true),
    categoria: "classificacao",
    comentario: "A matéria está marcada como optativa, mas é obrigatória.",
    email: "aluno@alunos.utfpr.edu.br",
    anexos: [],
    savefile: null,
    isca: "",
    abertoEm: 1000,
    enviadoEm: 10000,
    ...parcial,
  };
}

const anexo = (parcial = {}) => ({
  nome: "foto.png",
  tipo: "image/png",
  bytes: 1000,
  base64: "AAAA",
  ...parcial,
});

describe("categorias", () => {
  it("usa os rótulos e a ordem do desenho", () => {
    expect(CATEGORIAS_MATERIA.map((c) => c.id)).toEqual([
      "classificacao",
      "equivalencia",
      "prerequisito",
      "turma",
      "outra",
    ]);
    expect(CATEGORIAS_MATERIA.map((c) => c.rotulo)).toEqual([
      "Obrigatória, optativa ou eletiva",
      "Equivalência ou convalidação",
      "Pré-requisito",
      "Turma, horário ou professor",
      "Outra coisa",
    ]);
    expect(CATEGORIAS_GERAL.map((c) => c.id)).toEqual(["erro", "sugestao", "outra"]);
    expect(CATEGORIAS_GERAL.map((c) => c.rotulo)).toEqual([
      "Algo está errado",
      "Sugestão",
      "Outra coisa",
    ]);
  });
});

describe("validarReporte", () => {
  it("aceita reporte sem anexos", () => {
    expect(validarReporte(envio())).toEqual([]);
  });

  it.each([null, "", "   "])("exige o e-mail e recusa %j", (email) => {
    expect(validarReporte(envio({ email }))).toEqual(["Informe o seu e-mail para resposta."]);
  });

  it("recusa comentário vazio e acima de 2000 caracteres", () => {
    expect(validarReporte(envio({ comentario: "   " }))).not.toEqual([]);
    expect(validarReporte(envio({ comentario: "a".repeat(LIMITES.comentario) }))).toEqual([]);
    const erros = validarReporte(envio({ comentario: "a".repeat(2001) }));
    expect(erros.join(" ")).toContain("2000");
  });

  it("recusa categoria fora da lista da origem", () => {
    expect(validarReporte(envio({ categoria: "erro" }))).not.toEqual([]);
    const geral = contexto(false);
    expect(validarReporte(envio({ contexto: geral, categoria: "erro" }))).toEqual([]);
    expect(validarReporte(envio({ contexto: geral, categoria: "prerequisito" }))).not.toEqual([]);
  });

  it("valida o e-mail de forma simples", () => {
    expect(validarReporte(envio({ email: "semarroba" }))).not.toEqual([]);
    expect(validarReporte(envio({ email: "@dominio.com" }))).not.toEqual([]);
    expect(validarReporte(envio({ email: "a@b@c" }))).not.toEqual([]);
    expect(validarReporte(envio({ email: "aluno@alunos.utfpr.edu.br" }))).toEqual([]);
  });

  it("recusa o quarto anexo", () => {
    const erros = validarReporte(envio({ anexos: [anexo(), anexo(), anexo(), anexo()] }));
    expect(erros.join(" ")).toContain("3 anexos");
  });

  it("recusa anexo HEIC dizendo o motivo", () => {
    const erros = validarReporte(envio({ anexos: [anexo({ nome: "f.heic", tipo: "image/heic" })] }));
    expect(erros.join(" ")).toContain("HEIC");
  });

  it("recusa anexo acima de 5 MB e aceita no limite", () => {
    const limite = 5 * 1024 * 1024;
    expect(validarReporte(envio({ anexos: [anexo({ bytes: limite })] }))).toEqual([]);
    const erros = validarReporte(envio({ anexos: [anexo({ bytes: limite + 1 })] }));
    expect(erros.join(" ")).toContain("5 MB");
  });

  it("recusa cópia do Oásis acima de 2 MB e aceita no limite", () => {
    expect(validarReporte(envio({ savefile: "a".repeat(LIMITES.bytesSavefile) }))).toEqual([]);
    const erros = validarReporte(envio({ savefile: "a".repeat(LIMITES.bytesSavefile + 1) }));
    expect(erros).toHaveLength(1);
    expect(erros[0]).toMatch(/cópia do Oásis/);
  });

  it("não usa ponto e vírgula, travessão nem dois pontos nas mensagens", () => {
    const erros = validarReporte(
      envio({
        comentario: "",
        categoria: "x",
        email: "ruim",
        anexos: [anexo({ tipo: "image/heic" }), anexo({ bytes: 6 * 1024 * 1024 }), anexo(), anexo()],
      }),
    );
    expect(erros.length).toBeGreaterThan(3);
    erros.push(...validarReporte(envio({ email: null })));
    for (const m of erros) expect(m).not.toMatch(/[;:—–]| - /);
  });
});

describe("receptorConfigurado", () => {
  it("é falso para endereço vazio", () => {
    expect(receptorConfigurado("")).toBe(false);
    expect(receptorConfigurado("   ")).toBe(false);
    expect(receptorConfigurado(null as unknown as string)).toBe(false);
    expect(receptorConfigurado("https://script.google.com/macros/s/x/exec")).toBe(true);
  });
});

describe("enviarReporte", () => {
  const url = "https://script.google.com/macros/s/x/exec";

  it("faz POST com text/plain e devolve o JSON da resposta", async () => {
    const fetchFalso = vi.fn(async () => new Response(JSON.stringify({ ok: true, id: "abc" })));
    const e = envio();
    const r = await enviarReporte(e, url, fetchFalso as unknown as typeof fetch);
    expect(r).toEqual({ ok: true, id: "abc" });
    const [u, init] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit];
    expect(u).toBe(url);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe(
      "text/plain;charset=utf-8",
    );
    expect(JSON.parse(init.body as string).id).toBe(e.id);
  });

  it("repassa ok falso do servidor", async () => {
    const f = vi.fn(
      async () => new Response(JSON.stringify({ ok: false, motivo: "teto" })),
    ) as unknown as typeof fetch;
    expect(await enviarReporte(envio(), url, f)).toEqual({ ok: false, motivo: "teto" });
  });

  it("devolve rede quando o fetch rejeita", async () => {
    const f = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    expect(await enviarReporte(envio(), url, f)).toMatchObject({ ok: false, motivo: "rede" });
  });

  it("devolve servidor quando a resposta não é JSON", async () => {
    const f = vi.fn(async () => new Response("<html>erro</html>")) as unknown as typeof fetch;
    expect(await enviarReporte(envio(), url, f)).toMatchObject({ ok: false, motivo: "servidor" });
  });

  it("devolve servidor para JSON sem o formato esperado", async () => {
    const f = vi.fn(async () => new Response("null")) as unknown as typeof fetch;
    expect(await enviarReporte(envio(), url, f)).toMatchObject({ ok: false, motivo: "servidor" });
  });

  it("sem endereço configurado não chama o fetch e devolve rede", async () => {
    const f = vi.fn();
    const r = await enviarReporte(envio(), "", f as unknown as typeof fetch);
    expect(r).toMatchObject({ ok: false, motivo: "rede" });
    expect(f).not.toHaveBeenCalled();
  });
});
