# Plano dos guias de complementares, extensão, estágio e Enade

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendada) ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam caixas (`- [ ]`).

**Objetivo:** quatro guias dentro do app que dizem ao aluno de SI e de Engenharia de Computação o que conta, o que juntar e para quem enviar.

**Arquitetura:** o conteúdo vive em JSON (regras gerais e um arquivo por curso) e é combinado por uma função pura, conforme a matriz. Um índice leve no pacote inicial diz quais guias cada matriz tem. A tela e os textos baixam sob demanda e abrem como as telas Como usar e Sobre, em cima da navegação atual.

**Tecnologias:** React 19, TypeScript, Vite, Tailwind 4, Vitest. Nenhuma dependência nova.

**Desenho:** `docs/superpowers/specs/2026-12-29-guias-de-horas-design.md`

## Restrições globais

- Trabalhar em worktree próprio, na branch `task-23-guias-de-horas`, criada de `sandbox/main`. O checkout principal tem mudanças de outra tarefa e não pode ser tocado. Copiar para o worktree o desenho e este plano.
- Commits sem crédito de IA e sem `Co-Authored-By`. Não fazer push nem merge sem o dono pedir.
- Seguir `docs/GUIA-INTERFACE.md`. Um único elemento amarelo por tela, alvos de 44px, dois temas.
- Texto visível em frases simples, sem travessão, sem ponto e vírgula e sem dois pontos no meio da frase.
- Nenhum dado do aluno sai do navegador. O link de e-mail leva só destinatário e assunto, sem nome, RA nem horas.
- Horas exigidas saem da matriz e nunca do JSON dos guias.
- Regra só entra com fonte. O texto sai do §"Conteúdo confirmado nas fontes" do desenho, conferido na página de origem, nunca de memória.
- Cobertura desta versão é 981, 806, 962 e 844. Na 806 e na 844 não existe guia de extensão.
- Durante a tarefa, rodar só os testes dela. No fim de cada tarefa, rodar a suíte inteira e `npx tsc -b` ao mesmo tempo, em processos separados.

## Foco de revisão

