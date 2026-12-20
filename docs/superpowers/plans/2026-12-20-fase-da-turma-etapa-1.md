# Fase da turma, etapa 1

**Objetivo.** Marcar, na lista do próprio curso e na grade, a turma que só pode ser pedida na inclusão.

**Desenho.** `docs/superpowers/specs/2026-12-20-fase-da-turma-e-inclusao-design.md`, aprovado pelo
dono em 20/12/2026. Cobre só a etapa 1. As etapas 2 e 3 ganham plano próprio.

**Arquitetura.** Um módulo puro decide a fase pelo código da turma e pela matriz. As telas só leem o
resultado. Nada é salvo.

## Restrições

- A fase depende só do código escrito na matriz, como disciplina ou na coluna Equivalentes. Item com
  `origem: "curadoria"` não conta.
- Crédito, categoria, carga e progresso não mudam.
- A hachura nunca aparece sem o texto "Só na inclusão" por perto.
- Vale o `docs/GUIA-INTERFACE.md`. Nada de botão dentro de botão no cartão que expande.

## Pontos de atenção

1. Turma agrupada, como "S71 (IF69D)". Vale o código real da turma.
2. Grade salva antes da mudança. A marca aparece sem migração.
3. Sem matriz carregada. Nenhuma turma é marcada.
4. Código que está na matriz oficial e também na curadoria. Vale a oficial.
5. Turma sem horário de inclusão, como EST70B. Aparece nos cartões e conta no resumo.

## Tarefas

### 1. Regra

- [ ] `tests/fase-da-turma.test.ts` com os casos de referência do desenho, sobre as matrizes reais.
- [ ] `src/domain/motor/faseDaTurma.ts`
  - `faseDoCodigo(matriz: Matriz, codigo: string): FaseDaTurma` com `"matricula" | "inclusao"`
  - `soNaInclusao(item: { disciplina; turma }, matriz?: Matriz | null): boolean`
  - `resumoDeFase(itens: ItemGrade[], matriz?): { matricula: number; inclusao: number; cargaSemInclusao: number }`
  - `explicacaoInclusao(codigo: string, matriz: Matriz): string`
- [ ] `buscarOfertaParaPlanejamento` prefere o código de matrícula quando há mais de um com turma.
- [ ] `relatorioTexto(itens, matriz?)` separa as turmas de inclusão no texto copiado.

### 2. Lista

- [ ] `EtiquetaSoInclusao` em `componentes.tsx`, sobre `EtiquetaComOrigem`.
- [ ] `PossoCursar.tsx` com etiqueta no cabeçalho e explicação na área aberta.
- [ ] `LayoutGNH.tsx` com a etiqueta no cabeçalho do cartão.

### 3. Grade

- [ ] Classe `hachura-inclusao` em `src/index.css`.
- [ ] `MiniGrade.tsx` na casa, na prévia sob o mouse, na lista, na contagem e na grade ampliada.
- [ ] `Grade.tsx` na célula, na legenda que sai na imagem, no cartão e no resumo.

### 4. Fechamento

- [ ] Corrigir a seção 10.3 da revisão, o item A1 das perguntas, o guia de interface e o `Tasks.md`.
- [ ] `npm test -- --run`, `npm run build` e conferência nos dois temas, em 1366px e 390px.
