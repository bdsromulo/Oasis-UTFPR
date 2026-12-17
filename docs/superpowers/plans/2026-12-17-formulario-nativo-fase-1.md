# Formulário nativo, fases 0 e 1 (ficha da matéria, reporte e Apps Script). Plano de implementação

> **Para agentes.** Sub-skill obrigatória, superpowers:subagent-driven-development (recomendada) ou superpowers:executing-plans, tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo.** Entregar a ficha da matéria em todas as telas, o reporte de matéria e o reporte geral dentro do site, o Apps Script que recebe os reportes e manda o resumo diário, e o teste descartável de login Google.

**Arquitetura.** O site monta o contexto e a cópia limpa do savefile no navegador (`src/domain/feedback/`) e envia um `POST` com corpo JSON em `text/plain` para um Apps Script publicado pelo dono. O script (`tools/apps-script/`) valida, grava numa planilha e no Drive e envia um resumo diário por e-mail. A ficha e o formulário carregam sob demanda e abrem por um contexto React único, chamado das telas.

**Tecnologia.** React 19, Vite 6, Tailwind 4, Vitest 3 (ambiente node), Google Apps Script (runtime V8), Google Identity Services só no teste de login.

**Desenho.** `docs/superpowers/specs/2026-12-17-formulario-nativo-design.md`. Quem executa lê o desenho e este plano.

**Fora deste plano.** A fase 2 (review com login, leitura das reviews na ficha, ajustes de ingestão e transição do Forms) ganha plano próprio depois do resultado do teste de login (Tarefa 11).

## Restrições globais

- Toda tela segue `docs/GUIA-INTERFACE.md` e passa no checklist do §13, incluindo tema claro e escuro, 390px e 1366px, alvo de 44px, teclado e "reduzir movimento".
- `tests/sobriedade-ui.test.ts` continua passando. Sem emoji, degradê, blur, `transition-all`, escala no hover, peso 800 ou 900 e travessão em texto visível.
- Nenhum botão novo no cabeçalho. A ficha e o formulário carregam com `import()` e ficam fora do JS inicial. `npm run build` passa no teto de bundle.
- Nenhum dado do histórico sai do navegador, a não ser a cópia limpa do savefile, quando o aluno liga a opção.
- Sem segredo no repositório. O endereço do Apps Script e o identificador de cliente do Google não são segredos.
- O site envia `Content-Type: text/plain` com corpo JSON. Nunca `application/json`.
- Limites do reporte, idênticos no site e no script. Comentário de 1 a 2000 caracteres. Até 3 anexos. Até 5 MB por anexo. Tipos `image/png`, `image/jpeg`, `image/webp`, `application/pdf`. Tempo mínimo de 3 segundos entre abrir e enviar. Teto de 30 reportes por hora. Limpeza de anexos 30 dias depois de "corrigido" ou "descartado".
- Tipos do reporte de matéria, nesta ordem e com estes rótulos. "Obrigatória, optativa ou eletiva", "Equivalência ou convalidação", "Pré-requisito", "Turma, horário ou professor", "Outra coisa".
- Tipos do reporte geral. "Algo está errado", "Sugestão", "Outra coisa".
- Código e comentários em português. Commits sem crédito de assistente.
- Rodar `npm test` e `npm run build` na pasta `oasis-utfpr-formulario-nativo` antes de cada commit de código.

## Foco de revisão

Situações que o desenho implica e que mais podem atrapalhar quem usa o site. Cada uma tem teste na tarefa dona do código.

1. **Apps Script fora do ar, rede caída ou endereço ainda vazio.** O formulário mostra o erro com "Tentar de novo" e o e-mail de contato, e o texto digitado não se perde. Com o endereço vazio, o botão flutuante continua mostrando só o e-mail (Tarefas 3 e 9).
2. **Clique duplo ou reenvio do mesmo reporte.** O site ignora o segundo clique, e o script não grava duas linhas com o mesmo `id` (Tarefas 3 e 4).
3. **Matéria que não está na matriz do aluno**, como turma de inclusão ou código equivalente. A ficha e o contexto mostram o nome da oferta e marcam que a matéria não pertence à matriz, sem quebrar (Tarefa 1).
4. **Anexo HEIC do iPhone, arquivo acima de 5 MB ou um quarto arquivo.** O site recusa antes do envio, com mensagem que diz o motivo (Tarefa 3).
5. **Aluno sem histórico (Modo Livre).** A opção da cópia do Oásis gera o savefile com `perfil` nulo e a conferência aceita (Tarefa 2).

## Passos do dono

