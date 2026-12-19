# Três tiers de usuário no Oásis

**Data** 13/12/2026
**Situação** Brainstorm registrado para consulta. Nada aqui está aprovado para implementação.
**Origem** Conversa entre o dono do projeto e o assistente sobre como abrir o Oásis a todos os cursos e câmpus da UTFPR.

Este documento separa o que o dono disse, o que foi proposto a ele sem confirmação e o que segue em aberto. Antes de transformar qualquer parte em tarefa, confirme as propostas e responda as perguntas do fim.

## 1. Intenção

O dono quer que alunos de qualquer curso e câmpus usem o Oásis com a mesma confiança com que usam o Grade na Hora, já com vantagens na versão mais simples. A referência de comparação é o Grade na Hora.

O objetivo é ampliar a base de usuários e a base de informação do site. Não há estratégia de receita ou de financiamento.

## 2. Os três tiers (decidido pelo dono)

| Tier | Quem é | O que vê | O que não vê |
|---|---|---|---|
| 1 | Aluno de curso mapeado que sobe o histórico | O Oásis completo de hoje, com progresso, trilhas cumpridas e Simulador de Formatura | Nada fica de fora |
| 2 | Aluno de curso mapeado sem histórico | A matriz, como o curso progride e as trilhas disponíveis. A tela de perfil continua aberta | Progresso pessoal e Simulador de Formatura |
| 3 | Aluno de curso que o Oásis nunca mapeou | Um Grade na Hora melhor, com filtros, vagas, montagem de grade para o próximo semestre e consulta aos semestres guardados | Progresso, fluxograma, trilhas e Sugestão de Grade |

Princípios que o dono fixou.

- Cada camada deve dar vontade de subir para a próxima, até o tier 1.
- O tier 3 funciona sozinho. Ele não tem botões bloqueados.
- A Sugestão de Grade fica fora do tier 3. Sem saber o período e o que a pessoa cursou, ela precisaria de outros parâmetros, que ainda não existem.
- A oferta deve ser guardada semestre a semestre.

## 3. Como o código está hoje

Levantamento de 13/12/2026, feito antes da remoção das avaliações (TASK-88).

O check-in já tem um Modo Livre, sem histórico. Ele leva ao Planejamento e trava o Simulador de Formatura, a Sugestão de Grade e o painel de situação. A barreira para outros cursos é outra. Um curso só entra no Oásis com a matriz lida e validada e com a oferta de turmas.

| Nível | Exige | Recursos |
|---|---|---|
| 1 | Só a oferta | Matérias Abertas com busca, ordenação, vagas, reserva e prioridade, layout Grade na Hora, montagem com prévia, choque de horário e deslocamento entre sedes, ocultar conflitos, grades A, B e C, copiar códigos, exportar imagem, excluir disciplina ou professor, Oásis Match, semestres anteriores, backup, tema e menu de comandos |
| 2 | Oferta e matriz | Catálogo, fluxograma sem progresso, filtro por categoria, impulso por categoria na grade, pré-requisitos e equivalências no painel |
| 3 | Histórico | Minha Situação, trilhas com progresso, filtro de matérias liberadas, Sugestão de Grade, Simulador e aprovação presumida |

Os níveis desta tabela descrevem dados exigidos. Eles não têm a mesma numeração dos tiers de usuário.

O nível 1 roda hoje com uma matriz carregada. O `LayoutGNH` consulta `matriz.disciplinas` e o `DadosCurso` não existe sem matriz. O trabalho principal para o tier 3 é fazer o nível 1 funcionar com a matriz ausente.

## 4. Página inicial

**O que o dono quer.** Hoje a página inicial convida a subir o histórico. A maioria dos alunos futuros não terá matriz mapeada, então ela precisa receber bem o tier 3. A ideia dele é começar pela escolha do curso, como o Grade na Hora, e oferecer o histórico quando o curso permitir. A meta é reduzir cliques. A desvantagem que ele apontou é criar um passo para o aluno do tier 1, que hoje não escolhe nada.

**Proposta do assistente, sem confirmação.** Duas portas lado a lado. A escolha de câmpus e curso fica no centro e a área para soltar o PDF fica ao lado, sempre visível. Quem tem o PDF arrasta e o Oásis descobre o curso, como hoje.

```
┌──────────────────────────────┬──────────────────────────────┐
│  Qual é o seu curso?         │  Tem o histórico do Portal?  │
│  [ Câmpus ▾ ]  [ Curso ▾ ]   │  Solte o PDF aqui ou escolha │
│  Matriz (quando há mais      │  o arquivo                   │
│  de uma)                  ou │                              │
│  [ Entrar em <curso> ]       │  Lido só no seu navegador    │
└──────────────────────────────┴──────────────────────────────┘
```

Na lista de cursos, os mapeados levam a etiqueta "Visão completa".

Há um protótipo navegável com os cenários de cada tier, no arquivo `2026-12-13-tiers-de-usuario-prototipo.html`. Ele fica só no computador do dono, nesta mesma pasta, porque o `.gitignore` deixa fora do repositório todo HTML além do `index.html`. Ele carrega fontes e Tailwind pela internet e usa dados ilustrativos. A lista de cursos dos outros câmpus é inventada para o exemplo. O texto do tier 3 ainda cita avaliações, que saíram do site na TASK-88.

## 5. Fluxo de cada tier (proposta do assistente)