1. **Link de matriz diferente da do aluno.** Quem é da 981 e abre um link da 962 vê a regra da 962, sem as próprias horas (Tarefa 2).
2. **Prazo vencido.** Depois de 05/02/2027 o guia não pode continuar oferecendo a dispensa do Enade (Tarefa 1).
3. **Horas declaradas e não registradas.** O guia separa as duas, para o aluno não achar que o Portal já lançou (Tarefa 2).
4. **Enade sem registro.** Nem todo aluno é habilitado, então a tela diz "sem registro no histórico" e nunca "a fazer" (Tarefa 3).
5. **Falha de rede ao baixar o guia.** Aparece "Tentar de novo", e nunca tela em branco (Tarefa 2).

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/domain/guias/tipos.ts` | Formato dos dados |
| `src/domain/guias/indice.ts` | Quais guias cada matriz tem, leitura e criação do link |
| `src/domain/guias/resolver.ts` | Junta geral e curso, filtra matriz e prazo |
| `src/domain/guias/validar.ts` | Regras de integridade dos JSON |
| `src/domain/guias/carregar.ts` | Baixa os JSON sob demanda |
| `src/domain/guias/progresso.ts` | Horas do aluno para cada guia |
| `data/guias/*.json` | Conteúdo |
| `src/ui/telas/TelaGuia.tsx` | A tela |
| `src/ui/telas/LinkGuia.tsx` | O link "Como validar", usado nos dois painéis |

---

### Task 1: Domínio dos guias com o conteúdo do Enade

O Enade vem primeiro porque o pedido de dispensa abre em 13/01/2027.

**Arquivos:**
- Criar: `src/domain/guias/{tipos,indice,resolver,validar,carregar}.ts`
- Criar: `data/guias/geral.json`, `data/guias/sistemas-de-informacao.json`, `data/guias/engenharia-de-computacao.json`
- Teste: `tests/guias.test.ts`

**Interfaces:**
- Consome: `Matriz` de `src/domain/tipos.ts`, `exigeExtensao` de `src/domain/cursos.ts`.
- Produz:

```ts
// tipos.ts
export type TipoGuia = "complementares" | "extensao" | "estagio" | "enade";
export interface Fonte { nome: string; url: string; consultadaEm: string } // AAAA-MM-DD
export interface Regra {
  texto: string;
  /** chave em ArquivoGuias.fontes */
  fonte: string;
  /** o curso substitui a regra geral que tem a mesma chave */
  chave?: string;
  /** ausente vale para todas as matrizes do arquivo */
  matrizes?: number[];
  /** último dia em que a regra vale */
  ate?: string;
  /** texto que entra depois de `ate`. Sem ele, a regra some */
  depois?: string;
  confirmar?: boolean;
}
export interface Contato {
  funcao: string; fonte: string; email?: string; nome?: string; observacao?: string; matrizes?: number[];
}
export interface ConteudoGuia {
  oQueE?: Regra[]; conta?: Regra[]; naoConta?: Regra[]; conversao?: Regra[];
  passos?: Regra[]; erros?: Regra[]; contatos?: Contato[];
}
export interface ArquivoGuias {
  curso: string | null; // nulo em geral.json
  matrizes: number[];   // vazio em geral.json
  fontes: Record<string, Fonte>;
  guias: Partial<Record<TipoGuia, ConteudoGuia>>;
}
export interface GuiaResolvido extends Required<ConteudoGuia> {
  tipo: TipoGuia; curso: string; matriz: number;
  fontes: Record<string, Fonte>; // só as citadas pelo que sobrou
}
// indice.ts
export const TITULO_GUIA: Record<TipoGuia, string>;
export const GUIAS_POR_MATRIZ: Record<number, { arquivo: "sistemas-de-informacao" | "engenharia-de-computacao"; tipos: TipoGuia[] }>;
export function temGuia(tipo: TipoGuia, matriz: number): boolean;
export function lerLinkDeGuia(search: string): { tipo: TipoGuia; matriz: number } | null;
export function linkDeGuia(tipo: TipoGuia, matriz: number): string; // `${BASE_URL}?guia=enade&matriz=981`
// resolver.ts
export function resolverGuia(geral: ArquivoGuias, curso: ArquivoGuias, tipo: TipoGuia, matriz: number, hoje: string): GuiaResolvido;
export function hojeLocal(d?: Date): string; // AAAA-MM-DD no fuso do navegador, sem toISOString
// validar.ts
export function validarArquivoGuias(a: ArquivoGuias): string[]; // vazio quando está certo
// carregar.ts
export function carregarGuia(tipo: TipoGuia, matriz: number, hoje: string): Promise<GuiaResolvido>;
```

- [ ] **Passo 1: escrever os testes que falham**

Com arquivos mínimos montados no próprio teste:

```ts
it("a regra do curso substitui a geral de mesma chave", () => {
  expect(resolverGuia(geral, curso, "estagio", 962, "2026-12-29").passos.map((r) => r.texto)).toEqual(["do curso"]);
});
it("regra de outra matriz não aparece", () => {
  expect(textos(resolverGuia(geral, curso, "estagio", 844, "2026-12-29"))).not.toContain("só da 962");
});
it("o prazo vale no último dia e muda no seguinte", () => {
  expect(textos(resolverGuia(geral, curso, "enade", 981, "2027-02-05"))).toContain("peça até 05/02");
  expect(textos(resolverGuia(geral, curso, "enade", 981, "2027-02-06"))).toContain("consulte o cronograma");
  expect(textos(resolverGuia(geral, curso, "enade", 981, "2027-02-06"))).not.toContain("peça até 05/02");
});
it("a data local não vira o dia antes da meia-noite", () => {
  expect(hojeLocal(new Date(2027, 1, 5, 23, 30))).toBe("2027-02-05");
});
it("link válido, inválido e curso sem guia", () => {
  expect(lerLinkDeGuia("?guia=enade&matriz=981")).toEqual({ tipo: "enade", matriz: 981 });
  for (const s of ["", "?guia=xyz&matriz=981", "?guia=enade&matriz=968", "?guia=enade", "?guia=extensao&matriz=806", "?guia=toString&matriz=981"])
    expect(lerLinkDeGuia(s)).toBeNull();
});
```

O validador acusa, um teste para cada caso, regra com fonte inexistente, `consultadaEm` ou `ate` fora de `AAAA-MM-DD`, e-mail que não termina em `@utfpr.edu.br`, URL sem `https://`, matriz fora de `matrizes` do arquivo e texto vazio.

Com os arquivos reais, o teste confirma que `validarArquivoGuias` devolve `[]` nos três, que o arquivo apontado por `GUIAS_POR_MATRIZ` declara aquela matriz e que o Enade das quatro matrizes cita "13/01 a 05/02/2027" em 2026-12-29.

