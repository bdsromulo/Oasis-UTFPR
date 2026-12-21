import "./comOfertas";
import { describe, expect, it } from "vitest";
import { CURSOS, semestresDoCurso } from "../src/domain/dadosCurso";
import { desempatarPorExtensao } from "../src/domain/motor/desempateExtensao";
import { simularFormatura } from "../src/domain/motor/simuladorFormatura";
import type { Matriz, OfertaSemestre, PerfilAluno } from "../src/domain/tipos";

/**
 * TASK-56. Entre candidatas realmente equivalentes, a projeção prefere a que
 * embute mais extensão. Fora do empate, nada muda.
 */

interface Item {
  codigo: string;
  total: number;
  exigencia: string | null;
  ext: number;
}

const item = (codigo: string, total: number, exigencia: string | null, ext: number): Item => ({
  codigo,
  total,
  exigencia,
  ext,
});
// a prioridade do simulador, reduzida ao que importa aqui: maior carga primeiro
const porCarga = (a: Item, b: Item) => b.total - a.total;
const ordenar = (lista: Item[]) =>
  desempatarPorExtensao(
    [...lista].sort(porCarga),
    porCarga,
    (x) => x.exigencia,
    (x) => x.ext,
  ).map((x) => x.codigo);

describe("desempate pela extensão", () => {
  it("põe na frente a de mais extensão quando o resto empata", () => {
    expect(ordenar([item("ELH05", 60, "hum", 0), item("CAART02", 60, "hum", 60)])).toEqual(["CAART02", "ELH05"]);
  });

  it("nunca troca carga maior por extensão", () => {
    // 90h sem extensão continua antes de 60h toda de extensão: não é empate
    expect(ordenar([item("A", 90, "hum", 0), item("B", 60, "hum", 60)])).toEqual(["A", "B"]);
  });

  it("não troca de lugar candidatas de exigências diferentes", () => {
    expect(ordenar([item("OPC", 60, "opcoes:1", 0), item("HUM", 60, "hum", 60)])).toEqual(["OPC", "HUM"]);
  });

  it("cada exigência reordena só as próprias posições dentro do empate", () => {
    const lista = [
      item("H1", 60, "hum", 0),
      item("O1", 60, "opcoes:1", 0),
      item("H2", 60, "hum", 60),
      item("O2", 60, "opcoes:1", 30),
    ];
    expect(ordenar(lista)).toEqual(["H2", "O2", "H1", "O1"]);
  });

  it("obrigatória, sem exigência de escolha, fica onde estava", () => {
    expect(ordenar([item("OBR1", 60, null, 0), item("OBR2", 60, null, 60)])).toEqual(["OBR1", "OBR2"]);
  });

  it("entre extensões iguais mantém a ordem que já havia", () => {
    expect(ordenar([item("X", 60, "hum", 60), item("Y", 60, "hum", 60), item("Z", 60, "hum", 0)])).toEqual([
      "X",
      "Y",
      "Z",
    ]);
  });
});

function perfilVazio(matriz: number): PerfilAluno {
  return {
    nome: "ALUNO SINTÉTICO",
    matricula: "0000000",
    curso: "curso sintético",
    matriz,
    periodo: 1,
    coefAbsoluto: null,
    coefNormalizado: null,
    ingresso: "1/2026",
    cursadas: [],
    aprovadas: new Set<string>(),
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

const curso = (n: number) => CURSOS.find((c) => c.matriz.matriz === n)!;
const codigos = (sim: ReturnType<typeof simularFormatura>) =>
  new Set(sim.semestres.flatMap((s) => s.disciplinas.map((d) => d.codigo)));
const extensaoQueFalta = (sim: ReturnType<typeof simularFormatura>) =>
  sim.pendencias.find((p) => p.tipo === "extensao")?.faltante;

/**
 * Oferta em que toda disciplina da matriz tem uma turma sem horário. Sem choque
 * de turma, a escolha entre candidatas depende só da ordem de prioridade, e é
 * isso que estes testes querem medir.
 */
function ofertaLivre(m: Matriz, semestre: string): OfertaSemestre {
  return {
    curso: "sintético",
    semestre,
    fonte: "sintética",
    disciplinas: m.disciplinas.map((d) => ({
      codigo: d.codigo,
      nome: d.nome,
      aulas_semanais_presenciais: null,
      aulas_semanais_assincronas: null,
      horas_semestrais_extensionistas: null,
      turmas: [
        {
          codigo: "S01",
          enquadramento: "",
          vagas_total: 40,
          vagas_calouros: 0,
          reserva: "",
          prioridade_cursos: [],
          horarios: [],
          professores_raw: "",
          optativa_matrizes: [],
          optativa: false,
        },
      ],
    })),
  };
}

const simularLivre = (m: Matriz) =>
  simularFormatura(perfilVazio(m.matriz), m, [ofertaLivre(m, "2026-1"), ofertaLivre(m, "2026-2")], {
    ritmo: 6,
    semestreInicial: "2026-2",
    horizonte: 24,
  });

/** A mesma matriz com as disciplinas na ordem inversa. */
const invertida = (m: Matriz): Matriz => ({ ...m, disciplinas: [...m.disciplinas].reverse() });

describe("968: conjunto 1215 com a oferta real", () => {
  it("fecha as humanidades com CAART02 no lugar de ELH05, sem mudar a formatura", () => {
    const c = curso(968);
    const ofertas = semestresDoCurso(c)
      .map((s) => c.ofertas[s])
      .filter(Boolean);
    const sim = simularFormatura(perfilVazio(968), c.matriz, ofertas, {
      ritmo: 4,
      semestreInicial: "2026-2",
      horizonte: 24,
    });
    const cods = codigos(sim);
    // as duas têm 60h, período 2 e nenhum pré-requisito. CAART02 embute 60h de
    // extensão, ELH05 nenhuma. Antes do desempate entrava ELH05 e faltavam 315h.
    expect(cods.has("CAART02")).toBe(true);
    expect(cods.has("ELH05")).toBe(false);
    expect(extensaoQueFalta(sim)).toBe(255);
    expect(sim.semestres).toHaveLength(17);
    expect(sim.requisitos.find((r) => r.id === "humanidades")?.exigido).toBe(210);
  });
});

describe("a ordem da matriz não decide quanta extensão sobra", () => {
  it.each([973, 981])("matriz %i dá o mesmo resultado em qualquer ordem", (n) => {
    const m = curso(n).matriz;
    const normal = simularLivre(m);
    const inversa = simularLivre(invertida(m));
    expect(extensaoQueFalta(inversa)).toBe(extensaoQueFalta(normal));
    expect(inversa.semestres).toHaveLength(normal.semestres.length);
  });

  it("973: a projeção fica com as 360h de extensão de fora, e não 420h", () => {
    // na ordem inversa e sem o desempate, sobravam 420h
    expect(extensaoQueFalta(simularLivre(invertida(curso(973).matriz)))).toBe(360);
  });

  it("981: entre FCH7XF e FCH7XB, de 45h cada, a projeção leva a extensionista", () => {
    const sim = simularLivre(invertida(curso(981).matriz));
    const cods = codigos(sim);
    expect(cods.has("FCH7XB")).toBe(true);
    expect(cods.has("FCH7XF")).toBe(false);
    // sem o desempate sobravam 210h
    expect(extensaoQueFalta(sim)).toBe(165);
  });
});