Estes passos dependem das contas do dono. Cada tarefa bloqueada diz qual passo espera.

- **D1, antes da Tarefa 11.** Criar no Google Cloud, com a conta oasisutfpr@gmail.com, um identificador de cliente OAuth do tipo "Aplicativo da Web", com as origens `https://oasisutfpr.com.br` e `https://bdsromulo.github.io`. Passar o identificador.
- **D2, depois da Tarefa 4.** Criar a planilha "Oásis UTFPR · Reportes e reviews" na pasta "Oásis UTFPR" do Meu Drive, colar os arquivos de `tools/apps-script/`, rodar `configurar()`, publicar como app da web (executar como o dono, acesso para qualquer pessoa) e passar o endereço gerado.

---

### Tarefa 1. Contexto da matéria e da tela

**Arquivos**
- Criar `src/domain/feedback/contexto.ts`
- Testar em `tests/feedback-contexto.test.ts`

**Interfaces**
- Usa `rotuloDoConjunto(matriz, conjunto)` de `src/domain/cursos.ts`, `ofertaDoSemestre(curso, semestre)` de `src/domain/dadosCurso.ts` e `docentesDaTurma(turma)` de `src/domain/reviews/professores.ts`.
- Produz os tipos e funções abaixo.

```ts
export type TelaOrigem =
  | "catalogo" | "fluxograma" | "materias-abertas" | "grade"
  | "situacao" | "simulador" | "planejamento" | "outra";

export interface ResumoMateria {
  codigo: string;
  nome: string;            // nome cru da matriz ou da oferta
  naMatriz: boolean;
  categoria: string | null; // rotuloDoConjunto, null fora da matriz
  periodo: number | null;
  cargaHoraria: number | null; // horas.total
  prerequisitos: string[];
  equivalentes: string[];
}

export interface TurmaDaFicha { turma: string; docentes: string[]; horarios: string[] }

export interface ContextoReporte {
  origem: TelaOrigem;
  cursoId: string | null;
  matriz: number | null;
  materia: ResumoMateria | null;
  selecao: Record<string, string>;
  versao: string;
  geradoEm: string; // ISO
}

export function resumoDaMateria(curso: DadosCurso, codigo: string, semestre: string): ResumoMateria | null;
export function turmasDaMateria(curso: DadosCurso, codigo: string, semestre: string): TurmaDaFicha[];
export function montarContextoReporte(args: {
  origem: TelaOrigem; curso: DadosCurso | null; semestre: string | null;
  codigo?: string; selecao?: Record<string, string>; versao: string; agora: Date;
}): ContextoReporte;
```

`montarContextoReporte` não recebe perfil. A ausência do parâmetro é a garantia de que nada do histórico entra no contexto.

- [ ] **Passo 1. Escrever os testes que falham**

Montar o `DadosCurso` da BSI 981 com o mesmo carregamento de `tests/ofertas-sob-demanda.test.ts`.

- `resumoDaMateria` de `ICSE40` devolve `naMatriz` verdadeiro, `nome` igual ao da matriz, `periodo` 3 e `categoria` igual a `rotuloDoConjunto(matriz, conjunto)`.
- Um código que só existe na oferta do semestre devolve `naMatriz` falso, `nome` da oferta, `categoria` nula e listas vazias (Foco 3).
- Um código inexistente em matriz e oferta devolve `null`.
- `turmasDaMateria` devolve uma entrada por turma ofertada, com `docentes` igual a `docentesDaTurma(turma)` e `horarios` montados por `rotuloSlotComSede`.
- `montarContextoReporte` sem `codigo` devolve `materia` nula e copia `selecao`. Com `curso` nulo devolve `cursoId` e `matriz` nulos.

- [ ] **Passo 2. Rodar `npx vitest run tests/feedback-contexto.test.ts` e ver falhar** por módulo inexistente.
- [ ] **Passo 3. Implementar `src/domain/feedback/contexto.ts`** com as assinaturas acima.
- [ ] **Passo 4. Rodar o mesmo comando e ver passar.**
- [ ] **Passo 5. Commit** `feat(feedback): contexto da matéria e da tela para o reporte (TASK-65)`.

### Tarefa 2. Cópia limpa do savefile

**Arquivos**
- Criar `src/domain/feedback/savefileLimpo.ts`
- Testar em `tests/feedback-savefile-limpo.test.ts`

**Interfaces**
- Usa `SavefileOasis` de `src/domain/savefile.ts`, `MEDIA_MINIMA_LIBERACAO`, `FREQUENCIA_MINIMA` e `liberadoPorDesempenho` de `src/domain/motor/prerequisitos.ts`.
- Produz

