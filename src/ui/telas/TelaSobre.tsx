import type { ReactNode } from "react";
import { Badge, Botao, Card, LinkPrivacidade } from "../componentes";
import { MenuSecoes, type ItemSecao } from "./NavegacaoSecoes";
import { BotaoFaleConosco, EMAIL_CONTATO } from "./Contato";
import {
  IconBookOpen,
  IconGithub,
  IconInstagram,
  IconLinkedin,
  IconShieldLock,
  IconUser,
} from "../icons";

/**
 * Página "Sobre" — material institucional do projeto, não do aluno.
 *
 * Abre a partir de qualquer ambiente (check-in ou sessão), pelo botão vizinho
 * ao da engrenagem no cabeçalho, e por isso não pode depender de `perfil`.
 *
 * Os nomes creditados aqui vêm de pessoas que cederam o próprio histórico para
 * o projeto. É conteúdo público: ao acrescentar alguém, confirme antes se a
 * pessoa quer ser citada nominalmente.
 */

const REPO_URL = "https://github.com/bdsromulo/Oasis-UTFPR";

interface Pessoa {
  nome: string;
  curso: string;
  /** rótulo exibido no selo de revisão; ausente = apoiador sem revisão */
  revisor?: "Revisor" | "Revisora";
}

/** Quem cedeu o histórico que serviu de base para calibrar cada curso. */
const APOIADORES: Pessoa[] = [
  { nome: "Felipe Fontoura da Moraes", curso: "Sistemas de Informação (matriz 981)", revisor: "Revisor" },
  { nome: "Gabriela Jahn Henning", curso: "Sistemas de Informação (matriz 981)", revisor: "Revisora" },
  { nome: "Guilherme Oliver Silva Pereira", curso: "Sistemas de Informação (matriz 981)", revisor: "Revisor" },
  { nome: "Namie Miquitera Yamada", curso: "Sistemas de Informação (matriz 981)", revisor: "Revisora" },
  { nome: "Thayssa Gaia Alves de Oliveira", curso: "Engenharia de Controle e Automação (matriz 978)", revisor: "Revisora" },
  { nome: "Victor Damasceno Oliveira", curso: "Engenharia de Computação (matriz 844)", revisor: "Revisor" },
  { nome: "Yago Augusto Constantino Ribeiro", curso: "Sistemas de Informação (matriz 981)", revisor: "Revisor" },
  { nome: "Beatriz Freire Kobayashi", curso: "Engenharia Mecatrônica (matriz 973)" },
  { nome: "Carlos Eduardo Correa Zanon", curso: "Engenharia Eletrônica (matriz 968)" },
  { nome: "Caroline Kuckla", curso: "Design (matriz 976)" },
  { nome: "Deborah Feijo Pinto", curso: "Engenharia de Computação (matriz 962)" },
  { nome: "Felipe Sledz Ferreira", curso: "Engenharia de Computação (matriz 962)" },
  // A matriz 806 entrou na plataforma com estes dois históricos. Sem eles não
  // haveria como calibrar o leitor: o PDF da 806 tem largura de coluna própria,
  // e os totais do Quadro Resumo foram o que confirmou a leitura da matriz.
  { nome: "Jezreel Gonzalez Rodriguez", curso: "Sistemas de Informação (matriz 806)" },
  { nome: "Maria Heloisa Barbosa Benthiem", curso: "Engenharia de Controle e Automação (matriz 978)" },
  { nome: "Maria Luiza Cenci Stedile", curso: "Engenharia de Computação (matriz 844)" },
  { nome: "Nathan Borba de Sales", curso: "Design Gráfico (matriz 970)" },
  { nome: "Rafael Furuyama", curso: "Engenharia Mecatrônica (matriz 823)" },
  { nome: "Victor Hugo Garrett", curso: "Engenharia de Computação (matriz 844)" },
  { nome: "Vitor dos Santos Maximo de Oliveira", curso: "Sistemas de Informação (matriz 806)" },
];

const compararPorNome = (a: Pessoa, b: Pessoa) => a.nome.localeCompare(b.nome, "pt-BR");
const REVISORES = APOIADORES.filter((pessoa) => pessoa.revisor).sort(compararPorNome);
const OUTROS_APOIADORES = APOIADORES.filter((pessoa) => !pessoa.revisor).sort(compararPorNome);

