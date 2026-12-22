// Estado da revisão do histórico coberto (TASK-106). Guarda as telas desenhadas e garante que
// o PDF gerado sai delas, e só quando estão em dia com as escolhas da pessoa.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  cobrirLinhas,
  conferirCobertura,
  gruposDeTarja,
  retangulosDaPagina,
  textoVisivel,
  type Marca,
  type OpcoesDeCobertura,
  type Retangulo,
} from "../../domain/historico/cobertura";
import type { HistoricoAberto } from "../../domain/historico/cobrir-pdf-browser";
import { parseHistorico } from "../../domain/historico/parser";
import { motivoDaRecusa } from "../../domain/historico/recusa";
import type { PerfilAluno } from "../../domain/tipos";

const SEM_ESCOLHAS: OpcoesDeCobertura = { identificar: false, termos: [], marcas: [] };

interface Tela {
  chave: string;
  canvas: HTMLCanvasElement;
}

const mesmaMarca = (a: Marca, b: Marca) => a.linha === b.linha && a.inicio === b.inicio && a.fim === b.fim;

export function useRevisaoHistorico() {
  const [aberto, setAberto] = useState<{ doc: HistoricoAberto; perfil: PerfilAluno } | null>(null);
  const [opcoes, setOpcoes] = useState(SEM_ESCOLHAS);
  const [telas, setTelas] = useState<Record<number, Tela>>({});
  const [pagina, setPagina] = useState(1);
  const [vistas, setVistas] = useState<ReadonlySet<number>>(new Set());
  const [conferido, setConferido] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const docRef = useRef<HistoricoAberto | null>(null);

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
    return { mascaras, tarjas, motivos: conferirCobertura(visiveis, aberto.perfil, opcoes.identificar) };
  }, [aberto, opcoes]);

  const total = aberto?.doc.paginas ?? 0;
  const emDia = plano !== null && Array.from({ length: total }, (_, i) => i + 1).every((n) => telas[n]?.chave === plano.tarjas[n].chave);
  const telaAtual = plano && telas[pagina]?.chave === plano.tarjas[pagina].chave ? telas[pagina].canvas : null;

  // Desenha o que mudou, com a página aberta na frente.
  const telasRef = useRef(telas);
  telasRef.current = telas;
  useEffect(() => {
    if (!aberto || !plano) return;
    let vale = true;
    const ordem = [pagina, ...Array.from({ length: aberto.doc.paginas }, (_, i) => i + 1).filter((n) => n !== pagina)];
    void (async () => {
      for (const n of ordem) {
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
    // `pagina` só define a ordem. Trocar de página não redesenha nada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, plano]);

  useEffect(() => {
    if (telaAtual) setVistas((v) => (v.has(pagina) ? v : new Set(v).add(pagina)));
  }, [telaAtual, pagina]);

  useEffect(() => () => docRef.current?.fechar(), []);

  const tirar = useCallback(() => {
    docRef.current?.fechar();
    docRef.current = null;
    setAberto(null);
    setOpcoes(SEM_ESCOLHAS);
    setTelas({});
    setPagina(1);
    setVistas(new Set());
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
      const perfil = parseHistorico(textos);
      const recusa = motivoDaRecusa(textos, perfil);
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
    aberto, opcoes, pagina, total, vistas, conferido, lendo, erro, emDia, telaAtual,
    motivos: plano?.motivos ?? [],
    abrir,
    tirar,
    setPagina,
    setConferido,

    identificar(ligar: boolean) {
      mudar((o) => ({ ...o, identificar: ligar }));
      // O nome fica na primeira página, e é ela que a pessoa precisa ver mudar.
      setPagina(1);
    },

    /** Cobre a palavra tocada, ou desfaz a tarja que a própria pessoa pôs. */
    tocar(fx: number, fy: number) {
      const marca = aberto?.doc.palavra(pagina, fx, fy);
      if (!marca || !plano) return;
      const jaMarcada = opcoes.marcas.some((m) => mesmaMarca(m, marca));
      const coberta = plano.mascaras[marca.linha].slice(marca.inicio, marca.fim).every(Boolean);
      if (!jaMarcada && coberta) return;
      mudar((o) => ({ ...o, marcas: jaMarcada ? o.marcas.filter((m) => !mesmaMarca(m, marca)) : [...o.marcas, marca] }));
    },

    /** Devolve falso quando o texto não aparece à mostra em lugar nenhum. */
    cobrirTexto(termo: string): boolean {
      if (!aberto || !plano) return false;
      const antes = plano.mascaras.flat().filter(Boolean).length;
      const novas = { ...opcoes, termos: [...opcoes.termos, termo] };
      if (cobrirLinhas(aberto.doc.linhas, novas, aberto.doc.reguas).flat().filter(Boolean).length === antes) return false;
      mudar(() => novas);
      return true;
    },

    descobrirTexto: (termo: string) => mudar((o) => ({ ...o, termos: o.termos.filter((t) => t !== termo) })),

    async gerarPdf(): Promise<Blob> {
      if (!aberto || !emDia) throw new Error("As páginas ainda estão sendo atualizadas.");
      return aberto.doc.gerarPdf(Array.from({ length: total }, (_, i) => telas[i + 1].canvas));
    },
  };
}

export type RevisaoHistorico = ReturnType<typeof useRevisaoHistorico>;
