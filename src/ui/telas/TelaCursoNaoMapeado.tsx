// Para onde vai quem importa o histórico de um curso que o Oásis não tem (TASK-113).
//
// A pessoa sai daqui por um de dois caminhos, enviar o curso ou só montar a grade. O formulário é o
// da TASK-106 e fica na própria tela, com o histórico que ela acabou de escolher já aberto na
// conferência. Nada é transmitido antes do Enviar.
import { useState } from "react";
import { cursoDoCatalogo } from "../../domain/catalogo";
import type { CursoNaoMapeado } from "../../domain/historico/cursoNaoMapeado";
import { Botao, Card, Chevron } from "../componentes";
import { EscolhaDoCurso } from "../feedback/EscolhaDoCurso";
import { FormularioCurso } from "../feedback/FormularioCurso";
import { DetalhesDoEnvio, Dobra, linkDoPedido, PassosParaBaixar } from "./TelaCompletar";

const TITULO =
  "font-display text-3xl font-bold leading-tight tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-100";
const CHAMADA = "mx-auto max-w-xl text-base text-zinc-700 sm:text-lg dark:text-zinc-300";
const FORTE = "font-medium text-zinc-900 dark:text-zinc-100";

export function TelaCursoNaoMapeado(props: {
  caso: CursoNaoMapeado;
  /** O arquivo da importação, só na memória. Nulo no PDF sem texto, que o formulário não consegue cobrir. */
  historico: File | null;
  onSoGrade: (cursoId: string) => void;
  onVoltar: () => void;
}) {
  const { caso } = props;
  const [cursoId, setCursoId] = useState(caso.cursoId);
  const [trocando, setTrocando] = useState(false);
  const achado = cursoDoCatalogo(cursoId);
  const curso = achado && { id: cursoId!, nome: achado.curso.nome, campus: achado.campus.nome, codigo: achado.curso.codigo };
  const soMatriz = caso.falta === "matriz";

  const grade = (
    <Botao
      variante={soMatriz ? "primario" : "sutil"}
      classe="min-h-11"
      desabilitado={!curso}
      onClick={() => curso && props.onSoGrade(curso.id)}
    >
      Só montar minha grade
    </Botao>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 text-sm text-zinc-700 dark:text-zinc-300">
      <Botao variante="sutil" onClick={props.onVoltar} classe="min-h-11">
        <Chevron aberto={false} classe="rotate-90" />
        <span>Voltar</span>
      </Botao>

      {soMatriz ? (
        <div className="space-y-6 text-center">
          <header className="space-y-3">
            <h2 className={TITULO}>Sua matriz ainda não está mapeada, mas tudo bem</h2>
            <p className={CHAMADA}>
              O Oásis já tem {curso?.nome}, só falta a matriz {caso.matriz}. Você pode montar sua grade agora, sem o histórico.
            </p>
          </header>
          {grade}
          <p>
            Quer a sua matriz aqui?{" "}
            <a href={linkDoPedido(curso?.nome, curso?.campus, curso?.codigo)} className="inline-flex min-h-11 items-center underline underline-offset-2">
              Escreva para nós
            </a>
          </p>
        </div>
      ) : (
        <>
          <header className="space-y-3 text-center">
            <h2 className={TITULO}>Seu curso ainda não está mapeado, mas tudo bem</h2>
            <p className={CHAMADA}>
              Envie suas informações agora para que ele fique mapeado para você e para seus colegas. Basta preencher o
              formulário abaixo.
            </p>
            {curso && !trocando && caso.cursoId && (
              <p className="flex flex-wrap items-center justify-center gap-x-3">
                <span className={FORTE}>{curso.nome}, câmpus {curso.campus}</span>
                <button
                  type="button"
                  onClick={() => setTrocando(true)}
                  className="min-h-11 cursor-pointer underline underline-offset-2 hover:text-zinc-950 dark:hover:text-white"
                >
                  Trocar curso
                </button>
              </p>
            )}
            {!caso.cursoId && caso.lido && <p>No histórico está escrito <span className={FORTE}>{caso.lido}</span>.</p>}
          </header>

          {(trocando || !caso.cursoId) && <EscolhaDoCurso inicial={null} valor={cursoId} onMudar={setCursoId} />}

          <FormularioCurso
            curso={curso}
            escolhaDoCurso={null}
            onTrocarCurso={setCursoId}
            historicoInicial={props.historico}
            porPassos={{
              ajuda: (
                <Card classe="overflow-hidden !p-0">
                  <Dobra titulo="Não sei baixar os arquivos"><PassosParaBaixar /></Dobra>
                </Card>
              ),
              regras: <DetalhesDoEnvio curso={curso} />,
            }}
          />

          <section aria-label="Só montar a grade" className="space-y-2 border-t border-zinc-200 pt-6 text-center dark:border-zinc-800">
            <p>
              {curso
                ? "Não quer enviar agora? Use o Oásis como o Grade na Hora."
                : "Não quer enviar agora? Escolha seu curso acima e use o Oásis como o Grade na Hora."}
            </p>
            {grade}
          </section>
        </>
      )}
    </div>
  );
}
