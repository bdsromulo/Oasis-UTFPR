// "Deixe seu Oásis mais completo", a segunda página da Tier 3 (TASK-96).
//
// Mostra o que o curso ganha e recebe a matriz e o histórico coberto (TASK-106). O e-mail
// continua como alternativa.
import { useState, type ReactNode } from "react";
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

      <Secao titulo="O que enviar">
        <h4 className="font-medium text-zinc-900 dark:text-zinc-100">Matriz curricular, em PDF</h4>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Entre no Portal do Aluno e abra a Consulta Curso e Matriz Curricular.</li>
          <li>Com a matriz do seu curso na tela, use a impressão do navegador.</li>
          <li>No destino, escolha Salvar como PDF. Use papel A3, para a tabela não ser cortada.</li>
          <li>Abra o arquivo e tente selecionar uma palavra. Se não der, gere de novo pelo navegador.</li>
        </ol>
        <h4 className="pt-2 font-medium text-zinc-900 dark:text-zinc-100">Histórico completo, em PDF (opcional)</h4>
        <p>Ele ajuda a conferir se o Oásis soma as horas do curso do jeito certo.</p>
        <Botao variante="sutil" onClick={() => setHistoricoAberto(true)}>
          Ver como gerar o histórico
        </Botao>
      </Secao>

      <Secao titulo="Regras do envio">
        <ul className="list-disc space-y-1.5 pl-5">
          {REGRAS.map((r) => <li key={r}>{r}</li>)}
        </ul>
      </Secao>

      <Secao titulo="Como o curso entra no Oásis">
        <ol className="list-decimal space-y-1.5 pl-5">
          {ETAPAS.map((e) => <li key={e}>{e}</li>)}
        </ol>
      </Secao>

      <Secao titulo="Enviar">
        <FormularioCurso
          key={props.cursoId}
          curso={{ id: props.cursoId, nome: curso.nome, campus: campus.nome, codigo: curso.codigo }}
        />
      </Secao>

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
