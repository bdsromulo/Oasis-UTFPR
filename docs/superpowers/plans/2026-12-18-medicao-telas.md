# Medição de telas e cursos (TASK-92) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enviar ao GoatCounter um caminho por tela aberta e eventos de curso, forma de entrada e janelas, sem mudar o endereço do navegador.

**Architecture:** Um módulo puro e injetável (`src/ui/telemetria.ts`) traduz o estado da interface em caminhos e despacha as contagens por uma fila curta que espera o script do GoatCounter. O `App.tsx` só observa o estado que já existe com `useEffect` e chama o módulo. Nada de rota nova.

**Tech Stack:** React 19, TypeScript, Vitest (ambiente `node`), GoatCounter `count.js` já incluído em `index.html`.

**Spec:** `docs/superpowers/specs/2026-12-18-medicao-telas-design.md`

## Global Constraints

- Nenhum dado do histórico, nota, RA, nome ou grade sai do navegador. Só caminhos fixos e o id do curso.
- Sem rastreador novo, sem cookie, sem mudança de CSP (o host do GoatCounter já está liberado).
- O carregamento em "/" do `count.js` continua como está (sem `no_onload`).
- Código e comentários em português. Commits sem trailer de coautoria nem crédito de IA.
- Branch `task-92-medicao-telas` criada a partir de `sandbox/main`.

## Review Focus

1. GoatCounter bloqueado (bloqueador de anúncio, beta sem script): nenhum erro, fila limitada, nada quebra.
2. Script que chega tarde (PC de laboratório, mais de 20 s): envios posteriores vão direto, mesmo depois da fila desistir.
3. Re-render sem troca de tela: nenhum envio repetido.
4. Tela cheia aberta por cima de uma aba: conta a tela cheia, e ao fechar a aba de baixo conta de novo.
5. Modo Livre trocando o curso nas Configurações: novo evento de curso.

---

### Task 1: Módulo de telemetria

**Files:**
- Create: `src/ui/telemetria.ts`
- Test: `tests/telemetria.test.ts`

**Interfaces:**
- Produces:
  - `type EstadoTela = { checkinVisivel: boolean; comoUsarAberta: boolean; sobreAberta: boolean; giAberta: boolean; aba: AbaPrincipal; abaSituacao: "painel" | "catalogo" | "trilhas"; abaPlanejamento: "cursar" | "grade" }` (`AbaPrincipal` vem de `./SidebarNavegacao`)
  - `caminhoDaTela(e: EstadoTela): string`
  - `medidasDeEntrada(e: { temPerfil: boolean; checkinConcluido: boolean; cursoDoPerfil: string | null; cursoPreferido: string | undefined }): { curso: string | null; entrada: "historico" | "modo-livre" | null }`
  - `type ContadorGoat = { count(v: { path: string; event?: boolean }): void }`
  - `criarTelemetria(deps: { obterContador: () => ContadorGoat | undefined; agendar: (fn: () => void, ms: number) => void }): { tela(caminho: string): void; evento(nome: string): void }`
  - `telemetria` (instância real: `obterContador` lê `window.goatcounter` só se `typeof window !== "undefined"` e `count` for função; `agendar` usa `setTimeout`)

- [ ] **Step 1: Escrever os testes que falham**

`caminhoDaTela`, com base `{ checkinVisivel: false, comoUsarAberta: false, sobreAberta: false, giAberta: false, aba: "situacao", abaSituacao: "painel", abaPlanejamento: "cursar" }`:
- base → `"/situacao/painel"`. `abaSituacao: "catalogo"` → `"/situacao/catalogo"`. `"trilhas"` → `"/situacao/trilhas"`.
- `aba: "planejamento"` → `"/planejamento/cursar"`. Com `abaPlanejamento: "grade"` → `"/planejamento/grade"`.
- `aba: "simulador"` → `"/simulador"`. `aba: "match"` → `"/match"`.
- `checkinVisivel: true` → `"/checkin"`.
- Precedência igual à do `App.tsx`: `comoUsarAberta` vence `sobreAberta`, que vence `giAberta`, que vence `checkinVisivel`. Teste com todos `true` → `"/como-usar"`. `sobreAberta + giAberta + checkinVisivel` → `"/sobre"`. `giAberta + checkinVisivel` → `"/gestao-informacao"`.

`medidasDeEntrada`:
- sem perfil e sem check-in → `{ curso: null, entrada: null }`, mesmo com `cursoPreferido: "bsi-981"`.
- check-in sem perfil, `cursoPreferido: "eng-comp-962"` → `{ curso: "eng-comp-962", entrada: "modo-livre" }`.
- perfil com `cursoDoPerfil: "bsi-806"` e `cursoPreferido: "bsi-981"` → `{ curso: "bsi-806", entrada: "historico" }`.
- perfil com matriz desconhecida (`cursoDoPerfil: null`, `cursoPreferido: "bsi-981"`) → `{ curso: "bsi-981", entrada: "historico" }`.

