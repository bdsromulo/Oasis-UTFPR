// "Deixe seu Oásis mais completo", a segunda página da Tier 3 (TASK-96).
//
// Mostra o que o curso ganha e recebe a matriz e o histórico coberto (TASK-106). O e-mail
// continua como alternativa.
import { useRef, useState, type ReactNode } from "react";
import { cursoDoCatalogo } from "../../domain/catalogo";
import { Botao, Card } from "../componentes";
import { FormularioCurso } from "../feedback/FormularioCurso";
import { IconCheck, IconCopy, IconMail } from "../icons";
import { EMAIL_CONTATO, useCopiarEmail } from "./Contato";
import { ModalComoGerarHistorico } from "./ModalComoGerarHistorico";

const GANHOS: { nome: string; descricao: string; precisa: "Matriz" | "Matriz e histórico" }[] = [
  { nome: "Catálogo", descricao: "Todas as matérias do curso, com período, carga, pré-requisitos e equivalências.", precisa: "Matriz" },
  { nome: "Árvore e trilhas", descricao: "O desenho do curso, com o que cada matéria libera.", precisa: "Matriz" },
  { nome: "Categorias no planejamento", descricao: "Obrigatórias, optativas e trilhas separadas na lista de turmas.", precisa: "Matriz" },
  { nome: "Minha Situação", descricao: "Horas cumpridas e o que falta em cada parte do curso.", precisa: "Matriz e histórico" },
  { nome: "Sugestão de Grade", descricao: "Grades montadas com as matérias que você já pode cursar.", precisa: "Matriz e histórico" },
  { nome: "Simulador de Formatura", descricao: "Os próximos semestres até a formatura, no ritmo que você escolher.", precisa: "Matriz e histórico" },
];

const REGRAS = [
  "Só a matriz é necessária. O histórico é opcional e serve para conferir as contas do Oásis com um caso real.",
  "Os dados da matriz ficam públicos no Oásis, como os dos outros cursos.",
  "O histórico só sai do seu aparelho depois de coberto e conferido por você. A conferência não precisa do seu nome, do RA nem das notas.",
  "O histórico coberto não é publicado nem repassado. Quando a conferência termina, ele vai para a lixeira do Google Drive, que o apaga em 30 dias.",
  "Envie só o seu histórico, nunca o de outra pessoa.",
  "O Oásis é feito por estudantes, sem vínculo com a UTFPR, e por isso não promete prazo.",
];

const ETAPAS = [
  "A matriz vira dados, com matérias, períodos, cargas, pré-requisitos e equivalências.",
  "Esses dados são conferidos com o PDF. O curso só segue quando não sobra nenhum erro.",
  "Se houver histórico, as horas calculadas pelo Oásis são comparadas com as do documento.",
  "O curso passa pelo site de teste e depois entra aqui, com a etiqueta Visão completa na página inicial.",
];

const PASSOS_MATRIZ = [
  "Num computador, entre no Portal do Aluno com o seu login e abra Consulta Curso e Matriz Curricular.",
  "Abra a matriz em que você está matriculado. O número dela está no topo do seu histórico, no campo Matriz.",
  "Espere a tabela carregar até o fim e clique em Imprimir, no topo da página.",
  "Em Destino, escolha Salvar como PDF. A opção Microsoft Print to PDF não serve, porque transforma o texto em imagem.",
  "Em Mais definições, escolha papel A3 e deixe todas as páginas marcadas. Depois, salve.",
];

const CONFERIR_MATRIZ = [
  "O topo mostra o curso e o número da matriz.",
  "Cada matéria tem período, código, nome, aulas, carga horária, pré-requisitos e equivalentes, sem coluna cortada na direita.",
  "O fim do arquivo traz os grupos de optativas e as trilhas, se o seu curso tiver.",
  "Dá para selecionar uma palavra com o mouse. Foto, captura de tela e página escaneada não servem.",
  "O arquivo é um PDF de até 5 MB, com a matriz inteira.",
];

const PASSOS_HISTORICO = [
  "Use o Histórico Completo do Portal, salvo do mesmo jeito que a matriz.",
  "Escolha o arquivo original, sem riscar nem editar. O Oásis precisa ler o texto para saber o que cobrir.",
  "O arquivo pode ter até 25 páginas.",
];

const PASSOS_ENVIO = [
  "Escolha a matriz. O site avisa na hora se o arquivo não servir.",
  "Se for mandar o histórico, escolha o arquivo e passe por todas as páginas. Toque numa palavra para cobrir mais alguma coisa e marque que conferiu.",
  "Decida se quer se identificar e se quer deixar um e-mail. Os dois são opcionais.",
  "Clique em Enviar e espere a confirmação na tela.",
];

