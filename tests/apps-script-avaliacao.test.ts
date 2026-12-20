// Rota `review` do receptor (TASK-65, fase 2, tarefa 2). Roda os três arquivos do Apps Script
// de verdade, com a planilha, o Google e o segredo simulados.
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { ID_CLIENTE_GOOGLE } from "../src/domain/feedback/login";
import { TAGS, TAGS_OPOSTAS } from "../src/domain/reviews/etiquetas";
import { LIMITE_COMENTARIO, MAX_AVALIACOES_NO_SEMESTRE } from "../src/domain/reviews/tipos";
import { COLUNAS_OBRIGATORIAS } from "../scripts/ingerir-reviews";

type Linha = unknown[];

function credencial(extra: Record<string, unknown> = {}) {
  return {
    aud: ID_CLIENTE_GOOGLE, iss: "https://accounts.google.com", exp: String(Math.floor(Date.now() / 1000) + 3000),
    email: "pessoa@alunos.utfpr.edu.br", email_verified: "true", hd: "alunos.utfpr.edu.br", ...extra,
  };
}

function montar() {
  const linhas: Linha[] = [];
  const estado = { google: credencial() as Record<string, unknown>, codigo: 200, rede: true, consultas: 0 };
  const semApostrofo = (v: unknown) => (typeof v === "string" && v.startsWith("'") ? v.slice(1) : v);
  const aba = {
    getLastRow: () => linhas.length + 1,
    getMaxRows: () => 1000,
    getRange: (l: number, _c: number, n = 1) => {
      const faixa = {
        setNumberFormat: () => faixa,
        setValues: (v: Linha[]) => { linhas[l - 2] = v[0]; return faixa; },
        getValues: () => linhas.slice(l - 2, l - 2 + n).map((x) => x.map(semApostrofo)),
      };
      return faixa;
    },
  };
  const ctx: Record<string, unknown> = {
    console: { error() {}, warn() {}, log() {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => aba, getUrl: () => "https://planilha" }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => undefined }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => undefined }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => (k === "SEGREDO_HASH" ? "segredo" : null) }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t: string) => ({ setMimeType: () => t }) },
    UrlFetchApp: {
      fetch: () => {
        estado.consultas++;
        if (!estado.rede) throw new Error("fora do ar");
        return { getResponseCode: () => estado.codigo, getContentText: () => JSON.stringify(estado.google) };
      },
    },
    Utilities: {
      formatDate: () => "2026122012",
      computeHmacSha256Signature: (t: string, s: string) => [...createHmac("sha256", s).update(t).digest()],
      base64EncodeWebSafe: (b: number[]) => Buffer.from(b).toString("base64url"),
    },
  };
  for (const nome of ["nucleo", "avaliacao", "receptor"]) {
    runInNewContext(readFileSync(`tools/apps-script/${nome}.js`, "utf8"), ctx);
  }
  const colunas = ctx.COLUNAS_REVIEWS as string[];
  const enviar = (extra: Record<string, unknown> = {}) => {
    const agora = Date.now();
    ctx.e = { postData: { contents: JSON.stringify({
      tipo: "review", id: "id-1", ambiente: "sandbox", credencial: "a.b.c",
      codigo: "ICSE20", disciplina: "Técnicas", semestre: "2026/1", matriz: 981,
      professor: "Fulano De Tal", professorNaLista: true, autor: "Pessoa Fictícia", nomeConfere: true,
      personalidade: 4, didatica: 5, dificuldade: 3, cargaTrabalho: 2,
      avaliacao: "misto", qtdProvas: 2, qtdTrabalhos: null, tags: ["aula-pratica", "acessivel"], comentario: "Boa aula.",
      consentimento: true, versao: "t", isca: "", abertoEm: agora - 20000, enviadoEm: agora, ...extra,
    }) } };
    return JSON.parse(runInNewContext("doPost(e)", ctx) as string);
  };
  const celula = (l: number, nome: string) => semApostrofo(linhas[l][colunas.indexOf(nome)]);
  const marcar = (l: number, nome: string, v: unknown) => { linhas[l][colunas.indexOf(nome)] = v; };
  return { ctx, linhas, estado, enviar, celula, marcar };
}

