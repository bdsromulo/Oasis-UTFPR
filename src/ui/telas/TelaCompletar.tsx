// "Deixe seu Oásis mais completo", a segunda página da Tier 3 (TASK-96).
//
// Um caminho só, de cima para baixo: o que o curso ganha, os dois arquivos, como baixar cada um com prints do
// Portal, e o envio (TASK-106). A matriz é sempre azul e o histórico sempre verde, nos
// quadros, nos prints e no formulário. O que é regra ou detalhe fica recolhido no fim.
import { useRef, type ReactNode } from "react";
import { cursoDoCatalogo } from "../../domain/catalogo";
import { Badge, Botao, Card, Chevron } from "../componentes";
import { COR_DO_DOCUMENTO, FormularioCurso, type Documento } from "../feedback/FormularioCurso";
import { IconCheck, IconCheckCircle, IconCopy, IconMail, IconX } from "../icons";
import { EMAIL_CONTATO, useCopiarEmail } from "./Contato";
import { VitrineCompleta } from "./VitrineCompleta";

const PRINTS = `${import.meta.env.BASE_URL}ajuda/`;

const REGRAS = [
  "A matriz e o seu e-mail são obrigatórios. O histórico é opcional, mas é extremamente importante. Sem ele, não dá para garantir que o Oásis funcione direito no curso.",
  "Os dados da matriz ficam públicos no Oásis, como os dos outros cursos.",
  "O histórico só sai do seu aparelho depois de coberto e conferido por você.",
  "Você pode censurar mais trechos, menos os dados que usamos para conferir o curso, como matriz, trilhas, códigos e carga.",
  "O Oásis não se responsabiliza por dado sensível que você envie sem querer. Se algum passar, nós nos comprometemos a não usar nem trabalhar com ele de forma alguma e a apagar assim que percebermos.",
  "O histórico coberto não é publicado nem repassado. Quando a conferência termina, ele vai para a lixeira do Google Drive, que o apaga em 30 dias.",
  "Envie só o seu histórico, nunca o de outra pessoa.",
  "O Oásis é feito por estudantes, sem vínculo com a UTFPR, e por isso não promete prazo.",
];

const INFORMACOES: { nome: string; descricao: string }[] = [
  { nome: "Sempre", descricao: "O PDF da matriz, com o nome, o câmpus e o código do curso, e o seu e-mail para resposta." },
  { nome: "Se você quiser", descricao: "O histórico coberto e o seu nome." },
  {
    nome: "Coberto no histórico",
    descricao: "O bloco com a sua identificação, as notas, a frequência, o coeficiente, as datas de emissão e as reprovações.",
  },
  {
    nome: "À mostra no histórico",
    descricao: "Curso, matriz, matérias aprovadas e em curso, com turma, carga, semestre e professor, e o que falta cursar.",
  },
  {
    nome: "Junto com o histórico",
    descricao: "Uma lista das matérias aprovadas e em curso, com carga e semestre, e do que falta. Ela não tem notas.",
  },
];