`criarTelemetria`, com contador falso que guarda as chamadas e um `agendar` manual (guarda as funções, o teste as roda):
- `"envia a tela com path e sem event"`: `tela("/simulador")` → `[{ path: "/simulador" }]`.
- `"envia evento com event true"`: `evento("curso/bsi-981")` → `[{ path: "curso/bsi-981", event: true }]`.
- `"ignora a mesma tela em seguida"`: `tela("/a"); tela("/a"); tela("/b"); tela("/a")` → paths `["/a", "/b", "/a"]`.
- `"guarda na fila até o script chegar"`: contador ausente, `tela("/a"); evento("curso/x")` → nada enviado e um agendamento. Contador aparece, roda o agendado → `["/a", "curso/x"]` na ordem.
- `"fila limitada a 20"`: contador ausente, 25 eventos distintos `e0`…`e24`, contador aparece, roda → só `e5`…`e24`.
- `"desiste depois de 40 tentativas sem quebrar"`: contador nunca aparece, roda os agendamentos até acabar → 40 agendamentos no total, nenhum erro, fila vazia.
- `"script que chega depois da desistência ainda recebe envios novos"`: depois do caso acima, contador aparece, `tela("/match")` → `[{ path: "/match" }]` e nenhum agendamento novo.
- `"instância real não quebra sem window"`: `telemetria.tela("/x")` em ambiente `node` não lança.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/telemetria.test.ts`
Expected: FAIL, módulo `../src/ui/telemetria` não encontrado.

- [ ] **Step 3: Implementar `src/ui/telemetria.ts`**

Constantes `INTERVALO_MS = 500`, `MAX_TENTATIVAS = 40`, `MAX_FILA = 20`. `enviar` tenta o contador primeiro. Sem contador e sem ter desistido, enfileira (descartando o mais antigo acima de 20) e agenda uma tentativa se nenhuma estiver pendente. Na tentativa, com contador, despeja a fila em ordem. Sem contador, agenda de novo até 40 tentativas e então esvazia a fila e marca a desistência. A deduplicação vale só para `tela`. Comentário no topo explicando por que o endereço não muda e apontando para o spec.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/telemetria.test.ts`
Expected: PASS em todos.

### Task 2: Ligar no App, no modal de grade projetada e no Sobre

**Files:**
- Create: `src/ui/hooks/useContarJanela.ts`
- Modify: `src/ui/App.tsx` (efeitos perto da linha 588, ao lado dos `useCamadaHistorico`)
- Modify: `src/ui/telas/ModalGradeProjetada.tsx:64-65`
- Modify: `src/ui/telas/TelaSobre.tsx:393-398`
- Modify: `Tasks.md` (entrada da TASK-92 em "Em Revisão")
- Test: `tests/telemetria.test.ts` (contrato de fonte)

**Interfaces:**
- Consumes: `caminhoDaTela`, `medidasDeEntrada`, `telemetria` da Task 1.
- Produces: `useContarJanela(aberto: boolean, nome: string): void` (envia `janela/<nome>` quando `aberto` passa a `true`).

- [ ] **Step 1: Escrever o contrato de fonte que falha**

No mesmo arquivo de teste, no estilo de `tests/mobile-ui.test.ts`, lendo o texto dos arquivos:
- `App.tsx` contém `caminhoDaTela(` e `telemetria.tela(` e `medidasDeEntrada(`.
- `App.tsx` contém `useContarJanela(modalConfigAberto, "configuracoes")`, `useContarJanela(modalNovidadesAberto, "novidades")` e `useContarJanela(modalGradeMagica, "grade-magica")`.
- `ModalGradeProjetada.tsx` contém `useContarJanela(aberto, "grade-projetada")`.
- `TelaSobre.tsx` contém `sem identificar quem acessou` e não contém `O histórico, o perfil e as grades não fazem parte`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/telemetria.test.ts`
Expected: FAIL nos casos de contrato.

- [ ] **Step 3: Implementar**

No `App.tsx`, um `useEffect` que monta o `EstadoTela` (`checkinVisivel: !perfil && !checkinConcluido`) e chama `telemetria.tela(caminhoDaTela(...))`, com as sete partes do estado como dependências. Outro calcula `medidasDeEntrada({ temPerfil: !!perfil, checkinConcluido, cursoDoPerfil: cursoDoPerfil?.id ?? null, cursoPreferido: preferencias.curso })` e envia `curso/<id>` e `entrada/<forma>` em efeitos separados, cada um dependendo só do próprio valor e saindo quando ele é `null`. Os três `useContarJanela` acima.

Texto novo do parágrafo no Sobre, exato:

> Os registros de uso do site são contabilizados pelo GoatCounter, provedor open source de estatísticas e única integração do Oásis que envia telemetria a um serviço externo. Ele conta quais telas são abertas, o curso em uso e se a entrada foi com histórico ou no Modo Livre, sem cookies e sem identificar quem acessou. O histórico, as notas e as grades não fazem parte dessa contagem.

Entrada no `Tasks.md`, seção "Em Revisão", acima da TASK-89, no formato das vizinhas: o que mudou, os caminhos e eventos, o arquivo do módulo e a pendência de conferir o painel do GoatCounter depois da promoção à produção.

- [ ] **Step 4: Rodar a suíte inteira e o build**

Run: `npx vitest run` e depois `npm run build`
Expected: todos os testes passam (inclusive `sobriedade-ui`), build sem erro de tipo e `verificar-bundle` aprovado.

- [ ] **Step 5: Conferir no navegador**

`npm run dev`, abrir o site, no console `window.goatcounter.count = (v) => console.log("gc", v)` e navegar por Situação, Planejamento, Sobre, Configurações. Esperado um `gc` por troca de tela, nenhum repetido, e `curso/...` e `entrada/...` uma vez.

- [ ] **Step 6: Commit (só com o aval do dono)**

O `Tasks.md` tem edições do dono ainda sem commit. Só o trecho da TASK-92 entra, aplicado ao índice por patch (`git apply --cached`), nunca com `git add Tasks.md` inteiro.

```bash
git add src/ui/telemetria.ts src/ui/hooks/useContarJanela.ts src/ui/App.tsx src/ui/telas/ModalGradeProjetada.tsx src/ui/telas/TelaSobre.tsx tests/telemetria.test.ts docs/superpowers/specs/2026-12-18-medicao-telas-design.md docs/superpowers/plans/2026-12-18-medicao-telas.md
git commit -m "feat(telemetria): conta telas, curso e forma de entrada no GoatCounter (TASK-92)"
```
