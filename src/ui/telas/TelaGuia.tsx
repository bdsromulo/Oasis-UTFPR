// Guia de como cumprir complementares, extensão, estágio e Enade (TASK-23).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { creditaExtensao } from "../../domain/cursos";
import { carregarMatrizDoCurso, dadosDoCursoPorMatriz, esquecerFalhasDeMatriz } from "../../domain/dadosCurso";
import { carregarGuia } from "../../domain/guias/carregar";
import { linkDeGuia, TITULO_GUIA } from "../../domain/guias/indice";
import { progressoDoAluno, type EstadoItem, type ProgressoGuia } from "../../domain/guias/progresso";
import { hojeLocal } from "../../domain/guias/resolver";
import type { GuiaResolvido, Regra, TipoGuia } from "../../domain/guias/tipos";
import type { DisciplinaMatriz, Matriz, PerfilAluno } from "../../domain/tipos";
import { Badge, Botao } from "../componentes";
import { IconCopy, IconMail } from "../icons";
import { nomeLegivel } from "../textos";
import { avisarFalhaAoCopiar, avisarLinkCopiado } from "../toasts/avisos";
import { useToasts } from "../toasts/contexto";
import { EsperaDoGuia, FalhaDoGuia } from "./EsperaDoGuia";

const ESTADO: Record<EstadoItem, string> = {
  registrado: "Registrado no histórico",
  declarado: "Concluído, aguardando registro",
  "sem-registro": "Sem registro no histórico",
};

const LINK = "inline-flex min-h-11 items-center underline underline-offset-2";

const SUBTITULO = "pt-1 font-semibold text-zinc-900 dark:text-zinc-100";

function Secao(props: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">{props.titulo}</h3>
      {props.children}
    </section>
  );
}

function TextoDaRegra({ regra }: { regra: Regra }) {
  return (
    <>
      {regra.texto}
      {regra.confirmar && (
        <Badge tom="aviso" classe="ml-2 align-middle">
          Falta confirmar com o curso
        </Badge>
      )}
    </>
  );
}

function SecaoDeRegras(props: { titulo: string; regras: Regra[]; formato: "texto" | "lista" }) {
  if (props.regras.length === 0) return null;
  return (
    <Secao titulo={props.titulo}>
      {props.formato === "texto" ? (
        props.regras.map((regra, i) => (
          <p key={i}>
            <TextoDaRegra regra={regra} />
          </p>
        ))
      ) : (
        <ul className="list-disc space-y-1.5 pl-5">
          {props.regras.map((regra, i) => (
            <li key={i}>
              <TextoDaRegra regra={regra} />
            </li>
          ))}
        </ul>
      )}
    </Secao>
  );
}

/** Cada grupo tem subtítulo e numeração próprios. Passos sem grupo formam uma lista só. */
function Passos({ titulo, passos }: { titulo: string; passos: Regra[] }) {
  if (passos.length === 0) return null;
  const grupos = new Map<string | undefined, Regra[]>();
  for (const passo of passos) grupos.set(passo.grupo, [...(grupos.get(passo.grupo) ?? []), passo]);
  return (
    <Secao titulo={titulo}>
      {[...grupos].map(([grupo, regras]) => (
        <div key={grupo ?? ""} className="space-y-1.5">
          {grupo && <h4 className={SUBTITULO}>{grupo}</h4>}
          <ol className="list-decimal space-y-1.5 pl-5">
            {regras.map((regra, i) => (
              <li key={i}>
                <TextoDaRegra regra={regra} />
              </li>
            ))}
          </ol>
        </div>
      ))}
    </Secao>
  );
}