- **Tier 1.** Solta o PDF na página inicial. O Oásis lê curso e matriz e abre o painel completo, sem nenhuma escolha.
- **Tier 2.** Escolhe câmpus e curso e entra. Um convite para subir o histórico aparece sem bloquear nada. Onde haveria progresso, o site mostra o curso sem personalização.
- **Tier 3.** Escolhe câmpus e curso e cai nas Matérias Abertas. O que depende de matriz ou histórico não aparece na tela. O convite é para pedir a visão completa do curso.
- **Volta ao site.** O curso escolhido fica salvo no navegador e a segunda visita pula a página inicial.

## 6. Histórico no tier 3

**Ideia do dono.** Ler o histórico de qualquer curso só para tirar da lista de turmas as matérias já cursadas. Ele apontou o risco das convalidações e equivalências.

**Avaliação do assistente, sem confirmação.**

- O leitor de histórico não depende da matriz. Os códigos do histórico e da relação de turmas vêm do mesmo Portal.
- O erro provável é seguro. Uma equivalente com outro código continua na lista e o aluno vê algo que já fez.
- Esconder só as aprovadas. Reprovadas e trancadas continuam na lista.
- Mostrar quantas foram escondidas, com um botão para trazer de volta.
- Não chamar isso de progresso.

## 7. Pedido de curso

**Decidido pelo dono.** O pedido do tier 3 é um formulário. Ele pede a matriz gerada pelo Portal e o histórico do aluno, com um acordo de duas mãos.

- O Oásis se compromete a não vazar o histórico, não dar a ele outro tratamento e descartá-lo assim que possível.
- O aluno se compromete a enviar as informações de acordo.

**Ponto de atenção.** Enviar o histórico tira dado pessoal do navegador. Hoje o processamento é todo local e o site não tem servidor. O formulário precisa de desenho próprio de privacidade, incluindo onde o arquivo fica, quem acessa e quando é apagado. Históricos nunca entram no repositório.

## 8. Mapear um curso novo

**Preocupação do dono.** Não existe ainda uma forma universal de mapear um curso. Matriz, turmas e histórico não bastaram, e cada curso pediu algo a mais. Ele não tem validação de que Eletrônica, Controle e Automação e Mecatrônica estão corretos para quem usa. O risco é expandir rápido sem um método para levar um curso do tier 3 ao tier 1.

Exemplos do que cada curso pediu a mais. Design teve perfil próprio de colunas, Eletrônica precisou de um complemento de conjuntos que a legenda não declara, Controle tem cinco trilhas obrigatórias e a matriz 823 trouxe 264 equivalências.

**Propostas do assistente, sem confirmação.**

1. Subir em dois degraus. A matriz sozinha leva o curso do tier 3 ao tier 2, que só mostra o documento oficial. O histórico leva ao tier 1.
2. Antes de abrir o formulário, escrever o que cada um dos mapeamentos exigiu e separar o que se repete das exceções. Isso vira o checklist de curso novo.
3. Pedir a quem envia que confira o painel contra o Quadro Resumo do Portal. O mesmo teste serve para os cursos que já estão no ar.

## 9. Monitoramento de uso

**Pedido do dono.** Acompanhar o uso do site, inclusive por curso.

**Proposta do assistente, sem confirmação.**

- Evento no GoatCounter quando o aluno entra com um curso, como `curso/eng-comp-962/tier1`. Só curso e tier saem do navegador.
- Link direto por curso, como `?curso=design-976`, para divulgação. Ele não substitui o evento.
- O texto do Sobre precisa dizer que o curso escolhido entra na contagem.
- Bloqueadores de anúncio reduzem os números. Sem cookies não dá para saber se o aluno voltou depois de um mês.
- O sandbox remove o GoatCounter, então o evento precisa de outro jeito de ser conferido.

Com o formulário, cada curso passa a ter três sinais, que são quantos usam, quantos subiram o histórico e quantos pediram o mapeamento.

## 10. Relação com o roadmap de expansão

Este brainstorm toca o [roadmap de 10/12/2026](../plans/2026-12-10-roadmap-expansao.md).

- A decisão D2 dele já separa cobertura de oferta de cobertura de matriz, o que combina com o tier 3.
- A decisão D3 faz a inclusão em Curitiba antes dos outros câmpus. Abrir o tier 3 para todos os câmpus muda essa ordem.
- A TASK-74 ainda precisa dizer como obter as Turmas Abertas dos outros câmpus, que ficam atrás do login do Portal.

## 11. Perguntas em aberto

1. **De onde vem a oferta dos cursos do tier 3?** O JSON público do Grade na Hora cobre rápido e o `tools/parse_gnh.py` já o lê como fonte secundária. Usá-lo num site concorrente depende da relação entre os projetos e dos termos de uso. O PDF oficial exige alguém com login em cada câmpus. Essa resposta define quantos cursos chegam ao tier 3.
   **Atualização de 18/12/2026.** Para Curitiba, a base de turmas da TASK-80 responde a pergunta, com todos os cursos do câmpus. O dono pediu que essa base sirva ao tier 3, registrado como TASK-96. O JSON do Grade na Hora continua como fonte dos semestres passados, para o tier 3 ver o histórico de abertura de turmas e guardá-lo por mais tempo que o próprio Grade na Hora. A numeração desta tabela foi confirmada pelo dono na mesma data.
2. O que daria confiança de que um curso está certo o bastante para ser tier 1?
3. A página inicial com duas portas atende o dono?
4. O formulário pede mais alguma coisa além da matriz e do histórico? O histórico é obrigatório?
