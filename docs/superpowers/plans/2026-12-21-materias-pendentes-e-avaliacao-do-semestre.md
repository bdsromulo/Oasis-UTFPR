# Matérias pendentes e avaliação do semestre, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quadro de matérias pendentes que esconde as aprovadas, correção da matéria reprovada, menu "Avalie os professores de 2026.2" com atalho no tutorial e ficha da matéria com notas, etiquetas e comentários.

**Architecture:** As regras ficam no domínio (`src/domain/motor/` e `src/domain/reviews/`), em funções puras testadas com vitest. A interface só lê essas funções. O menu novo abre a ficha da matéria já no formulário, pelo `useAbrirFicha`, sem duplicar login e envio.

**Tech Stack:** React 19, TypeScript, Tailwind 4, vitest com `renderToStaticMarkup`.

**Spec:** `docs/superpowers/specs/2026-12-21-materias-pendentes-e-avaliacao-do-semestre-design.md`

## Global Constraints

- Branch nova a partir de `sandbox/main`. A branch `licenca-agpl` tem trabalho do dono sem commit e não é tocada.
- Commits sem `Co-Authored-By` e sem crédito de IA (`CLAUDE.md`, regra 1).
- Código, comentários e textos visíveis em português. Sem travessão em texto visível.
- `tests/sobriedade-ui.test.ts` passa. Nada de emoji, degradê, `backdrop-blur`, `transition-all`, `scale-*` no hover, `font-extrabold` ou `font-black`.
- Nenhum dado do histórico sai do navegador. `data/reviews.json` continua com `import()` sob demanda, e `npm run build` passa no teto de bundle.
- Amarelo é `utfpr-500` (`#fecd0f`). Contorno do tema claro é `utfpr-600`.
- Textos fixados pela especificação, copiados sem mudança: "Matérias pendentes", "N de M pendentes", "Ver as N já aprovadas no histórico", "Reprovada", "Avalie os professores de 2026.2", "Avaliar matérias de outros semestres", "Libera quando sair no histórico", "Avaliar meus professores de 2026.2", "Relação com a turma", "poucas avaliações ainda", "Nesta matéria (N)", "Todas as matérias (N)", "Como é a aula", "Quanto exige", "O que a turma marcou", "Comentários", "Ler tudo".

## Review Focus

1. Histórico emitido depois que o Portal fecha o semestre, sem tabela de matriculadas. O quadro some e o menu usa o semestre mais recente das cursadas. Teste na Task 4.
2. Situação "Reprovado Por Frequência" e "Reprovada", além de "Reprovado Por Nota". As três tiram a matéria das ativas. Teste na Task 2.
3. Troca de turma, com uma linha cancelada e outra ativa do mesmo código. Não aparece como cancelada nem conta duas vezes no "N de M". Teste na Task 3.
4. Professor sem avaliação nesta matéria mas com avaliação em outra. Ele não aparece na lista da ficha, porque a lista nasce das avaliações desta matéria. Teste na Task 10.
5. Curso sem avaliação aberta (`avaliacaoAberta` falso). O menu e o botão do tutorial não aparecem. Testes nas Tasks 7 e 8.

---

### Task 1: Branch, registro da tarefa e documentos

**Files:**
- Modify: `Tasks.md` (entrada TASK-101)
- Create: `docs/superpowers/specs/2026-12-21-materias-pendentes-e-avaliacao-do-semestre-design.md` (copiado da pasta do dono)
- Create: `docs/superpowers/plans/2026-12-21-materias-pendentes-e-avaliacao-do-semestre.md` (este arquivo)

- [ ] **Step 1:** Use superpowers:using-git-worktrees para criar a branch `task-101-pendentes-e-avaliacao` a partir de `sandbox/main`, numa worktree separada. Rode `git fetch sandbox` antes.
- [ ] **Step 2:** Copie a especificação e este plano da pasta principal do dono para a worktree, nos mesmos caminhos. Na pasta principal eles ficam sem commit.
- [ ] **Step 3:** Rode `npm ci` e `npm test` na worktree. Esperado: tudo passa antes de qualquer mudança. Este trabalho não usa Python.
- [ ] **Step 4:** Adicione a TASK-101 em `Tasks.md`, no formato das entradas vizinhas, com título "Matérias pendentes, avaliação do semestre e notas na ficha" e link para a especificação.
- [ ] **Step 5:** Commit.