/** No Enade só há o estado de cada prova. Ele não soma horas e a tela não cobra. */
function Progresso({ tipo, progresso }: { tipo: TipoGuia; progresso: ProgressoGuia }) {
  if (tipo === "enade" && progresso.itens.length === 0) return null;
  return (
    <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      {tipo !== "enade" && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p>
            <span className="font-display text-xl font-bold text-zinc-900 dark:text-white">
              {`${progresso.registradas} / ${progresso.exigidas}h`}
            </span>{" "}
            registradas
          </p>
          <p>{progresso.faltam > 0 ? `faltam ${progresso.faltam}h` : "horas completas"}</p>
          {progresso.declaradas > 0 && <p className="w-full">{`${progresso.declaradas}h declaradas por você`}</p>}
          {progresso.emCurso && <p className="w-full">Matéria em curso ainda não entra nesta conta.</p>}
        </div>
      )}
      {progresso.itens.length > 0 && (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {progresso.itens.map((item) => (
            <li key={item.codigo} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5">
              <span className="text-zinc-900 dark:text-zinc-100">
                {nomeLegivel(item.rotulo)}
                {item.horas > 0 && ` · ${item.horas}h`}
              </span>
              <span>{ESTADO[item.estado]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Contatos({ guia }: { guia: GuiaResolvido }) {
  if (guia.contatos.length === 0) return null;
  // O amarelo marca a ação principal, e só há uma quando há um único destinatário.
  const comEmail = guia.contatos.filter((c) => c.email).length;
  // No Enade não há comprovante a enviar.
  const recebeEnvio = comEmail > 0 && guia.tipo !== "enade";
  const unico = comEmail === 1;
  const assunto = encodeURIComponent(`${TITULO_GUIA[guia.tipo]}, ${guia.curso}, matriz ${guia.matriz}`);
  return (
    <Secao titulo={recebeEnvio ? "Para quem enviar" : "Quem procurar"}>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {guia.contatos.map((c, i) => (
          <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
            <div className="min-w-0">
              <p className="font-semibold text-zinc-900 dark:text-zinc-100">{c.funcao}</p>
              {c.nome && <p>{c.nome}</p>}
              {c.email && <p className="break-all">{c.email}</p>}
              {c.observacao && <p>{c.observacao}</p>}
            </div>
            {c.email && (
              <a
                href={`mailto:${c.email}?subject=${assunto}`}
                aria-label={`Escrever e-mail para ${c.email}`}
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3.5 font-semibold transition-colors ${
                  unico
                    ? "bg-utfpr-500 text-zinc-950 hover:bg-utfpr-400"
                    : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                }`}
              >
                <IconMail className="h-4 w-4 shrink-0" aria-hidden="true" />
                Escrever e-mail
              </a>
            )}
          </li>
        ))}
      </ul>
    </Secao>
  );
}

function ListaDeMaterias({ titulo, materias }: { titulo: string; materias: DisciplinaMatriz[] }) {
  if (materias.length === 0) return null;
  return (
    <>
      <h4 className={SUBTITULO}>{titulo}</h4>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {materias.map((d) => (
          <li key={d.codigo} className="flex items-baseline gap-3 py-1.5">
            <span className="shrink-0 font-mono text-xs">{d.codigo}</span>
            <span className="min-w-0 flex-1">{nomeLegivel(d.nome)}</span>
            <span className="shrink-0">{`${d.horas.chext}h`}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function MateriasExtensionistas({ matriz }: { matriz: Matriz }) {
  // A mesma matéria pode aparecer em mais de um conjunto. Vale a primeira.
  const porCodigo = new Map<string, DisciplinaMatriz>();
  for (const d of matriz.disciplinas) {
    if (creditaExtensao(matriz, d) && !porCodigo.has(d.codigo)) porCodigo.set(d.codigo, d);
  }
  const materias = [...porCodigo.values()];
  if (materias.length === 0) return null;
  return (
    <Secao titulo="Matérias que dão extensão">
      <ListaDeMaterias titulo="Obrigatórias" materias={materias.filter((d) => d.conjunto === null)} />
      <ListaDeMaterias titulo="Optativas" materias={materias.filter((d) => d.conjunto !== null)} />
    </Secao>
  );
}

export function ConteudoDoGuia(props: {
  guia: GuiaResolvido;
  matriz: Matriz;
  progresso: ProgressoGuia | null;
  /** nulo sem histórico */
  matrizDoAluno: number | null;
  onCopiarLink: () => void;
}): ReactNode {
  const { guia, matriz, progresso, matrizDoAluno } = props;
  const fontes = Object.entries(guia.fontes);
  // O conteúdo monta de novo a cada guia aberto, trocado ou recarregado. A rolagem
  // é do App, então o foco não mexe nela.
  const tituloRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => tituloRef.current?.focus({ preventScroll: true }), [guia.tipo, guia.matriz]);
  return (
    <article className="max-w-2xl space-y-6 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            ref={tituloRef}
            tabIndex={-1}
            className="font-display text-2xl font-bold text-zinc-900 dark:text-white"
          >
            {TITULO_GUIA[guia.tipo]}
          </h2>
          <p>{`${guia.curso}, matriz ${guia.matriz}`}</p>
          {matrizDoAluno !== null && matrizDoAluno !== guia.matriz && (
            <p>{`Este guia é da matriz ${guia.matriz}. A sua é a ${matrizDoAluno}.`}</p>
          )}
        </div>
        <Botao variante="sutil" onClick={props.onCopiarLink} classe="min-h-11">
          <IconCopy className="h-4 w-4 shrink-0" aria-hidden="true" />
          Copiar link
        </Botao>
      </header>

      {progresso && <Progresso tipo={guia.tipo} progresso={progresso} />}

      <SecaoDeRegras titulo="O que é" regras={guia.oQueE} formato="texto" />
      <SecaoDeRegras titulo="O que conta" regras={guia.conta} formato="lista" />
      <SecaoDeRegras titulo="O que não conta" regras={guia.naoConta} formato="lista" />
      <SecaoDeRegras titulo="Conversão em horas" regras={guia.conversao} formato="lista" />
      <Passos titulo={guia.tipo === "enade" ? "Como cumprir" : "Como validar"} passos={guia.passos} />
      <Contatos guia={guia} />
      <SecaoDeRegras titulo="Erros comuns" regras={guia.erros} formato="lista" />
      {guia.tipo === "extensao" && <MateriasExtensionistas matriz={matriz} />}

      {fontes.length > 0 && (
        <Secao titulo="Fontes">
          <ul className="space-y-1">
            {fontes.map(([chave, f]) => (
              <li key={chave}>
                <a href={f.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                  {f.nome}
                </a>
                <span className="block">{`consultado em ${f.consultadaEm.split("-").reverse().join("/")}`}</span>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </article>
  );
}

/** Baixa o guia e a matriz dele. Serve também para matriz diferente da do aluno. */
export function TelaGuia({ tipo, matriz, perfil }: { tipo: TipoGuia; matriz: number; perfil: PerfilAluno | null }): ReactNode {
  const toasts = useToasts();
  const [tentativa, setTentativa] = useState(0);
  const [carga, setCarga] = useState<{ chave: string; dados: { guia: GuiaResolvido; matriz: Matriz } | null } | null>(
    null,
  );
  const chave = `${tipo}/${matriz}/${tentativa}`;

  useEffect(() => {
    let ativo = true;
    const curso = dadosDoCursoPorMatriz(matriz)!;
    Promise.all([carregarGuia(tipo, matriz, hojeLocal()), carregarMatrizDoCurso(curso)])
      .then(([guia]) => ativo && setCarga({ chave, dados: { guia, matriz: curso.matriz } }))
      .catch(() => ativo && setCarga({ chave, dados: null }));
    return () => {
      ativo = false;
    };
  }, [tipo, matriz, chave]);

  // A carga de outro guia, ou da tentativa anterior, não vale para este.
  const atual = carga?.chave === chave ? carga : null;

  if (!atual) return <EsperaDoGuia />;

  if (!atual.dados) {
    return (
      <FalhaDoGuia
        onTentarDeNovo={() => {
          esquecerFalhasDeMatriz();
          setTentativa((t) => t + 1);
        }}
      />
    );
  }

  const { guia } = atual.dados;
  const copiarLink = async () => {
    const endereco = `${window.location.origin}${linkDeGuia(tipo, matriz)}`;
    try {
      await navigator.clipboard.writeText(endereco);
      avisarLinkCopiado(toasts);
    } catch {
      avisarFalhaAoCopiar(toasts, endereco);
    }
  };

  return (
    <ConteudoDoGuia
      guia={guia}
      matriz={atual.dados.matriz}
      progresso={progressoDoAluno(tipo, perfil, atual.dados.matriz)}
      matrizDoAluno={perfil?.matriz ?? null}
      onCopiarLink={copiarLink}
    />
  );
}