```ts
export const NOME_SUBSTITUTO = "Aluno do reporte";
export function limparSavefile(s: SavefileOasis): SavefileOasis;
/** Motivos para recusar a cópia. Lista vazia libera o envio. */
export function conferirLimpeza(original: { nome: string; matricula: string | null } | null, limpo: SavefileOasis): string[];
```

Regras de `limparSavefile`, copiadas do desenho §6.5.

- `perfil.nome` vira `NOME_SUBSTITUTO`. `perfil.matricula`, `coefAbsoluto` e `coefNormalizado` viram `null`.
- Em cada cursada com `situacao === "reprovado"`, `media` vira `MEDIA_MINIMA_LIBERACAO` se a original for pelo menos esse valor, `0` se for menor e `null` se for `null`. `frequencia` segue a mesma regra com `FREQUENCIA_MINIMA`. Nas outras cursadas, `media` e `frequencia` viram `null`.
- Em `avisos`, todo número decimal (`/\d+[.,]\d+/g`) e todo percentual (`/\d+\s*%/g`) viram `#`.
- `perfil` nulo continua nulo. O resto do savefile não muda.

`conferirLimpeza` devolve um motivo para cada achado. Procura no `JSON.stringify(limpo)` o nome original com pelo menos 2 caracteres e o RA original. Confere também que todo `media` das cursadas é `null`, `0` ou `MEDIA_MINIMA_LIBERACAO` e todo `frequencia` é `null`, `0` ou `FREQUENCIA_MINIMA`.

- [ ] **Passo 1. Escrever os testes que falham**, com um `PerfilAluno` montado no teste (nome fictício, RA `1234567`, CR 7,5, uma aprovada com média 8,2, uma reprovada com média 4,6 e frequência 90, outra reprovada com média 3,1, outra reprovada com média 6,0 e frequência 60, e um aviso `"linha estranha: ICSE40 8,2 90%"`).
  - O JSON limpo não contém `Estudante`, `1234567`, `8,2`, `8.2`, `4.6` nem `90%`.
  - Para todo código das cursadas, `liberadoPorDesempenho` dá o mesmo resultado no perfil original e no limpo.
  - `conferirLimpeza(original, limpo)` devolve lista vazia.
  - `conferirLimpeza` devolve um motivo quando o nome é recolocado à mão num aviso do limpo.
  - Savefile com `perfil` nulo passa por `limparSavefile` e `conferirLimpeza` devolve lista vazia (Foco 5).
- [ ] **Passo 2. Rodar `npx vitest run tests/feedback-savefile-limpo.test.ts` e ver falhar.**
- [ ] **Passo 3. Implementar `src/domain/feedback/savefileLimpo.ts`.**
- [ ] **Passo 4. Rodar e ver passar.**
- [ ] **Passo 5. Commit** `feat(feedback): cópia do savefile sem nome, RA, CR e notas (TASK-65)`.

### Tarefa 3. Validação e envio do reporte no site

**Arquivos**
- Criar `src/domain/feedback/envio.ts`
- Testar em `tests/feedback-envio.test.ts`

**Interfaces**
- Usa `ContextoReporte` (Tarefa 1).
- Produz

```ts
export const URL_RECEPTOR = ""; // preenchido depois do passo D2
export const LIMITES = { comentario: 2000, anexos: 3, bytesPorAnexo: 5 * 1024 * 1024,
  tipos: ["image/png", "image/jpeg", "image/webp", "application/pdf"], tempoMinimoMs: 3000 } as const;
export const CATEGORIAS_MATERIA: { id: string; rotulo: string }[]; // ids: classificacao, equivalencia, prerequisito, turma, outra
export const CATEGORIAS_GERAL: { id: string; rotulo: string }[];   // ids: erro, sugestao, outra
export interface AnexoCodificado { nome: string; tipo: string; bytes: number; base64: string }
export interface EnvioReporte {
  tipo: "reporte"; id: string; ambiente: "sandbox" | "producao";
  contexto: ContextoReporte; categoria: string; comentario: string;
  email: string | null; anexos: AnexoCodificado[]; savefile: string | null;
  isca: string; abertoEm: number; enviadoEm: number;
}
export type RespostaReceptor =
  | { ok: true; id: string; duplicado?: boolean }
  | { ok: false; motivo: "rede" | "teto" | "invalido" | "servidor"; detalhe?: string };
export function receptorConfigurado(url?: string): boolean;
export function validarReporte(e: EnvioReporte): string[]; // mensagens para o aluno, vazia se ok
export function enviarReporte(e: EnvioReporte, url?: string, fetchImpl?: typeof fetch): Promise<RespostaReceptor>;
```