- [ ] **Passo 2:** rodar `npx vitest run tests/guias.test.ts`. Esperado: falha por módulo inexistente.
- [ ] **Passo 3: implementar os cinco módulos.** Regras do curso vêm depois das gerais, e a substituída ocupa o lugar da geral. `carregar.ts` usa `import()` para cada JSON e não guarda promessa que falhou. Nesta tarefa, `GUIAS_POR_MATRIZ` lista só `enade` nas quatro matrizes.
- [ ] **Passo 4: escrever o Enade em `geral.json`**, com a seção Enade do desenho. A dispensa usa `ate: "2027-02-05"` e o recurso usa `ate: "2027-03-03"`. O `depois` da dispensa é "O prazo de dispensa do Enade 2026 terminou. Consulte o cronograma do Enade e a coordenação do curso." O contato é a coordenação do curso, sem e-mail. Os dois arquivos de curso nascem com `guias: {}`.
- [ ] **Passo 5:** rodar o teste da tarefa. Esperado: tudo passa.
- [ ] **Passo 6:** commit `feat(guias): domínio dos guias de horas e conteúdo do Enade (TASK-23)`.

---

### Task 2: Tela do guia, link próprio e menu de comandos

**Arquivos:**
- Criar: `src/domain/guias/progresso.ts`, `src/ui/telas/TelaGuia.tsx`
- Modificar: `src/ui/App.tsx`, `src/ui/feedback/abrirReporte.tsx`
- Teste: `tests/guias-ui.test.ts`

**Interfaces:**
- Consome: a Tarefa 1, `componentesDeRegistro`, `declaradoNoPerfil` e `registradoNoHistorico` de `componentesRegistro.ts`, `dadosDoCursoPorMatriz`, `carregarMatrizDoCurso` e `esquecerFalhasDeMatriz` de `dadosCurso.ts`, `creditaExtensao` de `cursos.ts`.
- Produz:

```ts
// progresso.ts
export type EstadoItem = "registrado" | "declarado" | "sem-registro";
export interface ProgressoGuia {
  exigidas: number; registradas: number; declaradas: number; faltam: number; // zeros no Enade
  itens: { codigo: string; rotulo: string; horas: number; estado: EstadoItem }[]; // vazio na extensão
}
export function progressoDoGuia(tipo: TipoGuia, perfil: PerfilAluno, matriz: Matriz): ProgressoGuia;
// TelaGuia.tsx
export function ConteudoDoGuia(props: { guia: GuiaResolvido; matriz: Matriz; progresso: ProgressoGuia | null; onCopiarLink: () => void }): ReactNode;
export function TelaGuia(props: { tipo: TipoGuia; matriz: number; perfil: PerfilAluno | null }): ReactNode;
// App.tsx
const [guiaAberto, setGuiaAberto] = useState<{ tipo: TipoGuia; matriz: number } | null>(...);
function abrirGuia(tipo: TipoGuia, matriz: number): void;
```

`perfil` é o efetivo, com as declarações do aluno. Na extensão, `registradas` é `chCursada` menos `chDeclarada`. Item declarado é testado antes do registrado, porque `cumpre` aceita os dois. `faltam` nunca é negativo.

- [ ] **Passo 1: escrever os testes que falham**, com `renderToStaticMarkup` e o perfil fictício no molde de `tests/registro-pendente-ui.test.ts`

```ts
it("separa horas registradas das declaradas", () => {
  // 962 com chTotal 420, chCursada 160 e chDeclarada 40
  expect(progressoDoGuia("extensao", perfil, m962)).toMatchObject({ exigidas: 420, registradas: 120, declaradas: 40, faltam: 260 });
});
it("estágio soma as horas da matriz", () => {
  expect(progressoDoGuia("estagio", semNada, m981)).toMatchObject({ exigidas: 400, registradas: 0, faltam: 400 });
});
it("Enade não tem horas nem cobra", () => {
  const html = renderizar("enade", m981, semNada);
  expect(html).toContain("Sem registro no histórico");
  expect(html).not.toMatch(/a fazer|faltam/i);
});
```

Outros testes da tela:
- sem progresso, nenhuma linha de horas aparece
- regra com `confirmar` mostra "Falta confirmar com o curso"
- um contato com e-mail gera um único botão amarelo com `mailto:`, dois contatos geram dois links neutros e nenhum contato não gera link
- o `mailto:` não contém o nome nem a matrícula do perfil
- cada fonte aparece com nome, link e "consultado em 29/12/2026"
- na extensão, as matérias saem separadas em "Obrigatórias" (`ICSX20` na 981) e "Optativas" (`ICSHX0`)

