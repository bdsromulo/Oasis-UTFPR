// Botão oficial do Google (Google Identity Services), para o login da avaliação de professor.
// O script do Google só é pedido quando este botão aparece.
import { useEffect, useRef, useState } from "react";
import { ID_CLIENTE_GOOGLE, guardarConta } from "../../domain/feedback/login";
import { Botao, CarregadorPontos } from "../componentes";

interface GoogleId {
  initialize(opcoes: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(alvo: HTMLElement, opcoes: Record<string, string | number>): void;
}

const ENDERECO = "https://accounts.google.com/gsi/client";
let carga: Promise<GoogleId> | null = null;
// O Google pede uma configuração só por página. O botão que está na tela troca quem recebe a resposta.
let aoReceber: (credencial: string) => void = () => {};

function carregarGoogle(): Promise<GoogleId> {
  carga ??= new Promise<GoogleId>((resolver, rejeitar) => {
    const script = document.createElement("script");
    script.src = ENDERECO;
    script.async = true;
    script.onload = () => {
      const id = (window as unknown as { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id;
      if (!id) return rejeitar(new Error("login do Google indisponível"));
      id.initialize({ client_id: ID_CLIENTE_GOOGLE, callback: (r) => aoReceber(r.credential) });
      resolver(id);
    };
    script.onerror = () => {
      script.remove();
      rejeitar(new Error("login do Google indisponível"));
    };
    document.head.append(script);
  }).catch((erro) => {
    carga = null;
    throw erro;
  });
  return carga;
}

export function BotaoGoogle(props: { onEntrar: () => void }) {
  const alvoRef = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "falhou">("carregando");
  const [contaDeFora, setContaDeFora] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const { onEntrar } = props;

  useEffect(() => {
    aoReceber = (credencial) => {
      const aceita = guardarConta(credencial);
      setContaDeFora(!aceita);
      if (aceita) onEntrar();
    };
    return () => {
      aoReceber = () => {};
    };
  }, [onEntrar]);

  useEffect(() => {
    let ativo = true;
    setEstado("carregando");
    carregarGoogle()
      .then((id) => {
        if (!ativo || !alvoRef.current) return;
        alvoRef.current.replaceChildren();
        id.renderButton(alvoRef.current, {
          theme: document.documentElement.classList.contains("dark") ? "filled_black" : "outline",
          size: "large",
          text: "signin_with",
          locale: "pt-BR",
        });
        setEstado("pronto");
      })
      .catch(() => ativo && setEstado("falhou"));
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  return (
    <div className="space-y-3">
      {estado === "carregando" && (
        <p className="flex items-center gap-2 text-sm">
          <CarregadorPontos rotulo="Carregando o login do Google" classe="text-zinc-500 dark:text-zinc-400" />
          <span>Carregando o login do Google</span>
        </p>
      )}
      {/* O iframe do Google é claro. Sem isto, o navegador pinta uma moldura branca no tema escuro. */}
      <div ref={alvoRef} hidden={estado !== "pronto"} style={{ colorScheme: "light" }} className="min-h-11" />
      {estado === "falhou" && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            Não deu para abrir o login do Google. Confira a conexão e se algum bloqueador está ativo.
          </p>
          <Botao variante="sutil" onClick={() => setTentativa((t) => t + 1)} classe="min-h-11">
            Tentar de novo
          </Botao>
        </div>
      )}
      {contaDeFora && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          Esta conta não é da UTFPR. Entre com a sua conta institucional.
        </p>
      )}
    </div>
  );
}
