// Pergunta se a pessoa escolheu o curso certo, sem travar o envio (TASK-108).
import { idDoCurso } from "../../domain/catalogo";
import type { CursoAchado, DuvidaDeCurso as Duvida } from "../../domain/feedback/cabecalho";
import { Botao } from "../componentes";
import { IconWarning } from "../icons";

export function DuvidaDeCurso(props: {
  duvida: Duvida;
  documento: "matriz" | "historico";
  escolhido: CursoAchado | null;
  onTrocar: (id: string) => void;
  onManter: () => void;
}) {
  const { escolhido, documento } = props;
  const { sugerido, completo, lido } = props.duvida;
  const comCampus = sugerido && sugerido.campus.id !== escolhido?.campus.id;
  const nome = (c: CursoAchado) => (comCampus ? `${c.curso.nome}, em ${c.campus.nome}` : c.curso.nome);
  const escrito = `${documento === "matriz" ? "na matriz" : "no histórico"} está escrito ${lido}`;
  const pergunta = !sugerido
    ? ""
    : completo
      ? ` O Oásis já tem ${sugerido.curso.nome} com a visão completa. É esse mesmo o arquivo?`
      : escolhido
        ? ` Quis dizer ${nome(sugerido)}?`
        : ` O seu curso é ${nome(sugerido)}?`;
  return (
    <div role="status" className="flex gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-800/40">
      <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <div className="min-w-0 space-y-2">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">
          {escolhido ? `Você escolheu ${nome(escolhido)}, mas ${escrito}.` : `${escrito[0].toUpperCase()}${escrito.slice(1)}.`}
          {pergunta}
        </p>
        {escolhido && <p>Se o curso que você escolheu está certo, pode enviar assim mesmo. A gente confere depois.</p>}
        <div className="flex flex-wrap gap-2">
          {sugerido && !completo && (
            <Botao variante="neutro" onClick={() => props.onTrocar(idDoCurso(sugerido.campus.id, sugerido.curso.codigo))} classe="min-h-11">
              {escolhido ? "Sim, trocar o curso" : "Sim, é esse"}
            </Botao>
          )}
          <Botao onClick={props.onManter} classe="min-h-11">
            {!sugerido || completo ? "Está certo assim" : escolhido ? "Não, manter o que escolhi" : "Não, vou escolher"}
          </Botao>
        </div>
      </div>
    </div>
  );
}