```bash
git add Tasks.md docs/superpowers/specs/2026-12-21-materias-pendentes-e-avaliacao-do-semestre-design.md docs/superpowers/plans/2026-12-21-materias-pendentes-e-avaliacao-do-semestre.md
git commit -m "docs(tasks): registra a TASK-101 com especificação e plano"
```

### Task 2: Matéria reprovada sai das matrículas ativas

**Files:**
- Modify: `src/domain/motor/matriculas.ts`
- Test: `tests/materia-reprovada-na-matricula.test.ts`

**Interfaces:**
- Produces: `matriculasReprovadas(perfil: PerfilAluno | null | undefined): Matricula[]`. `matriculasAtivas` passa a excluir reprovadas.

- [ ] **Step 1: Escreva o teste.** Monte o perfil com `parseHistorico`, como em `tests/materia-aprovada-na-matricula.test.ts`, com três linhas na tabela de matriculadas do `SEMESTRE_CORRENTE`: `ICSO30 ... S73 Cursando`, `ICSE30 ... S73 Reprovado Por Nota`, `ICSR30 ... S73 Reprovado Por Frequência`.

```ts
it("reprovada não é ativa nem presumível", () => {
  const p = perfil();
  expect(matriculasAtivas(p).map((m) => m.codigo)).toEqual(["ICSO30"]);
  expect(matriculasReprovadas(p).map((m) => m.codigo)).toEqual(["ICSE30", "ICSR30"]);
  expect(matriculadasPresumiveis(p).map((m) => m.codigo)).toEqual(["ICSO30"]);
  expect(p.aprovadas.has("ICSE30")).toBe(false);
});
it("aceita a forma feminina", () => {
  // linha com situação "Reprovada"
  expect(matriculasReprovadas(perfilCom("Reprovada")).length).toBe(1);
});
```

- [ ] **Step 2:** `npx vitest run tests/materia-reprovada-na-matricula.test.ts`. Esperado: FAIL, `matriculasReprovadas` não existe.
- [ ] **Step 3:** Em `matriculas.ts`, crie `const reprovada = (m) => /reprovad[oa]/i.test(m.situacao)`, exclua reprovadas em `matriculasAtivas` e exporte `matriculasReprovadas`. Atualize o comentário do topo do arquivo.
- [ ] **Step 4:** Rode o teste novo e `npm test`. Esperado: PASS.
- [ ] **Step 5:** Commit `fix(historico): matéria reprovada na tabela de matriculadas deixa de contar como em curso (TASK-101)`.

### Task 3: Quadro de matérias pendentes

**Files:**
- Modify: `src/ui/telas/PainelAprovacaoPresumida.tsx`
- Modify: `tests/materia-aprovada-na-matricula.test.ts`, `tests/materia-cancelada.test.ts` (asserções de texto antigo)
- Test: `tests/materias-pendentes.test.ts`

**Interfaces:**
- Consumes: `matriculasReprovadas` (Task 2), `matriculadasPresumiveis`.
- Produces: o componente mantém as props atuais. Ele devolve `null` quando `matriculadasPresumiveis(perfil)` está vazio.

- [ ] **Step 1: Escreva os testes** com `renderToStaticMarkup`, no padrão de `materia-aprovada-na-matricula.test.ts`.

```ts
it("sem pendente, o quadro não aparece", () => {
  expect(quadro(perfilSoAprovadas, [])).toBe("");
});
it("mostra só as pendentes e recolhe as aprovadas", () => {
  const html = quadro(perfilMisto, ["ICSO30"]); // 1 cursando, 1 aprovada, 1 reprovada
  expect(html).toContain("Matérias pendentes");
  expect(html).toContain("1 de 3 pendentes");
  expect(html).toContain("Ver as 1 já aprovadas no histórico");
  expect(html).toContain("Reprovada");
  expect(html).not.toContain("Matérias em curso");
});
it("troca de turma não conta duas vezes", () => {
  // ICSO30 cancelada em S71 e cursando em S73
  expect(quadro(perfilTrocaDeTurma, [])).toContain("1 de 1 pendentes");
});
it("na versão compacta, a mesma regra", () => {
  expect(quadro(perfilSoAprovadas, [], true)).toBe("");
});
```

