# TASK-22 e TASK-64: estágio e extensão como pendência, e o que aguarda registro

Plano de 21/12/2026. Branch `task-22-64-estagio-extensao`, a partir de `sandbox/main`.

## Objetivo

1. **TASK-22.** No Simulador de Formatura, estágio e extensão deixam de ser carga horária
   que empurra a projeção. Viram pendências fora da grade, com aviso. O Estágio 1 e o
   Estágio 2 ficam um em cada semestre.
2. **TASK-64.** O aluno marca Estágio, Atividades Complementares, ENADE e horas de
   Extensão como concluídos e ainda não registrados no histórico. A marcação segue o
   padrão da TASK-58: perfil derivado na borda da interface, só as marcações persistem.

## Decisões

- **Identificação pela matriz.** `src/domain/motor/componentesRegistro.ts` lê a matriz de
  cada curso. Estágio é a disciplina sem conjunto com modelo ou nome de estágio.
  Atividades Complementares é a que traz esse nome no modelo ou no nome. ENADE é o código
  com prefixo `ENADE`, que é a convenção do Portal em todas as matrizes, e a prova
  (ingressante ou concluinte) sai do texto. Nenhuma lista de códigos por curso.
  `cursos.ts` mantém `estagios`, que a coleta de avaliações ainda usa. Um teste confere
  que as duas fontes concordam em todas as matrizes.
- **Simulador (TASK-22).**
  - O estágio continua alocado num semestre, porque a vaga precisa de tempo, mas não soma
    horas ao semestre nem às obrigatórias. O requisito de obrigatórias passa a ser a carga
    da matriz sem o estágio.
  - Um estágio por semestre, na ordem da matriz. O seguinte só entra depois que o
    anterior estiver concluído ou num semestre anterior da projeção.
  - A extensão sai dos requisitos por hora e deixa de segurar a formatura. O CHEXT das
    disciplinas planejadas continua abatendo o que falta. O saldo vira pendência com
    aviso.
  - O resultado ganha `pendencias`, a lista do que se cumpre fora da grade (estágios e
    extensão), cada uma com situação própria.
  - `cursoIntegralizado` só vale quando não sobra pendência. `disciplinasIntegralizadas`
    diz que só falta o que é fora da grade.
- **Marcação (TASK-64).**
  - `MarcacoesRegistro` guarda os códigos marcados e as horas de extensão declaradas,
    junto das horas que o histórico registrava no momento da declaração.
  - `perfilComRegistros` em `motor/presuncao.ts` aplica a marcação depois da TASK-58. O
    componente marcado entra em `aprovadas`, ganha cursada sintética com `declarada:
    true`, soma a carga nas obrigatórias e sai das pendentes. A extensão declarada soma
    ao registrado até o teto da exigência e fica visível em `extensao.chDeclarada`.
  - `reconciliarMarcacoes` tira a marcação que um histórico novo já registra e devolve o
    aviso de uma vez. Na extensão, o que o histórico novo registrou a mais é abatido do
    declarado, e o resto continua declarado.
  - Savefile com campo opcional `marcacoesRegistro`, sem bump de versão.
- **Interface.**
  - Painel recolhido "Aguardando registro no histórico" em Minha Situação e no Simulador,
    com um marcador por estágio, um para as Atividades Complementares, um por prova do
    ENADE e um campo de horas para a extensão. Desligado por padrão.
  - Selo "Concluído, aguardando registro" no painel, no Catálogo, na linha de estágio de
    Minha Situação e nas pendências do Simulador. A extensão mostra as duas contas.
  - O semestre do Simulador mostra o estágio sem horas, como pendência.

## Cobertura

Testes de domínio para 981, 806, 844, 962, 968 e 978. Testes de interface por texto,
como os existentes.

## Fora do escopo

Trocar `cursos.ts#estagios` pela leitura da matriz na coleta de avaliações. É da zona da
TASK-101 e fica registrado como continuação.
