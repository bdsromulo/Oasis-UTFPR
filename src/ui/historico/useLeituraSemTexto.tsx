import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { PerfilAluno } from "../../domain/tipos";
import { dadosDoCursoPorMatriz } from "../../domain/dadosCurso";
import { HistoricoNaoMapeado } from "../../domain/historico/cursoNaoMapeado";
import type { Conferencia } from "../../domain/historico/conferencia";
import { LeituraCancelada, type ProgressoDaLeitura } from "../../domain/historico/semTexto";
import type { EstadoDaLeitura } from "./DialogoLeituraSemTexto";

const Dialogo = lazy(() => import("./DialogoLeituraSemTexto").then((m) => ({ default: m.DialogoLeituraSemTexto })));

interface Pedido {
  dados: ArrayBuffer;
  resolver: (p: PerfilAluno) => void;
  rejeitar: (e: Error) => void;
}

/**
 * Leitura do histórico em PDF sem texto (TASK-107).
 *
 * `pedir` abre o diálogo e só termina quando o aluno aceita os dados lidos. Se ele fechar, a
 * promessa falha com `LeituraCancelada`, que a tela trata como desistência e não como erro.
 */
export function useLeituraSemTexto(validar: (textos: string[]) => Promise<PerfilAluno>) {
  const [estado, setEstado] = useState<EstadoDaLeitura | null>(null);
  const pedido = useRef<Pedido | null>(null);
  const corte = useRef<AbortController | null>(null);

  const pedir = useCallback(
    (dados: ArrayBuffer) =>
      new Promise<PerfilAluno>((resolver, rejeitar) => {
        pedido.current = { dados, resolver, rejeitar };
        setEstado({ passo: "aviso" });
      }),
    [],
  );

  const fechar = useCallback(() => {
    corte.current?.abort();
    corte.current = null;
    pedido.current?.rejeitar(new LeituraCancelada());
    pedido.current = null;
    setEstado(null);
  }, []);

  useEffect(() => () => corte.current?.abort(), []);

  async function ler() {
    const atual = pedido.current;
    if (!atual) return;
    const controle = new AbortController();
    corte.current = controle;
    const aoProgredir = (progresso: ProgressoDaLeitura) => {
      if (!controle.signal.aborted) setEstado({ passo: "lendo", progresso });
    };
    setEstado({ passo: "lendo", progresso: null });
    try {
      const [{ lerSemTexto, codigosConhecidos }, { ajustarCodigos, conferirLeitura, descartarQuadroIncompleto }] = await Promise.all([
        import("../../domain/historico/ler-sem-texto"),
        import("../../domain/historico/conferencia"),
      ]);
      // O pdf.js fica com o buffer que recebe. A cópia permite tentar de novo.
      const leitura = await lerSemTexto(atual.dados.slice(0), { aoProgredir, sinal: controle.signal });
      const perfil = await validar(leitura.linhas);
      const conhecidos = await codigosConhecidos();
      const matriz = dadosDoCursoPorMatriz(perfil.matriz)?.matriz.disciplinas ?? [];
      const ajustes = ajustarCodigos(perfil, matriz, conhecidos);
      const conferencia: Conferencia = conferirLeitura(perfil, conhecidos, leitura, ajustes);
      descartarQuadroIncompleto(perfil);
      if (!controle.signal.aborted) setEstado({ passo: "conferir", perfil, conferencia });
    } catch (e) {
      if (controle.signal.aborted || e instanceof LeituraCancelada) return;
      // A leitura deu certo. Quem falta é o curso, e isso tem tela própria (TASK-113).
      if (e instanceof HistoricoNaoMapeado) {
        pedido.current?.rejeitar(e);
        pedido.current = null;
        setEstado(null);
        return;
      }
      setEstado({ passo: "erro", mensagem: e instanceof Error ? e.message : String(e) });
    }
  }

  function aceitar(perfil: PerfilAluno) {
    const atual = pedido.current;
    pedido.current = null;
    setEstado(null);
    atual?.resolver(perfil);
  }

  const dialogo = estado && (
    <Suspense fallback={null}>
      <Dialogo estado={estado} onLer={ler} onAceitar={aceitar} onFechar={fechar} />
    </Suspense>
  );
  return { pedir, dialogo };
}