- [ ] **Passo 2:** rodar `npx vitest run tests/guias-ui.test.ts`. Esperado: falha por módulo inexistente.
- [ ] **Passo 3: implementar `progressoDoGuia` e a tela**, na ordem de seções do desenho. Seção vazia não é desenhada. `TelaGuia` baixa guia e matriz juntos, mostra `CarregadorPontos` com rótulo e, na falha, um aviso com "Tentar de novo", que chama `esquecerFalhasDeMatriz` antes de repetir. O progresso só é calculado quando `perfil.matriz === props.matriz`. Copiar o link avisa por toast, e a falha da área de transferência mostra o endereço no aviso.
- [ ] **Passo 4: ligar no `App.tsx`**
  - `TelaGuia` entra por `lazy`, dentro de `Suspense`, como primeiro ramo das telas auxiliares, com o mesmo botão "Voltar".
  - O estado inicial vem de `lerLinkDeGuia(window.location.search)`. Um efeito remove só `guia` e `matriz` do endereço com `history.replaceState(history.state, ...)`, para um recarregar não reabrir o guia.
  - `useCamadaHistorico(!!guiaAberto, () => setGuiaAberto(null), "guiaAberto")`.
  - Toda condição que hoje testa `!comoUsarAberta` passa a testar também `!guiaAberto`. Todo ponto que abre Como usar, Sobre ou Gestão da Informação fecha o guia, e `irPara` também.
  - Menu de comandos, no grupo "Ajuda", um item por guia da matriz atual. Termos comuns: `["horas", "certificado", "validar"]`. Estágio soma `"PRAE"`, extensão soma `"PRAExt"`, complementares somam `"PRAC"`.
  - `telaDoReporte` recebe `guia: string | null` e devolve `{ Tela: "Guia de <título>" }`.
- [ ] **Passo 5:** rodar `npx vitest run tests/guias-ui.test.ts tests/guias.test.ts tests/comandos.test.ts tests/sobriedade-ui.test.ts`. Esperado: tudo passa.
- [ ] **Passo 6: conferir no navegador** com `npm run dev`. Abrir `?guia=enade&matriz=981` sem histórico, voltar pelo botão e pelo voltar do navegador, recarregar, abrir `?guia=enade&matriz=968` (cai no app normal) e, com o curso em 981, abrir um link da 962.
- [ ] **Passo 7:** commit `feat(guias): tela do guia com link próprio e atalho no Ctrl+K (TASK-23)`.

---

### Task 3: Links na Minha Situação e nos registros pendentes

**Arquivos:**
- Criar: `src/ui/telas/LinkGuia.tsx`
- Modificar: `src/ui/telas/Situacao.tsx`, `src/ui/telas/PainelRegistrosPendentes.tsx`, `src/ui/telas/TelaSimuladorFormatura.tsx`, `src/ui/App.tsx`
- Teste: `tests/guias-ui.test.ts`

**Interfaces:**
- Consome: `temGuia`, `TITULO_GUIA`, `progressoDoGuia`, `abrirGuia`.
- Produz: `LinkGuia(props: { tipo: TipoGuia; matriz: number; onAbrir?: (tipo: TipoGuia, matriz: number) => void }): ReactNode`, que devolve `null` sem guia ou sem `onAbrir`. `TelaSituacao`, `PainelRegistrosPendentes` e `TelaSimuladorFormatura` ganham `onAbrirGuia?` com a mesma assinatura.

- [ ] **Passo 1: escrever os testes que falham**
  - na 981, "Como validar" aparece com `aria-label` "Como validar Enade"
  - nenhum `<button>` contém outro `<button>` no HTML da situação
  - na 968, não aparecem link nem as linhas novas
  - a linha do Enade mostra "sem registro no histórico" e nunca "a fazer"
  - o progresso geral da tela é igual com e sem as linhas novas
- [ ] **Passo 2:** rodar `npx vitest run tests/guias-ui.test.ts`. Esperado: os testes novos falham.
- [ ] **Passo 3: implementar.** O `<li>` de `LinhaProgresso` recebe `guia?: ReactNode` e o desenha como irmão do botão, alinhado ao título. As linhas de Complementares e Enade ficam depois de Estágio e aparecem só com `temGuia`. Elas não abrem o Catálogo, então a linha não é botão. O texto "Cada linha abre a lista de matérias" vira "As linhas de matérias abrem a lista". Em `PainelRegistrosPendentes`, o link fica fora do `<label>`, para o clique não marcar a caixa.
- [ ] **Passo 4:** rodar `npx vitest run tests/guias-ui.test.ts tests/registro-pendente-ui.test.ts tests/registro-pendente.test.ts tests/sobriedade-ui.test.ts`. Esperado: tudo passa.
- [ ] **Passo 5:** commit `feat(situacao): link Como validar nas exigências com guia (TASK-23)`.

