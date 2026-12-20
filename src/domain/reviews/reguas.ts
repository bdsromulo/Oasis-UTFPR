// Réguas das quatro notas (docs/superpowers/specs/2026-08-04-reviews-forms-design.md §3.3).
// Carga e dificuldade não têm lado bom. As quatro nunca viram uma média só.

export type CampoNota = "personalidade" | "didatica" | "cargaTrabalho" | "dificuldade";

export interface Regua {
  campo: CampoNota;
  rotulo: string;
  /** O que 1, 2, 3, 4 e 5 querem dizer, nesta ordem. */
  degraus: [string, string, string, string, string];
}

export const REGUAS: Regua[] = [
  {
    campo: "personalidade",
    rotulo: "Trato",
    degraus: [
      "Trato difícil, evitava contato",
      "Pouco acessível ou pouco receptivo",
      "Cordial, sem muita abertura",
      "Acessível e aberto a conversar",
      "Excelente trato, procurava ajudar",
    ],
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
  },
];
