// Teste descartável do login Google (TASK-65, fase 0). Só existe no beta, em ?teste-login.
// Responde se a UTFPR deixa o aluno entrar com a conta institucional num site de fora.
// Sai do código quando a fase 2 começar.
import { useEffect, useRef, useState } from "react";
import { ID_CLIENTE_GOOGLE, contaDaUtfpr, lerCargaDoToken, type CargaDoToken } from "../../domain/feedback/login";

interface GoogleId {
  initialize(opcoes: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(alvo: HTMLElement, opcoes: { theme: string; size: string; text: string; locale: string }): void;
}

export default function TesteLogin() {
  const alvoRef = useRef<HTMLDivElement>(null);
  const [falhou, setFalhou] = useState(false);
  const [carga, setCarga] = useState<CargaDoToken | null>(null);

  useEffect(() => {
    if (!ID_CLIENTE_GOOGLE) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onerror = () => setFalhou(true);
    script.onload = () => {
      const id = (window as unknown as { google?: { accounts: { id: GoogleId } } }).google?.accounts.id;
      if (!id || !alvoRef.current) return setFalhou(true);
      id.initialize({ client_id: ID_CLIENTE_GOOGLE, callback: (r) => setCarga(lerCargaDoToken(r.credential)) });
      id.renderButton(alvoRef.current, { theme: "outline", size: "large", text: "signin_with", locale: "pt-BR" });
    };
    document.head.append(script);
    return () => script.remove();
  }, []);

  return (
    <main className="mx-auto min-h-screen max-w-xl space-y-5 bg-white px-4 py-8 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <h1 className="font-display text-2xl font-bold">Teste de login com o Google</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        Entre com a sua conta da UTFPR. O resultado aparece só nesta tela. O Oásis não guarda nem envia nada.
      </p>
      {!ID_CLIENTE_GOOGLE && (
        <p className="text-sm">Falta o identificador de cliente do Google. O botão aparece quando ele entrar no código.</p>
      )}
      {falhou && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          Não deu para carregar o login do Google. Confira a conexão e se algum bloqueador está ativo.
        </p>
      )}
      <div ref={alvoRef} className="min-h-11" />
      {carga && (
        <section role="status" className="rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <h2 className="mb-2 font-semibold">
            {contaDaUtfpr(carga) ? "Conta da UTFPR reconhecida" : "Esta conta não é da UTFPR"}
          </h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <dt className="text-zinc-500 dark:text-zinc-400">E-mail</dt>
            <dd className="break-all">{carga.email ?? "Não veio"}</dd>
            <dt className="text-zinc-500 dark:text-zinc-400">Domínio</dt>
            <dd className="break-all">{carga.hd ?? "Não veio"}</dd>
            <dt className="text-zinc-500 dark:text-zinc-400">E-mail verificado</dt>
            <dd>{carga.email_verified ? "Sim" : "Não"}</dd>
          </dl>
        </section>
      )}
    </main>
  );
}
