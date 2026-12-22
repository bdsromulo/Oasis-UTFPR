// Rota `curso` do receptor (TASK-106). Roda os quatro arquivos do Apps Script com o Google simulado.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { DADOS_NAO_LIDOS, LIMITES_CURSO } from "../src/domain/feedback/envioCurso";

const PDF = Buffer.from("%PDF-1.4 exemplo").toString("base64");
const arquivo = (nome: string, extra: Record<string, unknown> = {}) => ({ nome, tipo: "application/pdf", bytes: 16, base64: PDF, ...extra });

function montar() {
  const linhas: unknown[][] = [];
  const criados: { nome: string; tipo: string }[] = [];
  const lixeira: string[] = [];
  const cache = new Map<string, string>();
  const semApostrofo = (v: unknown) => (typeof v === "string" && v.startsWith("'") ? v.slice(1) : v);
  const aba = {
    getLastRow: () => linhas.length + 1,
    getMaxRows: () => 1000,
    getRange: (l: number, c: number, n = 1, m = 1) => {
      const faixa = {
        setNumberFormat: () => faixa,
        setValues: (v: unknown[][]) => { linhas[l - 2] = [...v[0]]; return faixa; },
        setValue: (v: unknown) => { linhas[l - 2][c - 1] = v; return faixa; },
        getValues: () => linhas.slice(l - 2, l - 2 + n).map((x) => x.slice(c - 1, c - 1 + m).map(semApostrofo)),
      };
      return faixa;
    },
  };
  const ctx: Record<string, unknown> = {
    console: { error() {}, warn() {}, log() {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n: string) => (n === "Cursos" ? aba : null) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => undefined }) },
    CacheService: { getScriptCache: () => ({ get: (k: string) => cache.get(k) ?? null, put: (k: string, v: string) => cache.set(k, v) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => (k === "PASTA_CURSOS_ID" ? "pasta" : null) }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t: string) => ({ setMimeType: () => t }) },
    DriveApp: {
      getFolderById: () => ({
        createFile: (b: { nome: string; tipo: string }) => {
          criados.push(b);
          return { getUrl: () => `https://drive.google.com/file/d/arq${criados.length}/view` };
        },
      }),
      getFileById: (id: string) => ({ setTrashed: () => { lixeira.push(id); } }),
    },
    Utilities: {
      formatDate: () => "2026122112",
      base64Decode: (t: string) => t,
      newBlob: (_c: unknown, tipo: string, nome: string) => ({ tipo, nome }),
    },
  };
  for (const nome of ["nucleo", "avaliacao", "curso", "receptor"]) {
    runInNewContext(readFileSync(`tools/apps-script/${nome}.js`, "utf8"), ctx);
  }
  const colunas = ctx.COLUNAS_CURSOS as string[];
  const postar = (corpo: unknown) => {
    ctx.e = { postData: { contents: JSON.stringify(corpo) } };
    return JSON.parse(runInNewContext("doPost(e)", ctx) as string);
  };
  const enviar = (extra: Record<string, unknown> = {}) => postar({
    tipo: "curso", id: "id-1", ambiente: "sandbox", versao: "t",
    curso: { id: "curitiba-39", nome: "Tecnologia em Radiologia", campus: "Curitiba", codigo: "39" },
    matriz: arquivo("matriz.pdf"), historico: arquivo("historico-coberto.pdf"), dados: '{"matriz":1}', revisou: true,
    nome: "Aluna Fictícia", agradecer: true, email: null, isca: "", abertoEm: 0, enviadoEm: 10_000, ...extra,
  });
  const celula = (l: number, nome: string) => semApostrofo(linhas[l][colunas.indexOf(nome)]);
  const marcar = (l: number, nome: string, v: unknown) => { linhas[l][colunas.indexOf(nome)] = v; };
  return { ctx, linhas, criados, lixeira, postar, enviar, celula, marcar };
}

