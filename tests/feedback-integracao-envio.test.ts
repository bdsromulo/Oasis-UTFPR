import "./comOfertas";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BSI, CURSOS, ENG_COMP, semestresReaisDoCurso, type DadosCurso } from "../src/domain/dadosCurso";
import { montarContextoReporte, type ContextoReporte } from "../src/domain/feedback/contexto";
import {
  CATEGORIAS_GERAL,
  CATEGORIAS_MATERIA,
  enviarReporte,
  validarReporte,
  type AnexoCodificado,
  type EnvioReporte,
} from "../src/domain/feedback/envio";
import { conferirLimpeza, limparSavefile } from "../src/domain/feedback/savefileLimpo";
import { criarSavefile } from "../src/domain/savefile";
import type { DisciplinaCursada, PerfilAluno } from "../src/domain/tipos";
import { codificarArquivo, nomeDoAnexo } from "../src/ui/feedback/arquivos";

// Integração do envio. O site monta o contexto, o anexo e a cópia limpa com o
// código de verdade, e o corpo que sai do fetch passa pela validação do Apps
// Script (nucleo.js). Pega divergência entre o que o site gera e o que o script
// aceita, como um código de matéria fora da regex ou uma lista longa demais.

const nucleo = createRequire(import.meta.url)("../tools/apps-script/nucleo.js");

const SEM = "2026-2";
const VERSAO = "abc1234";
const AGORA = new Date("2026-12-16T15:00:00Z");
const NOME = "Estudante Fictício";
const RA = "1234567";

function cursada(over: Partial<DisciplinaCursada>): DisciplinaCursada {
  return {
    codigo: "ICSE40",
    nome: "Engenharia de Software 2",
    situacao: "aprovado",
    origem: "obrigatoria",
    media: 8.2,
    frequencia: 95,
    cht: 60,
    ano: 2025,
    semestre: 1,
    ...over,
  };
}

function perfilFicticio(): PerfilAluno {
  return {
    nome: NOME,
    matricula: RA,
    curso: "Sistemas de Informação",
    matriz: 981,
    periodo: 3,
    coefAbsoluto: 7.5,
    coefNormalizado: 0.75,
    ingresso: "2024/1",
    cursadas: [cursada({}), cursada({ codigo: "IF61C", situacao: "reprovado", media: 4.6, frequencia: 90 })],
    aprovadas: new Set(["ICSE40"]),
    matriculadas: [],
    obrigatoriasFaltantes: [],
    dependencias: [],
    resumoConjuntos: [],
    eletivas: null,
    extensao: null,
    resumoGeral: null,
    avisos: [],
  };
}

/** Cópia limpa do savefile, como o formulário gera quando o aluno liga a opção. */
function copiaLimpa(perfil: PerfilAluno | null): string {
  const limpo = limparSavefile(
    criarSavefile({
      perfil,
      preferencias: { curso: "bsi-981", matriz: "981", semestreAtivo: SEM },
      cestasPorSemestre: {},
      exclusoesPorSemestre: {},
      gradeAtiva: "A",
      gradeParaSimulador: null,
      ritmoSimulador: 5,
      exclusoesSimulador: { disciplinas: [], professores: [] },
    }),
  );
  const identidade = perfil ? { nome: perfil.nome, matricula: perfil.matricula } : null;
  expect(conferirLimpeza(identidade, limpo)).toEqual([]);
  return JSON.stringify(limpo);
}

async function anexoPng(nome = "print da grade.png"): Promise<AnexoCodificado> {
  // Assinatura de PNG e alguns bytes. O conteúdo não importa para a validação.
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5]);
  return codificarArquivo(new Blob([bytes], { type: "image/png" }), nome);
}

/** Mesmo molde do `montarEnvio` do formulário, com o tempo mínimo já cumprido. */
function envio(contexto: ContextoReporte, extra: Partial<EnvioReporte> = {}): EnvioReporte {
  const categorias = contexto.materia ? CATEGORIAS_MATERIA : CATEGORIAS_GERAL;
  return {
    tipo: "reporte",
    id: "11111111-2222-4333-8444-555555555555",
    ambiente: "producao",
    contexto,
    categoria: categorias[0].id,
    comentario: "O pré-requisito mostrado não bate com o que a coordenação informou.",
    email: "aluno@alunos.utfpr.edu.br",
    anexos: [],
    savefile: null,
    isca: "",
    abertoEm: AGORA.getTime() - 20000,
    enviadoEm: AGORA.getTime() - 5000,
    ...extra,
  };
}

/** O corpo exatamente como sai do fetch do site. */
async function corpoEnviado(e: EnvioReporte): Promise<{ corpo: unknown; tipo: string }> {
  let corpo: unknown = null;
  let tipo = "";
  const fetchFalso = (async (_url: string, init: RequestInit) => {
    corpo = JSON.parse(String(init.body));
    tipo = String((init.headers as Record<string, string>)["Content-Type"]);
    return new Response(JSON.stringify({ ok: true, id: e.id }));
  }) as typeof fetch;
  const resposta = await enviarReporte(e, "https://script.google.com/macros/s/teste/exec", fetchFalso);
  expect(resposta.ok).toBe(true);
  return { corpo, tipo };
}

function contextoDaFicha(curso: DadosCurso, codigo: string, semestre = SEM): ContextoReporte {
  return montarContextoReporte({
    origem: "catalogo",
    curso,
    semestre,
    codigo,
    selecao: { Semestre: semestre.replace("-", "."), Código: codigo },
    versao: VERSAO,
    agora: AGORA,
  });
}