function ListaApoiadores({ pessoas }: { pessoas: Pessoa[] }) {
  return (
    <ul className="grid gap-2.5 sm:grid-cols-2">
      {pessoas.map((p) => (
        <li
          key={p.nome}
          className="flex items-start gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3 dark:border-zinc-800 dark:bg-zinc-800/40"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-utfpr-500/20 text-utfpr-700 dark:text-utfpr-400">
            <IconUser className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-display text-sm font-bold text-zinc-900 dark:text-white">{p.nome}</span>
              {p.revisor && <Badge tom="ok">{p.revisor}</Badge>}
            </div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">{p.curso}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

interface Marco {
  data: string;
  titulo: string;
  descricao: string;
  /**
   * concluido: no site oficial. teste: pronto e publicado no beta, aguardando
   * validação para ir ao site oficial. aberto: planejado, na ordem da lista.
   */
  estado: "concluido" | "teste" | "aberto";
}

const ROADMAP: Marco[] = [
  {
    data: "16 jul 2026",
    titulo: "Criação e primeiro protótipo",
    descricao:
      "Primeiro commit do projeto. Entram a camada de dados da matriz 981 (BSI), o pipeline de importação com validação e o protótipo em camadas: parser de histórico no navegador, motor de regras e app React.",
    estado: "concluido",
  },
  {
    data: "22 jul 2026",
    titulo: "Protótipo de Eng. Computação na matriz antiga (844)",
    descricao:
      "O protótipo da matriz 844 fica pronto. Leitura do histórico de Eng. Comp., trilhas optativas, categorias por curso e integração da oferta com a progressão.",
    estado: "concluido",
  },
  {
    data: "24 jul 2026",
    titulo: "Oásis da grade nova de Eng. Comp. (962) e turmas de 2026/2",
    descricao:
      "O Oásis da matriz 962 fica pronto. As Turmas Abertas de 2026/2 entram direto do Portal para todos os cursos, no estado de Pré-Matrícula.",
    estado: "concluido",
  },
  {
    data: "26 jul 2026",
    titulo: "Oásis de Engenharia Eletrônica (matriz 968)",
    descricao:
      "A matriz 968 entra com sua árvore própria de conjuntos, grupos de opção, trilhas de aprofundamento, oferta de turmas e validação contra um histórico real.",
    estado: "concluido",
  },
  {
    data: "04 ago 2026",
    titulo: "Oásis de Engenharia de Controle e Automação (matriz 978)",
    descricao:
      "A matriz 978 entra com suas cinco trilhas de formação, subáreas, estágio, extensão, ofertas próprias de três semestres e validação contra um histórico real.",
    estado: "concluido",
  },
  {
    data: "05 ago 2026",
    titulo: "Oásis da grade antiga de BSI (matriz 806)",
    descricao:
      "A matriz 806 passa a ser identificada pelo histórico e usa suas próprias disciplinas, equivalências, categorias e regras de progresso, sem ser confundida com a 981.",
    estado: "concluido",
  },
  {
    data: "05 ago 2026",
    titulo: "Oásis de Engenharia Mecatrônica (matriz 973)",
    descricao:
      "A matriz oficial 973 entra com Ciclo de Humanidades, trilhas formativas de Eletrônica e Mecânica, pré-requisitos, equivalências e ofertas próprias de 2025.2 a 2026.2.",
    estado: "concluido",
  },
  {
    data: "05 ago 2026",
    titulo: "Engenharia Mecatrônica (matriz 823)",
    descricao:
      "A matriz antiga de Mecatrônica entra com Humanidades, eletivas, estágio de 400h e 264 equivalências para cruzar as ofertas atuais sem alterar o dado oficial da 823 ou da 973.",
    estado: "concluido",
  },
  {
    data: "07 ago 2026",
    titulo: "Simulador de Formatura que o aluno modela",
    descricao:
      "O aluno escolhe as trilhas, troca matérias, define o ritmo e a janela de aulas e arrasta matérias entre semestres. A sugestão de grade respeita o limite de dois períodos à frente e libera a subsequente quando a reprovação teve média 4,0 ou mais.",
    estado: "concluido",
  },
  {
    data: "08 set 2026",
    titulo: "Planejamento de 2027.1 e matérias em curso",
    descricao:
      "O site abre no planejamento do semestre seguinte, com a oferta de mesma paridade como base. As matérias em curso podem contar como aprovadas no plano, e os avisos de choque passam para o canto da tela.",
    estado: "concluido",
  },
  {
    data: "19 nov 2026",
    titulo: "Redesign de sobriedade",
    descricao:
      "Visual mais limpo e mais leve em PC de laboratório e no celular, com barra de abas no rodapé, menu de comandos (Ctrl+K), Desfazer nas remoções e ofertas baixadas sob demanda. No Simulador, cada matéria ganha as ações mover, tirar, excluir e trocar.",
    estado: "concluido",
  },
  {
    data: "10 dez 2026",
    titulo: "Bacharelado em Design (matriz 976)",
    descricao:
      "A matriz 976 entra com Optativas Gerais e de Projeto, extensão feita em atividades, ofertas de 2026.1 e 2026.2 e validação contra um histórico real. A barra de progresso passa a contar a extensão e os conjuntos em andamento em todos os cursos.",
    estado: "concluido",
  },
  {
    data: "12 dez 2026",
    titulo: "Prévia da grade no Simulador",
    descricao:
      "Cada semestre projetado mostra a grade prevista, com a turma, a sala e o professor de cada matéria. Matérias trocadas que só abrem num semestre seguinte passam a ocupar o lugar certo, sem gerar excedente.",
    estado: "concluido",
  },
  {
    data: "20 dez 2026",
    titulo: "Avaliação de professor dentro do site",
    descricao:
      "O aluno entra com a conta Google da UTFPR e avalia pela ficha da matéria. As avaliações passam por moderação, e as antigas voltaram.",
    estado: "concluido",
  },
  {
    data: "22 dez 2026",
    titulo: "Turmas de todos os cursos dos 13 câmpus",
    descricao:
      "Qualquer aluno da UTFPR escolhe o câmpus e o curso e planeja a grade com as turmas de 2025.1 a 2026.2. Quem estuda em curso sem matriz no site vê a chance de cada matéria abrir no semestre seguinte.",
    estado: "concluido",
  },
  {
    data: "22 dez 2026",
    titulo: "Envio de curso pelo site",
    descricao:
      "Quem quer a visão completa do próprio curso envia a matriz e o histórico. O histórico vai coberto pelo Oásis ou do jeito que a pessoa escolher.",
    estado: "concluido",
  },
  {
    data: "22 dez 2026",
    titulo: "Turma de outro curso na grade",
    descricao:
      "As turmas dos outros cursos entram no planejamento, com teste de choque de horário e as vagas que sobraram em semestres anteriores. O site marca a turma que só pode ser pedida na inclusão.",
    estado: "concluido",
  },
  {
    data: "22 dez 2026",
    titulo: "Componentes que aguardam registro",
    descricao:
      "Estágio, atividades complementares, ENADE e extensão já concluídos podem ser marcados antes de aparecer no histórico, e a previsão de formatura deixa de contar com eles como pendentes.",
    estado: "concluido",
  },
  {
    data: "22 dez 2026",
    titulo: "Leitura de histórico sem texto",
    descricao:
      "O PDF do Microsoft Print to PDF e o histórico escaneado passam a ser lidos no navegador, com uma conferência do aluno antes do uso.",
    estado: "concluido",
  },
  {
    data: "23 dez 2026",
    titulo: "Tecnologia em Design Gráfico (matriz 970)",
    descricao:
      "A matriz 970 entra com as Unidades Curriculares Optativas, a extensão feita em atividades, o estágio de 360h e as turmas de 2025.2 a 2026.2, conferida contra um histórico real.",
    estado: "concluido",
  },
  {
    data: "Etapa 1",
    titulo: "Escolher o professor no Simulador",
    descricao:
      "Quando houver mais de uma turma, escolher com quem cursar e ver o plano se reorganizar sozinho.",
    estado: "aberto",
  },
  {
    data: "Etapa 2",
    titulo: "Visão completa para mais cursos de Curitiba",
    descricao:
      "Adicionar as matrizes que os alunos enviarem, com um histórico real para conferir cada uma. O curso ganha a situação do aluno, o Simulador de Formatura e a Sugestão de Grade.",
    estado: "aberto",
  },
  {
    data: "Etapa 3",
    titulo: "Visão completa nos outros câmpus",
    descricao:
      "Começar por um câmpus piloto, com uma matriz completa, e seguir para os outros conforme os envios dos alunos.",
    estado: "aberto",
  },
  {
    data: "Ideia",
    titulo: "Vocabulário da formação explicado",
    descricao:
      "Páginas curtas sobre os termos que o aluno encontra no histórico e na matrícula, como estrato, trilha, consignação, enriquecimento e extensão.",
    estado: "aberto",
  },
];

/** As seções são identificadas pelo próprio número que já aparece na tela. */
const idDaSecao = (numero: string) => `sobre-${numero}`;

const SECOES: ItemSecao[] = [
  { numero: "01", titulo: "A proposta do site" },
  { numero: "02", titulo: "Política de dados locais" },
  { numero: "03", titulo: "Código aberto" },
  { numero: "04", titulo: "Gestão da Informação" },
  { numero: "05", titulo: "Créditos" },
  { numero: "06", titulo: "Roadmap" },
].map((s) => ({ ...s, id: idDaSecao(s.numero) }));

function Secao(props: {
  numero: string;
  titulo: string;
  descricao?: string;
  children: ReactNode;
}) {
  return (
    <section id={idDaSecao(props.numero)} className="scroll-mt-24 space-y-3.5">
      <div>
        <div className="flex items-baseline gap-2.5">
          <span className="rounded-lg bg-utfpr-500/20 px-2 py-0.5 font-mono text-xs font-bold text-utfpr-700 dark:text-utfpr-400">
            {props.numero}
          </span>
          <h3 className="font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
            {props.titulo}
          </h3>
        </div>
        {props.descricao && (
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            {props.descricao}
          </p>
        )}
      </div>
      {props.children}
    </section>
  );
}

function LinkSocial(props: { href: string; rotulo: string; children: ReactNode }) {
  return (
    <a
      href={props.href}
      target="_blank"
      rel="noopener noreferrer"
      title={props.rotulo}
      aria-label={props.rotulo}
      className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:border-utfpr-500/60 hover:bg-utfpr-50/60 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-utfpr-500/50 dark:hover:bg-zinc-800 dark:hover:text-white"
    >
      {props.children}
    </a>
  );
}

export function TelaSobre(props: { onAbrirGestaoInformacao: () => void }) {
  return (
    <div className="space-y-10">
      {/* Capa */}
      <header className="rounded-xl border border-zinc-200/90 bg-white p-7 dark:border-zinc-800 dark:bg-zinc-900">
        <Badge tom="acento">Sobre o projeto</Badge>
        <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
          <span className="text-utfpr-600 dark:text-utfpr-500">Oásis</span> UTFPR
        </h2>
        {/* Epígrafe de abertura: preâmbulo da descrição do projeto. */}
        <blockquote className="mt-4 max-w-3xl">
          <p className="text-sm italic leading-relaxed text-zinc-600 dark:text-zinc-300">
            “Os planos do diligente conduzem à abundância, mas a pressa desmedida conduz
            à pobreza.”
          </p>
          <cite className="mt-1.5 block text-xs font-medium not-italic text-zinc-500 dark:text-zinc-400">
            Provérbios 21:5
          </cite>
        </blockquote>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
          O Oásis mostra onde você está no curso, o que pode cursar e como montar o
          próximo semestre. Sem planilha, sem print de grade, sem conversa de corredor.
        </p>
      </header>

      <MenuSecoes
        secoes={SECOES}
        rotulo="Seções desta página"
        acao={<BotaoFaleConosco compacto />}
      />

      {/* 01 — Proposta */}
      <Secao
        numero="01"
        titulo="A proposta do site"
        descricao="O problema que o Oásis resolve."
      >
        <Card>
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            O Oásis é um{" "}
            <strong className="font-bold text-zinc-900 dark:text-white">
              Grade na Hora 2
            </strong>
            . Ele junta o <strong>seu histórico escolar</strong> com a{" "}
            <strong>vivência do dia a dia</strong> para você planejar o seu curso na
            UTFPR. A universidade não facilita o acesso a essas informações.
          </p>
          <p className="mt-3.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            A plataforma lê o seu histórico do Portal e cruza com a matriz curricular e
            as turmas abertas no semestre. Daí saem as respostas que o sistema oficial não
            dá: o que você já cumpriu, o que pode cursar agora, o que ainda falta e como
            tudo isso cabe numa grade sem choque de horário.
          </p>
        </Card>
      </Secao>

      {/* 02 — Dados locais */}
      <Secao
        numero="02"
        titulo="Política de dados locais"
        descricao="O seu histórico não sai do seu computador."
      >
        <Card>
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <IconShieldLock className="h-5.5 w-5.5" />
            </span>
            <div className="space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              <p>
                O Oásis é um site <strong>estático, sem servidor e sem banco de dados</strong>.
                O seu navegador lê e interpreta o PDF{" "}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  por conta própria
                </strong>
                . O arquivo nunca é enviado para lugar nenhum, porque não existe para onde
                enviar.
              </p>
              <ul className="space-y-2">
                {[
                  ["Nada acadêmico é transmitido", "nenhum upload do histórico e nenhuma API recebe perfil, notas ou grades."],
                  ["Fica na sua máquina", "o navegador guarda o perfil e a sua grade no armazenamento local."],
                  ["Você pode transportar", "o savefile leva o perfil já interpretado e as grades para outro navegador, sem incluir o PDF."],
                  ["Você apaga quando quiser", "as Configurações limpam todos os dados salvos de uma vez."],
                  ["Nada pessoal no repositório", "o código é público e guarda apenas matrizes e turmas."],
                ].map(([titulo, texto]) => (
                  <li key={titulo} className="flex gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>
                      <strong className="font-bold text-zinc-900 dark:text-white">{titulo}:</strong>{" "}
                      {texto}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Nada é sincronizado automaticamente. Antes de limpar os dados ou trocar de
                aparelho, baixe o savefile nas Configurações e importe-o no outro navegador.
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Existe uma única exceção, sempre pedida por você. No reporte de erro, o site
                só envia a cópia limpa do seu perfil se você marcar essa opção. Ela não leva
                nome, RA, CR nem notas. O comentário e os anexos do reporte também só saem
                quando você aperta Enviar.
              </p>
              <p className="text-[11px] leading-relaxed text-zinc-400 dark:text-zinc-500">
                O GoatCounter, provedor open source de estatísticas, conta quais telas são
                abertas, o curso em uso e se a entrada foi com histórico ou no Modo Livre, sem
                cookies e sem identificar quem acessou. O Google Analytics só é usado se você
                aceitar, e a resposta pode ser mudada nas Configurações. O histórico, as notas e
                as grades não fazem parte de nenhuma das contagens.
              </p>
              <p>
                <LinkPrivacidade classe="inline-flex min-h-11 items-center" />
              </p>
            </div>
          </div>
        </Card>
      </Secao>

      {/* 03 — Código aberto */}
      <Secao
        numero="03"
        titulo="Projeto de código aberto"
        descricao="Você pode conferir o código linha a linha."
      >
        <Card>
          <div className="space-y-3.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            <p>
              O Oásis é <strong>open source</strong>. O código, os dados de matriz e de
              turmas e as ferramentas de importação estão num repositório público. Qualquer
              pessoa pode ver como o histórico é lido, de onde vem cada informação e
              confirmar que ela não sai do navegador.
            </p>
            <p>
              Essa foi uma escolha de projeto. Quem pede o seu histórico escolar precisa
              aceitar ser conferido. Contribuições, correções e relatos de erro são
              bem-vindos pelo repositório.
            </p>
            <p>
              O desenvolvimento do projeto contou com o apoio e o uso de modelos de
              linguagem (LLMs).
            </p>
            <div className="pt-1">
              <LinkSocial href={REPO_URL} rotulo="Repositório do Oásis UTFPR no GitHub">
                <IconGithub className="h-4.5 w-4.5" />
                <span>Ver o código no GitHub</span>
              </LinkSocial>
            </div>
          </div>
        </Card>
      </Secao>

      {/* 04 — Gestão da Informação */}
      <Secao
        numero="04"
        titulo="Gestão da Informação do projeto"
        descricao="Como a informação é tratada, do dado bruto até a tela."
      >
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-utfpr-500/20 text-utfpr-700 dark:text-utfpr-400">
                <IconBookOpen className="h-5.5 w-5.5" />
              </span>
              <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                O Oásis também é um exercício de <strong>Gestão da Informação</strong>. Uma
                página à parte reúne o planejamento do projeto, o ciclo de vida da
                informação e os critérios de qualidade que os dados cumprem antes de virar
                recomendação na tela.
              </p>
            </div>
            <div className="shrink-0">
              <Botao variante="primario" onClick={props.onAbrirGestaoInformacao}>
                <IconBookOpen className="h-4 w-4" />
                <span>Abrir Gestão da Informação</span>
              </Botao>
            </div>
          </div>
        </Card>
      </Secao>

      {/* 05 — Créditos */}
      <Secao
        numero="05"
        titulo="Créditos"
        descricao="Quem construiu e quem ajudou a calibrar a plataforma."
      >
        <div className="space-y-4">
          {/* Criador */}
          <Card>
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <img
                src="creditos/romulo.jpeg"
                alt="Rômulo Barbosa da Silva"
                className="h-24 w-24 shrink-0 rounded-xl object-cover ring-2 ring-utfpr-500/40"
              />
              <div className="min-w-0 flex-1">
                <Badge tom="acento">Criador e desenvolvedor</Badge>
                <h4 className="mt-2 font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
                  Rômulo Barbosa da Silva
                </h4>
                <p className="mt-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  Concepção, desenvolvimento e curadoria dos dados do Oásis UTFPR.
                </p>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  <LinkSocial
                    href="https://www.linkedin.com/in/romulo-silva02/"
                    rotulo="LinkedIn de Rômulo Barbosa da Silva"
                  >
                    <IconLinkedin className="h-4.5 w-4.5" />
                    <span>LinkedIn</span>
                  </LinkSocial>
                  <LinkSocial
                    href="https://github.com/bdsromulo"
                    rotulo="GitHub de Rômulo Barbosa da Silva"
                  >
                    <IconGithub className="h-4.5 w-4.5" />
                    <span>GitHub</span>
                  </LinkSocial>
                  <LinkSocial
                    href="https://www.instagram.com/romulo_bds/"
                    rotulo="Instagram de Rômulo Barbosa da Silva"
                  >
                    <IconInstagram className="h-4.5 w-4.5" />
                    <span>@romulo_bds</span>
                  </LinkSocial>
                </div>
              </div>
            </div>
          </Card>

          {/* Apoiadores */}
          <Card>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h4 className="font-display text-base font-bold tracking-tight text-zinc-900 dark:text-white">
                Apoiadores
              </h4>
              <Badge tom="neutro">{APOIADORES.length} pessoas</Badge>
            </div>
            <p className="mb-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              Cada histórico cedido revelou um caso que a plataforma ainda não sabia
              tratar. Equivalências, trilhas, matrizes diferentes. Sem essas pessoas o
              Oásis serviria a um aluno só. Quem aparece como{" "}
              <strong className="text-zinc-800 dark:text-zinc-200">revisor</strong>{" "}
              também conferiu o resultado e apontou os erros.
            </p>
            <section>
              <h5 className="mb-2 font-display text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Revisores em ordem alfabética
              </h5>
              <ListaApoiadores pessoas={REVISORES} />
            </section>
            <section className="mt-5">
              <h5 className="mb-2 font-display text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Outros apoiadores em ordem alfabética
              </h5>
              <ListaApoiadores pessoas={OUTROS_APOIADORES} />
            </section>
          </Card>

          {/* Método de desenvolvimento */}
          <Card>
            <h4 className="font-display text-base font-bold tracking-tight text-zinc-900 dark:text-white">
              Como o site foi desenvolvido
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              O desenvolvimento contou com o apoio de{" "}
              <strong className="text-zinc-800 dark:text-zinc-200">
                LLMs (modelos de linguagem)
              </strong>{" "}
              para leitura de documentação e geração de código estruturado. As decisões de
              produto, a curadoria dos dados e a conferência dos resultados contra os
              documentos oficiais da UTFPR são de responsabilidade humana — nada entra na
              plataforma sem passar por validação.
            </p>
          </Card>

          {/* Inspiração */}
          <Card>
            <h4 className="font-display text-base font-bold tracking-tight text-zinc-900 dark:text-white">
              Inspiração e embasamento
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              O{" "}
              <strong className="text-zinc-800 dark:text-zinc-200">
                MatrizEngEletronicaUTFPR
              </strong>
              , repositório de apoio às matrizes de Engenharia Eletrônica e de
              Controle e Automação mantido por{" "}
              <strong className="text-zinc-800 dark:text-zinc-200">Kcaiooooo</strong>,
              inspirou os módulos desses dois cursos. Ele serviu de base para organizar o
              material de apoio e como referência visual independente das estruturas curriculares;
              os dados servidos pelo Oásis continuam vindo dos documentos oficiais da UTFPR.
            </p>
            <div className="mt-3">
              <LinkSocial
                href="https://github.com/Kcaiooooo/MatrizEngEletronicaUTFPR"
                rotulo="Repositório MatrizEngEletronicaUTFPR no GitHub"
              >
                <IconGithub className="h-4.5 w-4.5" />
                <span>Kcaiooooo/MatrizEngEletronicaUTFPR</span>
              </LinkSocial>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              O <strong className="text-zinc-800 dark:text-zinc-200">Grade na Hora</strong>{" "}
              é a origem declarada do projeto. O Oásis continua a ideia dele, agora
              ancorada no histórico de cada aluno.
            </p>
          </Card>
        </div>
      </Secao>

      {/* 06 — Roadmap */}
      <Secao
        numero="06"
        titulo="Roadmap"
        descricao="De onde o projeto veio e para onde vai. As etapas seguem a ordem de prioridade, e as ideias ainda não têm data."
      >
        <Card>
          <ol className="relative space-y-6 pl-7">
            {/* trilho vertical */}
            <span
              aria-hidden
              className="absolute left-[9px] top-2 bottom-2 w-px bg-zinc-200 dark:bg-zinc-800 "
            />
            {ROADMAP.map((m) => {
              const concluido = m.estado === "concluido";
              const emTeste = m.estado === "teste";
              return (
                <li key={m.titulo} className="relative">
                  <span
                    className={`absolute -left-7 top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 ${
                      concluido
                        ? "border-utfpr-500 bg-utfpr-500"
                        : emTeste
                          ? "border-utfpr-500 bg-white dark:bg-zinc-900"
                          : "border-dashed border-zinc-400 bg-white dark:border-zinc-600 dark:bg-zinc-900"
                    }`}
                  >
                    {emTeste && <span className="h-1.5 w-1.5 rounded-full bg-utfpr-500" />}
                    {concluido && (
                      <svg viewBox="0 0 24 24" className="h-3 w-3 text-zinc-900" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-mono text-xs font-bold ${
                        concluido || emTeste
                          ? "text-utfpr-700 dark:text-utfpr-400"
                          : "text-zinc-500 dark:text-zinc-400"
                      }`}
                    >
                      {m.data}
                    </span>
                    {emTeste && <Badge tom="neutro">Em teste no beta</Badge>}
                    {m.estado === "aberto" && m.data !== "Ideia" && <Badge tom="neutro">Planejado</Badge>}
                  </div>
                  <h4 className="mt-0.5 font-display text-sm font-bold tracking-tight text-zinc-900 dark:text-white">
                    {m.titulo}
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {m.descricao}
                  </p>
                </li>
              );
            })}
          </ol>
        </Card>
      </Secao>

      <Card classe="!border-utfpr-500/40 !border-2 text-center">
        <h3 className="font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
          Achou um erro? Fale com a gente
        </h3>
        <p className="mx-auto mt-1.5 max-w-xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Dado divergente do Portal, pré-requisito que não bate com a prática, bug na grade ou
          sugestão: o retorno de quem usa é o que corrige a plataforma. Escreva para{" "}
          <strong className="font-mono text-zinc-800 dark:text-zinc-200">{EMAIL_CONTATO}</strong>.
        </p>
        <div className="mt-4 flex justify-center">
          <BotaoFaleConosco />
        </div>
      </Card>

      {/* o respiro final fica na epígrafe, que é o último elemento da página */}
      <p className="text-center text-xs text-zinc-400 dark:text-zinc-500">
        Oásis UTFPR. Projeto independente, sem vínculo institucional com a UTFPR.
      </p>

      {/* Fecho discreto: a origem do nome da plataforma. */}
      <p className="pb-2 text-center text-[11px] italic leading-relaxed text-zinc-400 dark:text-zinc-500">
        “[...] transformarei o deserto numa lagoa e a terra árida em oásis.”{" "}
        <span className="whitespace-nowrap not-italic">Isaías 41:18</span>
      </p>
    </div>
  );
}
