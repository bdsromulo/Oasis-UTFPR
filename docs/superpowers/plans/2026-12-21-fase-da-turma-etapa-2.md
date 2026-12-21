# Fase da turma, etapa 2. Turma de outro curso

> **Para agentes:** execução em linha, tarefa por tarefa, com os passos marcados em `- [ ]`.

**Objetivo.** O aluno acha no Planejamento uma turma de qualquer curso do câmpus, vê se ela é de
matrícula ou só de inclusão e a põe na grade.

**Arquitetura.** Um arquivo `turmas.json` por câmpus e semestre junta as turmas de todos os cursos,
sem repetir turma e com a lista dos cursos em que ela aparece. O app baixa esse arquivo só quando o
modal abre. A turma escolhida que não está na lista do curso viaja na própria seleção, como o
protótipo fazia, e a fase sai de `faseDaTurma.ts`, sem regra nova.

**Tecnologia.** Python sem biblioteca nova para o dado. React, TypeScript e Vitest no app.

**Spec.** `docs/superpowers/specs/2026-12-20-fase-da-turma-e-inclusao-design.md`, etapa 2.

## Restrições gerais

- Site estático. Nada de backend.
- Fase vem só de `faseDoCodigo`. O crédito da turma não muda por ela vir de outro curso.
- Nenhum texto fala em reserva Fechada ou prioridade. Na inclusão vale a vaga que sobrou, por ordem
  de chegada.
- Interface segue `docs/GUIA-INTERFACE.md`, com o checklist do §13. Bundle inicial abaixo de 300 KiB
  gzip. O `turmas.json` fica fora dele.
- Branch `task-79-turma-de-outro-curso`, feita sobre a etapa 1 e a `main` do sandbox. Nada vai ao
  sandbox sem ordem do dono.

## Decisões desta etapa

- **Seu câmpus e outros câmpus (dono, 21/12/2026).** O modal tem duas partes. A primeira mostra as
  turmas do câmpus do aluno, tirado da matriz do curso. A segunda mostra as dos outros câmpus, que
  pouca gente usa. Hoje só Curitiba tem turmas coletadas, então a segunda parte mostra que ainda não
  há dados. Ela se enche sozinha quando outro câmpus ganhar `turmas.json`.
- **Turma que já está na lista do curso** entra como seleção comum, sem cópia dos dados.
- **Semestre da base.** O mesmo de onde vieram as turmas do curso (`oferta.semestre`). Se o câmpus
  não tiver esse semestre, o mais novo de mesma paridade.
- **Curso sem matriz (Tier 3).** Matriz vazia não decide fase. Nenhuma turma desses cursos ganha a
  marca de inclusão. Achado ao juntar a etapa 1 com a Tier 3.

## Revisão

1. Turma de outro curso com código na matriz entra sem hachura e com o aviso "Fora da lista do seu
   curso, confirme no Portal".
2. Turma de outro curso sem código na matriz entra hachurada e conta na frase de fase.
3. Grade salva com turma de outro curso continua igual depois de recarregar a página.
4. Turma sem horário pode ser adicionada e aparece como item à parte.
5. Trocar de semestre ou de curso não quebra a grade que tem turma de outro curso.

---

### Tarefa 1. Arquivo `turmas.json` do câmpus (TASK-78)

**Arquivos.** `tools/gerar_indice_campus.py`, `tools/parse_turmas_html.py`,
`tools/tests/test_turmas_campus.py` (novo), `data/ofertas/curitiba/*/turmas.json` (novos).

- [ ] Teste de `gerar_turmas(ofertas, semestre, coletado_em, nomes)`. Turma repetida em dois cursos
  sai uma vez, com `relacoes` nos dois códigos. Turma com horário diferente entre cursos fica com a
  do menor código e gera aviso. `cursos` traz o nome sem o prefixo numérico.
- [ ] Teste de dado em dia. Para cada pasta de `data/ofertas/*/*/` com `indice.json`, o
  `turmas.json` gravado é igual ao gerado.
- [ ] Implementar. A turma guarda `codigo`, `enquadramento`, `vagas_total`, `horarios`,
  `professores` e `relacoes`. A disciplina guarda os campos do índice e `carga_horaria`. JSON
  compacto. `turmas.json` entra nas listas de arquivos que não são curso.
- [ ] `publicar_rodada` grava o `turmas.json` junto do `indice.json`.
- [ ] Gerar os quatro semestres de Curitiba e rodar `python -m pytest tools/tests`.

### Tarefa 2. Carga e regras da turma de outro curso (TASK-78 e TASK-77)

**Arquivos.** `src/domain/ofertas/turmasDoCampus.ts` (novo), `src/domain/tipos.ts`,
`src/domain/motor/grade.ts`, `src/domain/motor/faseDaTurma.ts`, `src/ui/App.tsx` (tipo),
`tests/turma-de-outro-curso.test.ts` (novo), `tests/fase-da-turma.test.ts`.

- `SelecaoTurma.externa?: TurmaExterna`, com `disciplina`, `turma`, `campus`, `semestre` e
  `relacoes`. `App.tsx` passa a usar o tipo de `tipos.ts`.
- `CAMPI_COM_TURMAS`, `semestreDaBase(campus, semestre)`, `carregarTurmasDoCampus(campus, semestre)`.
- `selecaoDaTurma(oferta, disciplina, turma, contexto)` devolve seleção comum quando a turma está na
  lista do curso.
- `itensDaSelecao` resolve a seleção externa pelos próprios dados.
- `faseDoCodigo` com matriz vazia devolve matrícula.

- [ ] Testes. IF69D S11 escolhida pela 981 vira seleção comum, porque está na lista da BSI, e segue
  de inclusão. MAT7C1 S41 escolhida pela 962 vira seleção externa e é de matrícula. Uma turma fora
  da matriz da 981 vira externa e é de inclusão. A seleção externa sobrevive a `JSON.stringify` e
  volta igual em `itensDaSelecao`. Semestre 2027-1 usa a base 2026-1. Matriz vazia não marca nada.
- [ ] Implementar e rodar `npx vitest run`.

### Tarefa 3. Modal "Turma de outro curso" (TASK-79)

**Arquivos.** `src/ui/telas/InclusaoOutroCurso.tsx` (novo), `src/ui/App.tsx`.

- Botão "Turma de outro curso" ao lado das abas do Planejamento.
- Abas "Câmpus <nome>" e "Outros câmpus". Na segunda, escolha do câmpus e aviso de que ainda não
  há turmas coletadas fora de Curitiba.
- Busca por nome ou código, filtros "Cabe na minha grade" e "Só de matrícula", 30 matérias por vez.
- Por matéria, a fase (etiqueta de inclusão da etapa 1 ou "Na sua matriz") e se ela já está na
  lista do seu curso. Por turma, horários ou "Sem horário", professores, os cursos em que aparece e
  o botão Adicionar, Trocar para esta, Na grade ou Choca com a grade.

- [ ] Implementar e conferir no navegador.

### Tarefa 4. Turma de outro curso na Minha grade (TASK-79)

**Arquivos.** `src/ui/telas/Grade.tsx`, `src/ui/MiniGrade.tsx`.

- [ ] Cartão da turma externa de matrícula com o aviso "Fora da lista do seu curso, confirme no
  Portal." e os cursos em que ela aparece. Turma de outro câmpus diz o câmpus.
- [ ] Conferir 1366px e 390px, claro e escuro, `npx vitest run`, `npm run build` e o §13 do guia.

### Tarefa 5. Documentos

- [ ] `Tasks.md` nos blocos da TASK-78 e da TASK-79, a spec com o que mudou e este plano marcado.
