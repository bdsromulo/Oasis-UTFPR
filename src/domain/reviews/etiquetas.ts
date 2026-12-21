// Etiquetas da avaliação de professor (TASK-65, desenho §7.3). Vocabulário de agosto de 2026.
// O receptor repete a lista em tools/apps-script/avaliacao.js, e um teste falha se divergirem.

/**
 * Tags admitidas. Critério de admissão (§6.5): toda tag precisa ser explicável
 * por COMPORTAMENTO OBSERVÁVEL. Traço de personalidade não entra — não é
 * verificável, não ajuda a decidir turma, e é a superfície de risco difamatório
 * que a TASK-08 isola.
 */
export const TAGS = [
  // conteúdo e avaliação
  "cobra-so-o-ensinado",
  "cobra-alem-do-ensinado",
  "prova-com-consulta",
  "da-revisao-antes-da-prova",
  "oferece-substitutiva",
  "trabalho-em-grupo-pesado",
  // didática e material
  "slides-bastam",
  "aula-pratica",
  "resolve-exercicio-em-aula",
  "aula-gravada",
  // comunicação e trato
  "acessivel",
  "pouco-acessivel",
  "trata-com-respeito",
  "aberto-a-rever-nota",
  // rotina e prazos
  "chamada-rigorosa",
  "chamada-flexivel",
  "prazos-rigidos",
  "aceita-atraso",
  "corrige-rapido",
  "corrige-devagar",
] as const;

export type Tag = (typeof TAGS)[number];

export type CategoriaTag = "conteudo" | "didatica" | "comunicacao" | "rotina";

export const CATEGORIAS_TAG: { id: CategoriaTag; rotulo: string; tags: Tag[] }[] = [
  {
    id: "conteudo",
    rotulo: "Conteúdo e avaliação",
    tags: [
      "cobra-so-o-ensinado",
      "cobra-alem-do-ensinado",
      "prova-com-consulta",
      "da-revisao-antes-da-prova",
      "oferece-substitutiva",
      "trabalho-em-grupo-pesado",
    ],
  },
  {
    id: "didatica",
    rotulo: "Didática e material",
    tags: ["slides-bastam", "aula-pratica", "resolve-exercicio-em-aula", "aula-gravada"],
  },
  {
    id: "comunicacao",
    rotulo: "Comunicação e trato",
    tags: ["acessivel", "pouco-acessivel", "trata-com-respeito", "aberto-a-rever-nota"],
  },
  {
    id: "rotina",
    rotulo: "Rotina e prazos",
    tags: [
      "chamada-rigorosa",
      "chamada-flexivel",
      "prazos-rigidos",
      "aceita-atraso",
      "corrige-rapido",
      "corrige-devagar",
    ],
  },
];

/**
 * Pares que se contradizem. Marcar os dois não é opinião matizada, é dado
 * incoerente: ninguém teve um professor que respondia rápido e não respondia.
 * A interface troca um pelo outro, e a validação recusa quem insistir.
 */
export const TAGS_OPOSTAS: [Tag, Tag][] = [
  ["cobra-so-o-ensinado", "cobra-alem-do-ensinado"],
  ["acessivel", "pouco-acessivel"],
  ["chamada-rigorosa", "chamada-flexivel"],
  ["prazos-rigidos", "aceita-atraso"],
  ["corrige-rapido", "corrige-devagar"],
];

/** A tag oposta a esta, se houver. */
export function opostaDe(tag: Tag): Tag | undefined {
  for (const [a, b] of TAGS_OPOSTAS) {
    if (a === tag) return b;
    if (b === tag) return a;
  }
  return undefined;
}

