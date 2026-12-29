// Aproveitamento duplicado: uma aprovação registrada sob dois códigos.
//
// Quando a matriz traz duas optativas equivalentes, o Portal às vezes consigna a
// segunda a partir da primeira e deixa as duas no histórico. Caso real da 981: a
// ICSB56 cursada em 2026/1 reapareceu em 2026/2 como ICSB53, com a mesma nota, e o
// Resumo Optativas somou 60h a mais. A aula foi uma só, então vale a que o aluno
// cursou.
//
// Como a presunção, a correção gera um perfil derivado na borda da interface. O
// perfil lido do PDF continua guardado como veio.
import type { DisciplinaCursada, Matriz, PerfilAluno } from "../tipos";
import { blocoDaLinha, contaComoCumprida, copiarQuadro, moverHoras } from "./horasDoQuadro";

/**
 * A consignação repete outra optativa já aprovada?
 *
 * `codigoOriginal` sozinho não basta: a observação do PDF às vezes é lida também
 * na linha vizinha. Nota e frequência iguais às da original confirmam a cópia.
 */
function repeteOutra(c: DisciplinaCursada, cursadas: DisciplinaCursada[]): boolean {
  if (c.situacao !== "consignado" || c.origem !== "optativa") return false;
  if (!c.codigoOriginal || c.codigoOriginal === c.codigo || c.media === null) return false;
  return cursadas.some(
    (o) =>
      o.codigo === c.codigoOriginal &&
      o.origem === "optativa" &&
      contaComoCumprida(o.situacao) &&
      o.media === c.media &&
      o.frequencia === c.frequencia,
  );
}

/**
 * Perfil em que cada disciplina cursada conta uma vez só.
 *
 * Devolve o próprio perfil quando não há repetição. O código repetido continua em
 * `aprovadas`: o equivalente está cumprido, então ele não volta como sugestão de
 * matrícula e segue valendo como pré-requisito.
 */
export function semAproveitamentoDuplicado(
  perfil: PerfilAluno | null,
  matriz: Matriz,
): PerfilAluno | null {
  if (!perfil) return null;
  const repetidas = perfil.cursadas.filter((c) => repeteOutra(c, perfil.cursadas));
  if (repetidas.length === 0) return perfil;

  const quadro = copiarQuadro(perfil);
  for (const c of repetidas) {
    const horas = c.cht ?? matriz.disciplinas.find((d) => d.codigo === c.codigo)?.horas.total ?? 0;
    moverHoras(quadro, matriz, blocoDaLinha(matriz, c), -horas);
  }

  return {
    ...perfil,
    ...quadro,
    cursadas: perfil.cursadas.filter((c) => !repetidas.includes(c)),
  };
}
