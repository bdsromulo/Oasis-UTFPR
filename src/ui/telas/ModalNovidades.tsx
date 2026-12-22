import { useEffect, type ReactNode } from "react";
import { Botao, LinkBotao } from "../componentes";
import {
  IconCalendar,
  IconCheckCircle,
  IconDownload,
  IconFileText,
  IconStar,
  IconWarning,
} from "../icons";
import { NOVIDADES, type IconeNovidade } from "../novidades";

/**
 * Destaques da versão atual. A leitura é lembrada apenas depois de fechar o
 * modal; o conteúdo em si vem de `ui/novidades.ts`, junto da versão que dispara
 * a exibição.
 */

const ICONES: Record<IconeNovidade, (p: { className?: string }) => ReactNode> = {
  aviso: IconWarning,
  calendario: IconCalendar,
  check: IconCheckCircle,
  download: IconDownload,
  estrela: IconStar,
  arquivo: IconFileText,
};

export function ModalNovidades(props: { aberto: boolean; onFechar: () => void; onVerTutorial?: () => void }) {
  const { aberto, onFechar } = props;

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFechar();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Novidades"
      onClick={onFechar}
    >
      <div
        className="max-h-[88vh] w-full overflow-y-auto rounded-t-3xl border-zinc-200 bg-white shadow-2xl sm:max-w-xl sm:rounded-2xl sm:border dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-zinc-200 p-6 dark:border-zinc-800">
          <h2 className="font-display text-2xl font-semibold text-zinc-950 dark:text-white">
            Novidades
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            O Oásis chegou a todos os câmpus da UTFPR. Seu histórico e suas grades continuam salvos
            neste navegador.
          </p>
        </div>

        <div className="space-y-4 p-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
          {NOVIDADES.map((item) => {
            const Icone = ICONES[item.icone];
            return (
              <section
                key={item.id}
                data-novidade={item.id}
                className={`rounded-xl border p-4 ${
                  item.destaque
                    ? "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
                    : "border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-800/30"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icone className="h-5 w-5 shrink-0 text-utfpr-600 dark:text-utfpr-400" />
                  <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                    {item.titulo}
                  </h3>
                </div>
                <p className="mt-2 text-[13px] text-zinc-600 dark:text-zinc-300">{item.resumo}</p>
                {item.detalhes && item.detalhes.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13px] text-zinc-600 marker:text-zinc-400 dark:text-zinc-300 dark:marker:text-zinc-500">
                    {item.detalhes.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                )}
                {item.link && (
                  <div className="mt-3">
                    <LinkBotao href={item.link.href}>{item.link.texto}</LinkBotao>
                  </div>
                )}
                {item.tutorial && props.onVerTutorial && (
                  <Botao variante="sutil" onClick={props.onVerTutorial} classe="mt-3 min-h-11">
                    Ver passo a passo
                  </Botao>
                )}
              </section>
            );
          })}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-200 p-4 dark:border-zinc-800">
          <Botao variante="sutil" onClick={onFechar}>
            Fechar
          </Botao>
        </div>
      </div>
    </div>
  );
}
