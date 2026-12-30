// Estado da revisão do histórico coberto (TASK-106). Guarda as telas desenhadas e garante que
// o PDF gerado sai delas, e só quando estão em dia com as escolhas da pessoa.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  cobrirLinhas,
  conferirCobertura,
  gruposDeTarja,
  resolverToque,
  resultadoDoTermo,
  retangulosDaPagina,
  textoVisivel,
  type AvisoDoToque,
  type OpcoesDeCobertura,
  type Retangulo,
} from "../../domain/historico/cobertura";
import type { HistoricoAberto } from "../../domain/historico/cobrir-pdf-browser";
import { parseHistorico } from "../../domain/historico/parser";
import { motivoDaRecusa } from "../../domain/historico/recusa";
import { semTextoIndexavel } from "../../domain/historico/semTexto";
import { recusaDoHistoricoNoEnvio } from "../../domain/feedback/envioCurso";
import { lerPrimeiraPagina } from "./lerParaConferir";
import type { PerfilAluno } from "../../domain/tipos";

const SEM_ESCOLHAS: OpcoesDeCobertura = { identificar: false, termos: [], marcas: [] };

interface Tela {
  chave: string;
  canvas: HTMLCanvasElement;
}

export function useRevisaoHistorico() {
  const [aberto, setAberto] = useState<{ doc: HistoricoAberto; perfil: PerfilAluno } | null>(null);
  const [opcoes, setOpcoes] = useState(SEM_ESCOLHAS);
  const [telas, setTelas] = useState<Record<number, Tela>>({});
  const [conferido, setConferido] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const docRef = useRef<HistoricoAberto | null>(null);
  const corte = useRef<AbortController | null>(null);

  const plano = useMemo(() => {
    if (!aberto) return null;
    const { linhas, reguas, paginas } = aberto.doc;
    const mascaras = cobrirLinhas(linhas, opcoes, reguas);
    const grupos = gruposDeTarja(linhas, reguas);
    const tarjas: Record<number, { chave: string; retangulos: Retangulo[] }> = {};
    for (let n = 1; n <= paginas; n++) {
      const retangulos = retangulosDaPagina(linhas, mascaras, n, grupos);
      tarjas[n] = { chave: JSON.stringify(retangulos), retangulos };
    }
    const visiveis = linhas.map((l, i) => textoVisivel(l, mascaras[i]));
    return { tarjas, mascaras, motivos: conferirCobertura(visiveis, aberto.perfil, opcoes.identificar) };
  }, [aberto, opcoes]);

  const total = aberto?.doc.paginas ?? 0;
  const paginaEmDia = (n: number) => plano !== null && telas[n]?.chave === plano.tarjas[n].chave;
  const emDia = plano !== null && Array.from({ length: total }, (_, i) => i + 1).every(paginaEmDia);

  // Desenha só o que mudou.
  const telasRef = useRef(telas);
  telasRef.current = telas;
  useEffect(() => {
    if (!aberto || !plano) return;
    let vale = true;
    void (async () => {
      for (let n = 1; n <= aberto.doc.paginas; n++) {
        const { chave, retangulos } = plano.tarjas[n];
        if (telasRef.current[n]?.chave === chave) continue;
        try {
          const canvas = await aberto.doc.desenhar(n, retangulos);
          if (!vale) return;
          setTelas((t) => ({ ...t, [n]: { chave, canvas } }));
        } catch (e) {
          if (!vale) return;
          setErro(e instanceof Error ? e.message : "Não deu para desenhar o histórico.");
          setAberto(null);
          return;
        }
      }
    })();
    return () => {
      vale = false;
    };
  }, [aberto, plano]);

  useEffect(() => () => {
    docRef.current?.fechar();
    corte.current?.abort();
  }, []);

  const tirar = useCallback(() => {
    docRef.current?.fechar();
    docRef.current = null;
    setAberto(null);
    setOpcoes(SEM_ESCOLHAS);
    setTelas({});
    setConferido(false);
    setErro(null);
  }, []);

  async function abrir(arquivo: File) {
    tirar();
    setLendo(true);
    try {
      const { abrirHistorico } = await import("../../domain/historico/cobrir-pdf-browser");
      const doc = await abrirHistorico(await arquivo.arrayBuffer());
      const textos = doc.linhas.map((l) => l.texto);
      if (semTextoIndexavel(doc.linhas)) {
        doc.fechar();
        const controle = (corte.current = new AbortController());
        const { linhas } = await lerPrimeiraPagina(await arquivo.arrayBuffer(), controle.signal);
        throw new Error(recusaDoHistoricoNoEnvio(linhas, true)!);
      }
      const perfil = parseHistorico(textos);
      const recusa = recusaDoHistoricoNoEnvio(textos, false) ?? motivoDaRecusa(textos, perfil);
      if (recusa) {
        doc.fechar();
        throw new Error(recusa);
      }
      docRef.current = doc;
      setAberto({ doc, perfil });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para ler este PDF.");
    } finally {
      setLendo(false);
    }
  }

  /** Toda mudança pede nova confirmação. */
  function mudar(nova: (o: OpcoesDeCobertura) => OpcoesDeCobertura) {
    setOpcoes(nova);
    setConferido(false);
  }

  return {
    aberto, opcoes, telas, total, conferido, lendo, erro, emDia, paginaEmDia,
    motivos: plano?.motivos ?? [],
    abrir,
    tirar,
    setConferido,

    identificar: (ligar: boolean) => mudar((o) => ({ ...o, identificar: ligar })),

    /** Censura a palavra tocada ou remove a censura dela. Devolve o motivo quando nada muda. */
    tocar(pagina: number, fx: number, fy: number, modo: "censurar" | "remover"): AvisoDoToque | null {
      const marca = aberto?.doc.palavra(pagina, fx, fy);
      if (!aberto || !marca) return null;
      const r = resolverToque(aberto.doc.linhas, opcoes, marca, modo, aberto.doc.reguas);
      if (!r) return null;
      if ("aviso" in r) return r.aviso;
      mudar(() => r.opcoes);
      return null;
    },

    cobrirTexto(termo: string): "cobriu" | "essencial" | "ausente" {
      if (!aberto) return "ausente";
      const resultado = resultadoDoTermo(aberto.doc.linhas, opcoes, termo, aberto.doc.reguas);
      if (resultado === "cobriu") mudar((o) => ({ ...o, termos: [...o.termos, termo] }));
      return resultado;
    },

    /** Volta às tarjas que o Oásis põe sozinho. */
    removerTudo: () => mudar((o) => ({ ...o, termos: [], marcas: [] })),

    descobrirTexto: (termo: string) => mudar((o) => ({ ...o, termos: o.termos.filter((t) => t !== termo) })),

    async gerarPdf(): Promise<Blob> {
      if (!aberto || !plano || !emDia) throw new Error("As páginas ainda estão sendo atualizadas.");
      return aberto.doc.gerarPdf(Array.from({ length: total }, (_, i) => telas[i + 1].canvas), plano.mascaras);
    },
  };
}

export type RevisaoHistorico = ReturnType<typeof useRevisaoHistorico>;