- [ ] **Step 2:** Rode e confira o FAIL.
- [ ] **Step 3:** Reescreva o painel. O denominador M é ativas mais reprovadas. A lista visível tem as pendentes com caixa, depois reprovadas e canceladas travadas em vermelho, a reprovada com a palavra "Reprovada". As aprovadas ficam num `<details>` com o resumo "Ver as N já aprovadas no histórico". Título "Matérias pendentes · {semestre}". Texto de apoio: "O histórico ainda não registra estas como finalizadas. Marcadas, entram no planejamento como aprovadas. Liberam pré-requisitos, somam carga horária e saem da projeção de formatura. Desmarque as que você acha que não vai passar." O aviso de histórico desatualizado continua.
- [ ] **Step 4:** Ajuste as asserções dos testes antigos que citavam "Matérias em curso" ou a contagem antiga. Rode `npm test`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(situacao): quadro mostra só as matérias pendentes e recolhe as aprovadas (TASK-101)`.

### Task 4: Domínio da avaliação do semestre

**Files:**
- Create: `src/domain/reviews/semestre.ts`
- Create: `src/domain/reviews/enviadas.ts`
- Test: `tests/avaliacao-do-semestre.test.ts`

**Interfaces:**
- Produces:
  - `semestreDeReferencia(perfil: PerfilAluno): string | null`, no formato `"2026-2"`. Vem da tabela de matriculadas e, sem ela, do semestre mais recente das cursadas.
  - `cursadasParaAvaliacao(perfil: PerfilAluno, matriz: Matriz): DisciplinaCursada[]`. Devolve `perfil.cursadas` mais uma cursada sintética por matriculada aprovada, com `situacao: "aprovado"`, ano e semestre da tabela, `origem` pela mesma regra de `perfilComPresuncao` e `professores` ausente. Não duplica o que já está nas cursadas com o mesmo código, ano e semestre. Nunca inclui presumidas.
  - `interface ItemAvaliacao { codigo: string; nome: string; semestre: string; professores?: string[]; estado: "avaliavel" | "pendente" }`
  - `itensDoSemestre(perfil: PerfilAluno, curso: DadosCurso, semestre: string): ItemAvaliacao[]`. Junta os alvos de `criarAlvoAvaliacao` sobre `cursadasParaAvaliacao(perfil, curso.matriz)` daquele semestre e as `matriculadasPresumiveis` como `"pendente"`.
  - `itensDeOutrosSemestres(perfil: PerfilAluno, curso: DadosCurso, semestre: string): { semestre: string; itens: ItemAvaliacao[] }[]`, do mais novo para o mais antigo.
  - Em `enviadas.ts`: `lerEnviadas(armazenamento?: Storage): Set<string>` e `registrarEnviada(codigo: string, semestre: string, armazenamento?: Storage): void`, com a chave `oasis:avaliacoes-enviadas` e itens no formato `"CODIGO@2026/2"`.

- [ ] **Step 1: Escreva os testes.**

```ts
it("matriculada aprovada vira alvo de avaliação", () => {
  const cursadas = cursadasParaAvaliacao(perfilComAprovadaNaMatricula, BSI.matriz);
  expect(alvoDaFicha(cursadas, "GEE7E1", BSI)?.semestre).toBe("2026/2");
});
it("pendente aparece no semestre como pendente", () => {
  const itens = itensDoSemestre(perfilMisto, BSI, "2026-2");
  expect(itens.find((i) => i.codigo === "ICSO30")?.estado).toBe("pendente");
  expect(itens.find((i) => i.codigo === "GEE7E1")?.estado).toBe("avaliavel");
});
it("sem tabela de matriculadas, o semestre vem das cursadas", () => {
  expect(semestreDeReferencia(perfilSemMatriculadas)).toBe("2026-1");
});
it("outros semestres vêm do mais novo para o mais antigo", () => {
  const grupos = itensDeOutrosSemestres(perfilMisto, BSI, "2026-2");
  expect(grupos.map((g) => g.semestre)).toEqual(["2026-1", "2025-2"]);
});
it("registra e lê envios", () => {
  const mem = armazenamentoEmMemoria();
  registrarEnviada("ICSO30", "2026/2", mem);
  expect(lerEnviadas(mem).has("ICSO30@2026/2")).toBe(true);
});
```

- [ ] **Step 2:** Rode e confira o FAIL.
- [ ] **Step 3:** Implemente. Use `descricaoDoCurso(curso.matriz).estagios` como em `alvoDaFicha`. `lerEnviadas` devolve conjunto vazio se o `localStorage` falhar ou trouxer lixo.
- [ ] **Step 4:** Rode o teste e `npm test`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(reviews): lista do que avaliar no semestre e em semestres anteriores (TASK-101)`.