/** Link de e-mail com o curso já escrito, para o pedido chegar com o que é preciso. */
export function linkDoPedido(nome: string, campus: string, codigo: string): string {
  const assunto = `Matriz de ${nome}, ${campus} (${codigo})`;
  const corpo = [
    "Olá! Quero deixar meu curso mais completo no Oásis.",
    "",
    `Curso: ${nome}`,
    `Câmpus: ${campus}`,
    `Código no Portal: ${codigo}`,
    "",
    "Estou anexando o PDF da matriz curricular.",
    "Li as regras de envio na página do Oásis.",
  ].join("\r\n");
  return `mailto:${EMAIL_CONTATO}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
}

/** Desenho do documento. O histórico já aparece com as tarjas, que é como ele é enviado. */
function DesenhoDoDocumento({ tipo }: { tipo: Documento }) {
  const traco = tipo === "matriz" ? "stroke-sky-600 dark:stroke-sky-400" : "stroke-emerald-600 dark:stroke-emerald-400";
  const tinta = tipo === "matriz" ? "fill-sky-600/25 dark:fill-sky-400/30" : "fill-emerald-600/25 dark:fill-emerald-400/30";
  return (
    <svg viewBox="0 0 72 92" aria-hidden="true" className="h-24 w-[4.7rem] shrink-0">
      <path d="M4 2h46l18 18v70H4z" strokeWidth="2.5" strokeLinejoin="round" className={`fill-white dark:fill-zinc-900 ${traco}`} />
      <path d="M50 2v18h18" fill="none" strokeWidth="2.5" strokeLinejoin="round" className={traco} />
      {tipo === "matriz" ? (
        [30, 42, 54, 66, 78].map((y) => (
          <g key={y} className={tinta}>
            <rect x="12" y={y} width="12" height="6" rx="1" />
            <rect x="28" y={y} width="20" height="6" rx="1" />
            <rect x="52" y={y} width="9" height="6" rx="1" />
          </g>
        ))
      ) : (
        <>
          <rect x="12" y="26" width="49" height="16" rx="1.5" className="fill-zinc-900 dark:fill-zinc-100" />
          {[50, 60, 70, 80].map((y) => (
            <g key={y}>
              <rect x="12" y={y} width="32" height="5" rx="1" className={tinta} />
              <rect x="50" y={y} width="11" height="5" rx="1" className="fill-zinc-900 dark:fill-zinc-100" />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

function QuadroDoDocumento(props: { tipo: Documento; titulo: string; etiqueta: string; children: ReactNode }) {
  return (
    <section className={`flex items-center gap-4 rounded-xl border-2 p-4 sm:p-5 ${COR_DO_DOCUMENTO[props.tipo].quadro}`}>
      <DesenhoDoDocumento tipo={props.tipo} />
      <div className="min-w-0 space-y-1.5">
        <h4 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">{props.titulo}</h4>
        <Badge>{props.etiqueta}</Badge>
        <p className="text-sm text-zinc-700 dark:text-zinc-300">{props.children}</p>
      </div>
    </section>
  );
}

function Passo(props: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <li className="space-y-3 border-t border-zinc-200 pt-6 first:border-t-0 first:pt-0 dark:border-zinc-800">
      <h4 className="flex items-center gap-3 font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-sm font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
          {props.numero}
        </span>
        {props.titulo}
      </h4>
      {props.children}
    </li>
  );
}

function Print(props: { arquivo: string; alt: string; largura: number; altura: number; classe?: string }) {
  return (
    <img
      src={`${PRINTS}${props.arquivo}`}
      alt={props.alt}
      width={props.largura}
      height={props.altura}
      loading="lazy"
      className={`h-auto rounded-lg border border-zinc-200 dark:border-zinc-700 ${props.classe ?? "w-full"}`}
    />
  );
}

/** Nome do documento na cor dele, para ligar a legenda ao destaque do print. */
function Marca({ tipo, children }: { tipo: Documento; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 font-medium text-zinc-900 dark:text-zinc-100">
      <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-[3px] ${COR_DO_DOCUMENTO[tipo].amostra}`} />
      {children}
    </span>
  );
}

function Dobra(props: { titulo: string; children: ReactNode }) {
  return (
    <details className="group border-t border-zinc-200 first:border-t-0 dark:border-zinc-800">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 font-medium text-zinc-900 transition-colors hover:bg-zinc-50 dark:text-zinc-100 dark:hover:bg-zinc-800/40 [&::-webkit-details-marker]:hidden">
        {props.titulo}
        <span className="group-open:hidden"><Chevron aberto={false} classe="text-zinc-500 dark:text-zinc-400" /></span>
        <span className="hidden group-open:inline"><Chevron aberto classe="text-zinc-500 dark:text-zinc-400" /></span>
      </summary>
      <div className="space-y-3 px-4 pb-4">{props.children}</div>
    </details>
  );
}

