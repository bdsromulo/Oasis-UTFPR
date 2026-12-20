// Botão do login da avaliação de professor. Leva à página do Google na mesma aba e volta para a
// ficha (retornoLogin.ts). Cores e logo seguem as regras de marca do botão do Google.
import { useState } from "react";
import { prepararLogin, type RetornoLogin } from "../../domain/feedback/retornoLogin";

const MENSAGEM: Partial<Record<RetornoLogin["resultado"], string>> = {
  "de-fora": "Esta conta não é da UTFPR. Entre com a sua conta institucional.",
  falhou: "O login não foi concluído. Tente de novo.",
};

function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function BotaoGoogle(props: { codigo: string; retorno: RetornoLogin["resultado"] | null }) {
  const [bloqueado, setBloqueado] = useState(false);
  const mensagem = props.retorno && MENSAGEM[props.retorno];

  function entrar() {
    try {
      const volta = window.location.origin + import.meta.env.BASE_URL;
      window.location.assign(prepararLogin(props.codigo, volta));
    } catch {
      setBloqueado(true);
    }
  }

  return (
    <div className="space-y-3">
      {mensagem && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {mensagem}
        </p>
      )}
      <button
        type="button"
        onClick={entrar}
        className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-[#747775] bg-white px-4 text-sm font-medium text-[#1f1f1f] transition-colors hover:bg-zinc-50 dark:border-[#8e918f] dark:bg-[#131314] dark:text-[#e3e3e3] dark:hover:bg-zinc-800"
      >
        <LogoGoogle />
        <span>Fazer login com o Google</span>
      </button>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Você vai para a página do Google e volta para cá. Se tiver mais de uma conta, escolha a da UTFPR.
      </p>
      {bloqueado && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          O navegador bloqueou o armazenamento do site, e o login precisa dele. Libere nas configurações e tente de novo.
        </p>
      )}
    </div>
  );
}