O `id` é `crypto.randomUUID()` gerado quando o formulário abre, e é o mesmo em toda nova tentativa. `ambiente` sai de `__OASIS_BETA__`.

- [ ] **Passo 1. Escrever os testes que falham**
  - `validarReporte` recusa comentário vazio e com 2001 caracteres, categoria fora da lista da origem, e-mail sem `@`, quatro anexos, anexo `image/heic` e anexo com `5 * 1024 * 1024 + 1` bytes. Cada mensagem cita o motivo, como "HEIC" ou "5 MB" (Foco 4).
  - `validarReporte` aceita e-mail nulo e zero anexos.
  - `enviarReporte` chama o `fetch` falso com `method: "POST"` e cabeçalho `Content-Type: text/plain;charset=utf-8`, e devolve o JSON da resposta.
  - `fetch` que rejeita devolve `{ ok: false, motivo: "rede" }`. Resposta que não é JSON devolve `motivo: "servidor"` (Foco 1).
  - `receptorConfigurado("")` é falso (Foco 1).
- [ ] **Passo 2. Rodar `npx vitest run tests/feedback-envio.test.ts` e ver falhar.**
- [ ] **Passo 3. Implementar `src/domain/feedback/envio.ts`.**
- [ ] **Passo 4. Rodar e ver passar.**
- [ ] **Passo 5. Commit** `feat(feedback): validação e envio do reporte (TASK-65)`.

### Tarefa 4. Apps Script do reporte

**Arquivos**
- Criar `tools/apps-script/nucleo.js` (funções puras, testáveis)
- Criar `tools/apps-script/receptor.js` (`doPost`, `configurar`, gatilhos, planilha, Drive, e-mail)
- Criar `tools/apps-script/README.md` (passo D2 com capturas, e o aviso de abrir a cópia do Oásis em janela anônima)
- Testar em `tests/apps-script-nucleo.test.ts`

**Interfaces**
- Usa o formato `EnvioReporte` e os valores de `LIMITES`, `CATEGORIAS_MATERIA` e `CATEGORIAS_GERAL` (Tarefa 3), repetidos em `nucleo.js` porque o Apps Script não importa módulos.
- `nucleo.js` termina com `if (typeof module !== "undefined") module.exports = { ... }`, que é ignorado no Apps Script. O teste carrega o arquivo com `createRequire(import.meta.url)`.
- Produz em `nucleo.js`

```js
LIMITES_REPORTE, CATEGORIAS_MATERIA, CATEGORIAS_GERAL, TETO_REPORTES_HORA /* 30 */, PRAZO_LIMPEZA_DIAS /* 30 */
COLUNAS_REPORTES // id, recebidoEm, ambiente, origem, cursoId, matriz, codigo, materia, comoOasisMostrava, selecao, categoria, comentario, email, anexos, savefile, versao, situacao, situacaoEm
validarEnvioReporte(corpo, agoraMs)  // -> { ok: true } | { ok: false, motivo: "invalido", detalhe }
linhaDoReporte(corpo, linksAnexos, linkSavefile, agora) // -> array na ordem de COLUNAS_REPORTES, situacao "novo"
formatarResumo(reportes, data) // -> { assunto, corpo }
deveLimpar(situacao, situacaoEm, agora) // -> boolean
jaRecebido(idsGravados, id) // -> boolean
```

Regras do `receptor.js`, que não tem teste automático e é conferido no passo D2.

- `doPost(e)` lê `e.postData.contents`. Para `tipo: "reporte"` valida com `validarEnvioReporte`, recusa campo isca preenchido e envio com menos de 3 segundos como `invalido`, confere o teto horário no `CacheService` e devolve `teto` acima de 30, usa `jaRecebido` para ignorar `id` já gravado, devolvendo `{ ok: true, duplicado: true }` (Foco 2), grava anexos e cópia na pasta do Drive e acrescenta a linha sob `LockService`. Responde com `ContentService` em JSON.
- `tipo: "medicao"` só responde quando a propriedade `MEDICAO_ATIVA` vale `sim`. Devolve o tamanho recebido e não grava nada.
- `configurar()` cria a aba `Reportes` com `COLUNAS_REPORTES`, a pasta "Oásis UTFPR · Anexos de reportes" na mesma pasta da planilha, as propriedades `PASTA_ID` e `EMAIL_DESTINO` (oasisutfpr@gmail.com) e dois gatilhos diários, `enviarResumoDiario` às 7h e `limparAnexosAntigos` às 3h. Rodar de novo não duplica nada.
- `enviarResumoDiario()` junta as linhas desde a propriedade `ULTIMO_RESUMO`, não envia nada se não houver linha nova, envia com `MailApp` e atualiza `ULTIMO_RESUMO`.
- `limparAnexosAntigos()` move para a lixeira os arquivos das linhas em que `deveLimpar` é verdadeiro e apaga os links dessas linhas.

