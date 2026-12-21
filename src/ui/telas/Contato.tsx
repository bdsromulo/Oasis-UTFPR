import { useCallback, useState } from "react";
import type { ContextoReporte } from "../../domain/feedback/contexto";
import { receptorConfigurado } from "../../domain/feedback/receptor";
import type { SavefileOasis } from "../../domain/savefile";
import { Botao } from "../componentes";
import { ReporteGeralSobDemanda } from "../feedback/abrirReporte";
import { IconCheck, IconCopy, IconMail } from "../icons";

/**
 * Canal de contato do projeto.
 *
 * O `mailto:` resolve para quem tem cliente de e-mail configurado, o que está
 * longe de ser todo mundo — por isso o endereço também aparece em texto e pode
 * ser copiado. Sem isso, quem usa webmail no navegador clicaria no botão e não
 * aconteceria nada.
 */

export const EMAIL_CONTATO = "oasisutfpr@gmail.com";

const ASSUNTO = encodeURIComponent("Contato pelo Oásis UTFPR");
export const LINK_MAILTO = `mailto:${EMAIL_CONTATO}?subject=${ASSUNTO}`;

export function useCopiarEmail() {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(EMAIL_CONTATO);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // sem permissão de área de transferência: o endereço segue visível na tela
    }
  }
  return { copiado, copiar };
}

type PosicaoPilula = {
  barraGradeMobileAtiva?: boolean;
  navMobileAtiva?: boolean;
  /**
   * Tira a pílula do canto e a põe no fluxo do texto, com o mesmo visual e o
   * mesmo formulário. É assim que ela aparece na faixa do sandbox (AvisoBeta.tsx).
   */
  emLinha?: boolean;
};

/**
 * Fica acima da barra de grade do mobile (que ocupa o rodapé abaixo de `lg`),
 * senão as duas se sobrepõem na aba de Planejamento.
 */
function classePosicao(props: PosicaoPilula) {
  // shrink-0: ao lado do texto da faixa, o rótulo quebrava em duas linhas.
  if (props.emLinha) return "flex shrink-0 flex-col items-start gap-2";
  return `fixed right-4 z-30 flex flex-col items-end gap-2 lg:bottom-4 ${
    props.barraGradeMobileAtiva
      ? "bottom-[calc(9rem+env(safe-area-inset-bottom))]"
      : props.navMobileAtiva
        ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"
        : "bottom-[calc(1rem+env(safe-area-inset-bottom))]"
  }`;
}

const CLASSE_BOTAO_PILULA =
  "flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-zinc-300/80 bg-white px-4 py-2 max-sm:px-0 font-display text-xs font-bold text-zinc-800 transition-colors hover:border-utfpr-500 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-utfpr-500";

/**
 * Pílula flutuante no canto inferior direito, presente em toda a plataforma.
 *
 * Enquanto o endereço do Apps Script está vazio, mostra só o e-mail de contato.
 * Com ele preenchido, vira "Reportar ou sugerir" e abre o formulário do reporte
 * geral (desenho §6.1).
 */
export interface PropsReporteDaTela {
  /** Monta o contexto da tela visível. Só é chamado quando o formulário abre. */
  contextoDaTela: () => ContextoReporte;
  /** Gera o savefile atual. Nulo esconde a opção da cópia do Oásis. */
  gerarSavefile: (() => SavefileOasis) | null;
  /** Nome e RA originais, só para a guarda da cópia limpa. Nunca vão no contexto. */
  identidade: { nome: string; matricula: string | null } | null;
  /** Por padrão segue o endereço do Apps Script. Os testes passam o valor direto. */
  receptorAtivo?: boolean;
}

export function PilulaFaleConosco(props: PosicaoPilula & PropsReporteDaTela) {
  const receptorAtivo = props.receptorAtivo ?? receptorConfigurado();
  return receptorAtivo ? <PilulaReporte {...props} /> : <PilulaContato {...props} />;
}

function PilulaReporte(props: PosicaoPilula & PropsReporteDaTela) {
  // O contexto é montado no toque, com a tela daquele momento.
  const [contexto, setContexto] = useState<ContextoReporte | null>(null);
  const fechar = useCallback(() => setContexto(null), []);

  return (
    <>
      <div className={classePosicao(props)}>
        <button
          type="button"
          onClick={() => setContexto(props.contextoDaTela())}
          aria-haspopup="dialog"
          aria-expanded={contexto !== null}
          aria-label="Reportar ou sugerir"
          className={CLASSE_BOTAO_PILULA}
        >
          <IconMail className="h-4 w-4 shrink-0 text-utfpr-600 dark:text-utfpr-500" />
          {/* No celular fica só o envelope, porque o rótulo cobria o fim de cada lista. */}
          <span className="max-sm:hidden">Reportar ou sugerir</span>
        </button>
      </div>
      {/* Fora da div da pílula. Ela é fixed com z-30 e prenderia o painel abaixo da barra de abas. */}
      {contexto && (
        <ReporteGeralSobDemanda
          contexto={contexto}
          gerarSavefile={props.gerarSavefile}
          identidade={props.identidade}
          contato={<ContatoDireto />}
          onFechar={fechar}
        />
      )}
    </>
  );
}

