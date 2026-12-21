// Conferência do histórico coberto, página por página (TASK-106). O canvas mostrado aqui é o
// mesmo que vira o PDF enviado.
import { useEffect, useId, useRef, useState } from "react";
import { Botao, CarregadorPontos } from "../componentes";
import { IconWarning, IconX } from "../icons";
import type { RevisaoHistorico } from "./useRevisaoHistorico";
import { CLASSE_CAMPO, CLASSE_DICA } from "./estilosDeCampo";

function PaginaCoberta(props: { revisao: RevisaoHistorico; ampliada: boolean }) {
  const { revisao } = props;
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tela = revisao.telaAtual;
    if (!caixa.current || !tela) return;
    tela.className = "block h-auto w-full";
    tela.setAttribute("role", "img");
    tela.setAttribute("aria-label", `Página ${revisao.pagina} de ${revisao.total} do histórico coberto`);
    caixa.current.replaceChildren(tela);
  }, [revisao.telaAtual, revisao.pagina, revisao.total]);

  return (
    <div className="relative max-h-[70vh] min-h-64 overflow-auto rounded-lg border border-zinc-300 bg-white dark:border-zinc-700">
      {/* O teclado cobre pelo campo de texto logo abaixo, que alcança qualquer palavra. */}
      <div
        ref={caixa}
        onClick={(e) => {
          const tela = revisao.telaAtual;
          if (!tela) return;
          const r = tela.getBoundingClientRect();
          revisao.tocar((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        }}
        className={`cursor-crosshair ${props.ampliada ? "w-[220%] sm:w-[160%]" : "w-full"}`}
      />
      {!revisao.telaAtual && (
        <div className="absolute inset-0 flex items-center justify-center bg-white text-zinc-600">
          <CarregadorPontos rotulo="Cobrindo a página" />
        </div>
      )}
    </div>
  );
}

export function RevisaoDoHistorico(props: { revisao: RevisaoHistorico }) {
  const { revisao } = props;
  const ids = useId();
  const [ampliada, setAmpliada] = useState(false);
  const [termo, setTermo] = useState("");
  const [semOcorrencia, setSemOcorrencia] = useState(false);
  const { pagina, total, vistas } = revisao;
  const viuTudo = vistas.size === total;
  const barrado = revisao.motivos.length > 0;

  function cobrir() {
    const texto = termo.trim();
    if (texto === "") return;
    const cobriu = revisao.cobrirTexto(texto);
    setSemOcorrencia(!cobriu);
    if (cobriu) setTermo("");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Botao desabilitado={pagina <= 1} onClick={() => revisao.setPagina(pagina - 1)}>Anterior</Botao>
        <span className="text-sm" aria-live="polite">Página {pagina} de {total}</span>
        <Botao desabilitado={pagina >= total} onClick={() => revisao.setPagina(pagina + 1)}>Próxima</Botao>
        <Botao classe="ml-auto" onClick={() => setAmpliada((v) => !v)}>{ampliada ? "Reduzir" : "Ampliar"}</Botao>
      </div>

      <PaginaCoberta revisao={revisao} ampliada={ampliada} />
      <p className={CLASSE_DICA}>Toque numa palavra para cobrir. Toque de novo para desfazer.</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          cobrir();
        }}
      >
        <label htmlFor={`${ids}-termo`} className="mb-1.5 block text-sm font-medium text-zinc-900 dark:text-zinc-100">
          Cobrir um texto em todas as páginas
        </label>
        <div className="flex gap-2">
          <input
            id={`${ids}-termo`}
            value={termo}
            maxLength={80}
            autoComplete="off"
            onChange={(e) => {
              setTermo(e.target.value);
              setSemOcorrencia(false);
            }}
            aria-describedby={`${ids}-achou`}
            className={CLASSE_CAMPO}
          />
          <Botao onClick={cobrir} desabilitado={termo.trim() === ""}>Cobrir</Botao>
        </div>
        <p id={`${ids}-achou`} role="status" className={`mt-1 ${CLASSE_DICA}`}>
          {semOcorrencia ? "Esse texto não aparece à mostra." : ""}
        </p>
      </form>
      {revisao.opcoes.termos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {revisao.opcoes.termos.map((t) => (
            <li key={t}>
              <Botao rotuloAcessivel={`Descobrir ${t}`} onClick={() => revisao.descobrirTexto(t)}>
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
            <p>{revisao.motivos.join(" ")} Cubra o que faltou ou tire o histórico e envie só a matriz.</p>
          </div>
        </div>
      ) : (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm has-[:disabled]:cursor-default has-[:disabled]:opacity-60">
          <input
            type="checkbox"
            checked={revisao.conferido}
            disabled={!viuTudo || !revisao.emDia}
            onChange={(e) => revisao.setConferido(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
          />
          <span>
            Conferi todas as páginas e autorizo o envio deste histórico coberto.
            {!viuTudo && ` Falta ver ${total - vistas.size} de ${total}.`}
          </span>
        </label>
      )}
    </div>
  );
}
