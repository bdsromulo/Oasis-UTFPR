# Fase da turma (matrícula ou inclusão) e matérias de inclusão

Desenho de 20/12/2026, à espera da aprovação do dono. Cobre a TASK-77, a TASK-78 e a TASK-79.
Retoma a `spike/inclusao`, congelada em 13/12/2026.

## Intenção

Na hora de se organizar para a matrícula, o aluno precisa saber quais matérias da grade ele pode
pedir na matrícula e quais dependem de sobrar vaga na inclusão. A matéria de inclusão é uma aposta.
Hoje o Oásis mostra as duas do mesmo jeito, e o aluno pode montar um plano que não consegue cumprir.

## A regra

São duas perguntas independentes. Uma nunca responde a outra.

| Pergunta | Como se responde | Certeza |
|---|---|---|
| Em que fase eu peço esta turma? | O código da turma está escrito na matriz do aluno? | Exata |
| Esta matéria vai contar como o quê? | Equivalência declarada, convalidação por pedido ou eletiva | Varia, pode depender da coordenação |

### Fase

1. O código da turma está na matriz oficial do aluno. A turma é de **matrícula**.
2. O código não está. A turma é só de **inclusão**.

"Estar na matriz" quer dizer estar escrito na Consulta Curso e Matriz Curricular, na linha da
própria disciplina ou na coluna Equivalentes. É por essa coluna que os alunos da 806 e da 844
pediram IF69D na matrícula. A 806 e a 844 escrevem IF69D ao lado de CSV30.

Não contam para a fase

- a equivalência acrescentada pela nossa curadoria (`origem: "curadoria"`)
- o nome igual
- a convalidação que a coordenação costuma aceitar
- a presença da turma na lista de Turmas Abertas do curso

O último ponto vale nos dois sentidos. IF69D está na lista da BSI por causa da 806 e continua sendo
de inclusão para quem é da 981. QBI7CA S71 não está na lista da BSI, mas o código está na 981, e a
turma é de matrícula.

**Regra adotada, com uma parte a confirmar.** Em 20/12/2026 o dono definiu que a fase depende só do
código, inclusive para turma fora da lista do curso, e avisou que não tem certeza desse caso. A
legenda de Turmas Abertas apoia a regra. Ela diz que a turma Fechada é "disponível apenas para os
alunos dos cursos que tenham a disciplina na matriz curricular". A dúvida vem de o Portal deixar
essas turmas fora da lista do curso. Só uma tentativa real na matrícula confirma. A regra mora em uma
função só, e mudar esse caso depois é uma alteração local.

### Crédito

O crédito fica como está hoje. IF69D continua valendo como Processamento Digital de Imagens para o
aluno da 981, com a categoria e a carga de ICSV30. Este desenho não mexe em equivalência,
convalidação, categoria, progresso nem leitura do histórico.

### Casos de referência

| Turma | Matriz | Fase | Conta como |
|---|---|---|---|
| IF69D S11 | 806, 844 | matrícula | CSV30 |
| IF69D S11 | 981 | inclusão | ICSV30 |
| IF69D S11 | 962 | inclusão | ICSV30, pelo nome |
| ICSV30 S73 | 981, 962 | matrícula | ICSV30 |
| EST70A | 981 | matrícula | EST70C |
| EST70B | 981 | inclusão | EST70C |
| CSX41 S73 e ICSX41 S73 | 981 | matrícula, por ser TCC | ICSX41 |
| MAT7C2, qualquer turma da lista | 962 | matrícula | MAT7C2 |
| MAT7C2 | 844 | inclusão | MA72A, pelo nome |
| DIN83A | 981 | inclusão | eletiva |
| QBI7CA S71, fora da lista da BSI | 981 | matrícula, a confirmar | QBI7CA |
| MAT7C1 S41, fora da lista da Computação | 962 | matrícula, a confirmar | MAT7C1 |

O TCC é sempre de matrícula. Decisão do dono em 20/12/2026, depois da etapa 1. A turma de TCC não
tem aula, e por isso não tem vaga que sobre para a inclusão. A lista de Turmas Abertas da 981 traz
ICSX41 S73 e CSX41 S73 em todos os semestres de 2025/1 a 2026/2, as duas sem horário e com a
mesma professora. O código ligado a uma disciplina de modelo "Trabalho De Conclusão" conta como
matrícula, mesmo quando a ligação vem só da curadoria. Falta conferir num relatório de vagas
restantes se alguma das duas já abriu na inclusão. O TCC 1 tem aula semanal e segue a regra comum.

As turmas de Cálculo 2 reservadas para outros cursos aparecem para a 962 como Aberta ou Sem
Reserva. O código está na matriz, então todas são de matrícula. A reserva muda só a prioridade na
disputa pela vaga.

## O que os dados mostram

A regra foi testada com as nove matrizes e as ofertas do câmpus de 2025/1 a 2026/2.

- IF69D, EST70B e CSX41 não estão no PDF da 981 exportado em 16/12/2026. São curadoria. A seção
  10.3 da revisão de classificação e o item A1 das perguntas às coordenações dizem que a matriz as
  declara, e precisam de correção.
- Códigos da lista do curso que são só de inclusão em 2026/2.

| Matriz | 981 | 962 | 968 | 973 | 976 | 978 | 806 | 844 | 823 |
|---|---|---|---|---|---|---|---|---|---|
| Códigos | 10 | 9 | 20 | 8 | 5 | 45 | 11 | 31 | 61 |

- Toda turma Aberta ou Sem Reserva com código da matriz aparece na lista do curso, sem exceção. As
  que não aparecem são Fechadas para outros cursos. MAT7C1 S41, da Mecânica, é um exemplo.
