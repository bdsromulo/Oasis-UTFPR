import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buscarCursos, CAMPI, campusPorId, cursoDoCatalogo, CURSOS_MAPEADOS } from "../src/domain/catalogo";
import { CURSOS, carregarOfertasDoCurso, dadosDoCurso, ofertaDoSemestre, ofertasProntas, semestresDoCurso } from "../src/domain/dadosCurso";
import { unirSalasDoMesmoHorario } from "../src/domain/cursosSoOferta";
import { ehExtra, explicarPrevisao, preverOferta, semestresComMesmoHorario } from "../src/domain/motor/previsaoOferta";
import type { DisciplinaOfertada, OfertaSemestre, Turma } from "../src/domain/tipos";
import { MATRIZES_DO_CURSO } from "../src/ui/telas/Checkin";

describe("catálogo dos câmpus", () => {
  it("traz os 13 câmpus, com Curitiba coletado", () => {
    expect(CAMPI).toHaveLength(13);
    expect(campusPorId("curitiba")?.semestres).toEqual(["2025-1", "2025-2", "2026-1", "2026-2"]);
  });

  it("não lista idioma nem atividade como curso", () => {
    const nomes = CAMPI.flatMap((c) => c.cursos.map((x) => x.nome));
    for (const nome of nomes) {
      expect(nome).not.toMatch(/^(Alemão|Espanhol|Francês|Inglês|Italiano|Língua |Português para|Atividades )/);
    }
    // Licenciatura em Letras e o técnico integrado são cursos de verdade.
    expect(nomes).toContain("Licenciatura em Letras Inglês");
    expect(nomes).toContain("Técnico Integrado em Informática para Internet");
  });

  it("todo curso com semestre declarado tem o arquivo publicado", () => {
    for (const campus of CAMPI.filter((c) => c.semestres.length > 0)) {
      for (const semestre of readdirSync(`data/ofertas/${campus.id}`)) {
        const arquivos = new Set(readdirSync(`data/ofertas/${campus.id}/${semestre}`));
        for (const c of campus.cursos.filter((x) => x.semestres.includes(semestre))) {
          expect(arquivos, `${campus.id} ${semestre}`).toContain(`${c.codigo}.json`);
        }
      }
    }
  });

  it("busca por palavras, sem acento, e pelo código", () => {
    const ct = campusPorId("curitiba")!;
    expect(buscarCursos(ct, "quimica licenciatura").map((c) => c.codigo)).toEqual(["278"]);
    expect(buscarCursos(ct, "39").map((c) => c.codigo)).toEqual(["39"]);
    expect(buscarCursos(ct, "").length).toBe(ct.cursos.length);
  });

  it("os cursos mapeados existem no catálogo e têm matriz para escolher", () => {
    for (const [id, chave] of Object.entries(CURSOS_MAPEADOS)) {
      expect(cursoDoCatalogo(id), id).not.toBeNull();
      expect(MATRIZES_DO_CURSO[chave], chave).toBeDefined();
    }
    expect(new Set(Object.values(CURSOS_MAPEADOS))).toEqual(new Set(Object.keys(MATRIZES_DO_CURSO)));
  });
});

describe("curso da Tier 3", () => {
  it("abre qualquer curso de Curitiba com turma, no semestre de planejamento", async () => {
    for (const c of campusPorId("curitiba")!.cursos) {
      const curso = dadosDoCurso(`curitiba-${c.codigo}`);
      expect(curso.soOferta, c.nome).toBe(true);
      expect(curso.matriz.disciplinas).toEqual([]);
      await carregarOfertasDoCurso(curso);
      expect(ofertasProntas(curso)).toBe(true);
      expect(Object.keys(curso.ofertas).sort()).toEqual(campusPorId("curitiba")!.semestres);
      for (const s of c.semestres) expect(curso.ofertas[s].disciplinas.length, `${c.nome} ${s}`).toBeGreaterThan(0);
      expect(semestresDoCurso(curso)[0]).toBe("2027-1");
      expect(ofertaDoSemestre(curso, "2027-1").semestre).toBe("2026-1");
    }
  });

  it("devolve sempre o mesmo objeto e não entra na lista dos mapeados", () => {
    expect(dadosDoCurso("curitiba-39")).toBe(dadosDoCurso("curitiba-39"));
    expect(CURSOS.some((c) => c.soOferta)).toBe(false);
  });

  it("id desconhecido ou de câmpus sem turmas cai no curso padrão", () => {
    expect(dadosDoCurso("curitiba-99999").id).toBe("bsi-981");
    const semTurma = CAMPI.find((c) => c.semestres.length === 0);
    if (semTurma) expect(dadosDoCurso(`${semTurma.id}-${semTurma.cursos[0].codigo}`).id).toBe("bsi-981");
  });
});

const turma = (codigo: string, horarios: string[]): Turma =>
  ({
    codigo,
    horarios: horarios.map((h) => ({ dia: Number(h[0]), turno: h[1], aula: Number(h[2]), sala: null, sede: "Centro" })),
  }) as unknown as Turma;
