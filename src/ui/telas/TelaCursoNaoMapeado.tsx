// Para onde vai quem importa o histórico de um curso que o Oásis não tem (TASK-113).
//
// A pessoa sai daqui por um de dois caminhos, enviar o curso ou só montar a grade. O formulário é o
// da TASK-106 e fica na própria tela, com o histórico que ela acabou de escolher já aberto na
// conferência. Nada é transmitido antes do Enviar.
import { useState } from "react";
import { cursoDoCatalogo } from "../../domain/catalogo";
import type { CursoNaoMapeado } from "../../domain/historico/cursoNaoMapeado";
import { Botao, Chevron, LinkBotao } from "../componentes";
import { EscolhaDoCurso } from "../feedback/EscolhaDoCurso";
import { FormularioCurso } from "../feedback/FormularioCurso";
import { IconMail } from "../icons";
import { ComoBaixar, DetalhesDoEnvio, linkDoPedido } from "./TelaCompletar";

const TITULO = "font-display text-xl font-bold text-zinc-900 dark:text-zinc-100";
const SUBTITULO = "font-display text-lg font-bold text-zinc-900 dark:text-zinc-100";
const FORTE = "font-medium text-zinc-900 dark:text-zinc-100";
const FAIXA =
  "flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900";

export function TelaCursoNaoMapeado(props: {
  caso: CursoNaoMapeado;
  /** O arquivo da importação, só na memória. Nulo no PDF sem texto, que o formulário não consegue cobrir. */
  historico: File | null;
  onSoGrade: (cursoId: string) => void;
  onVoltar: () => void;
}) {
  const { caso } = props;
  const [cursoId, setCursoId] = useState(caso.cursoId);
  const achado = cursoDoCatalogo(cursoId);
  const curso = achado && { id: cursoId!, nome: achado.curso.nome, campus: achado.campus.nome, codigo: achado.curso.codigo };
  const lido = cursoDoCatalogo(caso.cursoId)?.curso.nome ?? caso.lido;
  const soMatriz = caso.falta === "matriz";

  const grade = (
    <section aria-label="Só montar a grade" className={FAIXA}>
      <div className="min-w-0">
        <h3 className={FORTE}>{soMatriz ? "Monte sua grade mesmo assim" : "Não quer enviar agora?"}</h3>
        <p>
          {curso
            ? `Use o Oásis como o Grade na Hora, com as turmas abertas de ${curso.nome}, sem o histórico.`
            : "Escolha o câmpus e o curso acima para montar a grade com as turmas abertas, sem o histórico."}
        </p>
      </div>
      <Botao
        variante={soMatriz ? "primario" : "neutro"}
        classe="min-h-11 shrink-0"
        desabilitado={!curso}
        onClick={() => curso && props.onSoGrade(curso.id)}
      >
        Só montar minha grade
      </Botao>
    </section>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 text-sm text-zinc-700 dark:text-zinc-300">
      <Botao variante="sutil" onClick={props.onVoltar} classe="min-h-11">
        <Chevron aberto={false} classe="rotate-90" />
        <span>Voltar</span>
      </Botao>

      {soMatriz ? (
        <>
          <header className="max-w-2xl space-y-2">
            <h2 className={TITULO}>A sua matriz ainda não está mapeada</h2>
            <p>
              O Oásis já tem {lido}, mas não a matriz {caso.matriz}, que está no seu histórico. Sem ela, as contas do que
              falta cursar sairiam erradas.
            </p>
          </header>
          {grade}
          <div className="flex flex-wrap items-center gap-3">
            <p>Quer ver a sua matriz aqui? Escreva para nós.</p>
            <LinkBotao href={linkDoPedido(curso?.nome, curso?.campus, curso?.codigo)}>
              <IconMail className="h-4 w-4 shrink-0" />
              Escrever o e-mail
            </LinkBotao>
          </div>
        </>
      ) : (
        <>
          <header className="max-w-2xl space-y-2">
            <h2 className={TITULO}>Seu curso ainda não está mapeado</h2>
            {lido && (
              <p>
                Lemos <span className={FORTE}>{lido}{caso.matriz !== null && `, matriz ${caso.matriz}`}</span>{caso.matriz !== null && ","} no seu histórico.
              </p>
            )}
            <p>
              Envie suas informações para que o curso passe a ficar mapeado para você e para seus colegas. Basta preencher o
              formulário abaixo.
            </p>
          </header>

          <EscolhaDoCurso inicial={caso.cursoId} valor={cursoId} onMudar={setCursoId} />
          {grade}

          <section aria-label="Mapear meu curso" className="space-y-3">
            <h3 className={SUBTITULO}>Mapear meu curso</h3>
            <p>
              {props.historico
                ? "O histórico que você escolheu já está no formulário e ainda não saiu do seu aparelho. Falta a matriz do curso e o seu e-mail."
                : "O PDF que você abriu não tem texto, e assim o Oásis não consegue cobrir seus dados. Gere o histórico de novo com Salvar como PDF e escolha os dois arquivos aqui."}{" "}
              O passo a passo para baixar fica depois do formulário.
            </p>
            <FormularioCurso
              curso={curso}
              escolhaDoCurso={null}
              onTrocarCurso={setCursoId}
              historicoInicial={props.historico}
            />
          </section>

          <ComoBaixar />
          <DetalhesDoEnvio curso={curso} />
        </>
      )}
    </div>
  );
}
