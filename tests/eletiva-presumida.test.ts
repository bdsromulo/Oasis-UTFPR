import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import matriz981 from "../data/matriz-981.json";
import matriz844 from "../data/eng-comp/matriz-844.json";
import { carregarCargasDoCampus, codigosForaDaMatriz, SEMESTRES_DO_CAMPUS } from "../src/domain/cargasDoCampus";
import { perfilComPresuncao } from "../src/domain/motor/presuncao";
import { montarPainel, progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import { simularFormatura } from "../src/domain/motor/simuladorFormatura";
import { SEMESTRE_CORRENTE } from "../src/domain/semestres";
import type { Matriz, PerfilAluno } from "../src/domain/tipos";
import { PainelAprovacaoPresumida } from "../src/ui/telas/PainelAprovacaoPresumida";

/**
 * Eletiva de outro curso presumida como aprovada (TASK-80, segunda etapa).
 *
 * Ela não está na matriz e o histórico não traz a carga de matéria em curso,
 * então somava 0h e ainda era listada entre as obrigatórias. A carga agora vem
 * do índice do câmpus.
 */
const bsi = matriz981 as unknown as Matriz;
const DE_FORA = "ELN8CB"; // Virtualização, 60h, fora da matriz 981
const DO_POOL = "QB54B"; // 30h, no conjunto 1199 (Eletivas) da 981

function perfil(codigo: string, faltante = 75, semestre: string | null = SEMESTRE_CORRENTE): PerfilAluno {
  const aprovada = 105 - faltante;
  return {
    nome: "FULANO DE TAL",
    matricula: "0000000",
    curso: "BSI",
    matriz: 981,
    periodo: 5,
    coefAbsoluto: 0.8,
    coefNormalizado: 0.75,
    ingresso: "2023/1",
    cursadas: [],
    aprovadas: new Set<string>(),
    matriculadas: [{ codigo, nome: "Nome No Histórico", turma: "N11", situacao: "Cursando", semestre }],
    obrigatoriasFaltantes: [],
    dependencias: [],
    resumoConjuntos: [],
    eletivas: { chCursadaAprovada: aprovada, chFaltante: faltante, chValidada: aprovada, chTotal: 105 },
    extensao: null,
    resumoGeral: {
      obrigatorias: { total: 2005, aprovada: 0, faltante: 2005, cursada: 0, aprovadaTotal: 0 },
      optativas: { total: 840, aprovada: 0, faltante: 840, cursada: 0, aprovadaTotal: 0 },
      eletivas: { total: 105, aprovada: aprovada, faltante, cursada: aprovada, aprovadaTotal: aprovada },
    },
    avisos: [],
  };
}

const cargas = new Map<string, number | null>([[DE_FORA, 60]]);

describe("carga das matérias de fora da matriz", () => {
  it("separa só as matrículas ativas que a matriz não conhece", () => {
    const p = perfil(DE_FORA);
    p.matriculadas.push(
      { codigo: "ICSE30", nome: "Engenharia De Software", turma: "S73", situacao: "Cursando" },
      { codigo: "QB70J", nome: "Ciências Do Ambiente", turma: "S11", situacao: "Cancelado" },
    );
    expect(codigosForaDaMatriz(p, bsi)).toEqual([DE_FORA]);
    expect(codigosForaDaMatriz(null, bsi)).toEqual([]);
  });

  it("lê a carga no índice do semestre da matrícula", async () => {
    const r = await carregarCargasDoCampus([DE_FORA], "2026-2");
    expect(r.get(DE_FORA)).toBe(60);
  });

  it("procura nos outros semestres quando o da matrícula não tem a disciplina", async () => {
    const { default: antigo } = await import("../data/ofertas/curitiba/2025-1/indice.json");
    const { default: atual } = await import("../data/ofertas/curitiba/2026-2/indice.json");
    const hoje = new Set(atual.disciplinas.map((d) => d.codigo));
    const sumida = antigo.disciplinas.find((d) => !hoje.has(d.codigo) && d.carga_horaria)!;
    const r = await carregarCargasDoCampus([sumida.codigo], "2026-2");
    expect(r.get(sumida.codigo)).toBeGreaterThan(0);
  });

  it("devolve null para o que não existe na base e aceita semestre desconhecido", async () => {
    const r = await carregarCargasDoCampus(["XXX999", DE_FORA], "2019-1");
    expect(r.get("XXX999")).toBeNull();
    expect(r.get(DE_FORA)).toBe(60);
  });

  it("conhece os semestres publicados, do mais novo para o mais antigo", () => {
    expect(SEMESTRES_DO_CAMPUS.slice(-4)).toEqual(["2026-2", "2026-1", "2025-2", "2025-1"]);
  });
});

describe("efeito da eletiva presumida", () => {
  it("soma a carga em eletivas e não toca nas obrigatórias", () => {
    const base = perfil(DE_FORA);
    const p = perfilComPresuncao(base, [DE_FORA], bsi, cargas)!;
    expect(p.eletivas).toEqual({ chCursadaAprovada: 90, chFaltante: 15, chValidada: 90, chTotal: 105 });
    expect(p.resumoGeral!.eletivas).toEqual({ total: 105, aprovada: 90, faltante: 15, cursada: 90, aprovadaTotal: 90 });
    expect(p.resumoGeral!.obrigatorias).toEqual(base.resumoGeral!.obrigatorias);
    expect(p.resumoGeral!.optativas).toEqual(base.resumoGeral!.optativas);
    expect(montarPainel(p, bsi).eletivas!.cumprido).toBe(90);
    expect(progressoGlobalDoCurso(p, bsi).cumprido).toBe(progressoGlobalDoCurso(base, bsi).cumprido + 60);
  });

  it("respeita o teto: o que passa da exigência não vira progresso", () => {
    const p = perfilComPresuncao(perfil(DE_FORA, 15), [DE_FORA], bsi, cargas)!;
    expect(p.eletivas).toEqual({ chCursadaAprovada: 150, chFaltante: 0, chValidada: 105, chTotal: 105 });
    expect(p.resumoGeral!.eletivas.aprovada).toBe(105);
    expect(p.resumoGeral!.eletivas.aprovadaTotal).toBe(150);
  });

  it("marca a cursada como eletiva, com a carga do câmpus", () => {
    const c = perfilComPresuncao(perfil(DE_FORA), [DE_FORA], bsi, cargas)!.cursadas[0];
    expect(c).toMatchObject({ codigo: DE_FORA, origem: "eletiva", cht: 60, presumida: true });
  });

  it("eletiva do conjunto de eletivas da matriz vai para eletivas, e não para optativas", () => {
    const base = perfil(DO_POOL);
    const p = perfilComPresuncao(base, [DO_POOL], bsi)!;
    expect(p.eletivas!.chFaltante).toBe(45);
    expect(p.resumoGeral!.optativas).toEqual(base.resumoGeral!.optativas);
    expect(p.cursadas[0].origem).toBe("eletiva");
  });

  it("sem a carga conhecida não inventa horas, e continua eletiva", () => {
    const base = perfil(DE_FORA);
    const p = perfilComPresuncao(base, [DE_FORA], bsi)!;
    expect(p.eletivas).toEqual(base.eletivas);
    expect(p.cursadas[0]).toMatchObject({ origem: "eletiva", cht: null });
  });

  it("não muta o perfil original e aceita curso sem bloco de eletivas", () => {
    const base = perfil(DE_FORA);
    perfilComPresuncao(base, [DE_FORA], bsi, cargas);
    expect(base.eletivas!.chFaltante).toBe(75);
    const sem = { ...perfil(DE_FORA), eletivas: null, resumoGeral: null };
    expect(perfilComPresuncao(sem, [DE_FORA], matriz844 as unknown as Matriz, cargas)!.eletivas).toBeNull();
  });

  it("a projeção de formatura deixa de cobrar as horas", () => {
    const base = perfil(DE_FORA);
    const p = perfilComPresuncao(base, [DE_FORA], bsi, cargas)!;
    const faltam = (x: PerfilAluno) => simularFormatura(x, bsi, [], { ritmo: 5, semestreInicial: "2027-1" }).horasRestantes;
    expect(faltam(p)).toBe(faltam(base) - 60);
  });
});

describe("painel de matérias em curso", () => {
  const html = (c?: Map<string, number | null>) =>
    renderToStaticMarkup(
      createElement(PainelAprovacaoPresumida, {
        perfil: perfil(DE_FORA), matriz: bsi, presumidas: [DE_FORA], onMudar: () => undefined, cargasDoCampus: c,
      }),
    );

  it("mostra a carga que veio do câmpus", () => {
    expect(html(cargas)).toContain("60h");
  });

  it("avisa quando a carga não foi encontrada, e só depois de procurar", () => {
    expect(html(new Map([[DE_FORA, null]]))).toContain("Carga não encontrada");
    expect(html(undefined)).not.toContain("Carga não encontrada");
  });
});
