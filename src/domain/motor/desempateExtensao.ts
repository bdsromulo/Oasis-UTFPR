/**
 * Desempate pela extensão embutida (TASK-56).
 *
 * Quando duas disciplinas atendem a mesma exigência e o motor não tem motivo
 * nenhum para preferir uma à outra, a que carrega mais CHEXT é sempre a melhor
 * escolha. Extensão embutida é carga que o aluno cumpre numa aula que já ia
 * assistir. A extensão que sobra é projeto que ele precisa procurar sozinho.
 *
 * O desempate é deliberadamente estreito. Ele só troca a ordem de candidatas
 * que a prioridade do simulador já deixou empatadas (mesma carga total, mesmo
 * período, mesma raridade de oferta, mesma cadeia de dependentes) e que fecham
 * a mesma exigência. Duas candidatas de exigências diferentes não trocam de
 * lugar, porque as duas vão ser cursadas de qualquer jeito. E uma disciplina
 * maior nunca passa à frente de uma menor por causa da extensão, porque carga
 * total diferente não é empate.
 *
 * A disponibilidade de turma não entra aqui. Ela é conferida depois, candidata
 * por candidata. Se a de mais extensão não tiver turma livre, o motor segue para
 * a seguinte da fila, como já fazia.
 */
export function desempatarPorExtensao<T>(
  ordenadas: readonly T[],
  comparar: (a: T, b: T) => number,
  exigenciaDe: (x: T) => string | null,
  extensaoDe: (x: T) => number,
): T[] {
  const saida = [...ordenadas];
  let inicio = 0;
  while (inicio < saida.length) {
    let fim = inicio + 1;
    while (fim < saida.length && comparar(saida[fim - 1], saida[fim]) === 0) fim++;
    if (fim - inicio > 1) reordenarBloco(saida, inicio, fim, exigenciaDe, extensaoDe);
    inicio = fim;
  }
  return saida;
}

/**
 * Dentro de um bloco empatado, cada exigência mantém as posições que já ocupava
 * e só reordena os próprios membros, da maior extensão para a menor. A ordenação
 * é estável, então entre extensões iguais nada muda.
 */
function reordenarBloco<T>(
  lista: T[],
  inicio: number,
  fim: number,
  exigenciaDe: (x: T) => string | null,
  extensaoDe: (x: T) => number,
) {
  const posicoes = new Map<string, number[]>();
  for (let i = inicio; i < fim; i++) {
    const chave = exigenciaDe(lista[i]);
    if (chave === null) continue;
    const lugar = posicoes.get(chave);
    if (lugar) lugar.push(i);
    else posicoes.set(chave, [i]);
  }
  for (const lugar of posicoes.values()) {
    if (lugar.length < 2) continue;
    const membros = lugar.map((i) => lista[i]).sort((a, b) => extensaoDe(b) - extensaoDe(a));
    lugar.forEach((i, k) => {
      lista[i] = membros[k];
    });
  }
}
