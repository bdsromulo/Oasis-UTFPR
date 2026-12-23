// Superfície da camada de avaliações na interface.
//
// A coleta é o formulário da ficha da matéria, com login Google da UTFPR. O envio vai
// para o Apps Script do dono (`tools/apps-script/`), e não há segredo deste lado.

/**
 * Matrizes cujo curso expõe a camada de avaliações na interface.
 *
 * A restrição é de SUPERFÍCIE, não de dado: o acervo sempre foi único e global
 * (§6.10), e o roster de docentes sempre foi construído sobre as ofertas de
 * todos os cursos. A BSI 981 foi primeiro por ser o curso de origem do projeto e
 * o de maior massa de oferta — era um piloto, não um recorte permanente.
 *
 * Com o piloto de pé, a lista abre para todas as matrizes cobertas. O ganho é
 * imediato e cruzado: professores são compartilhados entre cursos, então um
 * aluno de Eng. Eletrônica passa a ler o que alunos de BSI escreveram sobre o
 * docente que os dois têm, sem que ninguém precise escrever nada de novo.
 */
export const MATRIZES_COM_REVIEWS: number[] = [981, 806, 823, 844, 962, 968, 970, 973, 976, 978];

/** Formulário nativo e leitura das avaliações na ficha da matéria (TASK-65, fase 2). */
export function avaliacaoAberta(matriz: number | null | undefined): boolean {
  return reviewsHabilitadasPara(matriz);
}

/** A interface de avaliações aparece para esta matriz? */
export function reviewsHabilitadasPara(matriz: number | null | undefined): boolean {
  return matriz !== null && matriz !== undefined && MATRIZES_COM_REVIEWS.includes(matriz);
}
