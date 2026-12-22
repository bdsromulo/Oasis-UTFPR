// Página do envio de curso, em endereço próprio (TASK-106). É a mesma tela de "Deixe seu Oásis
// mais completo", aberta sem precisar entrar em curso nenhum. O link com ?curso= já preenche.
import { Chevron, LinkBotao, LinkPrivacidade } from "./componentes";
import { LogoUTFPR } from "./icons";
import { TelaCompletar } from "./telas/TelaCompletar";

declare const __OASIS_BETA__: boolean;

export function PaginaDeEnvio(props: {
  cursoId: string | null;
  /** Por padrão segue o build. Os testes passam o valor direto. */
  beta?: boolean;
}) {
  return (
    <div className="mx-auto max-w-4xl px-4 pb-10 pt-4 sm:pt-6">
      <header className="mb-6 flex items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <a href={import.meta.env.BASE_URL} className="flex min-w-0 items-center gap-3">
          <LogoUTFPR className="h-9 w-9 shrink-0" />
          <h1 className="font-display text-xl font-bold leading-none tracking-tight sm:text-2xl">
            <span className="text-utfpr-600 dark:text-utfpr-500">Oásis</span> UTFPR
          </h1>
        </a>
        <LinkBotao href={import.meta.env.BASE_URL}>
          <Chevron aberto={false} classe="rotate-90" />
          <span>Voltar ao início</span>
        </LinkBotao>
      </header>
      {(props.beta ?? __OASIS_BETA__) && (
        <p className="mb-6 rounded-xl border-2 border-amber-500/80 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/60 dark:text-amber-100">
          <strong className="font-semibold">Ambiente de testes.</strong> O Oásis oficial fica em{" "}
          <a href="https://oasisutfpr.com.br" className="underline underline-offset-2">oasisutfpr.com.br</a>.
        </p>
      )}
      <main>
        <TelaCompletar cursoId={props.cursoId} />
      </main>
      <footer className="mt-12 border-t border-zinc-200 pt-6 text-center text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        Projeto acadêmico independente, feito por e para estudantes da UTFPR. Não é um site oficial.
        <div className="mt-1">
          <LinkPrivacidade classe="inline-flex min-h-11 items-center px-2" />
        </div>
      </footer>
    </div>
  );
}
