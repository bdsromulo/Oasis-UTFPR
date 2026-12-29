// Reporte geral (TASK-65, desenho §6.1), aberto pelo botão flutuante.
//
// Este arquivo fica no JS inicial porque é pequeno. O formulário chega com
// import() e abre no mesmo contêiner e com a mesma espera da ficha
// (abrirFicha.tsx). A pílula que abre fica em telas/Contato.tsx.
import { useEffect, useRef, type ReactNode } from "react";
import type { ContextoReporte, TelaOrigem } from "../../domain/feedback/contexto";
import type { SavefileOasis } from "../../domain/savefile";
import { escDaCamada, useCamadaHistorico } from "../hooks/useCamadaHistorico";
import type { AbaPrincipal } from "../SidebarNavegacao";
import {
  EsperaNoPainel,
  PainelFicha,
  focaveis,
  useModuloSobDemanda,
  type CacheDeModulo,
} from "./abrirFicha";
import type { PropsFormularioReporte } from "./FormularioReporte";

/** O que está na tela quando o aluno toca em "Reportar ou sugerir". */
export interface TelaVisivel {
  /** Guia aberto, ou nulo. A matriz é a do guia, que pode não ser a do aluno. */
  guia: { titulo: string; matriz: number } | null;
  dentroDaPlataforma: boolean;
  comoUsar: boolean;
  sobre: boolean;
  gestaoInformacao: boolean;
  aba: AbaPrincipal;
  secaoSituacao: "painel" | "catalogo" | "trilhas";
  secaoPlanejamento: "cursar" | "grade";
  /** Semestre ativo, já no formato da tela (2027.1). */
  semestre: string;
}

const SECAO_SITUACAO: Record<TelaVisivel["secaoSituacao"], { origem: TelaOrigem; rotulo: string }> = {
  painel: { origem: "situacao", rotulo: "Painel geral" },
  catalogo: { origem: "catalogo", rotulo: "Catálogo" },
  trilhas: { origem: "fluxograma", rotulo: "Árvore e trilhas" },
};

const SECAO_PLANEJAMENTO: Record<TelaVisivel["secaoPlanejamento"], string> = {
  cursar: "Matérias abertas",
  grade: "Minha grade",
};

/**
 * Tela de origem e seleção do reporte geral, com rótulos que o dono lê no
 * resumo. Segue a mesma ordem de prioridade da renderização do App. Só leva o
 * que está na tela, nada do perfil.
 */
export function telaDoReporte(t: TelaVisivel): { origem: TelaOrigem; selecao: Record<string, string> } {
  if (t.guia) {
    return { origem: "outra", selecao: { Tela: `Guia de ${t.guia.titulo}`, "Matriz do guia": String(t.guia.matriz) } };
  }
  if (t.comoUsar) return { origem: "outra", selecao: { Tela: "Como usar" } };
  if (t.sobre) return { origem: "outra", selecao: { Tela: "Sobre" } };
  if (t.gestaoInformacao) return { origem: "outra", selecao: { Tela: "Gestão da Informação" } };
  if (!t.dentroDaPlataforma) return { origem: "outra", selecao: { Tela: "Início" } };

  const semestre = { Semestre: t.semestre };
  switch (t.aba) {
    case "situacao": {
      const secao = SECAO_SITUACAO[t.secaoSituacao];
      return { origem: secao.origem, selecao: { Tela: "Minha Situação", Seção: secao.rotulo, ...semestre } };
    }
    case "planejamento":
      return {
        origem: "planejamento",
        selecao: { Tela: "Planejamento", Seção: SECAO_PLANEJAMENTO[t.secaoPlanejamento], ...semestre },
      };
    case "simulador":
      return { origem: "simulador", selecao: { Tela: "Simulador de Formatura", ...semestre } };
    case "completar":
      return { origem: "outra", selecao: { Tela: "Deixe seu Oásis mais completo" } };
    default:
      return { origem: "outra", selecao: { Tela: "Oásis Match", ...semestre } };
  }
}

const carregarFormulario = () => import("./FormularioReporte");

// Depois da primeira carga o formulário abre direto, sem passar pela espera.
const cacheFormulario: CacheDeModulo<PropsFormularioReporte> = { componente: null };

/**
 * Formulário do reporte geral numa gaveta à direita no computador e numa folha
 * que cobre a barra de abas no celular. O que foi digitado fica como
 * rascunho até o envio (domain/feedback/rascunho.ts).
 */
export function ReporteGeralSobDemanda(props: {
  contexto: ContextoReporte;
  gerarSavefile: (() => SavefileOasis) | null;
  identidade: { nome: string; matricula: string | null } | null;
  /** E-mail de contato com o botão de copiar, no fim do formulário. */
  contato: ReactNode;
  onFechar: () => void;
}) {
  const { onFechar } = props;
  const { Componente: Formulario, falhou, tentarDeNovo } = useModuloSobDemanda(
    carregarFormulario,
    cacheFormulario,
  );
  const rolagemRef = useRef<HTMLDivElement>(null);

  const ehTopo = useCamadaHistorico(true, onFechar, "reporteGeral");

  // Esc fecha, na espera e no formulário, só quando o reporte é o topo. Com a
  // ficha aberta por cima pelo Ctrl+K, o Esc fecha só a ficha.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => escDaCamada(e, ehTopo, onFechar);
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [ehTopo, onFechar]);

  // O "Fechar" da espera sai da tela junto com o foco quando o formulário chega.
  // O foco passa para o primeiro controle do formulário.
  useEffect(() => {
    const area = rolagemRef.current;
    if (!Formulario || !area || area.contains(document.activeElement)) return;
    focaveis(area)[0]?.focus();
  }, [Formulario]);

  return (
    <PainelFicha rotulo="Reportar ou sugerir" largo fechaComCliqueFora={false} onFechar={onFechar}>
      {Formulario ? (
        <div ref={rolagemRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <Formulario
            contexto={props.contexto}
            gerarSavefile={props.gerarSavefile}
            identidade={props.identidade}
            contato={props.contato}
            onEnviado={onFechar}
            onFechar={onFechar}
          />
        </div>
      ) : (
        <EsperaNoPainel
          falhou={falhou}
          textoEspera="Abrindo o formulário"
          textoFalha="Não deu para abrir o formulário. Confira a conexão."
          onTentarDeNovo={tentarDeNovo}
          onFechar={onFechar}
        />
      )}
    </PainelFicha>
  );
}
