# Matérias pendentes e avaliação do semestre

Desenho aprovado em conversa com o dono em 21/12/2026. Mudança de tamanho médio, em três partes que podem virar commits separados. Primeiro o quadro
de pendentes com a correção da reprovada. Depois o menu de avaliação com o botão do tutorial.
Por último a exibição das avaliações na ficha.
Nasce em branch própria a partir de `sandbox/main`.

## Por que

As notas de 2026.2 fecharam. O aluno que reimporta o histórico agora tem parte das matérias
do semestre já finalizadas e parte ainda em aberto. O quadro "Matérias em curso" mostra todas
do mesmo jeito, com a lista inteira aberta, e isso esconde o que ainda pede uma decisão.

O fim do semestre também é o melhor momento para pedir avaliação dos professores. Hoje a
avaliação só começa dentro da ficha de cada matéria, e o aluno precisa saber onde procurar.

## Objetivos

1. O quadro do topo do Painel geral mostra só as matérias pendentes, com a caixa de presunção.
   As já aprovadas ficam numa linha recolhida.
2. Se nada está pendente, o quadro some e o painel parte do histórico como ele é.
3. Um menu de destaque, "Avalie os professores de 2026.2", lista as matérias do semestre que
   podem ser avaliadas. Dentro dele, um segundo menu recolhido leva às matérias de outros
   semestres.
4. O passo "Avalie quem te deu aula" do tutorial da TASK-100 ganha um botão que leva a esse
   menu já aberto.
5. Matéria reprovada na tabela de matriculadas deixa de ser tratada como em curso.
6. A ficha da matéria mostra as notas das avaliações, e não só o comentário. Cada professor
   ganha nota geral, quesitos com número e frase, etiquetas com contagem e os comentários com
   as notas de cada pessoa.

## Fora do escopo

- Mudar o formulário de avaliação, o login Google ou a moderação. A única mudança no formulário
  é o rótulo "Trato", que vira "Relação com a turma".
- Avaliar matéria que ainda está pendente. A regra atual (só aprovada ou consignada) continua.
- Voltar com a estrela no cabeçalho, no Catálogo ou na Grade. A v1 espalhou a avaliação por
  cinco telas e isso foi um dos motivos da remoção (`docs/arquivo/reviews-v1.md`).

## O que precisa dar errado para isto falhar

- Matéria reprovada aparecer marcada como aprovada no planejamento.
- Matéria já finalizada no histórico aparecer de novo como pendente.
- Qualquer dado do histórico sair do navegador por causa deste menu.

## Achado no código

O Portal deixa a matéria na tabela "Disciplinas Matriculadas" e troca "Cursando" pela situação
final quando a nota sai antes do PDF ser refeito. O leitor (`parser.ts`) já promove
"Aprovado Por Nota/Frequência" para `aprovadas`. Uma linha "Reprovado..." continua sendo lida
como matéria em curso. `matriculasAtivas` a inclui, `semearPresumidas` a marca, e o
planejamento passa a contar como aprovada uma matéria reprovada.

## Abordagens consideradas

1. **Reaproveitar `PainelAprovacaoPresumida` e criar um painel novo de avaliação ao lado dele.**
   É a escolhida. O quadro de pendentes já existe e só muda o agrupamento. O menu de avaliação
   é um componente novo que abre a ficha da matéria, onde o formulário já vive.
2. Juntar presunção e avaliação num cartão só. Foi descartada porque mistura uma decisão de
   planejamento com um convite opcional, e o guia pede uma ação principal por tela.
3. Abrir o formulário de avaliação direto no menu, sem passar pela ficha. Foi descartada
   porque duplicaria login, escolha de professor e envio, que hoje moram em `FichaMateria`.

## Desenho

### Quadro de matérias pendentes

- Título "Matérias pendentes · 2026.2" e contador "2 de 6 pendentes".
- Texto curto dizendo que o histórico ainda não registra essas matérias como finalizadas e que,
  marcadas, entram no planejamento como aprovadas.
- A lista visível tem só as pendentes, com caixa de seleção, como hoje.
- Abaixo, a linha recolhida "Ver as N já aprovadas no histórico" abre as aprovadas travadas.
- Reprovada e cancelada aparecem travadas e desmarcadas, em vermelho. A reprovada leva a
  palavra "Reprovada".