describe("envio do site aceito pelo Apps Script", () => {
  const casos: { nome: string; contexto: () => ContextoReporte; naMatriz: boolean | null }[] = [
    { nome: "matéria da matriz", contexto: () => contextoDaFicha(BSI, "ICSE40"), naMatriz: true },
    // MAT7FZ só aparece na oferta de 2026-2 da Eng. Comp. 844, sem equivalência declarada.
    { nome: "código fora da matriz", contexto: () => contextoDaFicha(ENG_COMP, "MAT7FZ"), naMatriz: false },
    // EST70B é equivalente de EST70C na matriz 981.
    { nome: "código equivalente", contexto: () => contextoDaFicha(BSI, "EST70B"), naMatriz: true },
    { nome: "código sem cadastro", contexto: () => contextoDaFicha(BSI, "ZZZ999"), naMatriz: null },
    {
      nome: "reporte geral sem curso",
      contexto: () =>
        montarContextoReporte({
          origem: "outra",
          curso: null,
          semestre: null,
          selecao: { Tela: "Início" },
          versao: VERSAO,
          agora: AGORA,
        }),
      naMatriz: null,
    },
  ];

  it.each(casos)("$nome, com anexo e cópia limpa do perfil", async ({ contexto, naMatriz }) => {
    const ctx = contexto();
    expect(ctx.materia?.naMatriz ?? null).toBe(naMatriz);
    const e = envio(ctx, { anexos: [await anexoPng()], savefile: copiaLimpa(perfilFicticio()) });

    expect(validarReporte(e)).toEqual([]);
    const { corpo, tipo } = await corpoEnviado(e);
    expect(tipo).toMatch(/^text\/plain/);
    expect(nucleo.validarEnvioReporte(corpo, AGORA.getTime())).toEqual({ ok: true });
  });

  it("aceita a cópia do Modo Livre, com perfil nulo", async () => {
    const e = envio(contextoDaFicha(BSI, "ICSE40"), { savefile: copiaLimpa(null) });
    expect(validarReporte(e)).toEqual([]);
    const { corpo } = await corpoEnviado(e);
    expect(nucleo.validarEnvioReporte(corpo, AGORA.getTime())).toEqual({ ok: true });
  });

  it("aceita anexo de nome longo depois do corte do site", async () => {
    const nome = nomeDoAnexo(`${"n".repeat(300)}.png`, "image/png", "image/png");
    const e = envio(contextoDaFicha(BSI, "ICSE40"), { anexos: [await anexoPng(nome)] });
    expect(validarReporte(e)).toEqual([]);
    const { corpo } = await corpoEnviado(e);
    expect(nucleo.validarEnvioReporte(corpo, AGORA.getTime())).toEqual({ ok: true });
  });

  it("aceita três anexos, o máximo", async () => {
    const anexos = await Promise.all([anexoPng("a.png"), anexoPng("b.png"), anexoPng("c.png")]);
    const e = envio(contextoDaFicha(BSI, "ICSE40"), { anexos });
    expect(validarReporte(e)).toEqual([]);
    const { corpo } = await corpoEnviado(e);
    expect(nucleo.validarEnvioReporte(corpo, AGORA.getTime())).toEqual({ ok: true });
  });
});

describe("contexto de toda disciplina passa no Apps Script", () => {
  const RAIZ_DATA = fileURLToPath(new URL("../data", import.meta.url));
  function matrizesEmData(dir = RAIZ_DATA): string[] {
    return readdirSync(dir).flatMap((nome) => {
      const caminho = join(dir, nome);
      if (statSync(caminho).isDirectory()) return matrizesEmData(caminho);
      return /^matriz-\d+\.json$/.test(nome) ? [caminho] : [];
    });
  }

  it("cobre todas as matrizes de data/", () => {
    const emData = matrizesEmData()
      .map((arq) => (JSON.parse(readFileSync(arq, "utf8")) as { matriz: number }).matriz)
      .sort();
    expect(emData.length).toBeGreaterThan(0);
    expect(CURSOS.map((c) => c.matriz.matriz).sort()).toEqual(emData);
  });

  /** Recusas do script para cada código, como "981 ICSE40: código da matéria com formato inválido". */
  function recusas(curso: DadosCurso, codigos: Iterable<string>, semestre: string): string[] {
    const saida: string[] = [];
    for (const codigo of codigos) {
      const e = envio(contextoDaFicha(curso, codigo, semestre));
      const doSite = validarReporte(e);
      if (doSite.length > 0) saida.push(`${curso.matriz.matriz} ${codigo} (site): ${doSite.join(" ")}`);
      // Ida e volta pelo JSON, como no fetch.
      const r = nucleo.validarEnvioReporte(JSON.parse(JSON.stringify(e)), AGORA.getTime());
      if (!r.ok) saida.push(`${curso.matriz.matriz} ${codigo}: ${r.detalhe}`);
    }
    return saida;
  }

  it.each(CURSOS.map((c) => [c.matriz.matriz, c] as const))(
    "matriz %i, cada disciplina da matriz",
    (_n, curso) => {
      const codigos = curso.matriz.disciplinas.map((d) => d.codigo);
      expect(codigos.length).toBeGreaterThan(0);
      expect(recusas(curso, codigos, curso.semestrePadrao)).toEqual([]);
    },
  );

  it.each(CURSOS.map((c) => [c.matriz.matriz, c] as const))(
    "matriz %i, cada código ofertado em cada semestre, inclusive fora da matriz",
    (_n, curso) => {
      const falhas: string[] = [];
      for (const semestre of semestresReaisDoCurso(curso)) {
        const codigos = new Set(curso.ofertas[semestre].disciplinas.map((d) => d.codigo));
        falhas.push(...recusas(curso, codigos, semestre));
      }
      expect(falhas).toEqual([]);
    },
  );
});