### Task 5: Ficha aberta direto na avaliação

**Files:**
- Modify: `src/ui/feedback/abrirFicha.tsx`, `src/ui/feedback/FichaMateria.tsx`, `src/ui/App.tsx`
- Test: `tests/ficha-abre-na-avaliacao.test.ts`

**Interfaces:**
- Consumes: `cursadasParaAvaliacao`, `registrarEnviada` (Task 4).
- Produces: `type AbrirFicha = (codigo: string, origem: TelaOrigem, opcoes?: { avaliar?: boolean }) => void`. `PropsFichaMateria` ganha `abrirNaAvaliacao: boolean`.

- [ ] **Step 1: Escreva o teste** do valor inicial, extraindo a regra numa função pura exportada de `FichaMateria.tsx`: `comecaAvaliando(voltouDoLogin: boolean, abrirNaAvaliacao: boolean, temAlvo: boolean): boolean`.

```ts
expect(comecaAvaliando(false, true, true)).toBe(true);
expect(comecaAvaliando(false, true, false)).toBe(false);
expect(comecaAvaliando(true, false, true)).toBe(true);
```

- [ ] **Step 2:** Rode e confira o FAIL.
- [ ] **Step 3:** Implemente. O `App` guarda `avaliar` no estado `fichaAberta` e passa `abrirNaAvaliacao` pela `FichaSobDemanda`. O `App` passa `cursadas={cursadasParaAvaliacao(perfil, matriz)}` num `useMemo`, no lugar de `perfil?.cursadas`. No `onEnviado` da ficha, chame `registrarEnviada(alvo.codigo, alvo.semestre)` antes de fechar o formulário.
- [ ] **Step 4:** `npm test`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(ficha): abre direto no formulário de avaliação quando pedido (TASK-101)`.

### Task 6: Polaridade das etiquetas, frases dos quesitos e agregado sem limiar

**Files:**
- Modify: `src/domain/reviews/etiquetas.ts`, `src/domain/reviews/reguas.ts`, `src/domain/reviews/acervo.ts`, `src/domain/reviews/tipos.ts`
- Modify: `tests/reviews.test.ts` (os dois testes de limiar)
- Test: `tests/reviews-exibicao.test.ts`

**Interfaces:**
- Produces:
  - `type Polaridade = "positiva" | "negativa" | "neutra"` e `POLARIDADE_TAG: Record<Tag, Polaridade>`, com a lista da especificação.
  - `REGUAS` com `rotulo: "Relação com a turma"` em `personalidade` e um campo novo `curtos: [string, string, string, string, string]` com a tabela da especificação.
  - `fraseDoQuesito(campo: CampoNota, media: number): string`, que arredonda para o degrau mais próximo entre 1 e 5.
  - `AgregadoReviews` troca `estatisticaExibivel` por `poucasAvaliacoes: boolean` (`n < LIMIAR_ESTATISTICA`) e ganha `notaGeral: number | null`. As quatro médias passam a existir sempre que `n > 0`.

- [ ] **Step 1: Escreva os testes.**

```ts
it("nota geral é a média de didática e relação com a turma", () => {
  const a = agregar([review({ personalidade: 5, didatica: 4, dificuldade: 1, cargaTrabalho: 1 })]);
  expect(a.notaGeral).toBe(4.5);
  expect(a.didatica).toBe(4);
  expect(a.poucasAvaliacoes).toBe(true);
});
it("dificuldade e carga não mexem na nota geral", () => {
  const leve = agregar([review({ personalidade: 4, didatica: 4, dificuldade: 1, cargaTrabalho: 1 })]);
  const pesada = agregar([review({ personalidade: 4, didatica: 4, dificuldade: 5, cargaTrabalho: 5 })]);
  expect(leve.notaGeral).toBe(pesada.notaGeral);
});
it("toda etiqueta tem polaridade", () => {
  for (const t of TAGS) expect(POLARIDADE_TAG[t]).toMatch(/positiva|negativa|neutra/);
});
it("frase do degrau mais próximo", () => {
  expect(fraseDoQuesito("dificuldade", 2.7)).toBe("Moderada");
  expect(fraseDoQuesito("didatica", 4.6)).toBe("A aula basta");
});
it("rótulo novo", () => {
  expect(REGUAS.find((r) => r.campo === "personalidade")?.rotulo).toBe("Relação com a turma");
});
```

- [ ] **Step 2:** Rode e confira o FAIL.
- [ ] **Step 3:** Implemente. `notaGeral` é a média de todos os valores de `personalidade` e `didatica` juntos, com uma casa. Troque os dois testes de limiar de `reviews.test.ts` por um que confirma médias com uma avaliação e `poucasAvaliacoes` verdadeiro abaixo de 3. Atualize os comentários de `reguas.ts`, `acervo.ts` e `tipos.ts` que dizem que as notas nunca viram média. `degraus` não muda.
- [ ] **Step 4:** `npm test`. Esperado: PASS. Se `tsc -b` acusar uso antigo de `estatisticaExibivel` ou `mediasEmLinha`, ele é tratado na Task 10.
- [ ] **Step 5:** Commit `feat(reviews): nota geral, frases dos quesitos e polaridade das etiquetas (TASK-101)`.

### Task 7: Menu "Avalie os professores do semestre"

**Files:**
- Create: `src/ui/feedback/MenuAvaliacaoSemestre.tsx`
- Modify: `src/ui/App.tsx` (estado `menuAvaliacaoAberto` e montagem no Painel geral, logo depois de `PainelAprovacaoPresumida`)
- Test: `tests/menu-avaliacao-semestre.test.ts`

**Interfaces:**
- Consumes: `semestreDeReferencia`, `itensDoSemestre`, `itensDeOutrosSemestres`, `lerEnviadas` (Task 4). `useAbrirFicha` com `{ avaliar: true }` (Task 5). `codigosJaAvaliadosPor` de `acervo.ts`.
- Produces: `MenuAvaliacaoSemestre(props: { perfil: PerfilAluno; curso: DadosCurso; aberto: boolean; onAlternar: () => void })`. Devolve `null` sem item avaliável ou pendente, e quando `avaliacaoAberta(curso.matriz.matriz)` é falso.

- [ ] **Step 1: Escreva os testes**, renderizando dentro de `ProvedorFicha`.

```ts
it("recolhido mostra só o cabeçalho", () => {
  const html = menu({ aberto: false });
  expect(html).toContain("Avalie os professores de 2026.2");
  expect(html).not.toContain("Sistemas Operacionais");
});
it("aberto lista o semestre e o menu de outros semestres", () => {
  const html = menu({ aberto: true });
  expect(html).toContain("Libera quando sair no histórico");
  expect(html).toContain(">Avaliar<");
  expect(html).toContain("Avaliar matérias de outros semestres");
});
it("visual aprovado nos dois temas", () => {
  const html = menu({ aberto: false });
  expect(html).toContain("border-utfpr-600");
  expect(html).toContain("dark:border-utfpr-500");
  expect(html).toContain("dark:bg-zinc-900");
});
it("curso sem avaliação aberta não mostra o menu", () => {
  expect(menu({ aberto: true, curso: cursoSemAvaliacao })).toBe("");
});
```

- [ ] **Step 2:** Rode e confira o FAIL.
- [ ] **Step 3:** Implemente. O cabeçalho é um `<button>` com `aria-expanded`, `Chevron`, contorno de 2px, `bg-white` no claro e `dark:bg-zinc-900` no escuro. No claro, a estrela fica preta dentro de um quadrado `bg-utfpr-500`. No escuro, a estrela fica `dark:text-utfpr-500` sem quadrado. Use o ícone de estrela de `src/ui/icons.tsx` se houver, senão crie `IconStar` ali com traço 1,5. O acervo é carregado com `import()` só quando `aberto`. Antes disso, a marca "Avaliada" usa só `lerEnviadas`. O menu de outros semestres fica recolhido, separado por filete, sem caixa própria. No `App`, o menu aparece só com `perfil` e na aba "painel".
- [ ] **Step 4:** `npm test`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(situacao): menu para avaliar os professores do semestre (TASK-101)`.