- Sem pendente nenhuma, o quadro não aparece.
- A versão compacta do Simulador segue a mesma regra de agrupamento.
- Pendente é a matéria ativa da tabela de matriculadas que não está aprovada, reprovada nem
  cancelada.

### Menu "Avalie os professores de 2026.2"

- Fica no Painel geral de Minha Situação, logo abaixo do quadro de pendentes. Quando o quadro
  some, é o primeiro bloco.
- Aparece só com histórico importado e com `avaliacaoAberta(matriz)` verdadeiro.
- Começa recolhido. O cabeçalho é um `<button>` com chevron.
- Tema claro. Fundo branco, contorno de 2px em amarelo-ouro (`utfpr-600`), estrela preta
  dentro de um quadrado amarelo (`utfpr-500`).
- Tema escuro. Fundo preto (`zinc-900`), contorno de 2px amarelo (`utfpr-500`), estrela
  amarela.
- Aberto, mostra uma frase curta e a lista das matérias do semestre, cada uma com código, nome,
  professor quando conhecido e o botão "Avaliar". Matéria ainda pendente aparece com
  "Libera quando sair no histórico" no lugar do botão.
- "Avaliar" abre a ficha da matéria pelo `useAbrirFicha`, já na parte da avaliação.
- No fim da lista, separado por um filete e sem caixa própria, fica o menu recolhido
  "Avaliar matérias de outros semestres". Ele agrupa as concluídas por semestre, do mais novo
  para o mais antigo.
- O semestre do menu é o da tabela de matriculadas. Sem essa tabela, vale o semestre mais
  recente das cursadas.

### Matéria aprovada na tabela de matriculadas vira avaliável

`alvoDaFicha` lê só `perfil.cursadas`. A matéria aprovada que ainda está na tabela de
matriculadas precisa entrar como alvo, com o semestre da tabela e o professor tirado da turma
na oferta do semestre quando a oferta o trouxer.

### Botão no tutorial

- No passo "avaliar" de `TutorialFicha.tsx` entra o botão "Avaliar meus professores de
  2026.2", com o mesmo visual do cabeçalho do menu.
- Ele fecha o tutorial, vai para Minha Situação, abre o Painel geral e deixa o menu aberto.
- Sem histórico importado, ou sem matéria avaliável, o botão não aparece.

### Exibição das avaliações na ficha da matéria

Hoje `BlocoAvaliacoes.tsx` mostra o nome do professor, a contagem e os comentários. As médias
só aparecem com 3 avaliações ou mais, e quase todo professor tem menos. O resultado é uma
ficha só de texto. O novo desenho se inspira na página de professor do X9 Acadêmico
(x9academico.com.br), que mostra nota geral grande, quesitos com número e frase curta e
etiquetas com contagem.

Decisões do dono que este desenho muda, registradas aqui para não voltarem por engano.

- A especificação de 17/12/2026 dizia que as quatro notas nunca viram um número só. Agora há
  nota geral, mas só com as duas notas que têm lado bom. Dificuldade e carga continuam fora
  dela, porque não têm lado bom.
- O limiar de 3 avaliações (`LIMIAR_ESTATISTICA`) deixa de esconder as médias. Elas aparecem
  desde a primeira avaliação, sempre com a contagem ao lado. Abaixo de 3 aparece também o aviso
  "poucas avaliações ainda".
- O rótulo "Trato" passa a ser "Relação com a turma", no formulário e na ficha. O campo nos
  dados continua `personalidade` e os cinco degraus de `reguas.ts` não mudam, então as
  avaliações já publicadas continuam valendo sem conversão.

Estrutura de cada professor aberto, de cima para baixo.

1. Nome do professor e a alternância "Nesta matéria (N)" ou "Todas as matérias (N)". A segunda
   junta as avaliações do mesmo professor em qualquer matéria do acervo.
2. Bloco da nota geral, com fundo amarelo (`utfpr-500`) e texto escuro nos dois temas. Número
   grande, "de 5", a contagem de avaliações e uma barra. A nota geral é a média de didática e
   relação com a turma, com uma casa decimal e vírgula.
3. "Como é a aula". Didática e relação com a turma, cada uma com o nome, uma frase curta, o
   número "/5" em destaque e uma barra cheia. Mais para a direita é melhor.
4. "Quanto exige". Dificuldade e carga, cada uma com o nome, uma frase curta, o número "/5" e
   uma régua de leve a pesada com um marcador, sem barra cheia. O texto diz que esse bloco não
   entra na nota geral.