export function TelaCompletar(props: { cursoId: string }) {
  const { copiado, copiar } = useCopiarEmail();
  const envioRef = useRef<HTMLElement>(null);
  const achado = cursoDoCatalogo(props.cursoId);
  if (!achado) return null;
  const { curso, campus } = achado;

  return (
    <div className="space-y-8 text-sm text-zinc-700 dark:text-zinc-300">
      <header className="space-y-1">
        <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-100">Deixe seu Oásis mais completo</h2>
        <p className="max-w-2xl">
          Com a matriz de {curso.nome}, o seu curso ganha tudo isto.
        </p>
      </header>

      <VitrineCompleta />

      <section aria-label="O que a gente precisa" className="space-y-3">
        <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">O que a gente precisa</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <QuadroDoDocumento tipo="matriz" titulo="Matriz curricular" etiqueta="Necessária">
            A lista de todas as matérias do curso, gerada no seu Portal. O diagrama não serve.
          </QuadroDoDocumento>
          <QuadroDoDocumento tipo="historico" titulo="Histórico completo" etiqueta="Opcional, mas muito importante">
            É ele que mostra se tudo funciona no seu curso. Nome, RA e notas vão cobertos.
          </QuadroDoDocumento>
        </div>
        <Botao
          variante="sutil"
          onClick={() => envioRef.current?.scrollIntoView({ block: "start" })}
          classe="min-h-11"
        >
          Já tenho os arquivos
        </Botao>
      </section>

      <section aria-label="Como baixar" className="space-y-3">
        <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">Como baixar</h3>
        <Card>
          <ol className="space-y-6">
            <Passo numero={1} titulo="No computador, abra o Portal do Aluno">
              <Print
                arquivo="portal-menu.webp"
                alt="Menu do Portal do Aluno com Matrizes Curriculares marcado em azul e Histórico Completo marcado em verde"
                largura={637}
                altura={219}
                classe="w-full max-w-xl"
              />
              <p className="flex flex-wrap gap-x-5 gap-y-1">
                <Marca tipo="matriz">Matrizes Curriculares</Marca>
                <Marca tipo="historico">Histórico Completo</Marca>
              </p>
              <p>Abra a matriz com o número que está no topo do seu histórico.</p>
            </Passo>

            <Passo numero={2} titulo="Clique em Imprimir">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Print
                    arquivo="portal-matriz.webp"
                    alt="Topo da página da matriz, com o ícone de impressora no canto esquerdo marcado em azul"
                    largura={783}
                    altura={251}
                  />
                  <Marca tipo="matriz">Na matriz, a impressora do canto</Marca>
                </div>
                <div className="space-y-2">
                  <Print
                    arquivo="portal-historico.webp"
                    alt="Topo da página do histórico, com o botão Imprimir marcado em verde"
                    largura={696}
                    altura={222}
                  />
                  <Marca tipo="historico">No histórico, o botão Imprimir</Marca>
                </div>
              </div>
            </Passo>

            <Passo numero={3} titulo="Salve como PDF, em papel A3">
              <div className="grid items-start gap-4 md:grid-cols-2">
                <Print
                  arquivo="imprimir-a3.webp"
                  alt="Janela de impressão do Chrome, em Mais definições, com o tamanho do papel em A3"
                  largura={546}
                  altura={566}
                  classe="w-full max-w-xs"
                />
                <div className="space-y-3">
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">Em Destino</p>
                  <p className="flex items-center gap-2">
                    <IconCheckCircle className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>Use <strong className="font-semibold">Salvar como PDF</strong></span>
                  </p>
                  <p className="flex items-center gap-2">
                    <IconX className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                    <span>Não use <strong className="font-semibold">Microsoft Print to PDF</strong></span>
                  </p>
                  <p>O tamanho do papel fica em Mais definições.</p>
                </div>
              </div>
            </Passo>
          </ol>
        </Card>
      </section>

      <section ref={envioRef} aria-label="Envie aqui" className="scroll-mt-20 space-y-3">
        <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">Envie aqui</h3>
        <FormularioCurso
          key={props.cursoId}
          curso={{ id: props.cursoId, nome: curso.nome, campus: campus.nome, codigo: curso.codigo }}
        />
      </section>

      <Card classe="overflow-hidden !p-0">
        <Dobra titulo="Regras e privacidade do envio">
          <ul className="list-disc space-y-1.5 pl-5">
            {REGRAS.map((r) => <li key={r}>{r}</li>)}
          </ul>
          <h4 className="pt-1 font-medium text-zinc-900 dark:text-zinc-100">O que é enviado</h4>
          <dl className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {INFORMACOES.map((i) => (
              <div key={i.nome} className="flex flex-col gap-x-4 py-2 sm:flex-row sm:items-baseline">
                <dt className="font-medium text-zinc-900 sm:w-48 sm:shrink-0 dark:text-zinc-100">{i.nome}</dt>
                <dd className="min-w-0 flex-1">{i.descricao}</dd>
              </div>
            ))}
          </dl>
        </Dobra>
        <Dobra titulo="O que acontece depois">
          <p>
            A matriz vira dados e é conferida com o PDF. Quando não sobra nenhum erro, o curso passa pelo site de teste e
            entra aqui com a etiqueta Visão completa.
          </p>
        </Dobra>
        <Dobra titulo="Prefiro enviar por e-mail">
          <p>Anexe a matriz. Se quiser mandar o histórico, cubra os dados no formulário acima e baixe o arquivo coberto.</p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={linkDoPedido(curso.nome, campus.nome, curso.codigo)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <IconMail className="h-4 w-4 shrink-0" />
              Escrever o e-mail
            </a>
            <Botao variante="sutil" onClick={copiar} classe="min-h-11">
              {copiado ? <IconCheck className="h-4 w-4 shrink-0" /> : <IconCopy className="h-4 w-4 shrink-0" />}
              <span>{copiado ? "Endereço copiado" : "Copiar o endereço"}</span>
            </Botao>
          </div>
          <p>Endereço: {EMAIL_CONTATO}</p>
        </Dobra>
      </Card>
    </div>
  );
}
