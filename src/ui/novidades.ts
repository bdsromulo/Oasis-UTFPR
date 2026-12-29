// Conteúdo do modal de Novidades.
//
// Era JSX cravado dentro do componente, e a chave de leitura vivia em `App.tsx`,
// a mais de mil linhas de distância. Trocar uma sem a outra deixava a novidade
// nova invisível ou a antiga reaparecendo — por isso a versão mora aqui, ao lado
// do conteúdo que ela descreve.

import { linkDeEnvio } from "./rotaDeEnvio";

export type IconeNovidade = "aviso" | "calendario" | "check" | "download" | "estrela" | "arquivo";

export interface ItemNovidade {
  /** slug estável: é a key da lista e a âncora dos testes */
  id: string;
  titulo: string;
  /** parágrafo de abertura */
  resumo: string;
  /** bullets; a lista some quando vazia */
  detalhes?: string[];
  icone: IconeNovidade;
  /** botão que leva a outra página do site */
  link?: { href: string; texto: string };
  /** mostra o botão que abre o tutorial da ficha */
  tutorial?: boolean;
  /** o item ganha o amarelo UTFPR em vez do cinza neutro */
  destaque?: boolean;
}

/**
 * Trocar isto reacende o ponto de novidade no sino para toda a base. `App.tsx` monta a chave
 * do `localStorage` a partir daqui, e uma chave nova nunca foi lida por ninguém.
 */
export const VERSAO_NOVIDADES = "guias_de_horas_2026_12_v1";

export const NOVIDADES: ItemNovidade[] = [
  {
    id: "guias-de-horas",
    titulo: "Guias de horas, estágio e Enade",
    icone: "check",
    destaque: true,
    resumo:
      "Veja o que conta, quais documentos juntar e onde entregar para validar Atividades Complementares, extensão e estágio. Há também um guia do Enade.",
    detalhes: [
      "Vale para Sistemas de Informação e Engenharia de Computação. O guia de extensão só aparece nas matrizes que exigem extensão.",
      "Em Minha Situação, toque em Como validar.",
    ],
  },
  {
    id: "outros-campus",
    titulo: "O Oásis agora atende os 13 câmpus",
    icone: "estrela",
    destaque: true,
    resumo:
      "Alunos de qualquer câmpus já podem montar a grade. Na página inicial, escolha o câmpus e o curso e use as turmas dos semestres anteriores para planejar 2027.1.",
    detalhes: [
      "Cada matéria mostra se é provável, possível ou improvável que ela abra no semestre.",
      "Se o seu curso ainda não tem a visão completa, você pode enviar a matriz e o histórico pelo site.",
    ],
    link: { href: linkDeEnvio(), texto: "Enviar meu curso" },
  },
  {
    id: "leitura-corrigida",
    titulo: "Leitura do histórico corrigida",
    icone: "aviso",
    destaque: true,
    resumo:
      "Em alguns históricos, a carga horária de certas matérias saía errada. Também havia matéria consignada que aparecia como reprovada.",
    detalhes: ["Importe o PDF de novo para corrigir. O histórico salvo neste navegador não muda sozinho."],
  },
  {
    id: "historico-sem-texto",
    titulo: "Histórico escaneado também pode ser lido",
    icone: "arquivo",
    resumo:
      "Se o PDF veio do Microsoft Print to PDF ou de um scanner, o Oásis tenta ler e mostra o resultado para você conferir.",
    detalhes: ["A leitura pode errar. O caminho mais seguro ainda é salvar o PDF pelo Chrome."],
  },
  {
    id: "turma-de-outro-curso",
    titulo: "Turma de outro curso na sua grade",
    icone: "calendario",
    resumo:
      "Em Planejamento, o botão Turma de outro curso mostra as turmas dos outros cursos e quantas vagas sobraram nos semestres anteriores.",
    detalhes: ["O selo Só na inclusão marca a turma que você não consegue pedir na matrícula."],
  },
  {
    id: "aguarda-registro",
    titulo: "Marque o que o histórico ainda não mostra",
    icone: "check",
    resumo:
      "Concluiu estágio, atividades complementares, ENADE ou extensão e o registro não saiu? Marque em Minha Situação, e o planejamento deixa de cobrar.",
  },
  {
    id: "grade-do-colega",
    titulo: "Grade do colega junto da sua",
    icone: "calendario",
    resumo:
      "No Oásis Match, cole o código de um colega para ver as duas grades na mesma tabela, com as aulas em comum em destaque.",
  },
  {
    id: "avaliar-professor",
    titulo: "Avaliações de professores de volta, agora dentro do site",
    icone: "estrela",
    destaque: true,
    tutorial: true,
    resumo:
      "Abra a ficha de uma matéria que você concluiu e use Avaliar professor. Entre com a conta Google da UTFPR.",
    detalhes: [
      "A avaliação é assinada com o seu nome como está no histórico. O seu e-mail não é publicado.",
      "Em Minha Situação, o menu Avalie os professores reúne as matérias do semestre.",
      "Toda avaliação passa por moderação antes de aparecer. As antigas voltaram e estão na ficha da matéria.",
    ],
  },
  {
    id: "ficha-da-materia",
    titulo: "Ficha da matéria e reporte de erro",
    icone: "arquivo",
    destaque: true,
    resumo:
      "Abra a ficha de uma matéria para ver classificação, carga, pré-requisitos, equivalências e as turmas do semestre com professor e horário. Toque no nome da matéria ou use o botão Ver ficha.",
    detalhes: [
      "O nome da matéria abre a ficha no Catálogo, em Minha Situação e no Simulador. No Fluxograma, em Matérias abertas e na Grade, use Ver ficha. A busca Ctrl+K também encontra a matéria.",
      "Achou algo errado? Use Reportar um problema na própria ficha. Não precisa de login.",
    ],
  },
];
