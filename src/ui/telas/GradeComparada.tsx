// Grade da semana com as aulas de quem compara e do colega, lado a lado em cada
// casa (TASK-21). Só leitura: mexer na própria grade continua em Minha grade.
import { faixaDoSlot } from "../../domain/horarios";
import type { DonoDaAula, GradeComparada } from "../../domain/social/gradeComparada";
import { nomeLegivel } from "../textos";
import { CORES } from "./Grade";

const NOME_DIA: Record<number, string> = {
  2: "Segunda",
  3: "Terça",
  4: "Quarta",
  5: "Quinta",
  6: "Sexta",
  7: "Sábado",
};
const AULAS: Record<"M" | "T" | "N", number> = { M: 6, T: 6, N: 5 };

/**
 * Cor por pessoa, e não por matéria: aqui a pergunta é de quem é a aula. Os tons
 * vêm da paleta da grade, que já passa no teste de contraste. "Juntos" usa o
 * verde, o mesmo das turmas idênticas logo abaixo.
 */
export const COR_DO_DONO: Record<DonoDaAula, string> = {
  voce: CORES[6],
  amigo: CORES[0],
  juntos: CORES[1],
};

export function GradeComparadaDoMatch(props: { grade: GradeComparada; amigoNome: string }) {
  const { grade, amigoNome } = props;
  const rotulo: Record<DonoDaAula, string> = { voce: "Você", amigo: amigoNome, juntos: "Juntos" };
  const linhas = grade.turnos.flatMap((turno) =>
    Array.from({ length: AULAS[turno] }, (_, i) => [turno, i + 1] as const),
  );

  return (
    <section aria-labelledby="titulo-grade-comparada">
      <h3
        id="titulo-grade-comparada"
        className="font-display text-lg font-bold text-zinc-900 dark:text-white"
      >
        Grade de {amigoNome} junto da sua
      </h3>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-700 dark:text-zinc-300">
        {(["voce", "amigo", "juntos"] as const).map((dono) => (
          <li key={dono} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-3 w-3 rounded-sm ${COR_DO_DONO[dono]}`} />
            {dono === "juntos" ? "Juntos, na mesma turma" : rotulo[dono]}
          </li>
        ))}
      </ul>

      {grade.amigoForaDaOferta.length > 0 && (
        <p className="mt-3 rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          {grade.amigoForaDaOferta.length} de {grade.totalAmigo} turmas de {amigoNome} não estão na oferta
          que você tem aberta e ficaram de fora da grade (
          <span className="font-mono font-semibold">
            {grade.amigoForaDaOferta.map((s) => `${s.codDisciplina} ${s.codTurma}`).join(", ")}
          </span>
          ). Confira se vocês estão no mesmo semestre e no mesmo curso.
        </p>
      )}

      {linhas.length === 0 ? (
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
          Nenhuma das turmas tem horário nesta oferta.
        </p>
      ) : (
        <>
          <p className="mt-3 px-1 text-xs font-medium text-zinc-500 sm:hidden dark:text-zinc-400">
            Deslize horizontalmente para ver todos os dias.
          </p>
          <div
            className="mt-2 overflow-x-auto rounded-xl border border-zinc-200/80 bg-white p-2 sm:p-4 dark:border-zinc-800/80 dark:bg-zinc-900"
            role="region"
            aria-label={`Grade de ${amigoNome} e a sua, com rolagem horizontal`}
            tabIndex={0}
          >
            <table className="w-full min-w-[560px] border-collapse text-xs">
              <thead>
                <tr>
                  <th className="w-12 p-2 text-center font-mono font-medium text-zinc-500 dark:text-zinc-400">
                    Aula
                  </th>
                  {grade.dias.map((dia) => (
                    <th
                      key={dia}
                      className="border-l border-zinc-200/80 p-2 font-display font-medium text-zinc-700 dark:border-zinc-800/80 dark:text-zinc-300"
                    >
                      {NOME_DIA[dia]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map(([turno, aula]) => (
                  <tr
                    key={`${turno}${aula}`}
                    className={
                      aula === 1
                        ? "border-t-2 border-zinc-200 dark:border-zinc-700"
                        : "border-t border-zinc-100 dark:border-zinc-800/50"
                    }
                  >
                    <td className="p-1.5 text-center font-mono font-semibold text-zinc-500 dark:text-zinc-400">
                      <div>
                        {turno}
                        {aula}
                      </div>
                      <div className="text-[9px] font-normal leading-tight text-zinc-400">
                        {faixaDoSlot(turno, aula)?.inicio}
                      </div>
                    </td>
                    {grade.dias.map((dia) => {
                      const aulas = grade.casas.get(`${dia}${turno}${aula}`) ?? [];
                      return (
                        <td key={dia} className="h-11 border-l border-zinc-100 p-1 align-top dark:border-zinc-800/60">
                          <div className="flex flex-col gap-1">
                            {aulas.map(({ dono, item }) => (
                              <div
                                key={`${dono}-${item.disciplina.codigo}-${item.turma.codigo}`}
                                className={`rounded-lg px-2 py-1 ${COR_DO_DONO[dono]}`}
                                title={`${rotulo[dono]}: ${nomeLegivel(item.disciplina.nome)} · Turma ${item.turma.codigo}`}
                              >
                                <div className="truncate">
                                  <span className="font-mono font-bold">{item.disciplina.codigo}</span> · {rotulo[dono]}
                                </div>
                                <div className="break-words text-[11px] leading-tight">
                                  {nomeLegivel(item.disciplina.nome)}
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {grade.amigoSemHorario.length > 0 && (
        <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
          Turmas de {amigoNome} sem horário fixo, fora da tabela (
          {grade.amigoSemHorario.map((i) => `${i.disciplina.codigo} ${nomeLegivel(i.disciplina.nome)}`).join(", ")}).
        </p>
      )}
    </section>
  );
}