- Turmas com código da matriz que ficam fora da lista do curso em 2026/2, todas Fechadas. A última
  linha conta as matérias que só têm turma fora da lista. Na 981 são ELN7AB, ELTE2 e QBI7CA.

| Matriz | 981 | 962 | 968 | 973 | 976 | 978 |
|---|---|---|---|---|---|---|
| Turmas | 47 | 89 | 84 | 128 | 31 | 75 |
| Matérias | 19 | 37 | 31 | 40 | 16 | 24 |
| Matérias só fora da lista | 3 | 12 | 1 | 6 | 3 | 0 |

## Entregas

Cada etapa é validada no sandbox. A produção só recebe o conjunto, para o aluno não ver a marca na
grade e a Sugestão ignorando a mesma regra.

### Etapa 1. Fase na lista do próprio curso (TASK-77)

- Módulo novo `src/domain/motor/faseDaTurma.ts`, puro, que recebe o código real da turma e a matriz e
  devolve a fase. Nenhuma tela decide a fase por conta própria.
- A fase é calculada por turma, com o código em que ela foi aberta, porque uma linha de matéria pode
  reunir turmas de códigos diferentes.
- Quando a mesma matéria tem um código de matrícula e outro de inclusão, a linha da matéria fica com
  o de matrícula. A busca atual põe o código de nome igual na frente de alguns equivalentes declarados.
  Nenhuma matéria cai nisso em 2026/2, mas a ordem precisa ser corrigida.
- A fase não é salva. Ela sai do código e da matriz a cada leitura, e grades já salvas passam a
  mostrá-la sem migração.

Na tela

```text
Posso cursar
  IF69D  Processamento Digital de Imagens      [2º estrato] [60h] [Só na inclusão]
         S11  Ter N2 a N5  Online

Minha grade
  ///// IF69D S11 /////     célula hachurada com borda tracejada
  Só na inclusão. O código não está na sua matriz, e a vaga depende de sobrar.

Resumo da grade
  4 matérias na matrícula e 1 só na inclusão
  Sem a inclusão, a grade fica com 240h.
```

- A marca aparece na lista (layouts Oásis e Grade na Hora), na prévia ao passar sobre a turma, na
  minigrade e na grade ampliada.
- Cor nunca é o único sinal. A hachura vem sempre com o texto "Só na inclusão".
- Um clique na etiqueta abre a explicação curta da regra.

### Etapa 2. Turmas de outros cursos (TASK-78 e TASK-79)

- O botão do protótipo volta no Planejamento, agora com a base `data/ofertas/curitiba/`, baixada só
  quando o modal abre. O nome passa de "Matéria de inclusão" para "Turma de outro curso", porque a
  busca no câmpus acha turmas das duas fases.
- O modal usa a mesma função de fase. Turma com código na matriz entra na grade sem hachura, com o
  aviso "Fora da lista do seu curso, confirme no Portal". Turma sem código na matriz entra hachurada.
- Sai o texto que fala em reserva Fechada e prioridade. Na inclusão vale a vaga que sobrou, por
  ordem de chegada.
- Turma sem horário pode ser incluída, como item à parte.
- Acréscimo do dono em 21/12/2026. O modal separa as turmas do câmpus do aluno, tirado da matriz,
  das turmas dos outros câmpus, que pouca gente usa. Hoje só Curitiba tem turmas coletadas.
- Decisões da implementação (21/12/2026). Turma que já está na lista do curso não aparece no
  modal. A base é o semestre de onde vêm as turmas do curso, ou o mais novo de mesma paridade.
  Cursos da Tier 3, sem matriz, ficam sem o botão e sem marca de fase. Detalhes no plano
  `docs/superpowers/plans/2026-12-21-fase-da-turma-etapa-2.md`.

### Etapa 3. Sugestão de Grade e Simulador (TASK-79)

- Os dois usam só turmas de matrícula. A opção "Considerar matérias de inclusão" começa desligada.
- Com ela ligada, a turma de matrícula da mesma matéria tem preferência, e o resultado diz que conta
  com vaga de inclusão.

## Fora do escopo

- Prever se vai sobrar vaga. Os dois relatórios de vagas restantes de 2024/2 no Drive estão com 0
  byte.
- Mudar regras de equivalência, convalidação ou eletiva.
- Avisar sobre carga máxima e sobre o limite de três enriquecimentos. Ficam para depois da etapa 2.
- Outros câmpus.

O resultado seria um fracasso se a tela prometesse vaga, se mudasse o crédito de uma matéria por
causa da fase, ou se escondesse do aluno uma turma de inclusão.

## Abordagens

1. **Branch nova a partir da `main` do sandbox, trazendo partes do protótipo.** É a recomendada. A
   regra nasce isolada e testada, e o protótipo serve de referência de tela.
2. **Atualizar a `spike/inclusao` com a `main`.** Está 176 commits atrás, com conflito em cinco
   arquivos, e foi construída sobre a regra errada, que trata toda a lista do curso como matrícula.
3. **Só a etapa 1, sem turmas de outros cursos.** É a mais rápida, mas o aluno continua sem achar o
   que não está na lista do curso.

A escolha final é do dono.

## Em aberto

Confirmar na matrícula de 2027/1 se o Portal aceita uma turma com código da matriz que está fora da
lista do curso. Até lá, o aviso da etapa 2 cobre a dúvida. Nada na etapa 1 depende disso.

## Verificação

- Teste da função de fase com todos os casos de referência, lendo as matrizes e ofertas reais.
- Teste que garante que crédito, categoria e carga não mudam com a fase.
- Teste do caso em que a matéria tem turma de matrícula e de inclusão.
- `npm test -- --run`, `npm run build` e o checklist do §13 do guia de interface, nos dois temas, em
  1366px e 390px.
