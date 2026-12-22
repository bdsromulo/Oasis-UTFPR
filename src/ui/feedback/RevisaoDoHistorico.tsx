// Conferência do histórico coberto, num documento só com rolagem (TASK-106). Os canvas mostrados
// aqui são os mesmos que viram o PDF enviado.
import { useEffect, useId, useRef, useState } from "react";
import { AbasSegmentadas, Botao, CarregadorPontos } from "../componentes";
import { IconWarning, IconX } from "../icons";
import type { AvisoDoToque } from "../../domain/historico/cobertura";
import type { RevisaoHistorico } from "./useRevisaoHistorico";
import { CLASSE_CAMPO, CLASSE_DICA } from "./estilosDeCampo";

type Modo = "censurar" | "remover";

const INSTRUCAO: Record<Modo, string> = {
  censurar: "Toque numa palavra do histórico para censurar.",
  remover: "Toque numa censura que você fez para remover.",
};

const RECADO: Record<AvisoDoToque, string> = {
  essencial: "Esse dado precisa ficar à mostra, porque é com ele que conferimos o curso.",
  automatica: "Essa parte o Oásis sempre cobre, para proteger você. Ela não pode ser removida.",
  descoberta: "Essa palavra não está censurada.",
};

function PaginaCoberta(props: { revisao: RevisaoHistorico; numero: number; onTocar: (fx: number, fy: number) => void }) {
  const { revisao, numero } = props;
  const caixa = useRef<HTMLDivElement>(null);
  const tela = revisao.telas[numero]?.canvas;
  const emDia = revisao.paginaEmDia(numero);
  useEffect(() => {
    if (!caixa.current || !tela) return;
    tela.className = "block h-auto w-full";
    tela.setAttribute("role", "img");
    tela.setAttribute("aria-label", `Página ${numero} de ${revisao.total} do histórico coberto`);
    caixa.current.replaceChildren(tela);
  }, [tela, numero, revisao.total]);

  return (
    <div className="relative border-b-8 border-zinc-200 last:border-b-0 dark:border-zinc-700">
      {/* O teclado censura pelo campo de texto logo abaixo, que alcança qualquer palavra livre. */}
      <div
        ref={caixa}
        onClick={(e) => {
          if (!tela || !emDia) return;
          const r = tela.getBoundingClientRect();
          props.onTocar((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        }}
        className={`cursor-crosshair ${tela ? "" : "aspect-[1/1.41]"} ${tela && !emDia ? "opacity-60" : ""}`}
      />
      {!tela && (
        <div className="absolute inset-0 flex items-center justify-center text-zinc-600">
          <CarregadorPontos rotulo={`Cobrindo a página ${numero}`} />
        </div>
      )}
    </div>
  );
}

export function RevisaoDoHistorico(props: { revisao: RevisaoHistorico }) {
  const { revisao } = props;
  const ids = useId();
  const documento = useRef<HTMLDivElement>(null);
  const [ampliada, setAmpliada] = useState(false);
  const [modo, setModo] = useState<Modo>("censurar");
  const [aviso, setAviso] = useState("");
  const [termo, setTermo] = useState("");
  const [avisoDoTermo, setAvisoDoTermo] = useState("");
  const { identificar, termos, marcas } = revisao.opcoes;
  const barrado = revisao.motivos.length > 0;

  // O nome fica no começo da primeira página, e é ele que a pessoa precisa ver mudar.
  const antes = useRef(identificar);
  useEffect(() => {
    if (antes.current !== identificar) documento.current?.scrollTo({ top: 0 });
    antes.current = identificar;
  }, [identificar]);

  function tocar(pagina: number, fx: number, fy: number) {
    const recado = revisao.tocar(pagina, fx, fy, modo);
    setAviso(recado ? RECADO[recado] : "");
  }

  function censurarTexto() {
    const texto = termo.trim();
    if (texto === "") return;
    const resultado = revisao.cobrirTexto(texto);
    setAvisoDoTermo(resultado === "cobriu" ? "" : resultado === "essencial" ? RECADO.essencial : "Esse texto não aparece à mostra.");
    if (resultado === "cobriu") setTermo("");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <AbasSegmentadas
          rotulo="O que o toque faz"
          valor={modo}
          onMudar={(m) => {
            setModo(m);
            setAviso("");
          }}
          opcoes={[
            { id: "censurar", rotulo: "Censurar" },
            { id: "remover", rotulo: "Remover censura" },
          ]}
        />
        <Botao classe="min-h-11 sm:ml-auto" onClick={() => setAmpliada((v) => !v)}>{ampliada ? "Reduzir" : "Ampliar"}</Botao>
        {marcas.length + termos.length > 0 && (
          <Botao
            classe="min-h-11"
            onClick={() => {
              revisao.removerTudo();
              setAviso("");
            }}
          >
            Remover todas as minhas
          </Botao>
        )}
      </div>
      <p role="status" className={aviso ? "text-sm font-medium text-zinc-900 dark:text-zinc-100" : CLASSE_DICA}>
        {aviso || INSTRUCAO[modo]}
      </p>

      <div
        ref={documento}
        role="region"
        aria-label="Histórico coberto"
        tabIndex={0}
        className="max-h-[75vh] overflow-auto rounded-lg border border-zinc-300 bg-white dark:border-zinc-700"
      >
        <div className={ampliada ? "w-[220%] sm:w-[160%]" : "w-full"}>
          {Array.from({ length: revisao.total }, (_, i) => (
            <PaginaCoberta key={i} revisao={revisao} numero={i + 1} onTocar={(fx, fy) => tocar(i + 1, fx, fy)} />
          ))}
        </div>
      </div>
      <p className={CLASSE_DICA}>
        Curso, matriz, trilhas, códigos, carga e situação das matérias ficam sempre à mostra. Sem eles não dá para conferir o curso.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          censurarTexto();
        }}
      >
        <label htmlFor={`${ids}-termo`} className="mb-1.5 block text-sm font-medium text-zinc-900 dark:text-zinc-100">
          Censurar um texto no documento todo
        </label>
        <div className="flex gap-2">
          <input
            id={`${ids}-termo`}
            value={termo}
            maxLength={80}
            autoComplete="off"
            onChange={(e) => {
              setTermo(e.target.value);
              setAvisoDoTermo("");
            }}
            aria-describedby={`${ids}-achou`}
            className={CLASSE_CAMPO}
          />
          <Botao onClick={censurarTexto} desabilitado={termo.trim() === ""}>Censurar</Botao>
        </div>
        <p id={`${ids}-achou`} role="status" className={`mt-1 ${CLASSE_DICA}`}>{avisoDoTermo}</p>
      </form>
      {termos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {termos.map((t) => (
            <li key={t}>
              <Botao rotuloAcessivel={`Remover a censura de ${t}`} onClick={() => revisao.descobrirTexto(t)}>
                <span className="max-w-48 truncate">{t}</span>
                <IconX className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Botao>
            </li>
          ))}
        </ul>
      )}

      {barrado ? (
        <div role="alert" className="flex gap-2 text-sm text-zinc-800 dark:text-zinc-200">
          <IconWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <div>
            <p className="font-medium">O Oásis não conseguiu cobrir tudo, então este histórico não será enviado.</p>
            <p>{revisao.motivos.join(" ")} Censure o que faltou. Se não der, cubra os dados por conta própria e escolha Quero enviar do meu jeito.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            O Oásis não se responsabiliza por dado sensível que você envie sem querer. Se algum passar, nós nos comprometemos
            a não usar nem trabalhar com ele de forma alguma e a apagar assim que percebermos.
          </p>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm has-[:disabled]:cursor-default has-[:disabled]:opacity-60">
            <input
              type="checkbox"
              checked={revisao.conferido}
              disabled={!revisao.emDia}
              onChange={(e) => revisao.setConferido(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
            />
            <span>Conferi o histórico coberto e autorizo o envio.</span>
          </label>
        </div>
      )}
    </div>
  );
}
