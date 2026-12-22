// Pergunta se a pessoa escolheu o curso certo, sem travar o envio (TASK-108).
import type { CursoAchado, DuvidaDeCurso as Duvida } from "../../domain/feedback/cabecalho";
import { Botao } from "../componentes";
import { IconWarning } from "../icons";

export function DuvidaDeCurso(props: {
  duvida: Duvida;
  documento: "matriz" | "historico";
  escolhido: CursoAchado;
  onTrocar: (c: CursoAchado) => void;
  onManter: () => void;
}) {
  const { sugerido, lido } = props.duvida;
  const outroCampus = sugerido && sugerido.campus.id !== props.escolhido.campus.id;
  const nome = (c: CursoAchado) => (outroCampus ? `${c.curso.nome}, em ${c.campus.nome}` : c.curso.nome);
  const arquivo = props.documento === "matriz" ? "na matriz" : "no histórico";
  return (
    <div role="status" className="flex gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-800/40">
      <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <div className="min-w-0 space-y-2">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">
          Você escolheu {nome(props.escolhido)}, mas {arquivo} está escrito {lido}.
          {sugerido && ` Quis dizer ${nome(sugerido)}?`}
        </p>
        <p>Se o curso que você escolheu está certo, pode enviar assim mesmo. A gente confere depois.</p>
        <div className="flex flex-wrap gap-2">
          {sugerido && <Botao variante="neutro" onClick={() => props.onTrocar(sugerido)} classe="min-h-11">Sim, trocar o curso</Botao>}
          <Botao onClick={props.onManter} classe="min-h-11">{sugerido ? "Não, manter o que escolhi" : "Está certo assim"}</Botao>
        </div>
      </div>
    </div>
  );
}
