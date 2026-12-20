// Rascunho do formulário de reporte (TASK-65). O texto fica ao fechar e reabrir, um por matéria
// e um do reporte geral, e só sai quando o envio dá certo.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ContextoReporte } from "../src/domain/feedback/contexto";
import {
  RASCUNHO_VAZIO,
  aoDescartarRascunho,
  apagarRascunhos,
  chaveDoRascunho,
  descartarRascunho,
  guardarRascunho,
  lerRascunho,
  type Rascunho,
} from "../src/domain/feedback/rascunho";
import FormularioReporte from "../src/ui/feedback/FormularioReporte";

const anexo = { nome: "print.png", tipo: "image/png", bytes: 3, base64: "AAAA" };
const texto = (comentario: string): Rascunho => ({ ...RASCUNHO_VAZIO, comentario });

function contexto(codigo: string | null, cursoId = "bsi-981"): ContextoReporte {
  return {
    origem: "catalogo", cursoId, matriz: 981, selecao: {}, versao: "teste", geradoEm: "",
    materia: codigo && {
      codigo, nome: codigo, naMatriz: true, categoria: null, periodo: 1, cargaHoraria: 60,
      prerequisitos: [], equivalentes: [],
    },
  } as ContextoReporte;
}

const desenhar = (c: ContextoReporte) =>
  renderToStaticMarkup(
    createElement(FormularioReporte, {
      contexto: c, gerarSavefile: null, identidade: null, onEnviado: () => {}, onFechar: () => {},
    }),
  );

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
  apagarRascunhos();
});

describe("rascunho do reporte", () => {
  it("separa por matéria, por curso e do reporte geral", () => {
    const chaves = [
      contexto("ICSE40"), contexto("ICSD20"), contexto(null), contexto("ICSE40", "eng-comp"),
    ].map(chaveDoRascunho);
    expect(new Set(chaves).size).toBe(4);
  });

  it("ignora a tela de origem, porque a matéria é a mesma", () => {
    const c = contexto("ICSE40");
    expect(chaveDoRascunho({ ...c, origem: "grade" })).toBe(chaveDoRascunho(c));
  });

  it("reabre a matéria X preenchida e a matéria Y em branco", () => {
    guardarRascunho(chaveDoRascunho(contexto("ICSE40")), texto("texto da X"));
    expect(desenhar(contexto("ICSE40"))).toContain("texto da X");
    expect(desenhar(contexto("ICSD20"))).not.toContain("texto da X");
    expect(desenhar(contexto(null))).not.toContain("texto da X");
  });

  it("mantém os anexos ao reabrir, sem gravar o arquivo no navegador", () => {
    guardarRascunho("k", { ...texto("oi"), anexos: [anexo] });
    expect(lerRascunho("k").anexos).toEqual([anexo]);
    expect([...gaveta.values()].join()).not.toContain("AAAA");
  });

  it("depois de recarregar a página traz o texto e avisa que os anexos saíram", async () => {
    guardarRascunho("k", { ...texto("oi"), anexos: [anexo] });
    vi.resetModules();
    const recarregado = await import("../src/domain/feedback/rascunho");
    expect(recarregado.lerRascunho("k")).toMatchObject({ comentario: "oi", anexos: [], anexosPerdidos: 1 });
  });

  it("apaga ao esvaziar os campos", () => {
    guardarRascunho("k", texto("oi"));
    guardarRascunho("k", RASCUNHO_VAZIO);
    expect(gaveta.size).toBe(0);
  });

  it("o envio apaga só o rascunho enviado e avisa o formulário reaberto", () => {
    const avisado = vi.fn();
    const parar = aoDescartarRascunho("x", avisado);
    guardarRascunho("x", texto("oi"));
    guardarRascunho("y", texto("outro"));
    descartarRascunho("x", texto("oi"));
    expect(lerRascunho("x")).toEqual(RASCUNHO_VAZIO);
    expect(lerRascunho("y").comentario).toBe("outro");
    expect(avisado).toHaveBeenCalledTimes(1);
    parar();
  });

  it("não apaga o que foi escrito depois de reabrir durante o envio", () => {
    const avisado = vi.fn();
    const parar = aoDescartarRascunho("x", avisado);
    guardarRascunho("x", texto("versão nova"));
    descartarRascunho("x", texto("versão enviada"));
    expect(lerRascunho("x").comentario).toBe("versão nova");
    expect(avisado).not.toHaveBeenCalled();
    parar();
  });

  it("funciona com o armazenamento bloqueado ou com dado estragado", () => {
    gaveta.set("oasis.reporte_rascunho.k", "{quebrado");
    expect(lerRascunho("k")).toEqual(RASCUNHO_VAZIO);
    vi.stubGlobal("sessionStorage", { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } });
    guardarRascunho("z", texto("oi"));
    expect(lerRascunho("z").comentario).toBe("oi");
  });

  it("limpar dados e trocar de usuário apagam os rascunhos, que podem ter e-mail", () => {
    guardarRascunho("x", texto("oi"));
    apagarRascunhos();
    expect(gaveta.size).toBe(0);
    expect(lerRascunho("x")).toEqual(RASCUNHO_VAZIO);
    const app = readFileSync(new URL("../src/ui/App.tsx", import.meta.url), "utf8");
    for (const f of ["handleLimparDados", "handleTrocarUsuario"]) {
      expect(app.split(`function ${f}() {`)[1].split("\n  }")[0]).toContain("apagarRascunhos()");
    }
  });
});