- [ ] **Passo 1. Escrever os testes que falham**
  - `validarEnvioReporte` recusa os mesmos casos da Tarefa 3 e aceita um envio válido.
  - Um teste compara `LIMITES_REPORTE`, `CATEGORIAS_MATERIA` e `CATEGORIAS_GERAL` de `nucleo.js` com os de `src/domain/feedback/envio.ts` e falha se divergirem.
  - `linhaDoReporte` devolve um item por coluna de `COLUNAS_REPORTES`, com `situacao` igual a `"novo"`.
  - `formatarResumo` com dois reportes de 16/12/2026 devolve o assunto `[Oásis] Resumo de 16/12/2026 · 2 reportes` e, com um, `[Oásis] Resumo de 16/12/2026 · 1 reporte`. O corpo tem um bloco `REPORTE 1` com os rótulos `Ambiente`, `Tipo`, `Matéria`, `Curso`, `Tela`, `O Oásis mostrava`, `Comentário`, `E-mail para resposta`, `Anexos`, `Cópia do Oásis`, `Recebido em`, `Versão`, nesta ordem, um por linha. Campo vazio aparece como `(vazio)`.
  - `jaRecebido` é verdadeiro quando o `id` já está entre os gravados e falso quando não está (Foco 2).
  - `deveLimpar` é falso para "novo", falso para "corrigido" há 29 dias e verdadeiro para "descartado" há 31 dias.
- [ ] **Passo 2. Rodar `npx vitest run tests/apps-script-nucleo.test.ts` e ver falhar.**
- [ ] **Passo 3. Implementar `nucleo.js`, depois `receptor.js` e o `README.md`.**
- [ ] **Passo 4. Rodar e ver passar.**
- [ ] **Passo 5. Commit** `feat(feedback): Apps Script que recebe os reportes e manda o resumo diário (TASK-65)`.
- [ ] **Passo 6. Pedir ao dono o passo D2** e registrar o endereço recebido em `URL_RECEPTOR` num commit `chore(feedback): endereço do receptor (TASK-65)`.

### Tarefa 5. Versão do site e política de segurança

**Arquivos**
- Alterar `vite.config.ts` (função `csp()` e `define`)
- Alterar o arquivo que declara `__OASIS_BETA__` para declarar `__OASIS_VERSAO__`
- Testar em `tests/feedback-build.test.ts`, por leitura do código-fonte

**Interfaces**
- Produz a constante global `__OASIS_VERSAO__: string`, com o hash curto de `git rev-parse --short HEAD` no build e `"dev"` quando o git não responder.

- [ ] **Passo 1. Escrever o teste que falha.** `vite.config.ts` contém `__OASIS_VERSAO__`, `https://script.google.com` e `https://script.googleusercontent.com` dentro do `connect-src`, e `https://accounts.google.com` em `script-src`, `frame-src`, `connect-src` e `style-src` (para a Tarefa 11).
- [ ] **Passo 2. Rodar e ver falhar.**
- [ ] **Passo 3. Alterar `vite.config.ts`.** Os hosts do Google entram nas duas variantes, beta e produção.
- [ ] **Passo 4. Rodar `npm test` e `npm run build` e conferir no `dist/index.html` a política com os hosts novos.**
- [ ] **Passo 5. Commit** `chore(feedback): versão do site no build e Google liberado na CSP (TASK-65)`.

### Tarefa 6. Formulário de reporte

**Arquivos**
- Criar `src/ui/feedback/FormularioReporte.tsx`
- Criar `src/ui/feedback/arquivos.ts` (ler arquivo como base64 e reduzir imagem)
- Testar em `tests/feedback-ui.test.ts`, por leitura do código-fonte, no molde de `tests/mobile-ui.test.ts`

**Interfaces**
- Usa `ContextoReporte` (Tarefa 1), `limparSavefile` e `conferirLimpeza` (Tarefa 2), `validarReporte`, `enviarReporte`, `LIMITES`, `CATEGORIAS_*`, `receptorConfigurado` (Tarefa 3) e `EMAIL_CONTATO` de `src/ui/telas/Contato.tsx`.
- Produz