describe("rota curso", () => {
  it("responde a consulta sem gravar nada", () => {
    const p = montar();
    expect(p.postar({ tipo: "curso", consulta: true })).toMatchObject({ ok: true });
    expect(p.linhas).toHaveLength(0);
  });

  it("guarda os três arquivos e uma linha com o curso", () => {
    const p = montar();
    expect(p.enviar()).toEqual({ ok: true, id: "id-1" });
    expect(p.criados.map((c) => c.nome)).toEqual([
      expect.stringMatching(/Curitiba 39 · Tecnologia em Radiologia · id-1 · matriz\.pdf$/),
      expect.stringMatching(/histórico coberto\.pdf$/),
      expect.stringMatching(/dados\.json$/),
    ]);
    expect(p.celula(0, "curso")).toBe("Tecnologia em Radiologia");
    expect(p.celula(0, "nome")).toBe("Aluna Fictícia");
    expect(p.celula(0, "agradecer")).toBe("sim");
    expect(p.celula(0, "situacao")).toBe("novo");
  });

  it("o nome do arquivo no Drive não leva o nome da pessoa", () => {
    const p = montar();
    p.enviar();
    expect(JSON.stringify(p.criados)).not.toContain("Fictícia");
  });

  it("o histórico enviado como está tem outro nome e não guarda lista", () => {
    const { enviar, criados, celula } = montar();
    expect(enviar({ comoEsta: true, dados: DADOS_NAO_LIDOS })).toMatchObject({ ok: true });
    expect(criados.map((c) => c.nome).filter((n) => /hist/.test(n))).toEqual([expect.stringContaining("sem cobertura")]);
    expect(celula(0, "historico")).toContain("https://");
    expect(celula(0, "dados")).toBe("");
  });

  it("aceita o pedido sem nome", () => {
    const p = montar();
    expect(p.enviar({ nome: null, agradecer: false }).ok).toBe(true);
    expect(p.celula(0, "nome")).toBe("");
    expect(p.celula(0, "agradecer")).toBe("não");
  });

  it("não repete o mesmo pedido", () => {
    const p = montar();
    p.enviar();
    expect(p.enviar()).toMatchObject({ ok: true, duplicado: true });
    expect(p.linhas).toHaveLength(1);
    expect(p.criados).toHaveLength(3);
  });

  it.each([
    ["sem matriz", { matriz: null }],
    ["matriz que não é PDF", { matriz: arquivo("m.pdf", { base64: Buffer.from("<html>").toString("base64") }) }],
    ["tipo errado", { matriz: arquivo("m.png", { tipo: "image/png" }) }],
    ["só a matriz", { historico: null, dados: null, revisou: false }],
    ["histórico que não é PDF", { historico: arquivo("h.pdf", { base64: Buffer.from("<html>").toString("base64") }) }],
    ["histórico sem revisão", { revisou: false }],
    ["histórico sem dados", { dados: null }],
    ["dados que não são JSON", { dados: "oi" }],
    ["curso ausente", { curso: null }],
    ["ambiente", { ambiente: "outro" }],
    ["e-mail", { email: "a@" }],
    ["agradecimento sem nome", { nome: null }],
    ["isca", { isca: "x" }],
    ["rápido demais", { enviadoEm: 10 }],
  ])("recusa %s", (_, extra) => {
    const p = montar();
    expect(p.enviar(extra)).toMatchObject({ ok: false, motivo: "invalido" });
    expect(p.criados).toHaveLength(0);
  });

  it("para em 10 pedidos por hora", () => {
    const p = montar();
    for (let i = 0; i < 10; i++) expect(p.enviar({ id: `n${i}` }).ok).toBe(true);
    expect(p.enviar({ id: "n10" })).toMatchObject({ ok: false, motivo: "teto" });
  });

  it("texto que começa com = entra como texto", () => {
    const p = montar();
    p.enviar({ nome: "=1+1" });
    expect(JSON.stringify(p.linhas)).toContain("'=1+1");
  });

  it("repete os limites do site", () => {
    expect(JSON.parse(JSON.stringify(montar().ctx.LIMITES_CURSO))).toEqual({ ...LIMITES_CURSO });
  });
});

describe("limpeza e resumo", () => {
  it("joga fora histórico e dados do pedido concluído, e guarda a matriz", () => {
    const p = montar();
    p.enviar();
    p.enviar({ id: "id-2" });
    p.marcar(0, "situacao", "concluído");
    runInNewContext("limparHistoricosDeCurso()", p.ctx);
    expect(p.lixeira).toEqual(["arq2", "arq3"]);
    expect(p.celula(0, "historico")).toBe("");
    expect(p.celula(0, "dados")).toBe("");
    expect(p.celula(0, "matriz")).toContain("arq1");
    expect(p.celula(1, "historico")).toContain("arq5");
  });

  it("a limpeza diária também cuida dos cursos", () => {
    const p = montar();
    p.enviar();
    p.marcar(0, "situacao", "descartado");
    runInNewContext("limparAnexosAntigos()", p.ctx);
    expect(p.lixeira).toHaveLength(2);
  });

  it("entra no resumo do dia", () => {
    const p = montar();
    p.enviar();
    p.ctx.cursos = runInNewContext("linhasDeCursos()", p.ctx);
    const r = runInNewContext('formatarResumo([], "2026-12-21", [], "https://planilha", cursos)', p.ctx) as { assunto: string; corpo: string };
    expect(r.assunto).toBe("[Oásis] Resumo de 21/12/2026 · 0 reportes, 1 pedido de curso");
    expect(r.corpo).toContain("Curso: Tecnologia em Radiologia, Curitiba (39)");
    expect(r.corpo).toContain("https://planilha");
  });
});