/** E-mail com o botão de copiar, no fim do reporte geral, para quem prefere escrever direto. */
function ContatoDireto() {
  const { copiado, copiar } = useCopiarEmail();
  return (
    <div className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Prefere escrever direto? Mande para{" "}
        <a
          href={LINK_MAILTO}
          className="break-all font-medium text-zinc-900 underline underline-offset-2 dark:text-zinc-100"
        >
          {EMAIL_CONTATO}
        </a>
        .
      </p>
      <Botao variante="sutil" onClick={copiar} classe="min-h-11">
        {copiado ? (
          <>
            <IconCheck className="h-3.5 w-3.5" />
            <span>E-mail copiado</span>
          </>
        ) : (
          <>
            <IconCopy className="h-3.5 w-3.5" />
            <span>Copiar endereço</span>
          </>
        )}
      </Botao>
    </div>
  );
}

/** A pílula de antes do formulário, que abre o e-mail de contato. */
function PilulaContato(props: PosicaoPilula) {
  const [aberta, setAberta] = useState(false);
  const { copiado, copiar } = useCopiarEmail();

  return (
    <div className={classePosicao(props)}>
      {aberta && (
        <div className="animate-in fade-in zoom-in-95 w-60 rounded-2xl border border-zinc-200/90 bg-white p-3.5 shadow-2xl duration-150 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100">
            Fale com o Oásis
          </p>
          <p className="mt-1 text-xs leading-snug text-zinc-500 dark:text-zinc-400">
            Achou um erro nos dados, um bug ou tem uma sugestão? Escreva para:
          </p>
          <a
            href={LINK_MAILTO}
            className="mt-2 flex min-h-11 items-center break-all rounded-lg bg-zinc-100 px-2 py-2 font-mono text-xs font-bold text-zinc-800 transition-colors hover:bg-utfpr-500/20 dark:bg-zinc-800 dark:text-zinc-100"
          >
            {EMAIL_CONTATO}
          </a>
          <button
            type="button"
            onClick={copiar}
            className="mt-2 flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-200 px-2 py-2 font-display text-xs font-bold text-zinc-600 transition-colors hover:border-utfpr-500 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-white"
          >
            {copiado ? (
              <>
                <IconCheck className="h-3.5 w-3.5" />
                <span>E-mail copiado</span>
              </>
            ) : (
              <>
                <IconCopy className="h-3.5 w-3.5" />
                <span>Copiar endereço</span>
              </>
            )}
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setAberta((v) => !v)}
        aria-expanded={aberta}
        title={`Fale conosco pelo ${EMAIL_CONTATO}`}
        aria-label="Fale conosco"
        className={CLASSE_BOTAO_PILULA}
      >
        <IconMail className="h-4 w-4 shrink-0 text-utfpr-600 dark:text-utfpr-500" />
        {/* No celular só o envelope: o rótulo cobria o fim de cada lista. */}
        <span className="max-sm:hidden">Fale conosco</span>
      </button>
    </div>
  );
}

/** Botão de contato para as páginas de conteúdo (Como Usar e Sobre). */
export function BotaoFaleConosco(props: { compacto?: boolean }) {
  if (props.compacto) {
    return (
      <a
        href={LINK_MAILTO}
        title={`Fale conosco pelo ${EMAIL_CONTATO}`}
        className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-utfpr-500/50 bg-utfpr-500/10 px-2.5 py-2 font-display text-xs font-bold text-amber-900 transition-colors hover:bg-utfpr-500/25 dark:text-utfpr-300"
      >
        <IconMail className="h-4 w-4 shrink-0" />
        <span>Fale conosco</span>
      </a>
    );
  }
  return (
    <a
      href={LINK_MAILTO}
      className="inline-flex items-center gap-2 rounded-xl bg-utfpr-500 px-4 py-2.5 font-display text-sm font-bold text-zinc-950 transition-colors hover:bg-utfpr-400"
    >
      <IconMail className="h-4.5 w-4.5 shrink-0" />
      <span>Fale conosco: {EMAIL_CONTATO}</span>
    </a>
  );
}