```ts
export default function FormularioReporte(props: {
  contexto: ContextoReporte;
  /** Gera o savefile atual. Nulo esconde a opção da cópia do Oásis. */
  gerarSavefile: (() => SavefileOasis) | null;
  identidade: { nome: string; matricula: string | null } | null;
  onVoltar?: () => void;
  onFechar: () => void;
}): JSX.Element;
// arquivos.ts
export function reduzirImagem(arquivo: File, ladoMaximo?: number /* 1920 */): Promise<Blob>; // só imagens acima de 1 MB, saída JPEG 0,85
export function codificarArquivo(arquivo: Blob, nome: string): Promise<AnexoCodificado>;
```

Comportamento, conforme o desenho §6.

- Cabeçalho com o contexto travado. "Como o Oásis mostra hoje" abre sob demanda com classificação, período, carga, pré-requisitos e equivalências.
- Tipo do problema em lista de escolha única (categorias de matéria ou gerais, conforme `contexto.materia`). Comentário com contador. Botão "Anexar print ou PDF" com `accept` igual à lista de `LIMITES.tipos` e aviso para apagar nome e RA. Caixa "Incluir uma cópia do meu Oásis para reproduzir o erro (sem nome, RA e notas)", desligada, que só aparece com `gerarSavefile`. Campo "E-mail para resposta (opcional)" com o aviso de que nunca é publicado. Campo isca fora da tela, com `aria-hidden`, `tabIndex={-1}` e `autoComplete="off"`.
- "Enviar" é a única ação amarela, idempotente com `useRef`. Durante o envio mostra `CarregadorPontos` com rótulo. Sucesso mostra "Recebido. Obrigado por avisar." e o botão "Fechar". Erro mostra o motivo, "Tentar de novo" e o e-mail de contato, sem apagar o que foi digitado (Foco 1). `teto` explica que o envio está fechado por agora e mostra o e-mail.
- Se `conferirLimpeza` devolver motivo, a cópia não vai e o aluno lê o motivo antes de enviar.
- No celular, o rodapé com "Enviar" fica preso no fim e respeita `env(safe-area-inset-bottom)`.

- [ ] **Passo 1. Escrever o teste que falha.** O código de `FormularioReporte.tsx` contém `min-h-11`, `env(safe-area-inset-bottom)`, `aria-hidden`, `useRef` e `CarregadorPontos`, e usa `LIMITES.tipos` no `accept`.
- [ ] **Passo 2. Rodar e ver falhar.**
- [ ] **Passo 3. Implementar o formulário e `arquivos.ts`.**
- [ ] **Passo 4. Rodar `npm test` e `npm run build`.** Conferir no `npm run dev` os dois temas, 390px e 1366px, teclado e um envio com `fetch` para um endereço inválido, que precisa mostrar o erro com "Tentar de novo".
- [ ] **Passo 5. Commit** `feat(feedback): formulário de reporte (TASK-65)`.

### Tarefa 7. Ficha da matéria e o contexto que a abre

**Arquivos**
- Criar `src/ui/feedback/FichaMateria.tsx`
- Criar `src/ui/feedback/abrirFicha.tsx`
- Alterar `src/ui/App.tsx` (provedor, estado da ficha e carregamento sob demanda)
- Testar em `tests/feedback-ui.test.ts`

**Interfaces**
- Usa `resumoDaMateria`, `turmasDaMateria`, `montarContextoReporte` (Tarefa 1), `FormularioReporte` (Tarefa 6), `useCamadaHistorico` e `nomeLegivel`.
- Produz

```ts
// abrirFicha.tsx
export function ProvedorFicha(props: { abrir: (codigo: string, origem: TelaOrigem) => void; children: ReactNode }): JSX.Element;
export function useAbrirFicha(): (codigo: string, origem: TelaOrigem) => void;
// FichaMateria.tsx
export default function FichaMateria(props: {
  codigo: string; origem: TelaOrigem; curso: DadosCurso; semestre: string;
  gerarSavefile: (() => SavefileOasis) | null;
  identidade: { nome: string; matricula: string | null } | null;
  onFechar: () => void;
}): JSX.Element;
```

Comportamento, conforme o desenho §5.

- Computador, gaveta à direita. Celular (abaixo de `lg`), folha que sobe do rodapé, cobre a barra de abas e tem os botões presos no fim.
- Mostra código em mono, nome por `nomeLegivel`, curso e matriz, classificação, período, carga, pré-requisitos, equivalências e as turmas do semestre ativo com docentes e horários. Sem oferta, uma linha dizendo que a matéria não tem turma neste semestre. Fora da matriz, a linha "Esta matéria não faz parte da sua matriz" no lugar da classificação (Foco 3).
- Botão "Reportar um problema" troca o conteúdo pelo formulário, com "Voltar". O voltar do Android volta do formulário para a ficha e depois fecha (duas camadas de `useCamadaHistorico`).
- O bloco de reviews fica de fora nesta fase.