5. "O que a turma marcou". Cada etiqueta numa linha com ícone, barra e contagem no formato
   "2 de 3". A cor segue a polaridade da etiqueta, verde para positiva, vermelho para negativa
   e cinza para neutra. Cor nunca é o único sinal, então o ícone também muda. Abaixo, o sistema
   avaliativo, como hoje.
6. "Comentários". Cada avaliação com autor, semestre, as quatro notas da pessoa em pílulas
   neutras e o comentário cortado em poucas linhas com "Ler tudo". Sai a faixa cinza à
   esquerda do comentário, que o guia de interface proíbe.

Professores recolhidos mostram a nota geral num quadrado amarelo pequeno, o nome, a contagem
e um resumo curto do quanto exige, como "difícil, carga pesada".

A frase de cada quesito vem do degrau mais próximo da média. Proposta de frases curtas, que o
builder pode polir.

| Quesito | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Didática | Difícil de acompanhar | Explicação confusa | Dá para acompanhar | Explica com clareza | A aula basta |
| Relação com a turma | Evita contato | Pouco receptivo | Cordial | Aberto a conversar | Procura ajudar |
| Dificuldade | Muito tranquila | Tranquila | Moderada | Exigente | Muito exigente |
| Carga | Quase nada | Leve | Moderada | Pesada | Muito pesada |

Polaridade proposta das etiquetas, para o dono revisar.

- Positivas. `cobra-so-o-ensinado`, `prova-com-consulta`, `da-revisao-antes-da-prova`,
  `oferece-substitutiva`, `slides-bastam`, `resolve-exercicio-em-aula`, `aula-gravada`,
  `acessivel`, `trata-com-respeito`, `aberto-a-rever-nota`, `chamada-flexivel`,
  `aceita-atraso`, `corrige-rapido`.
- Negativas. `cobra-alem-do-ensinado`, `trabalho-em-grupo-pesado`, `pouco-acessivel`,
  `corrige-devagar`.
- Neutras. `aula-pratica`, `chamada-rigorosa`, `prazos-rigidos`. Informam o estilo da matéria
  sem apontar falha.

Fica de fora "Passaram" e "Fariam de novo", que o X9 mostra. O formulário não pergunta se a
pessoa passou, e isso foi decidido de propósito.

O contorno amarelo que aparece no cabeçalho do professor depois do clique é o anel de foco
global. O builder confere se ele aparece no clique com mouse, e ele deve aparecer só com
navegação por teclado.

O tamanho e o formato do painel lateral da ficha ficam fora deste trabalho. Eles estão sendo
tratados em outra sessão do dono.

## Decisões do builder (chamadas minhas, marcadas para o dono conferir)

- O botão do tutorial usa o visual de contorno, e não fundo amarelo cheio. Assim a seta de
  avançar do tutorial continua sendo o único amarelo cheio da tela.
- A marca "Avaliada" junta duas fontes, as duas lidas só no navegador. A primeira é o
  `localStorage`, que guarda código e semestre de cada envio feito neste navegador, inclusive o
  que ainda está em moderação. A segunda é `codigosJaAvaliadosPor` do acervo publicado, que casa
  pelo nome do histórico. Nada sai do navegador. Homônimo ou nome editado no formulário podem
  errar a marca, e a marca só orienta, nunca bloqueia avaliar de novo.
- O estado "menu aberto" sobe para o `App`, para o tutorial conseguir abri-lo.

## Interface e testes

- Seguir `docs/GUIA-INTERFACE.md` e o checklist do §13. Nada de emoji, degradê ou `transition-all`.
- Novidade entra em `Tasks.md` como TASK nova antes do código.
- Testes. Leitor com linha "Reprovado Por Nota" na tabela de matriculadas. Quadro sem pendentes
  não renderiza. Quadro com pendentes mostra só elas e o resumo das aprovadas. Alvo de avaliação
  criado a partir de matriculada aprovada. Nota geral igual à média de didática e relação com a
  turma, sem dificuldade e carga. Médias visíveis com uma avaliação só. Toda etiqueta de `TAGS`
  tem polaridade definida.
- `reguas.ts` e o comentário do topo de `BlocoAvaliacoes.tsx` dizem hoje que as notas nunca viram
  média. Os dois comentários são atualizados junto com o código.

## O que fica com o builder

Nomes de componente, divisão em arquivos, texto exato da frase de abertura do menu e o limite
de quantos semestres antigos aparecem antes de "mais N matérias".