/** Rótulo legível e o comportamento observável que justifica cada tag. */
export const DESCRICAO_TAG: Record<Tag, { rotulo: string; comportamento: string }> = {
  "cobra-so-o-ensinado": { rotulo: "Cobra só o ensinado", comportamento: "A prova não traz assunto fora do que foi dado em aula e lista" },
  "cobra-alem-do-ensinado": { rotulo: "Cobra além do ensinado", comportamento: "A prova traz assunto não coberto em aula nem em lista" },
  "prova-com-consulta": { rotulo: "Prova com consulta", comportamento: "Permite formulário, anotações ou material durante a avaliação" },
  "da-revisao-antes-da-prova": { rotulo: "Dá revisão antes da prova", comportamento: "Existe aula de revisão antes da avaliação" },
  "oferece-substitutiva": { rotulo: "Oferece substitutiva", comportamento: "Existe segunda chance formal de avaliação" },
  "trabalho-em-grupo-pesado": { rotulo: "Trabalho em grupo pesado", comportamento: "Parcela relevante da nota depende de trabalho em grupo" },
  "slides-bastam": { rotulo: "Slides bastam", comportamento: "O material publicado permite estudar sem assistir à aula" },
  "aula-pratica": { rotulo: "Aula prática", comportamento: "O tempo de aula é majoritariamente mão na massa" },
  "resolve-exercicio-em-aula": { rotulo: "Resolve exercício em aula", comportamento: "Dedica parte da aula a resolver exercícios no quadro" },
  "aula-gravada": { rotulo: "Aula gravada", comportamento: "Disponibiliza gravação ou material equivalente depois da aula" },
  "acessivel": { rotulo: "Acessível", comportamento: "Mantém canal aberto e responde em prazo razoável fora de aula" },
  "pouco-acessivel": { rotulo: "Pouco acessível", comportamento: "Comunicação difícil, demora ou não responde fora de aula" },
  "trata-com-respeito": { rotulo: "Trata a turma com respeito", comportamento: "Não expõe nem constrange aluno em público" },
  "aberto-a-rever-nota": { rotulo: "Aberto a rever nota", comportamento: "Aceita e analisa pedido de revisão de correção" },
  "chamada-rigorosa": { rotulo: "Chamada rigorosa", comportamento: "Faz chamada com regularidade e aplica a reprovação por falta" },
  "chamada-flexivel": { rotulo: "Chamada flexível", comportamento: "Não faz chamada sempre, ou aprova apesar de volume alto de faltas" },
  "prazos-rigidos": { rotulo: "Prazos rígidos", comportamento: "Não aceita entrega fora do prazo" },
  "aceita-atraso": { rotulo: "Aceita atraso", comportamento: "Há política explícita de entrega atrasada" },
  "corrige-rapido": { rotulo: "Corrige rápido", comportamento: "A nota sai antes da avaliação seguinte" },
  "corrige-devagar": { rotulo: "Corrige devagar", comportamento: "A nota sai perto do fim do semestre" },
};

export type Polaridade = "positiva" | "negativa" | "neutra";

/**
 * Lado da etiqueta para quem escolhe turma. Neutra informa o estilo da matéria sem
 * apontar falha. A tela usa isto para cor e ícone, nunca para filtrar ou pontuar.
 */
export const POLARIDADE_TAG: Record<Tag, Polaridade> = {
  "cobra-so-o-ensinado": "positiva",
  "prova-com-consulta": "positiva",
  "da-revisao-antes-da-prova": "positiva",
  "oferece-substitutiva": "positiva",
  "slides-bastam": "positiva",
  "resolve-exercicio-em-aula": "positiva",
  "aula-gravada": "positiva",
  "acessivel": "positiva",
  "trata-com-respeito": "positiva",
  "aberto-a-rever-nota": "positiva",
  "chamada-flexivel": "positiva",
  "aceita-atraso": "positiva",
  "corrige-rapido": "positiva",
  "cobra-alem-do-ensinado": "negativa",
  "trabalho-em-grupo-pesado": "negativa",
  "pouco-acessivel": "negativa",
  "corrige-devagar": "negativa",
  "aula-pratica": "neutra",
  "chamada-rigorosa": "neutra",
  "prazos-rigidos": "neutra",
};

/** Marca ou desmarca. Marcar uma etiqueta tira a oposta. */
export function alternarEtiqueta(marcadas: readonly Tag[], tag: Tag): Tag[] {
  if (marcadas.includes(tag)) return marcadas.filter((t) => t !== tag);
  const oposta = opostaDe(tag);
  return [...marcadas.filter((t) => t !== oposta), tag];
}

/** Etiqueta conhecida e sem par oposto na lista. */
export function etiquetasCoerentes(tags: readonly string[]): tags is Tag[] {
  return (
    new Set(tags).size === tags.length &&
    tags.every((t) => (TAGS as readonly string[]).includes(t)) &&
    !TAGS_OPOSTAS.some(([a, b]) => tags.includes(a) && tags.includes(b))
  );
}