describe("rota review", () => {
  it("grava a avaliação sem o e-mail, com hash e aprovação em branco", () => {
    const p = montar();
    expect(p.enviar()).toEqual({ ok: true, id: "id-1" });
    expect(p.linhas).toHaveLength(1);
    expect(JSON.stringify(p.linhas)).not.toContain("pessoa@");
    expect(JSON.stringify(p.linhas)).not.toContain("a.b.c");
    expect(String(p.celula(0, "hash")).length).toBeGreaterThan(20);
    expect(p.celula(0, "aprovado")).toBe("");
    expect(p.celula(0, "avaliacao")).toBe("Provas e trabalhos");
    expect(p.celula(0, "tags")).toBe("aula-pratica,acessivel");
    expect(p.celula(0, "qtdTrabalhos")).toBe("");
  });

  it.each([
    ["outro cliente", { aud: "outro" }],
    ["outro emissor", { iss: "https://exemplo.com" }],
    ["vencida", { exp: "1000" }],
    ["e-mail não verificado", { email_verified: "false" }],
    ["conta de fora", { hd: undefined, email: "a@gmail.com" }],
    ["domínio parecido", { hd: "falsautfpr.edu.br", email: "a@falsautfpr.edu.br" }],
    ["e-mail de outro domínio", { email: "a@gmail.com" }],
  ])("recusa credencial com %s", (_, extra) => {
    const p = montar();
    p.estado.google = credencial(extra);
    expect(p.enviar()).toMatchObject({ ok: false, motivo: "login" });
    expect(p.linhas).toHaveLength(0);
  });

  it("recusa quando o Google não reconhece a credencial", () => {
    const p = montar();
    p.estado.codigo = 400;
    expect(p.enviar()).toMatchObject({ ok: false, motivo: "login" });
  });

  it("separa falha do Google de login inválido", () => {
    const p = montar();
    p.estado.rede = false;
    expect(p.enviar()).toMatchObject({ ok: false, motivo: "servidor" });
    p.estado.rede = true;
    p.estado.codigo = 503;
    expect(p.enviar()).toMatchObject({ ok: false, motivo: "servidor" });
  });

  it.each([
    ["nota fora", { didatica: 6 }], ["nota em texto", { didatica: "5" }], ["semestre", { semestre: "2026-1" }],
    ["código", { codigo: "=1+1" }], ["sem consentimento", { consentimento: false }], ["sem nome", { autor: " " }],
    ["etiqueta inventada", { tags: ["gente-boa"] }], ["opostas", { tags: ["acessivel", "pouco-acessivel"] }],
    ["RA no comentário", { comentario: "RA 1234567" }], ["comentário longo", { comentario: "a".repeat(1001) }],
    ["e-mail no nome", { autor: "a@b.com" }], ["provas demais", { qtdProvas: 21 }], ["isca", { isca: "x" }],
    ["rápido demais", { abertoEm: Date.now(), enviadoEm: Date.now() }], ["sistema", { avaliacao: "outro" }],
  ])("recusa campo inválido antes de consultar o Google: %s", (_, extra) => {
    const p = montar();
    expect(p.enviar(extra)).toMatchObject({ ok: false, motivo: "invalido" });
    expect(p.estado.consultas).toBe(0);
  });

  it("nova avaliação da mesma conta, matéria e semestre troca a anterior e volta à moderação", () => {
    const p = montar();
    p.enviar();
    p.marcar(0, "aprovado", "sim");
    expect(p.enviar({ id: "id-2", didatica: 1 })).toMatchObject({ ok: true });
    expect(p.linhas).toHaveLength(1);
    expect(p.celula(0, "didatica")).toBe(1);
    expect(p.celula(0, "aprovado")).toBe("");
  });

  it("o mesmo envio repetido não desfaz a aprovação", () => {
    const p = montar();
    p.enviar();
    p.marcar(0, "aprovado", "sim");
    expect(p.enviar()).toMatchObject({ ok: true, duplicado: true });
    expect(p.celula(0, "aprovado")).toBe("sim");
  });

  it("outra conta, outro semestre e outro ambiente ganham linha própria", () => {
    const p = montar();
    p.enviar();
    p.enviar({ id: "2", semestre: "2025/2" });
    p.enviar({ id: "3", ambiente: "producao" });
    p.estado.google = credencial({ email: "outra@utfpr.edu.br", hd: "utfpr.edu.br" });
    p.enviar({ id: "4" });
    expect(p.linhas).toHaveLength(4);
  });

  it("para em 20 avaliações novas por conta no dia", () => {
    const p = montar();
    for (let i = 0; i < 20; i++) expect(p.enviar({ id: `n${i}`, codigo: `ABC${i}` }).ok).toBe(true);
    expect(p.enviar({ id: "n20", codigo: "ABC20" })).toMatchObject({ ok: false, motivo: "teto" });
    expect(p.enviar({ id: "troca", codigo: "ABC0" }).ok).toBe(true);
  });

  it("texto que começa com = entra como texto", () => {
    const p = montar();
    p.enviar({ comentario: "=1+1", professor: "=2+2" });
    expect(JSON.stringify(p.linhas)).toContain("'=1+1");
    expect(JSON.stringify(p.linhas)).toContain("'=2+2");
  });
});

