import "./comOfertas";
import { describe, expect, it } from "vitest";
import {
  ENG_CONTROLE,
  CURSOS,
  carregarOfertasHistoricasMecatronica,
  semestresReaisDoCurso,
} from "../src/domain/dadosCurso";
import { descricaoDoCurso, grupoOpcaoDe } from "../src/domain/cursos";
import { cargaPelasAulas } from "../src/domain/motor/aulasOferta";
import { estagiosDaMatriz } from "../src/domain/motor/componentesRegistro";
import { listarElegiveis } from "../src/domain/motor/elegiveis";
import { gerarSugestaoGrade } from "../src/domain/motor/grade-magica";
import { criarMapaIdentidade } from "../src/domain/motor/identidade";
import { calcularProgressoMateria } from "../src/domain/motor/progressoGrade";
import { gradeFixadaDaSelecao, simularFormatura } from "../src/domain/motor/simuladorFormatura";
import type { DisciplinaMatriz, Matriz, OfertaSemestre, PerfilAluno } from "../src/domain/tipos";

// Regras que a bateria de testes de 12/2026 encontrou quebradas. Cada caso vale
// para todos os cursos com matriz, porque os erros apareciam só em alguns.

const porMatriz = (n: number) => CURSOS.find((c) => c.matriz.matriz === n)!;
const ofertasDe = (c: (typeof CURSOS)[number]) => semestresReaisDoCurso(c).map((s) => c.ofertas[s]);
const LIVRE = {
  estrategia: "adiantar_maximo" as const,
  naoManha: false,
  naoTarde: false,
  naoNoite: false,
  sedeCentro: true,
  sedeEcoville: true,
  sedeNeoville: true,
};

describe("identidade das matérias", () => {
  for (const c of CURSOS) {
    it(`${c.matriz.matriz}: código próprio da matriz nunca vira outra matéria`, () => {
      const mapa = criarMapaIdentidade(c.matriz);
      const trocadas = c.matriz.disciplinas
        .filter((d) => mapa.resolver(d.codigo) !== d.codigo || mapa.canonicoDaOferta(d.codigo, d.nome) !== d.codigo)
        .map((d) => `${d.codigo} vira ${mapa.canonicoDaOferta(d.codigo, d.nome)}`);
      expect(trocadas).toEqual([]);
    });
  }

  it("a turma aberta com o código de uma matéria da matriz pertence só a ela", async () => {
    await carregarOfertasHistoricasMecatronica();
    for (const c of CURSOS) {
      const proprios = new Set(c.matriz.disciplinas.map((d) => d.codigo));
      for (const o of ofertasDe(c)) {
        for (const e of listarElegiveis(null, c.matriz, o)) {
          const origem = e.oferta?.codigo;
          if (!origem || !proprios.has(origem) || origem === e.disciplina.codigo) continue;
          // só vale emprestar a turma quando a matriz declara a equivalência
          expect(e.disciplina.equivalentes.map((x) => x.codigo), `${c.matriz.matriz} ${e.disciplina.codigo}`).toContain(origem);
        }
      }
    }
  });

  it("a grade levada ao Simulador guarda a matéria que o aluno escolheu", () => {
    const c = porMatriz(973);
    const o = c.ofertas["2026-2"];
    const turma = o.disciplinas.find((d) => d.codigo === "MEC7AF")!.turmas[0].codigo;
    const g = gradeFixadaDaSelecao("2026-2", o, [{ codDisciplina: "MEC7AF", codTurma: turma }], c.matriz);
    expect(g.itens[0].codigoMatriz).toBe("MEC7AF");
  });
});