const materia = (codigo: string, ...turmas: Turma[]): DisciplinaOfertada =>
  ({ codigo, nome: codigo, turmas }) as unknown as DisciplinaOfertada;
const oferta = (semestre: string, ...disciplinas: DisciplinaOfertada[]): OfertaSemestre => ({
  curso: "X",
  semestre,
  fonte: "teste",
  disciplinas,
});

describe("previsão de oferta", () => {
  const t = turma("S1", ["2M1", "2M2"]);
  const ofertas = {
    "2026-2": oferta("2026-2", materia("SEMPRE", t), materia("PAR", t), materia("SO262", t)),
    "2026-1": oferta("2026-1", materia("SEMPRE", t), materia("IMPAR", t), materia("SO261", t), materia("VAZIA")),
    "2025-2": oferta("2025-2", materia("PAR", t), materia("SO252", t)),
    "2025-1": oferta("2025-1", materia("SEMPRE", turma("S9", ["3T1"])), materia("IMPAR", t), materia("SO251", t)),
  };
  const { oferta: prevista, previsoes } = preverOferta(ofertas["2026-1"], ofertas);

  it("classifica pelo que aconteceu nos quatro semestres", () => {
    const niveis = Object.fromEntries([...previsoes].map(([c, p]) => [c, p.nivel]));
    expect(niveis).toEqual({
      SEMPRE: "muito-provavel",
      IMPAR: "so-na-paridade",
      SO261: "incerta",
      PAR: "pode-abrir",
      SO262: "pode-abrir",
      SO252: "pouco-provavel",
      SO251: "pouco-provavel",
    });
  });

  it("explica cada etiqueta com os semestres que a decidiram", () => {
    const dica = (codigo: string) => explicarPrevisao(previsoes.get(codigo)!);
    expect(dica("SEMPRE")).toMatch(/^Muito provável porque abriu em 2026\.1 e em 2026\.2\..*95 de cada 100/);
    expect(dica("SO261")).toMatch(/^Possível porque abriu em 2026\.1, mas não abriu em 2026\.2\..*29 de cada 100/);
    expect(dica("IMPAR")).toMatch(/^Provável porque abriu em 2025\.1 e 2026\.1 e em nenhum semestre par/);
    expect(dica("PAR")).toMatch(/^Possível porque abriu em 2026\.2, mas não em 2026\.1\..*53 de cada 100/);
    expect(dica("SO252")).toMatch(/^Improvável porque não abriu em 2026\.1 nem em 2026\.2\. A última vez foi em 2025\.2\..*12 de cada 100/);
  });

  it("usa as turmas do espelho e, nas extras, as do semestre mais novo", () => {
    expect(previsoes.get("SEMPRE")?.origem).toBe("2026-1");
    expect(previsoes.get("PAR")).toMatchObject({ origem: "2026-2", abriuEm: ["2025-2", "2026-2"] });
    expect(ehExtra(previsoes.get("PAR"))).toBe(true);
    expect(ehExtra(previsoes.get("SEMPRE"))).toBe(false);
  });

  it("a oferta prevista mantém o semestre do espelho e não traz matéria sem turma", () => {
    expect(prevista.semestre).toBe("2026-1");
    expect(prevista.disciplinas.map((d) => d.codigo).sort()).toEqual([...previsoes.keys()].sort());
  });

  it("diz em que outros semestres o horário se repetiu", () => {
    expect(semestresComMesmoHorario(ofertas, "SEMPRE", t, "2026-1")).toEqual(["2026-2"]);
    expect(semestresComMesmoHorario(ofertas, "IMPAR", t, "2026-1")).toEqual(["2025-1"]);
    expect(semestresComMesmoHorario(ofertas, "IMPAR", turma("X", []), "2026-1")).toEqual([]);
  });
});

describe("salas simultâneas fora de Curitiba", () => {
  it("une as salas de um mesmo horário e mantém os horários distintos", () => {
    const h = (dia: number, aula: number, sala: string | null) => ({ dia, turno: "M" as const, aula, sala, sede: "" as const });
    const oferta = {
      curso: "x", semestre: "2026-1", fonte: "x",
      disciplinas: [{ codigo: "EE67E", nome: "Instrumentação", turmas: [{ codigo: "EE71", horarios: [
        h(3, 4, "K002"), h(3, 4, "V1-006"), h(3, 4, "V1-007"), h(3, 5, "V1-007"), h(3, 5, "K002"), h(3, 5, "K002"), h(4, 2, null),
      ] }] }],
    } as unknown as OfertaSemestre;
    unirSalasDoMesmoHorario(oferta);
    expect(oferta.disciplinas[0].turmas[0].horarios.map((x) => `${x.dia}M${x.aula} ${x.sala}`)).toEqual([
      "3M4 K002, V1-006, V1-007",
      "3M5 V1-007, K002",
      "4M2 null",
    ]);
  });
});