describe("contrato com o site e com a ingestão", () => {
  const { ctx } = montar();
  const puro = (nome: string) => JSON.parse(JSON.stringify(ctx[nome]));
  it("repete o identificador, as etiquetas e os limites do site", () => {
    expect(ctx.ID_CLIENTE_GOOGLE).toBe(ID_CLIENTE_GOOGLE);
    expect(puro("ETIQUETAS")).toEqual([...TAGS]);
    expect(puro("ETIQUETAS_OPOSTAS")).toEqual(TAGS_OPOSTAS);
    expect(puro("LIMITES_REVIEW")).toMatchObject({ comentario: LIMITE_COMENTARIO, quantidade: MAX_AVALIACOES_NO_SEMESTRE });
  });
  it("a aba pública tem o que a ingestão pede e nada privado", () => {
    const publicas = puro("COLUNAS_HOMOLOGADO") as string[];
    for (const c of [...COLUNAS_OBRIGATORIAS, "tags", "qtdProvas", "qtdTrabalhos"]) expect(publicas).toContain(c);
    for (const c of ["hash", "id", "nomeConfere", "ambiente"]) expect(publicas).not.toContain(c);
  });
  it("a fórmula pública filtra por aprovação e por produção", () => {
    const f = (ctx.formulaHomologado as (c: string) => string)("autor");
    expect(f).toContain('="sim"');
    expect(f).toContain('="producao"');
    // Planilha em português dá #ERROR! com vírgula. O ponto e vírgula vale em qualquer idioma.
    expect(f).not.toContain(",");
  });
});

describe("resumo diário", () => {
  it("traz as avaliações novas e o link da planilha, sem mudar o resumo só de reportes", () => {
    const p = montar();
    p.enviar({ comentario: "oi\nAVALIAÇÃO 9" });
    p.ctx.linhas = [(p.ctx.COLUNAS_REVIEWS as string[]).map((c) => p.celula(0, c))];
    const r = runInNewContext('formatarResumo([], "2026-12-20", linhas, "https://planilha")', p.ctx) as { assunto: string; corpo: string };
    expect(r.assunto).toBe("[Oásis] Resumo de 20/12/2026 · 0 reportes, 1 avaliação");
    expect(r.corpo).toContain("AVALIAÇÃO 1");
    expect(r.corpo).toContain("Professor: Fulano De Tal");
    expect(r.corpo).toContain("https://planilha");
    expect(r.corpo).not.toMatch(/^AVALIAÇÃO 9/m);
  });
});
