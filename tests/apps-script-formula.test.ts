import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

/** Roda o receptor de verdade com a planilha e os serviços do Google simulados. */
function gravar(comentario: string, materia: unknown = null, matriz: unknown = 981) {
  let gravada: unknown[] = [];
  const celulas = {
    setNumberFormat: () => celulas,
    setValues: (v: unknown[][]) => {
      gravada = v[0];
      return celulas;
    },
  };
  const aba = { getLastRow: () => 1, getMaxRows: () => 1000, getRange: () => celulas };
  const ctx: Record<string, unknown> = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => aba }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => undefined }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => undefined }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => "x" }) },
    DriveApp: { getFolderById: () => ({}) },
    Utilities: { formatDate: () => "2026122012" },
  };
  for (const nome of ["nucleo", "receptor"]) {
    runInNewContext(readFileSync(`tools/apps-script/${nome}.js`, "utf8"), ctx);
  }
  const agora = Date.now();
  ctx.corpo = {
    tipo: "reporte",
    id: "11111111-2222-3333-4444-555555555555",
    ambiente: "sandbox",
    contexto: { origem: "situacao", cursoId: "bsi-981", matriz, materia, selecao: {}, versao: "1e5" },
    categoria: materia ? "prerequisito" : "sugestao",
    comentario,
    email: null,
    anexos: [],
    savefile: null,
    isca: "",
    abertoEm: agora - 20000,
    enviadoEm: agora - 5000,
  };
  const resposta = runInNewContext("receberReporte(corpo)", ctx) as { ok: boolean };
  expect(resposta).toMatchObject({ ok: true });
  const colunas = ctx.COLUNAS_REPORTES as string[];
  return (nome: string) => gravada[colunas.indexOf(nome)];
}

describe("texto recebido nunca vira fórmula na planilha", () => {
  it.each(["=100000*100000", "+1+1", "-1+1", "@A1", "1E+16", "007", "'citação'"])(
    "grava %s com o apóstrofo que marca texto",
    (comentario) => {
      expect(gravar(comentario)("comentario")).toBe("'" + comentario);
    },
  );

  it("protege também os campos que o site preenche, porque o envio pode ser forjado", () => {
    const celula = gravar("ok", { codigo: "1E16", nome: "=2+2", prerequisitos: [], equivalentes: [] }, ["=3+3"]);
    expect(celula("codigo")).toBe("'1E16");
    expect(celula("materia")).toBe("'=2+2");
    expect(celula("matriz")).toBe("'=3+3");
    expect(celula("versao")).toBe("'1e5");
  });

  it("deixa número e célula vazia como estão", () => {
    const celula = gravar("ok");
    expect(celula("matriz")).toBe(981);
    expect(celula("email")).toBe("");
  });
});