describe("carga horária", () => {
  it("nenhuma matéria da matriz fica com 0h, tirando o ENADE", () => {
    for (const c of CURSOS) {
      const zeradas = c.matriz.disciplinas.filter((d) => !d.horas.total && !d.codigo.startsWith("ENADE"));
      expect(zeradas.map((d) => d.codigo), String(c.matriz.matriz)).toEqual([]);
    }
  });

  it("oferta sem aulas no cabeçalho usa os horários da turma", () => {
    const h = (aula: number) => ({ dia: 2, turno: "T", aula, sala: "B-101" });
    const d = { aulas_semanais_presenciais: 0, aulas_semanais_assincronas: null, turmas: [{ horarios: [h(1), h(2), h(3), h(4)] }] };
    expect(cargaPelasAulas(d as never)).toBe(60);
    expect(cargaPelasAulas({ ...d, turmas: [{ horarios: [] }] } as never)).toBeNull();
  });
});

describe("estágio no detalhe da matéria", () => {
  for (const c of CURSOS) {
    it(`${c.matriz.matriz}: mostra a carga da matriz e reconhece o que já foi feito`, () => {
      const estagios = estagiosDaMatriz(c.matriz);
      const total = estagios.reduce((a, e) => a + e.horas, 0);
      expect(estagios.length).toBeGreaterThan(0);
      const perfil = {
        cursadas: [], matriculadas: [], resumoConjuntos: [],
        aprovadas: new Set(estagios.map((e) => e.codigo)),
      } as unknown as PerfilAluno;
      const p = calcularProgressoMateria(estagios[0].codigo, estagios[0].nome, 0, perfil, c.matriz);
      expect(p).toMatchObject({ categoriaId: "estagio", exigido: total, cumpridoBase: total });
    });
  }
});

describe("Sugestão de Grade", () => {
  it("completar uma grade não repete a matéria que já está nela", () => {
    for (const c of [ENG_CONTROLE, porMatriz(823), porMatriz(962)]) {
      for (const o of ofertasDe(c)) {
        const base = gerarSugestaoGrade(null, c.matriz, o, LIVRE);
        const mapa = criarMapaIdentidade(c.matriz);
        // completa a partir de cada turma da oferta, uma por vez
        for (const d of o.disciplinas.filter((x) => x.turmas.some((t) => t.horarios.length))) {
          const inicio = [{ codDisciplina: d.codigo, codTurma: d.turmas[0].codigo }];
          const s = gerarSugestaoGrade(null, c.matriz, o, LIVRE, inicio);
          const materias = s.map((x) =>
            mapa.canonicoDaOferta(x.codDisciplina, o.disciplinas.find((y) => y.codigo === x.codDisciplina)!.nome),
          );
          expect(new Set(materias).size, `${c.matriz.matriz} ${o.semestre} ${d.codigo}`).toBe(materias.length);
        }
        expect(base.length).toBeGreaterThan(0);
      }
    }
  }, 60_000);

  it("excluir pelo código da oferta tira a matéria, mesmo aberta como equivalente", () => {
    for (const c of CURSOS) {
      const o = c.ofertas["2026-2"];
      for (const s of gerarSugestaoGrade(null, c.matriz, o, LIVRE)) {
        const d = o.disciplinas.find((x) => x.codigo === s.codDisciplina)!;
        const mapa = criarMapaIdentidade(c.matriz);
        const nova = gerarSugestaoGrade(null, c.matriz, o, { ...LIVRE, disciplinasExcluidas: [{ codigo: d.codigo, nome: d.nome }] });
        const alvo = mapa.canonicoDaOferta(d.codigo, d.nome);
        const sobrou = nova.filter((x) => mapa.canonicoDaOferta(x.codDisciplina, o.disciplinas.find((y) => y.codigo === x.codDisciplina)!.nome) === alvo);
        expect(sobrou, `${c.matriz.matriz} excluiu ${d.codigo}`).toEqual([]);
      }
    }
  }, 60_000);
});

