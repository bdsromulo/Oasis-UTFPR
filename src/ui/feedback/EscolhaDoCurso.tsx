// Qual curso está sendo enviado (TASK-106). Quem veio de um curso já o encontra preenchido.
import { useId, useState } from "react";
import { CAMPI, CURSOS_MAPEADOS, campusPorId, cursoDoCatalogo, idDoCurso } from "../../domain/catalogo";
import { Botao } from "../componentes";
import { EMAIL_CONTATO } from "../telas/Contato";
import { CLASSE_CAMPO, CLASSE_DICA } from "./estilosDeCampo";

const TITULO = "font-medium text-zinc-900 dark:text-zinc-100";

export function EscolhaDoCurso(props: { inicial: string | null; valor: string | null; onMudar: (id: string | null) => void }) {
  const ids = useId();
  const inicial = cursoDoCatalogo(props.inicial);
  const [trocando, setTrocando] = useState(!inicial);
  const [campusId, setCampusId] = useState("");
  // O curso também muda de fora, quando a pessoa aceita o que foi lido no arquivo.
  const atual = cursoDoCatalogo(props.valor);
  const campus = atual?.campus ?? campusPorId(campusId);
  const mostrado = atual ?? inicial;

  if (inicial && mostrado && !trocando) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="min-w-0">
          <p>Você está enviando</p>
          <p className={TITULO}>{mostrado.curso.nome}, câmpus {mostrado.campus.nome}</p>
        </div>
        <Botao
          classe="min-h-11"
          onClick={() => {
            setTrocando(true);
            props.onMudar(null);
          }}
        >
          Estou enviando outro curso
        </Botao>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h4 className={TITULO}>Qual curso você está enviando?</h4>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-campus`} className="mb-1.5 block text-sm">Câmpus</label>
          <select
            id={`${ids}-campus`}
            value={campus?.id ?? ""}
            onChange={(e) => {
              setCampusId(e.target.value);
              props.onMudar(null);
            }}
            className={`${CLASSE_CAMPO} min-h-11`}
          >
            <option value="">Escolha o câmpus</option>
            {CAMPI.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${ids}-curso`} className="mb-1.5 block text-sm">Curso</label>
          <select
            id={`${ids}-curso`}
            value={props.valor ?? ""}
            disabled={!campus}
            onChange={(e) => {
              setCampusId(campus?.id ?? "");
              props.onMudar(e.target.value || null);
            }}
            className={`${CLASSE_CAMPO} min-h-11`}
          >
            <option value="">{campus ? "Escolha o curso" : "Escolha o curso depois do câmpus"}</option>
            {campus?.cursos.map((c) => {
              const id = idDoCurso(campus.id, c.codigo);
              const completo = !!CURSOS_MAPEADOS[id];
              return (
                <option key={id} value={id} disabled={completo}>
                  {c.nome} ({c.codigo}){completo ? ", já está completo" : ""}
                </option>
              );
            })}
          </select>
        </div>
      </div>
      <p className={CLASSE_DICA}>
        O Oásis confere se os arquivos são desse curso e responde no seu e-mail se algo não bater. Não achou o curso?
        Escreva para {EMAIL_CONTATO}.
      </p>
      {inicial && (
        <Botao
          classe="min-h-11"
          onClick={() => {
            setTrocando(false);
            setCampusId("");
            props.onMudar(props.inicial);
          }}
        >
          Voltar para {inicial.curso.nome}
        </Botao>
      )}
    </div>
  );
}
