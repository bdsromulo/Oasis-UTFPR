// Coeficientes de rendimento do Histórico Escolar (TASK-15).
//
// Os dois valores vêm prontos do PDF, com quatro casas e vírgula, e a tela
// mostra exatamente o que o Portal informa. Nada aqui recalcula coeficiente.
//
// As explicações seguem o "Detalhamento do Cálculo do Coeficiente" que o próprio
// Portal imprime no histórico quando o aluno pede essa opção, conferido em
// históricos de 962, 973 e 981. A regra de qual coeficiente ordena as vagas é o
// Art. 24 do Regulamento da Organização Didático-Pedagógica (Resolução COGEP nº
// 81/2019), registrado em docs/superpowers/plans/2026-12-10-roadmap-expansao.md §2.1.

/** "0,7943", como no Portal. Sem valor no PDF, travessão de célula vazia. */
export function formatarCoeficiente(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return "—";
  return valor.toFixed(4).replace(".", ",");
}

export const EXPLICACAO_CR_ABSOLUTO =
  "Média das suas notas finais ponderada pela carga horária, numa escala de 0 a 1. " +
  "É a soma de nota × carga de cada matéria dividida por 10 × a carga total. " +
  "Estágio, atividades complementares e matérias dispensadas, canceladas ou sem conclusão ficam de fora, " +
  "assim como as equivalentes que geraram consignação. Fórmula do detalhamento do cálculo no Histórico Escolar.";

export const EXPLICACAO_CR_NORMALIZADO =
  "Compara o seu CR absoluto com o do seu curso. É 0,5 + 0,125 × (seu CR − média do curso) ÷ desvio-padrão, " +
  "com média e desvio dos estudantes ativos, calculados a cada semestre. Na média do curso ele vale 0,5. " +
  "É ele que ordena as vagas na matrícula dentro de cada grupo de prioridade (Art. 24 do Regulamento Didático da UTFPR).";

/** Frase visível sob o CR normalizado. */
export const ROTULO_CR_DA_MATRICULA = "Vale na prioridade de vagas da matrícula";