const INFORMACOES: { nome: string; descricao: string }[] = [
  { nome: "Preenchido pelo site", descricao: "Nome do curso, câmpus e código no Portal." },
  { nome: "Obrigatório", descricao: "O PDF da matriz curricular." },
  { nome: "Opcional", descricao: "O histórico coberto, o seu nome e um e-mail para resposta." },
  {
    nome: "Junto com o histórico",
    descricao: "Uma lista das matérias aprovadas e em curso, com carga e semestre, e do que falta. Ela não tem notas.",
  },
  {
    nome: "Coberto no histórico",
    descricao: "O bloco com a sua identificação, as notas, a frequência, o coeficiente, as datas de emissão e as reprovações.",
  },
  {
    nome: "À mostra no histórico",
    descricao: "Curso, matriz, matérias aprovadas e em curso, com turma, carga, semestre e professor, e o que falta cursar.",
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

function Passo(props: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2 border-t border-zinc-200 pt-4 first:border-t-0 first:pt-0 dark:border-zinc-800">
      <h4 className="font-medium text-zinc-900 dark:text-zinc-100">{props.numero}. {props.titulo}</h4>
      {props.children}
    </section>
  );
}

function Itens(props: { itens: string[]; ordenados?: boolean }) {
  const Lista = props.ordenados ? "ol" : "ul";
  return (
    <Lista className={`${props.ordenados ? "list-decimal" : "list-disc"} space-y-1.5 pl-5`}>
      {props.itens.map((i) => <li key={i}>{i}</li>)}
    </Lista>
  );
}

function Secao(props: { titulo: string; children: ReactNode }) {
  return (
    <Card classe="space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
      <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">{props.titulo}</h3>
      {props.children}
    </Card>
  );
}

export function TelaCompletar(props: { cursoId: string }) {
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const { copiado, copiar } = useCopiarEmail();
  const formularioRef = useRef<HTMLDivElement>(null);
  const achado = cursoDoCatalogo(props.cursoId);
  if (!achado) return null;
  const { curso, campus } = achado;

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-100">
          Deixe seu Oásis mais completo
        </h2>
        <p className="max-w-2xl text-sm text-zinc-700 dark:text-zinc-300">
          {curso.nome} está no Oásis só com as turmas. Com a matriz curricular, o curso ganha o resto do site.
          O Portal só mostra a matriz a quem é do curso, então ela precisa vir de um aluno.
        </p>
      </div>

      <Secao titulo="O que o curso ganha">
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {GANHOS.map((g) => (
            <li key={g.nome} className="flex flex-col gap-x-4 py-2.5 sm:flex-row sm:items-baseline">
              <span className="font-medium text-zinc-900 sm:w-52 sm:shrink-0 dark:text-zinc-100">{g.nome}</span>
              <span className="min-w-0 flex-1">{g.descricao}</span>
              <span className="text-xs text-zinc-600 sm:w-32 sm:shrink-0 sm:text-right dark:text-zinc-400">{g.precisa}</span>
            </li>
          ))}
        </ul>
      </Secao>

      <Secao titulo="Passo a passo">
        <div className="space-y-4">
          <Passo numero={1} titulo="Baixe a matriz curricular">
            <Itens itens={PASSOS_MATRIZ} ordenados />
          </Passo>
          <Passo numero={2} titulo="Confira o arquivo da matriz">
            <Itens itens={CONFERIR_MATRIZ} />
          </Passo>
          <Passo numero={3} titulo="Baixe o histórico, se quiser ajudar na conferência">
            <Itens itens={PASSOS_HISTORICO} />
            <Botao variante="sutil" onClick={() => setHistoricoAberto(true)} classe="min-h-11">
              Ver como gerar o histórico
            </Botao>
          </Passo>
          <Passo numero={4} titulo="Envie pelo formulário">
            <Itens itens={PASSOS_ENVIO} ordenados />
            <Botao variante="sutil" onClick={() => formularioRef.current?.scrollIntoView({ block: "start" })} classe="min-h-11">
              Ir para o formulário
            </Botao>
          </Passo>
        </div>
      </Secao>

      <Secao titulo="Quais informações são enviadas">
        <dl className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {INFORMACOES.map((i) => (
            <div key={i.nome} className="flex flex-col gap-x-4 py-2.5 sm:flex-row sm:items-baseline">
              <dt className="font-medium text-zinc-900 sm:w-52 sm:shrink-0 dark:text-zinc-100">{i.nome}</dt>
              <dd className="min-w-0 flex-1">{i.descricao}</dd>
            </div>
          ))}
        </dl>
      </Secao>

      <Secao titulo="Regras do envio">
        <Itens itens={REGRAS} />
      </Secao>

      <Secao titulo="Como o curso entra no Oásis">
        <Itens itens={ETAPAS} ordenados />
      </Secao>

      <div ref={formularioRef} className="scroll-mt-20">
        <Secao titulo="Enviar">
          <FormularioCurso
            key={props.cursoId}
            curso={{ id: props.cursoId, nome: curso.nome, campus: campus.nome, codigo: curso.codigo }}
          />
        </Secao>
      </div>

      <Secao titulo="Enviar por e-mail">
        <p>
          O e-mail abre com o curso preenchido. Anexe a matriz antes de enviar. Se quiser mandar o histórico, cubra os
          dados no formulário acima e baixe o arquivo coberto.
        </p>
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
        <p className="text-zinc-600 dark:text-zinc-400">
          Se o botão não abrir nada, escreva para {EMAIL_CONTATO} e diga o curso, o câmpus e o código {curso.codigo}.
        </p>
      </Secao>

      <ModalComoGerarHistorico aberto={historicoAberto} onFechar={() => setHistoricoAberto(false)} />
    </div>
  );
}