### Task 8: Botão no tutorial

**Files:**
- Modify: `src/ui/telas/TutorialFicha.tsx`, `src/ui/App.tsx`
- Modify: `tests/tutorial-ficha.test.ts`

**Interfaces:**
- Produces: `TutorialFicha` ganha `onAvaliarSemestre?: () => void` e `rotuloSemestre?: string`.

- [ ] **Step 1: Escreva os testes.**

```ts
const iAvaliar = ids(true).indexOf("avaliar");
it("com histórico, o passo de avaliar leva ao menu", () => {
  const html = renderToStaticMarkup(createElement(TutorialFicha, {
    comAvaliacao: true, inicial: iAvaliar, onFechar: () => undefined,
    onAvaliarSemestre: () => undefined, rotuloSemestre: "2026.2" }));
  expect(html).toContain("Avaliar meus professores de 2026.2");
});
it("sem histórico, o botão não aparece", () => {
  expect(desenhar(iAvaliar)).not.toContain("Avaliar meus professores");
});
```

- [ ] **Step 2:** Rode e confira o FAIL.
- [ ] **Step 3:** Implemente o botão abaixo do texto da tela "avaliar", com o mesmo visual do cabeçalho do menu da Task 7. No `App`, passe `onAvaliarSemestre` só com `perfil`, avaliação aberta e item no semestre. O clique fecha o tutorial com `fecharTutorial`, faz `setAba("situacao")`, `setAbaSituacao("painel")` e `setMenuAvaliacaoAberto(true)`, dentro de `comTransicao`.
- [ ] **Step 4:** `npm test`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(tutorial): atalho do passo de avaliação para o menu do semestre (TASK-101)`.

### Task 9: Rótulo novo no formulário

**Files:**
- Modify: `src/ui/feedback/FormularioReview.tsx` (só se algum texto fixo citar "Trato")
- Test: `tests/reviews-exibicao.test.ts`

- [ ] **Step 1:** Escreva o teste que renderiza a régua de `personalidade` do formulário e espera "Relação com a turma" e nenhum "Trato" como título.
- [ ] **Step 2:** Rode. Se já passar porque o formulário lê `REGUAS`, registre isso e siga.
- [ ] **Step 3:** `git grep -n "Trato" -- src tools public` não acha mais rótulo visível. O degrau "Trato difícil, evitava contato" fica como está.
- [ ] **Step 4:** Commit `feat(reviews): Trato passa a se chamar Relação com a turma (TASK-101)`, se houve mudança.

### Task 10: Avaliações na ficha com notas, etiquetas e comentários

**Files:**
- Modify: `src/ui/feedback/BlocoAvaliacoes.tsx`, `src/ui/feedback/FichaMateria.tsx`
- Test: `tests/bloco-avaliacoes.test.ts`

**Interfaces:**
- Consumes: `agregar`, `notaGeral`, `poucasAvaliacoes`, `fraseDoQuesito`, `POLARIDADE_TAG` (Task 6). `ConsultaAcervo.doProfessor`.
- Produces:
  - `BlocoAvaliacoes(props: { reviews: Review[]; nomeDoProfessor: (id: string) => string; todasDoProfessor: (id: string) => Review[] })`
  - `PainelProfessor(props: { nome: string; reviews: Review[]; todas: Review[]; abertoInicial?: boolean })`, exportado para teste.
  - `resumoDaTurma(a: AgregadoReviews): string`, no formato "1 avaliação · nota geral 4,5", que substitui `mediasEmLinha` em `FichaMateria`.

- [ ] **Step 1: Escreva os testes.**

```ts
const uma = review({ personalidade: 5, didatica: 4, dificuldade: 2, cargaTrabalho: 3, tags: ["chamada-flexivel"] });
it("mostra nota geral e quesitos com uma avaliação só", () => {
  const html = painel([uma]);
  expect(html).toContain("4,5");
  expect(html).toContain("poucas avaliações ainda");
  expect(html).toContain("Relação com a turma");
  expect(html).toContain("Como é a aula");
  expect(html).toContain("Quanto exige");
});
it("etiquetas com contagem e polaridade", () => {
  const html = painel([uma]);
  expect(html).toContain("Chamada flexível");
  expect(html).toContain("1 de 1");
});
it("comentário traz as notas da pessoa e não tem faixa à esquerda", () => {
  const html = painel([uma]);
  expect(html).toContain("Didática 4");
  expect(html).not.toContain("border-l-2");
});
it("alterna entre esta matéria e todas", () => {
  expect(painel([uma], [uma, review({ codigo: "OUTRA1" })])).toContain("Todas as matérias (2)");
});
it("resumo da turma", () => {
  expect(resumoDaTurma(agregar([uma]))).toBe("1 avaliação · nota geral 4,5");
});
it("professor recolhido resume o quanto exige", () => {
  const pesada = review({ dificuldade: 4, cargaTrabalho: 4 });
  expect(painel([pesada], [pesada], false)).toContain("exigente, carga pesada");
});
it("professor sem avaliação nesta matéria não aparece", () => {
  const html = bloco([review({ professorId: "a" })], { b: [review({ professorId: "b", codigo: "OUTRA1" })] });
  expect(html).not.toContain(nomeDe("b"));
});
```

- [ ] **Step 2:** Rode e confira o FAIL.
- [ ] **Step 3:** Implemente a estrutura da especificação, de cima para baixo. O bloco da nota geral usa `bg-utfpr-500 text-zinc-950` nos dois temas. Os quesitos mostram nome, frase e número "/5" em `text-xl font-bold`. "Quanto exige" usa régua com marcador e os rótulos "leve" e "pesada". Etiquetas positivas usam verde, negativas vermelho e neutras zinc, cada uma com ícone próprio. O comentário corta em quatro linhas com `line-clamp-4` e "Ler tudo" é um `<button>`. O professor recolhido mostra a nota geral num quadrado `bg-utfpr-500`, a contagem e um resumo curto do quanto exige, feito com `fraseDoQuesito` em minúsculas, como "exigente, carga pesada". Em `FichaMateria`, `useAvaliacoes` também devolve `doProfessor` da consulta, e `avaliacoesDaTurma` passa a usar `resumoDaTurma`. Apague `mediasEmLinha`.
- [ ] **Step 4:** `npm test` e `npm run build`. Esperado: PASS e bundle dentro do teto.
- [ ] **Step 5:** Commit `feat(ficha): avaliações com nota geral, quesitos, etiquetas e notas por comentário (TASK-101)`.

### Task 11: Verificação final

- [ ] **Step 1:** `npm test` e `npm run build`. Esperado: tudo passa.
- [ ] **Step 2:** `npm run dev` e confira no navegador, nos temas claro e escuro, no computador e com largura de celular: o quadro com pendente e sem pendente, o menu fechado e aberto, o botão do tutorial e a ficha de uma matéria com avaliação.
- [ ] **Step 3:** Clique com o mouse no cabeçalho de um professor na ficha. O contorno amarelo não deve aparecer. Se aparecer, investigue com superpowers:systematic-debugging antes de mudar estilo.
- [ ] **Step 4:** Passe o checklist do §13 de `docs/GUIA-INTERFACE.md` e navegue as telas novas só com o teclado.
- [ ] **Step 5:** Se algo mudou nesta etapa, commit `fix(...)` com a descrição do que mudou. Siga para superpowers:finishing-a-development-branch.
