// Equivalência que vale sozinha.
//
// Algumas equivalências da curadoria a coordenação credita sem pedido do aluno, mas o
// histórico demora a mostrar. Até lá o Portal lista a matéria cursada como eletiva. O
// par marcado com `automatica` na matriz passa a contar na categoria da matéria da
// matriz. Caso de origem: IF69D como ICSV30 (dono, 22/12/2026).
//
// Quando o histórico já traz a matéria da matriz, nada muda. O perfil lido do PDF não é
// alterado, e a conta é a primeira camada depois dele, antes da presunção.
import type { DisciplinaMatriz, Matriz, PerfilAluno } from "../tipos";
import { contaComoCumprida, copiarQuadro, moverHoras, type Bloco } from "./horasDoQuadro";
import { origemDaMatricula } from "./presuncao";

const blocoDe = (d: DisciplinaMatriz): Bloco =>
  d.conjunto === null ? { tipo: "obrigatorias" } : { tipo: "conjunto", conjunto: d.conjunto };

/** Devolve o próprio perfil quando nada se aplica, para o `useMemo` não invalidar a árvore. */
export function perfilComEquivalenciasAutomaticas(
  perfil: PerfilAluno | null,
  matriz: Matriz,
): PerfilAluno | null {
  if (!perfil) return null;

  let derivado = perfil;
  for (const materia of matriz.disciplinas) {
    for (const { codigo } of materia.equivalentes.filter((e) => e.automatica)) {
      const cumpridas = derivado.cursadas.filter((c) => contaComoCumprida(c.situacao));
      if (cumpridas.some((c) => c.codigo === materia.codigo)) break;
      const eletiva = cumpridas.find((c) => c.codigo === codigo && c.origem === "eletiva");
      if (!eletiva) continue;

      const quadro = copiarQuadro(derivado);
      const horas = materia.horas.total;
      // Soma antes de tirar. Com as optativas ainda por validar, tirar primeiro bate no
      // piso zero e a soma seguinte viraria hora a mais.
      moverHoras(quadro, matriz, blocoDe(materia), horas);
      moverHoras(quadro, matriz, { tipo: "eletivas" }, -(eletiva.cht ?? horas));

      derivado = {
        ...derivado,
        ...quadro,
        aprovadas: new Set([...derivado.aprovadas, materia.codigo]),
        cursadas: derivado.cursadas.map((c) =>
          c === eletiva
            ? {
                ...c,
                codigo: materia.codigo,
                codigoOriginal: codigo,
                nome: materia.nome,
                origem: origemDaMatricula(matriz, materia.codigo, materia.nome),
                cht: horas,
              }
            : c,
        ),
        obrigatoriasFaltantes: derivado.obrigatoriasFaltantes.filter((f) => f.codigo !== materia.codigo),
      };
      break;
    }
  }
  return derivado;
}