- [ ] **Passo 1. Escrever o teste que falha.** `App.tsx` contém `ProvedorFicha` e `import("./feedback/FichaMateria")`. `FichaMateria.tsx` contém `useCamadaHistorico`, `min-h-11` e `env(safe-area-inset-bottom)`.
- [ ] **Passo 2. Rodar e ver falhar.**
- [ ] **Passo 3. Implementar.**
- [ ] **Passo 4. Rodar `npm test` e `npm run build`** e conferir o teto de bundle.
- [ ] **Passo 5. Commit** `feat(feedback): ficha da matéria (TASK-65)`.

### Tarefa 8. Ligar a ficha às telas

**Arquivos**
- Alterar `src/ui/telas/Catalogo.tsx`, `src/ui/telas/Situacao.tsx`, `src/ui/telas/TelaSimuladorFormatura.tsx`, `src/ui/telas/TelaFluxograma.tsx`, `src/ui/telas/PossoCursar.tsx`, `src/ui/telas/LayoutGNH.tsx`, `src/ui/telas/Grade.tsx` e `src/ui/App.tsx` (comando de disciplina do Ctrl+K)
- Testar em `tests/feedback-ui.test.ts`

**Interfaces**
- Usa `useAbrirFicha()` (Tarefa 7).

A regra é a do desenho §5.1.

- Catálogo, Situação e Simulador. O código ou o nome da matéria vira `<button type="button">` que chama `abrirFicha(codigo, origem)`, sem ícone novo na linha.
- Fluxograma. Com um bloco selecionado, "Ver ficha" aparece ao lado de "Limpar cadeia", no mesmo estilo e alvo.
- Matérias abertas (`PossoCursar.tsx` e `LayoutGNH.tsx`). "Ver ficha" entra dentro do cartão expandido, nunca dentro do elemento que expande.
- Grade. "Ver ficha" entra dentro do que o toque na célula já abre.
- Ctrl+K. O comando de disciplina passa a chamar `abrirFicha(d.codigo, "outra")` no lugar de `abrirCatalogo`.

- [ ] **Passo 1. Escrever o teste que falha.** Cada um dos sete arquivos de tela contém `useAbrirFicha(`. `TelaFluxograma.tsx` e `PossoCursar.tsx` contêm `Ver ficha`. O comando de disciplina em `App.tsx` não chama mais `abrirCatalogo(d.codigo)`.
- [ ] **Passo 2. Rodar e ver falhar.**
- [ ] **Passo 3. Alterar as telas, uma de cada vez, conferindo no `npm run dev` que o gesto antigo de cada uma continua igual.**
- [ ] **Passo 4. Rodar `npm test` e `npm run build`.**
- [ ] **Passo 5. Commit** `feat(feedback): ficha da matéria aberta de todas as telas (TASK-65)`.

### Tarefa 9. Reporte geral no botão flutuante

**Arquivos**
- Alterar `src/ui/telas/Contato.tsx` (`PilulaFaleConosco`)
- Alterar `src/ui/App.tsx` (passa o contexto da tela para a pílula)
- Testar em `tests/feedback-ui.test.ts` e manter `tests/mobile-ui.test.ts` passando

**Interfaces**
- Usa `montarContextoReporte` (Tarefa 1), `FormularioReporte` (Tarefa 6) e `receptorConfigurado` (Tarefa 3).
- `PilulaFaleConosco` ganha `contextoDaTela: () => ContextoReporte`, `gerarSavefile` e `identidade`.

Comportamento.

- Com o receptor configurado, o rótulo vira "Reportar ou sugerir" e o toque abre o formulário em folha no celular e em painel no computador. O e-mail e o botão de copiar ficam no fim do formulário.
- Sem o receptor configurado, a pílula continua exatamente como hoje (Foco 1).
- A `selecao` do contexto leva a aba ativa e o semestre ativo. Nada do perfil.
- `BotaoFaleConosco` de Sobre e Como usar não muda.

- [ ] **Passo 1. Escrever o teste que falha.** `Contato.tsx` contém `Reportar ou sugerir` e `receptorConfigurado(`.
- [ ] **Passo 2. Rodar e ver falhar.**
- [ ] **Passo 3. Implementar.**
- [ ] **Passo 4. Rodar `npm test` e `npm run build`.**
- [ ] **Passo 5. Commit** `feat(feedback): reporte geral pelo botão flutuante (TASK-65)`.

