// Conteúdo do modal de Novidades.
//
// Era JSX cravado dentro do componente, e a chave de leitura vivia em `App.tsx`,
// a mais de mil linhas de distância. Trocar uma sem a outra deixava a novidade
// nova invisível ou a antiga reaparecendo — por isso a versão mora aqui, ao lado
// do conteúdo que ela descreve.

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
  /** mostra o botão que abre o tutorial da ficha */
  tutorial?: boolean;
  /** o item ganha o amarelo UTFPR em vez do cinza neutro */
  destaque?: boolean;
}

/**
 * Trocar isto reacende o ponto de novidade no sino para toda a base. `App.tsx` monta a chave
 * do `localStorage` a partir daqui, e uma chave nova nunca foi lida por ninguém.
 */
export const VERSAO_NOVIDADES = "avaliar_professor_2026_12_v1";

export const NOVIDADES: ItemNovidade[] = [
  {
    id: "avaliar-professor",
    titulo: "Avaliações de professores de volta, agora dentro do site",
    icone: "estrela",
    destaque: true,
    tutorial: true,
    resumo:
      "Abra a ficha de uma matéria que você concluiu e use Avaliar professor. Entre com a conta Google da UTFPR.",
    detalhes: [
      "O nome que você escolher para assinar aparece com a avaliação. O seu e-mail não é publicado.",
      "Toda avaliação passa por moderação antes de aparecer. As antigas voltaram e estão na ficha da matéria.",
      "Para o curso de Design, as avaliações ainda não estão abertas.",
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
  {
    id: "curso-design",
    titulo: "O Oásis agora atende Design",
    icone: "estrela",
    destaque: true,
    resumo:
      "O Bacharelado em Design entra com a matriz 976. Importe o histórico para ver sua situação, as matérias abertas e a previsão de formatura.",
    detalhes: [
      "Optativas Gerais e de Projeto são contadas como duas exigências separadas.",
      "Há turmas de 2026.1 e 2026.2.",
    ],
  },
  {
    id: "visual-novo",
    titulo: "Visual novo, mais leve no celular e no laboratório",
    icone: "arquivo",
    resumo:
      "As telas ficaram mais limpas e o site abre mais rápido. No celular, a navegação passou para uma barra no rodapé.",
    detalhes: [
      "Ctrl+K abre a busca de telas e disciplinas. No Mac, Cmd+K.",
      "Remover uma turma, limpar a grade ou excluir um cenário agora tem Desfazer.",
    ],
  },
  {
    id: "simulador-acoes",
    titulo: "Mais controle sobre cada matéria no Simulador",
    icone: "calendario",
    resumo:
      "Dá para excluir a matéria do plano, tirar só daquele semestre ou trocar por outra. As três ações têm Desfazer.",
    detalhes: [
      "Ver grade mostra os horários previstos de cada semestre, com turma, sala e professor.",
      "A matéria que você pede entra mesmo com a categoria já completa.",
    ],
  },
  {
    id: "materias-canceladas",
    titulo: "Matéria cancelada não conta mais como em curso",
    icone: "aviso",
    resumo:
      "Se o histórico mostra o cancelamento, a matéria aparece desmarcada no quadro de matérias em curso, com o texto Matéria Cancelada.",
    detalhes: [
      "Confira o quadro em Minha Situação e desmarque o que você cancelou depois de gerar o PDF.",
      "A matéria que já saiu com aprovação aparece marcada e fixa, e entra na contagem.",
    ],
  },
  {
    id: "barra-de-progresso",
    titulo: "Barra de progresso corrigida",
    icone: "check",
    resumo:
      "A barra passou a contar as optativas em andamento e a carga de extensão. O seu percentual pode mudar, e o histórico salvo continua o mesmo.",
  },
];