describe("Simulador de Formatura", () => {
  it("968: não anuncia a formatura com grupo de opções em aberto", () => {
    const c = porMatriz(968);
    const m = c.matriz;
    const desc = descricaoDoCurso(m);
    // Grupo em que nenhuma matéria restante tem turma conhecida.
    for (const g of desc.gruposOpcao!) {
      const doGrupo = new Set(m.disciplinas.filter((d) => grupoOpcaoDe(desc, d.conjunto) === g).map((d) => d.codigo));
      const semOferta: OfertaSemestre[] = ofertasDe(c).map((o) => ({
        ...o,
        disciplinas: o.disciplinas.filter((d) => !doGrupo.has(criarMapaIdentidade(m).canonicoDaOferta(d.codigo, d.nome))),
      }));
      const r = simularFormatura(null, m, semOferta, { ritmo: 6, semestreInicial: "2027-1", horizonte: 30 });
      const horas = r.semestres.flatMap((s) => s.disciplinas).filter((d) => grupoOpcaoDe(desc, d.conjunto) === g).reduce((a, d) => a + d.horas, 0);
      if (r.semestreFormatura) expect(horas, `grupo ${g}`).toBeGreaterThanOrEqual(m.conjuntos[String(g)].ch);
    }
  });

  it("968: cursa o pré-requisito que mora num grupo já fechado", () => {
    // Programação de Computador fechada por equivalência de horas, sem a ELB21,
    // que é pré-requisito de Estrutura de Dados e de Síntese.
    const c = porMatriz(968);
    const m = c.matriz;
    const g = grupoOpcaoDe(descricaoDoCurso(m), m.disciplinas.find((d) => d.codigo === "ELB21")!.conjunto)!;
    const perfil = {
      nome: "Teste", curso: m.curso, matriz: 968, periodo: 3, cursadas: [], matriculadas: [], dependencias: [],
      aprovadas: new Set<string>(), obrigatoriasFaltantes: [], eletivas: null, extensao: null, resumoGeral: null, avisos: [],
      resumoConjuntos: [{ conjunto: String(g), nome: "", chObrigatoria: m.conjuntos[String(g)].ch, chCursadaAprovada: m.conjuntos[String(g)].ch, chFaltante: 0, chValidada: 0 }],
    } as unknown as PerfilAluno;
    const r = simularFormatura(perfil, m, ofertasDe(c), { ritmo: 6, semestreInicial: "2027-1", horizonte: 30 });
    expect(r.semestres.flatMap((s) => s.disciplinas.map((d) => d.codigo))).toContain("ELB21");
    expect(r.semestreFormatura).not.toBeNull();
  });

  it("matéria presa a um semestre em que nada mais cabe volta ao plano e é explicada", () => {
    const horas = (total: number) => ({ ad: total, chext: 0, chead: 0, total });
    const d = (codigo: string, prerequisitos: string[]): DisciplinaMatriz => ({
      codigo, nome: codigo, periodo: 1, conjunto: null, modelo: "padrão", horas: horas(60),
      aulas_semanais: { teoricas: 4, praticas: 0, total: 4, aps: 0, apcc: 0 }, prerequisitos, equivalentes: [],
    });
    const m = {
      ...porMatriz(981).matriz, conjuntos: {}, disciplinas: [d("AAA10", []), d("BBB10", ["AAA10"])],
      cargas: { ...porMatriz(981).matriz.cargas, obrigatorias: 120, optativas: 0, extensao: 0, eletiva: 0 },
      matriz: 844,
    } as Matriz;
    const oferta = (semestre: string, cods: string[]) => ({
      semestre, disciplinas: cods.map((codigo) => ({ codigo, nome: codigo, aulas_semanais_presenciais: 4, turmas: [{ codigo: "S1", horarios: [], professores: [] }] })),
    }) as unknown as OfertaSemestre;
    // AAA10 só abre no segundo semestre. Presa a 2027/1, ninguém é elegível lá.
    const r = simularFormatura(null, m, [oferta("2026-1", []), oferta("2026-2", ["AAA10", "BBB10"])], {
      ritmo: 6, semestreInicial: "2027-1", horizonte: 12, fixacoesPorSemestre: { "2027-1": ["AAA10"] },
    });
    const plano = r.semestres.flatMap((s) => s.disciplinas.map((x) => x.codigo));
    expect(plano).toContain("AAA10");
    expect(plano).toContain("BBB10");
    expect(r.exclusoesImpossiveis.find((x) => x.alvo === "AAA10")?.motivo).toMatch(/não cabe/);
  });
});
