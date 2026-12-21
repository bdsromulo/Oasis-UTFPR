// Réguas das quatro notas (docs/superpowers/specs/2026-08-04-reviews-forms-design.md §3.3).
// Carga e dificuldade não têm lado bom, então ficam fora da nota geral (didática e relação com a turma).

export type CampoNota = "personalidade" | "didatica" | "cargaTrabalho" | "dificuldade";

export interface Regua {
  campo: CampoNota;
  rotulo: string;
  /** O que 1, 2, 3, 4 e 5 querem dizer, nesta ordem. */
  degraus: [string, string, string, string, string];
  /** Frase curta de cada degrau, para exibir ao lado da média. */
  curtos: [string, string, string, string, string];
}

export const REGUAS: Regua[] = [
  {
    campo: "personalidade",
    rotulo: "Relação com a turma",
    degraus: [
      "Trato difícil, evitava contato",
      "Pouco acessível ou pouco receptivo",
      "Cordial, sem muita abertura",
      "Acessível e aberto a conversar",
      "Excelente trato, procurava ajudar",
    ],
    curtos: ["Evita contato", "Pouco receptivo", "Cordial", "Aberto a conversar", "Procura ajudar"],
  },
  {
    campo: "didatica",
    rotulo: "Didática",
    degraus: [
      "Não dava para acompanhar a aula, aprendi por fora",
      "Explicação confusa com frequência, o material ajudava pouco",
      "Dava para acompanhar, mas exigia estudo por fora",
      "Explicava com clareza e o material sustentava o estudo",
      "A aula bastava, eu saía entendendo",
    ],
    curtos: ["Difícil de acompanhar", "Explicação confusa", "Dá para acompanhar", "Explica com clareza", "A aula basta"],
  },
  {
    campo: "cargaTrabalho",
    rotulo: "Carga de trabalho",
    degraus: [
      "Quase nada fora da aula, até 1h por semana",
      "Leve, cerca de 2h por semana",
      "Moderada, cerca de 4h por semana, com picos perto das entregas",
      "Pesada, de 6h a 8h por semana, com entregas constantes",
      "Muito pesada, a matéria ditou minha rotina no semestre",
    ],
    curtos: ["Quase nada", "Leve", "Moderada", "Pesada", "Muito pesada"],
  },
  {
    campo: "dificuldade",
    rotulo: "Dificuldade",
    degraus: [
      "Passei sem precisar de esforço concentrado",
      "Passar foi tranquilo, nota alta exigia atenção",
      "Precisei estudar de verdade para ir bem",
      "Exigente, nota boa só com estudo constante",
      "Das mais exigentes do curso, reprovação era comum na turma",
    ],
    curtos: ["Muito tranquila", "Tranquila", "Moderada", "Exigente", "Muito exigente"],
  },
];

/** Frase curta do degrau mais próximo da média, limitada entre 1 e 5. */
export function fraseDoQuesito(campo: CampoNota, media: number): string {
  const regua = REGUAS.find((r) => r.campo === campo)!;
  const degrau = Math.min(5, Math.max(1, Math.round(media)));
  return regua.curtos[degrau - 1];
}
