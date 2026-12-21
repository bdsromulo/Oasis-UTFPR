// Faixa de ambiente do beta aberto.
//
// Só existe no build do sandbox: `__OASIS_BETA__` é constante trocada no build.
// O App só monta a faixa com ela ligada, então na produção o componente
// inteiro sai do bundle.
//
// É grande de propósito. O beta serve o MESMO código do site, com os mesmos
// dados e a mesma cara — quem chega por um link não tem como saber que está numa
// cópia de teste, e um erro visto aqui vira relato de bug do produto. A faixa é
// a única coisa que separa os dois na tela.
//
// O reporte do sandbox é um canal próprio. A faixa traz a mesma pílula do canto
// (Contato.tsx), que abre o mesmo formulário, e o envio sai com a marca do
// ambiente de testes (contextoComAmbiente, em domain/feedback/envio.ts). O
// e-mail fica como outro jeito de avisar, com o assunto marcando o sandbox.
//
// O telefone pessoal do dono NÃO entra aqui. A faixa é pública e fica no ar.
import { IconWarning } from "../icons";
import { EMAIL_CONTATO, PilulaFaleConosco, type PropsReporteDaTela } from "./Contato";

declare const __OASIS_BETA__: boolean;

const SITE_ESTAVEL = "https://oasisutfpr.com.br";

const ASSUNTO_SANDBOX = encodeURIComponent("Reporte do ambiente de testes do Oásis");
export const MAILTO_SANDBOX = `mailto:${EMAIL_CONTATO}?subject=${ASSUNTO_SANDBOX}`;

export function AvisoBeta(
  props: PropsReporteDaTela & {
    /** Por padrão segue o build. Os testes passam o valor direto. */
    beta?: boolean;
  },
) {
  if (!(props.beta ?? __OASIS_BETA__)) return null;

  return (
    <div className="mx-auto mb-6 max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-2xl border-2 border-amber-500/80 bg-amber-50 shadow-lg dark:border-amber-500/60 dark:bg-amber-950/60">
        <div className="flex items-center gap-3 border-b-2 border-amber-500/50 bg-amber-500 px-5 py-3 dark:bg-amber-500/90">
          <IconWarning className="h-6 w-6 shrink-0 text-zinc-950" />
          <span className="font-display text-lg font-medium text-zinc-950 sm:text-xl">
            Ambiente de testes, não é o Oásis oficial
          </span>
        </div>

        <div className="space-y-4 p-5 text-sm leading-relaxed text-amber-950 dark:text-amber-100">
          <p className="text-base font-semibold">
            Esta ainda não é a versão final do Oásis. Ela serve para testar funcionalidades
            antes do deploy oficial, então pode conter erros, dados incompletos e telas que
            mudam de um dia para o outro.
          </p>

          <p>
            Para usar a versão estável, acesse{" "}
            <a
              href={SITE_ESTAVEL}
              className="font-bold underline decoration-2 underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
            >
              oasisutfpr.com.br
            </a>
            .
          </p>

          <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-white/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:bg-zinc-950/40">
            <div>
              <p className="font-bold">Achou um erro aqui? Use o botão Reportar ou sugerir.</p>
              <p className="mt-1.5">
                Ele fica aqui na faixa e no canto de baixo da tela. No celular aparece só o
                envelope. O que você enviar daqui chega marcado como achado no ambiente de
                testes, antes de ir para o site oficial.
              </p>
              <p className="mt-1.5">
                Se preferir, escreva para{" "}
                <a
                  href={MAILTO_SANDBOX}
                  className="whitespace-nowrap font-bold underline decoration-2 underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
                >
                  {EMAIL_CONTATO}
                </a>
                .
              </p>
            </div>
            <PilulaFaleConosco
              emLinha
              contextoDaTela={props.contextoDaTela}
              gerarSavefile={props.gerarSavefile}
              identidade={props.identidade}
              receptorAtivo={props.receptorAtivo}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