### Tarefa 10. Documentos e textos

**Arquivos**
- Alterar `docs/GUIA-INTERFACE.md` §12, `Estrategia.md` §5 e §6, `Tasks.md` (TASK-65 e TASK-25), `src/ui/telas/TelaComoUsar.tsx`, `src/ui/telas/TelaSobre.tsx` e `src/ui/novidades.ts`
- Testar com `tests/novidades.test.ts`, `tests/textos-ui.test.ts` e `tests/textos-do-lancamento.test.ts`

Conteúdo, conforme o desenho §12.

- Guia §12. Nenhum dado de aluno sai do navegador, com duas exceções pedidas pelo aluno, a cópia limpa do Oásis no reporte e, na fase 2, a review.
- Estratégia. Registro datado de 17/12/2026 com o Apps Script como receptor, o reporte sem login, o login Google só na review e a RNF02 mantida no site.
- Tasks.md. TASK-65 com o escopo do reporte, as fases e os links do desenho e deste plano. TASK-25 deixa de citar o `recebe-review.gs` inexistente e aponta para `tools/apps-script/`.
- Como usar e Sobre. Um bloco curto sobre a ficha da matéria e o reporte.
- Novidades. Uma entrada "Ficha da matéria e reporte de erro".

- [ ] **Passo 1. Alterar os textos sem ponto e vírgula, travessão e frase de efeito.**
- [ ] **Passo 2. Rodar `npm test`.**
- [ ] **Passo 3. Commit** `docs(feedback): guia, estratégia, tarefas e textos do reporte (TASK-65)`.

### Tarefa 11. Teste de login Google (fase 0, descartável)

Espera o passo D1.

**Arquivos**
- Criar `src/ui/feedback/TesteLogin.tsx`
- Criar `src/domain/feedback/login.ts`
- Alterar `src/ui/App.tsx` (carrega o teste sob demanda só quando `__OASIS_BETA__` e a URL tiver `?teste-login`)
- Testar em `tests/feedback-ui.test.ts`

**Interfaces**
- Produz `export const ID_CLIENTE_GOOGLE: string` e `export function lerCargaDoToken(token: string): { email?: string; hd?: string; email_verified?: boolean; name?: string; aud?: string }` em `login.ts`. A função só decodifica a parte do meio do token, sem verificar a assinatura. A verificação é do script, na fase 2.

Comportamento.

- Carrega `https://accounts.google.com/gsi/client`, mostra o botão do Google e, depois do login, exibe na tela o e-mail, o `hd`, o `email_verified` e o `aud` recebidos. Não envia nada a lugar nenhum.
- O teste também envia ao receptor um `tipo: "medicao"` de 1, 5, 10 e 20 MB e mostra o tamanho que voltou, para fechar o limite por envio. Isso exige `MEDICAO_ATIVA` igual a `sim` no script durante o teste.

- [ ] **Passo 1. Escrever os testes que falham.** `lerCargaDoToken` de um token montado no teste devolve `hd` e `email`. `App.tsx` só importa `TesteLogin` dentro de um bloco com `__OASIS_BETA__`.
- [ ] **Passo 2. Rodar e ver falhar.**
- [ ] **Passo 3. Implementar.**
- [ ] **Passo 4. Rodar `npm test` e `npm run build`.**
- [ ] **Passo 5. Commit** `feat(feedback): teste descartável de login Google no beta (TASK-65)`.
- [ ] **Passo 6. Publicar no sandbox, pedir ao dono para entrar com a conta da UTFPR em `?teste-login` e registrar no `Tasks.md` o resultado do login e o tamanho máximo medido.** Se o limite medido for menor que `3 × 5 MB` mais a cópia, ajustar `LIMITES` no site e em `nucleo.js` com os testes das Tarefas 3 e 4.

### Tarefa 12. Conferência final e integração no sandbox

- [ ] **Passo 1. Rodar `npm test` e `npm run build`** na pasta da branch e conferir o teto de bundle.
- [ ] **Passo 2. Percorrer o checklist do guia §13** na ficha, no formulário e na pílula, em 390px e 1366px, nos dois temas, só com teclado e com "reduzir movimento".
- [ ] **Passo 3. Fazer um reporte de verdade no `npm run dev` apontando para o receptor**, com anexo e cópia do Oásis, e conferir a linha na planilha, os arquivos no Drive e, no dia seguinte, o resumo no e-mail.
- [ ] **Passo 4. Pedir ao dono autorização para integrar a branch na `main` do sandbox.** Integrar só com o sim dele.
