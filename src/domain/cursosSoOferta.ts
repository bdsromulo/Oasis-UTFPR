// Cursos da Tier 3 (TASK-96), que o Oásis conhece só pela oferta de turmas.
//
// Eles usam o mesmo `DadosCurso` dos cursos mapeados, com a matriz vazia e `soOferta`
// ligado. Quem desenha a tela consulta `soOferta` e não mostra o que depende de matriz.
import { cursoDoCatalogo, idDoCurso } from "./catalogo";
import type { DadosCurso } from "./dadosCurso";
import { corrigirOferta } from "./motor/aulasOferta";
import { SEMESTRE_PLANEJAMENTO } from "./semestres";
import type { Horario, Matriz, OfertaSemestre } from "./tipos";

const MATRIZ_VAZIA: Omit<Matriz, "curso" | "campus"> = {
  matriz: 0,
  cargas: {
    obrigatorias: 0,
    optativas: 0,
    extensao: 0,
    eletiva: 0,
    soma: 0,
    soma_sem_ext: 0,
    chext_disc_obrigatorias: 0,
    chext_disc_optativas: 0,
    ch_total_ppc: 0,
  },
  conjuntos: {},
  eletiva: { ch: 0, periodo_inicial: 0, periodo_final: 0, prereq_periodo: 0 },
  disciplinas: [],
};

// O objeto do curso é um só por id. A carga das ofertas preenche esse objeto por
// dentro, do mesmo jeito que nos cursos mapeados.
const criados = new Map<string, DadosCurso>();
const prontos = new Set<string>();
const emAndamento = new Map<string, Promise<void>>();

export function cursoSoOferta(id: string | null | undefined): DadosCurso | null {
  if (!id) return null;
  const existente = criados.get(id);
  if (existente) return existente;
  const achado = cursoDoCatalogo(id);
  if (!achado || achado.curso.semestres.length === 0) return null;
  const { campus, curso } = achado;
  const novo: DadosCurso = {
    id: idDoCurso(campus.id, curso.codigo),
    rotulo: curso.nome,
    rotuloCurto: curso.nome,
    soOferta: true,
    matriz: { ...MATRIZ_VAZIA, curso: curso.nome, campus: campus.nome },
    ofertas: Object.fromEntries(
      // Semestre coletado em que o curso não abriu turma fica com a oferta vazia. Se ele
      // sumisse, a projeção espelharia um semestre mais velho sem dizer.
      campus.semestres.map((semestre) => [
        semestre,
        { curso: curso.nome, semestre, fonte: "Turmas Abertas - Portal do Aluno (HTML)", disciplinas: [] } satisfies OfertaSemestre,
      ]),
    ),
    semestrePadrao: SEMESTRE_PLANEJAMENTO,
    semestresProjetados: [SEMESTRE_PLANEJAMENTO],
  };
  criados.set(id, novo);
  return novo;
}

export function ofertasSoOfertaProntas(curso: DadosCurso): boolean {
  return prontos.has(curso.id);
}

/**
 * Centro, Ecoville e Neoville são sedes de Curitiba, e o leitor da oferta grava "Centro"
 * quando a sala não tem asterisco. Nos outros câmpus a sede fica vazia. A tela não mostra
 * nada e a grade não acusa deslocamento.
 */
function umaSede(oferta: OfertaSemestre): void {
  for (const d of oferta.disciplinas) {
    for (const t of d.turmas) for (const h of t.horarios) h.sede = "";
  }
}

/**
 * Fora de Curitiba o Portal lista uma aula em várias salas ao mesmo tempo, como a turma
 * EE71 de EE67E em Ponta Grossa, com 3M4 em K002, V1-006 e V1-007. A turma usa os
 * laboratórios juntos. Sem unir, a grade desenharia a aula três vezes, como choque, e
 * contaria três aulas. Cada slot fica uma vez só, com as salas na ordem em que vieram.
 */
export function unirSalasDoMesmoHorario(oferta: OfertaSemestre): void {
  for (const d of oferta.disciplinas) {
    for (const t of d.turmas) {
      const porSlot = new Map<string, { horario: Horario; salas: string[] }>();
      for (const h of t.horarios) {
        const chave = `${h.dia}${h.turno}${h.aula}`;
        const atual = porSlot.get(chave);
        if (!atual) {
          porSlot.set(chave, { horario: { ...h }, salas: h.sala ? [h.sala] : [] });
        } else if (h.sala && !atual.salas.includes(h.sala)) {
          atual.salas.push(h.sala);
        }
      }
      t.horarios = [...porSlot.values()].map(({ horario, salas }) => ({
        ...horario,
        sala: salas.length ? salas.join(", ") : null,
      }));
    }
  }
}

export function carregarSoOferta(curso: DadosCurso): Promise<void> {
  if (prontos.has(curso.id)) return Promise.resolve();
  const andamento = emAndamento.get(curso.id);
  if (andamento) return andamento;
  const { campus, curso: doCatalogo } = cursoDoCatalogo(curso.id)!;
  const promessa = import("./ofertas/porCampus")
    .then((m) => m.baixarOfertas(campus.id, doCatalogo.codigo, doCatalogo.semestres))
    .then((ofertas) => {
      for (const oferta of Object.values(ofertas)) {
        corrigirOferta(oferta);
        if (campus.id !== "curitiba") {
          umaSede(oferta);
          unirSalasDoMesmoHorario(oferta);
        }
      }
      Object.assign(curso.ofertas, ofertas);
      prontos.add(curso.id);
    })
    .finally(() => emAndamento.delete(curso.id));
  emAndamento.set(curso.id, promessa);
  return promessa;
}