Aqui o guia do Enade já pode ir para o sandbox sozinho, se o dono quiser.

---

### Task 4: Conteúdo de complementares, extensão e estágio

**Arquivos:**
- Modificar: os três JSON de `data/guias/` e `src/domain/guias/indice.ts`
- Teste: `tests/guias.test.ts`

**Interfaces:**
- Consome: o formato da Tarefa 1. Não cria tipos novos.

- [ ] **Passo 1: escrever os testes que falham**, com os arquivos reais e `hoje` em 2026-12-29

```ts
it.each([[981, true], [962, true], [806, false], [844, false]])("extensão na %i: %s", (n, tem) => {
  expect(temGuia("extensao", n)).toBe(tem);
  expect(exigeExtensao(matrizes[n])).toBe(tem);
});
it.each([
  ["complementares", 981, "complementares-bsi-ct@utfpr.edu.br"],
  ["complementares", 844, "prac-coenc-ct@utfpr.edu.br"],
  ["extensao", 962, "praext-coenc-ct@utfpr.edu.br"],
  ["estagio", 806, "estagio-bsi-ct@utfpr.edu.br"],
] as const)("contato de %s na %i", (tipo, n, email) => {
  expect(guia(tipo, n).contatos.map((c) => c.email)).toEqual([email]);
});
```

Outros testes:
- extensão da 981 não tem contato com e-mail e tem ao menos uma regra `confirmar`
- estágio de EC tem dois contatos, com as observações "Nome com inicial de A a K" e "Nome com inicial de L a Z"
- estágio de SI não mostra nome de professor
- a validação em EC cita o 8º período e tem `confirmar: true`
- a conversão das complementares tem as 8 linhas da tabela do desenho, iguais nos dois cursos
- nenhum texto dos JSON repete as horas exigidas de complementares ou extensão (`90h`, `180h`, `30h`, `330h`, `420h`), fora da seção `conversao`

- [ ] **Passo 2:** rodar `npx vitest run tests/guias.test.ts`. Esperado: os testes novos falham.
- [ ] **Passo 3: escrever o conteúdo.** Reabrir cada fonte do desenho antes de escrever e atualizar `consultadaEm`. As regras da Resolução 179/2022 e da Resolução Conjunta 2/2025 vão para `geral.json`. A lista de 17 atividades e a conversão vão para o arquivo de cada curso, cada um com a própria instrução normativa. Se a fonte mudou desde 29/12/2026, vale a fonte, e a diferença é relatada ao dono.
- [ ] **Passo 4:** completar `GUIAS_POR_MATRIZ` com os tipos de cada matriz.
- [ ] **Passo 5:** rodar `npx vitest run tests/guias.test.ts tests/guias-ui.test.ts`. Esperado: tudo passa.
- [ ] **Passo 6:** commit `feat(guias): complementares, extensão e estágio de SI e Engenharia de Computação (TASK-23)`.

---

### Task 5: Documentação e conferência final

**Arquivos:**
- Modificar: `Tasks.md` (TASK-23), `Estrategia.md`, `REPOSITORIO.md`, `src/ui/telas/TelaComoUsar.tsx`

- [ ] **Passo 1:** em `Tasks.md`, registrar o que entrou, o Enade incluído, as perguntas em aberto às coordenações e as eletivas como pendência. Em `REPOSITORIO.md`, explicar `data/guias/`, como incluir um curso e a obrigação de fonte e data. Em `Estrategia.md`, registrar a nova tela. Em `TelaComoUsar.tsx`, dizer que as exigências têm guia para os cursos cobertos.
- [ ] **Passo 2:** rodar `npm test -- --run` e `npm run build` ao mesmo tempo. Esperado: zero falhas e pacote inicial dentro do teto. O teto não sobe.
- [ ] **Passo 3:** conferir no navegador os guias das quatro matrizes em 390px e 1366px, nos dois temas, e percorrer um deles só com Tab e Enter. Abrir cada link de fonte e registrar qualquer um que não responda.
- [ ] **Passo 4:** percorrer o checklist do §13 de `docs/GUIA-INTERFACE.md`.
- [ ] **Passo 5:** commit `docs(guias): registra os guias de horas e como incluir um curso (TASK-23)`.
- [ ] **Passo 6:** mostrar os textos ao dono e pedir o aval antes de push ou merge no sandbox. O aviso no sino de Novidades fica para a promoção à produção, porque reacende o alerta para todo mundo.
