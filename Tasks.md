# Tasks.md — Backlog Vivo e Rastreador de Tarefas do Oásis UTFPR

Este arquivo é o **rastreador operacional vivo** do projeto. Ele é atualizado a cada avanço significativo ou nova funcionalidade planejada, servindo como ponto de sincronização entre o mantenedor, assistentes de IA e futuros colaboradores.

## Esquema de Status

Toda tarefa — seja **Feature** ou **Bug** — carrega exatamente um destes status:

- **Pendente** — ainda não iniciada.
- **Em Andamento** — sendo trabalhada em uma branch; não concluída nem validada; não foi pra `main`.
- **Em Revisão** — concluída e validada, mas ainda não testada apropriadamente (em branch ou já na própria `main`).
- **Concluída** — concluída, validada, testada e publicada na `main`.

> **Nota de consistência (2026-07-30):** o arquivo tinha duas tarefas diferentes numeradas `TASK-17` ("Simulador de Formatura" e "Implementar Engenharia de Computação — Matriz 962"). A segunda foi renumerada para **TASK-24** para eliminar a colisão de ID; nenhum conteúdo foi alterado, só o número.

> **Nota de consistência (2026-08-14):** a "Visão de Matérias Eletivas (Pool de Inclusão)", na seção 3, tinha sido numerada `TASK-31`, número já ocupado por "Entrada portátil, próximos cursos e identidade pública do site". Foi renumerada para **TASK-52**; nenhum conteúdo foi alterado, só o número. As TASK-45 a TASK-50 vivem hoje só no `Tasks.md` do sandbox e entram neste arquivo pelo merge — ver seção 4.

---

## 1. Features

### Concluída

#### Núcleo de Dados e Pipeline (Python & Domínio)
- **Auditoria e Validação Rigorosa de Dados:** Criação dos scripts `tools/validate_matriz.py` e `tools/validate_turmas.py` aplicando invariantes `M1-M7` e `R1-R7` para reprovar silenciosamente qualquer erro ou linha espúria (`0 erros`).
- **Ingestão de Histórico via PDF (`historico/parser.ts`):** Extração 100% no navegador (via `pdfjs-dist`) de código, nome, créditos, semestre, nota/frequência e status (`Aprovado`, `Equivalência`, `Aproveitamento`, `Matriculado`, `Dependência`).
- **Motor de Progresso e Situação (`motor/situacao.ts`):** Cálculo de 1º estrato (obrigatórias e faltantes), 2º estrato, Ciclo de Humanidades, Eletivas, Extensão Universitária e Coeficiente de Rendimento Absoluto e Normalizado.
- **Motor de Elegibilidade ("Posso Cursar"):** Verificação de pré-requisitos cumpridos em tempo real para liberação de matrícula nas turmas ofertadas em `2026-1`.
- **Motor de Grade e Choques (`motor/grade.ts`):** Detecção de colisões no mesmo slot (`M1..N5`) e detecção de conflitos de deslocamento físico no mesmo turno entre sedes distintas (`Centro`, `Ecoville`, `Neoville`).
- **Exportador de Relatório para Matrícula:** Botão de cópia no formato de códigos limpos para digitação rápida no Portal do Aluno.
- **Motor de Gamificação e Simulação de Impacto da Grade (`motor/progressoGrade.ts`):** Para cada disciplina adicionada à grade em construção, calcula em tempo real o *impulso* que ela dá a cada categoria curricular (Obrigatórias/1º Estrato, 2º Estrato, Ciclo de Humanidades, Trilhas do 3º Estrato, Eletivas, Extensão e Estágio), cruzando `cumpridoBase` (histórico) com o `previewCarga` da grade para exibir o `cumpridoSimulado` — transformando a montagem da grade em avanço visível de integralização.
- **TASK-16 — Integração da Oferta e Progressão de Engenharia de Computação (844):**
  - Turmas externas são ligadas à matriz por código, equivalência ou nome; a origem da oferta não determina se a disciplina conta no curso.
  - As Optativas Isoladas (conjunto 973) somam para as 270h do bloco optativo, mas não validam uma das duas trilhas obrigatórias.
  - Situação, Catálogo, Grade Mágica, impacto da grade e Simulador de Formatura foram parametrizados para duas trilhas, sem estratos e sem extensão curricular.
  - O curso ativo passa a acompanhar a matriz detectada no histórico; o Catálogo deriva os períodos da matriz 844 até o 10º e abre as pendências ao clicar em "Exibir Lista".
  - Auditoria local contra um histórico real da 844 confirmou os totais oficiais e corrigiu dois desvios: faltantes do 10º período agora são lidas; horas optativas aprovadas são preservadas separadamente das horas já validadas pela regra das duas trilhas.
  - Regressões cobertas por `tests/regressao-engcomp.test.ts`, sem uso de histórico pessoal.
- **TASK-17 — Simulador de Formatura com oferta-espelho e via de duas mãos com o Planejamento:**
  - Cada semestre projetado passa a herdar a oferta real conhecida de **mesma paridade** (2026.2 usa a própria 2026.2; 2027.1 usa 2026.1; 2027.2 volta à 2026.2; 2028.1 à 2026.1) via `ofertaReferenciaDoSemestre`.
  - O motor reserva turma de verdade para cada disciplina que ocupa vaga e só a agenda se houver turma sem choque com as que já entraram no mesmo semestre; sem turma livre, a disciplina fica para o semestre seguinte. Antes a grade projetada chegava ao Planejamento acusando conflito entre matérias que o próprio simulador havia juntado.
  - A importação simulador → Planejamento repete a turma que o motor reservou, em vez de reescolher.
  - Caminho de volta (Planejamento → simulador): `gradeFixadaDaSelecao` + `OpcoesSimulacao.gradeFixada` fazem o semestre montado no Planejamento entrar na projeção como fato consumado, turma por turma, com os demais semestres calculados a partir dele. A tela mostra o crachá `DO PLANEJAMENTO` e permite descartar.
  - Uma turma ofertada não pode ser reservada duas vezes no mesmo semestre: em Eng. Comp. a lista larga de equivalentes levava `MA70G` e `MA70H` à mesma `MAT7ED/S01`, e `haveriaConflito` lê o par idêntico como "já está na grade" — a grade nascia batendo consigo mesma. A importação também deixou de forçar uma turma em choque quando não sobra turma livre (antes pegava a primeira de qualquer jeito).
  - Trilhas: o motor deixou de despejar o saldo do bloco optativo numa trilha já validada (chegava a 225h numa trilha de piso 90h) e depois pagar de novo as validações pendentes. A reserva considera o **custo real** de validar cada trilha-alvo restante, arredondado pelo tamanho das optativas disponíveis (validar 90h com optativas de 60h custa 120h). Excesso sobre o piso do bloco caiu de +120h/+105h/+165h para +15h (BSI) e +30h a +45h (844 e 962), sem perder nenhuma trilha validada.
  - Verificado nos três cursos servidos (981, 844, 962), ritmos 3 a 8: zero conflito interno, zero turma repetida, piso de trilhas sempre atendido quando a projeção fecha.
  - Regressões em `tests/simulador-formatura.test.ts` (grade sem choque interno em vários ritmos, com e sem histórico; espelho por paridade; round-trip da grade fixada; suíte parametrizada pelos quatro cursos).
  - **Complemento (TASK-19):** corrigir os períodos das trilhas da 962 mudou a ordem do guloso e reabriu o pagamento duplo — a trilha `1082`, de piso 90h, chegava a 180h e o bloco de 270h fechava em 345h. A reserva por `custoParaValidar` estima pela MENOR disciplina pendente da outra trilha, de propósito, para não bloquear escolha legítima; quando a disciplina que de fato abre é maior, a reserva fica curta e o excedente escorre para a trilha já validada. Regra nova: **trilha validada não recebe mais nada enquanto alguma trilha-alvo continuar aberta.** Excesso máximo caiu de 75h para 30h em BSI/844/962 e é 60h na 968, onde o piso de uma trilha é 270h montada em pedaços de 45h e 60h. O teste passou a cobrar a invariante forte **por trilha** (nenhuma passa do próprio piso por mais de uma disciplina dela), que é o que de fato distingue granularidade de pagamento duplo.
  - **Pendência de dados separada:** a matriz 844 declara equivalências que apontam para disciplinas de outra área (`CSF30` → `QBI7QE` "Química Geral Experimental"; `MA70H` → `MAT7ED` "Equações Diferenciais"). Afeta também Posso Cursar / Planejamento. Exige auditoria do PDF cru antes de qualquer correção.
- **TASK-19 — Implementar Engenharia Eletrônica (matriz 968):**
  - **Turmas 2026-2 importadas e validadas** (`data/eng-eletronica/turmas/2026-2.json`): 145 disciplinas, 330 turmas, 966 horários, **0 erros** em `validate_turmas.py`. O `parse_turmas_pdf.py` passou a rotular o curso pelo cabeçalho da fonte também para `ENG ELETRÔNICA`.
  - **Estrutura da 968 conferida contra histórico real**: obrigatórias 1710h, optativas 2385h, extensão 465h, eletivas 0h — a matriz extraída bate exatamente com o Quadro Resumo do histórico. A 968 concentra o curso em "Opções" (escolha dentro de cada grupo), por isso o bloco optativo é maior que o obrigatório; não é erro de leitura.
  - **Aninhamento dos conjuntos vira dado, e não intervalo no código.** A legenda da matriz declara `Período inicial/final` só nos conjuntos de topo; quem vem sem período é subárea do topo anterior. O `parse_matriz.py` passou a gravar `pai` em cada conjunto e a herdar o período do pai de verdade — antes as trilhas da 962 herdavam o período do Ciclo de Humanidades (02/10 em vez de 08/10) e as subáreas de humanidades da 968 saíam com 09/10.
  - **3º e 4º níveis (Sistemas IoT).** A legenda da matriz **não declara** `1227..1233`: só o Histórico Escolar os nomeia, nas tabelas "Detalhamento do Conjunto De Optativas". Em vez de inventar nomes no parser, eles entram por `data/eng-eletronica/conjuntos-968-complemento.json`, com a procedência registrada, via o 3º argumento do `parse_matriz.py`. Hierarquia final: `1180 → {1181..1186, 1226} → 1226 → {1227, 1228, 1229} → 1228 → {1230..1233}`.
  - **Carga horária zerada de `ELB11` (45h) — era bug do parser, e valia para os quatro cursos.** O PDF da 968 centraliza o cabeçalho da página, e o `968` de "Matriz: 968" caía dentro da faixa horizontal das colunas numéricas: entrava como aula prática, empurrava a fileira inteira e zerava a carga da **primeira disciplina de cada documento**. A leitura numérica passou a começar na fileira que traz o código da disciplina. `ENADEI`/`ENADEC` também voltaram a ser lidos como código único (na 962 um deles sobrescrevia o outro; na 968 duplicava).
  - **Disciplinas do 10º período.** O período era casado com `^\d$` — **nenhuma** disciplina de 10º período era lida em matriz nenhuma (`CSX43` e `EEF31` na 844; `ELEF30` e `ICSXG1` na 962; `ELE92` e `ENADEC` na 968 saíam com período nulo).
  - **`ELTD12`/`ELTD13` são anomalia da fonte, não do parser**: o PDF diz literalmente `CHEAD 60` e `carga horária total 0`. A carga real é a CHEAD, e a própria matriz confirma — sem elas a trilha `1184` ofertaria 240h para uma exigência de 300h. Registrado como regra A1 no validador.
  - `tools/validate_matriz_968.py`: invariantes M1–M7 mais a integridade da árvore de conjuntos (todo `pai` existe, sem ciclo, oferta ≥ exigência contando descendentes). **0 erros, 0 avisos.**
  - Descritor `ENG_ELETRONICA_968` em `cursos.ts` e `ENG_ELETRONICA` em `dadosCurso.ts`. As 2385h de optativas se dividem exatamente em `210h` Ciclo de Humanidades (1174) + `1875h` nos 25 grupos "Opções de…" + `300h` Trilhas de Aprofundamento (1180). As cinco trilhas validáveis são declaradas (`trilhas: [1181..1184, 1226]`), porque por exclusão os 25 grupos virariam trilha.
  - **Nova categoria `opcoes`** nos motores e telas: os grupos de escolha não são trilha nem obrigatória. Cada grupo tem carga própria e o simulador respeita o teto de cada um — sem isso ele fecharia as 1875h despejando tudo no grupo com mais oferta.
  - `Eng. Eletrônica` + `968 (Vigente)` liberados no `Checkin.tsx`.
  - **Auditoria contra histórico real da 968** (`tests/regressao-eletronica-968.test.ts`, bloco que pula onde o PDF não existe): 40 disciplinas lidas, **0 avisos do parser**, toda cursada casada com a matriz. A soma disciplina a disciplina reproduz o Quadro Resumo: **1095h** de obrigatórias (coluna C) e **795h** de optativas (coluna E). A soma dos 27 conjuntos de topo reproduz as **2385h** exigidas, as **795h** cursadas e as **675h** validadas.
  - **Grade Inteligente parametrizada pela 968.** Quatro defeitos corrigidos, todos da mesma família ("regra de BSI aplicada a outro curso"):
    - o teto de humanidades comparava `conjunto === 1174` direto e **nunca disparava** na 968, cujas matérias de humanidades ficam em `1213..1217`. Passou a subir a hierarquia, e o pedido "sem humanidades" voltou a valer.
    - os 25 grupos de escolha não tinham teto nenhum: a sugestão empilhava matéria em grupo já cumprido enquanto deixava outro intocado. Agora cada grupo tem teto próprio, e a pontuação prioriza o grupo que fecha neste semestre.
    - a sugestão punha `ELB11` **e** o equivalente `ELN73B` na mesma grade: a mesma matéria duas vezes, gastando uma vaga do semestre à toa. Consolidado pelo código canônico.
    - sem "Resumo Eletiva" no histórico, o motor caía num piso fixo de `120h` de eletivas — número de BSI. A 968 e a 962 declaram `cargas.eletiva: 0`, e a sugestão gastava duas vagas em matérias que o currículo não pede.
  - **Ofertas de `2026-1` e `2025-2` importadas** do backup do Grade na Hora (`data/eng-eletronica/turmas/`), com 0 erros no `validate_turmas_estrutura.py`. Com as duas paridades, o Simulador de Formatura deixou de espelhar uma oferta de semestre par nos semestres ímpares.
  - **`ELE91`/`ELE92` deixaram de sair com nome idêntico**: o "1"/"2" do fim do nome transborda a coluna por um ponto e caía em `[modelo]`. Nenhum modelo da fonte começa com dígito, então o dígito solto na frente do modelo é sempre o fim do nome.
  - Decisão do dono: **motor específico por curso por enquanto** — não generalizar as regras agora.

#### Interface Visual e Experiência do Usuário (UI/UX)
- **TASK-39 — Identidade curricular no Planejamento de Engenharia de Computação:**
  - A visão expandida das matrizes 844 e 962 ganhou um card próprio para `Optativas Isoladas`, deixando explícito que suas horas entram no bloco optativo sem validar uma trilha.
  - A busca aceita o código canônico da matriz, o código equivalente usado pela oferta, nome e professor.
  - O impacto da grade passa a resolver a identidade canônica antes da categoria: equivalentes mantêm sua categoria curricular e disciplinas externas à matriz entram como Eletivas.
  - A grade conserva o código canônico visível e identifica separadamente o código real da oferta usado no relatório de matrícula.
- **Repaginada Visual Completa (Remoção da "Cara de IA"):** Subscrição integral de todos os emojis decorativos e fontes padrão de sistema por uma identidade de produto digital de alta fidelidade.
- **Tipografia Personalizada:** Integração com Google Fonts utilizando **`Outfit`** (`--font-display`) para cabeçalhos e **`Plus Jakarta Sans`** (`--font-sans`) para o corpo e números.
- **Biblioteca Vetorial de Ícones (`src/ui/icons.tsx`):** Criação de ícones minimalistas (estilo Lucide, `stroke-width: 1.75`) e da representação vetorial geométrica oficial da **Logo da UTFPR** (`LogoUTFPR`) para o cabeçalho.
- **Suporte a Modo Claro e Escuro (`index.css`):** Tokens Tailwind v4 estruturados (`--color-utfpr-*`, `bg-zinc-50 dark:bg-zinc-950`).
- **Suíte de Testes Vitest Completa:** `11/11 passed` (5 sintéticos em CI + 6 com históricos reais locais, com skip automático em CI), validando tanto cenários sintéticos complexos quanto os históricos reais dos mantenedores.
- **TASK-01 — Tela de Configurações Centralizada & Identidade Visual:**
  - `a)` Seletor explícito e sincronizado de tema: Modo Claro, Modo Escuro e Seguir Sistema (`--font-display`, script inline no `index.html` para zero flicker, e toggle interativo no Navbar e Modal).
  - `b)` Carregar histórico mais atualizado sem perder preferências de layout ou grade.
  - `c)` Limpar dados do site (`localStorage.clear()` com verificação em duas etapas).
  - `d)` Trocar usuário / Encerrar sessão local (retornando ao Check-in).
  - `e)` Preferências de layout (alternar entre visual *Layout Oásis* e *Layout Grade na Hora*).
  - `f)` Ícone (`favicon.svg`/`.ico`) e Logo do site monocromáticos minimalistas em linha-vetorial, substituindo o T antigo e elementos decorativos.
- **TASK-02 — Onboarding Resumido (Acesso Sem Submissão) e Check-in de Câmpus/Curso/Matriz:**
  - Opção na tela inicial: *"Continuar sem meus registros (Grade na Hora)"* com perfil nulo liberando todas as turmas em Modo Livre.
  - Menu de Check-in estruturado com busca/seleção separada para **Câmpus**, **Curso** e **Matriz**. Engenharia aparece como `Eng. Comp.`; a 844 está disponível e a 962 fica visível como próxima matriz, ainda indisponível.
- **TASK-05A — Ordenação Alfabética, Toggles de Turmas e Filtro de Conflitos:**
  - Ordenação alfabética pelo nome completo da matéria tanto em *Posso Cursar* quanto em *Layout Grade na Hora*.
  - Toggles de horários por disciplina (`▼ X turmas` / `▲ ocultar`) fechados por padrão em ambas as visões para evitar poluição visual.
  - Opção nas Configurações de *"Filtrar horários que não encaixam"*, desativada por padrão, que remove do feed em tempo real turmas e disciplinas conflitantes com as seleções ativas na grade.
- **TASK-05B — Cesta de Grades Alternativas (Grades A, B e C) e Tooltips de Preview:**
  - Sistema multi-grade na minigrade lateral e no cabeçalho da *Tela Grade* exibe layout em abas compactas (`[ A ] [ + ]`), permitindo criar, alternar e remover cenários de grade livremente.
  - Exibição de código e nome completo da disciplina no card de preview ao passar o mouse.
- **TASK-03 — Tooltips e Feedbacks Visuais sobre Códigos de Disciplinas:**
  - Em *"Minha Situação"* e onde houver códigos soltos (ex.: `ICSW31` na lista de faltantes ou em avisos), o código deve ser renderizado com sublinhado interativo (`underline decoration-dotted` ou badge com ícone i).
  - Ao passar o mouse (`hover`), revelar imediatamente um tooltip limpo com o nome completo da matéria e créditos.
- **TASK-04 — Visualização Detalhada de Matérias Concluídas por Categoria:**
  - Na aba *"Minha Situação"*, permitir clicar sobre os botões unificados de "Exibir Lista" nos cards dos estratos (`Obrigatórias`, `2º Estrato`, `Humanidades`, `Eletivas`, `Extensão`) para abrir o Catálogo com filtro pré-definido e toggle de ordenação minimalista.
- **TASK-05C — Remoção Rápida na Grade (Loop de Edição Estilo GNH):**
  - Na minigrade lateral, na grade modal completa e nos blocos da tabela visual em *Grade*, o hover sobre qualquer disciplina revela um botão "X" instantâneo (`×`) no canto do item, permitindo exclusão em um clique sem sair da tela.
- **TASK-05D — Estados e Modos de Planejamento do Semestre:**
  - Implementação de dois modos essenciais nas Configurações e no topo do site: a) *Em prévia de matrícula* (oficial, divulgado no período de matrícula); b) *Em período corrido de semestre* (simulação com base em dados de semestres anteriores).
- **TASK-06 — Configurações Avançadas e Motor de Recomendação de Grade (Grade Mágica):**
  - Especificação e desenho algorítmico do sistema de recomendação combinatória e pontuação multicritério (ver `REPOSITORIO.md`).
  - Preferências do motor de sugestão (ex.: "evitar aulas às 07h30", "preferir turmas no Câmpus Centro", "maximizar créditos").
  - Opção para exportar o perfil processado e a grade montada em um arquivo JSON local para backup seguro.
- **TASK-07 — Página Própria / Modal Detalhado por Disciplina:**
  - Ao clicar no nome de qualquer matéria, abrir um painel/modal ou rota dedicada contendo:
    - `a) Horários ofertados atualmente:` Turmas abertas no semestre letivo ativo.
    - `b) Histórico temporal de ofertas:` Registros de semestres passados (`2025.2`, `2026.1`), normalizados como *"1º Semestre do Ano"* ou *"2º Semestre do Ano"*, revelando o padrão de abertura (se é ofertada todo semestre ou apenas em um) e os horários em que costuma abrir.
    - `c) Professores e turmas disponíveis:` Listagem `Professor X — Turma S7X` indicando a prioridade de alocação para alunos de BSI (`Prioridade 1`, `Prioridade 2` ou `Sem prioridade`).
- **TASK-18 — Página "Como Usar o Site" (manual da plataforma):**
  - **Gatilho:** botão com o ícone `?` no cabeçalho, vizinho ao "Sobre" e à engrenagem, acessível em qualquer ambiente (antes e depois do check-in). Ao passar o mouse, exibe o tooltip *"Como Usar o Site"*; ao clicar, abre a página.
  - **Conteúdo por tela:** para cada página da plataforma (Minha Situação, Catálogo, Trilhas, Posso Cursar, Grade, Layout Grade na Hora, Fluxograma, Simulador de Formatura, Amigos/Match, Configurações), descrever *o que ela mostra*, *quais interações são possíveis* e *o que a alimenta*.
  - **Princípios:** explicitar os princípios que regem a plataforma — local-first, leitura fiel da fonte (erro alto > erro silencioso), dado oficial versus dado provisório (Pré-Matrícula) e ausência de backend.
  - **Como o histórico é lido:** explicar que o PDF passa por um **parser** que roda no navegador, extraindo disciplinas, notas, situação e os quadros-resumo — e que é isso que personaliza todas as telas.
  - **De onde vêm os dados (as cinco fontes):**
    1. o **próprio histórico** do aluno (client-side, nunca enviado);
    2. **coleta coletiva de vivências** dos estudantes, que corrige o que a burocracia não reflete (ex.: pré-requisito que na prática não trava);
    3. **Projetos Pedagógicos de Curso (PPCs)**;
    4. **Matrizes curriculares** oficiais;
    5. **relação de Turmas Abertas** de cada semestre, do Portal do Aluno.
  - **Semestres anteriores:** documentar que as ofertas passadas são alimentadas a partir dos dados do **Grade na Hora**, e não do Portal.
  - Reaproveitar a estrutura visual de `TelaSobre.tsx` (seções numeradas, `Card`, `Badge`) para manter coerência entre as páginas institucionais.

- **TASK-70 — Promover o redesign de sobriedade e a TASK-68 à produção:**
  - **Registrado em 10/12/2026.** Onda 1. Depende de G0. Termina no marco G1.
  - **Situação.** A `main` do sandbox tem 16 commits que a produção não tem. São as fases 1 e 2 e parte das fases 3 e 4 da TASK-67, o guia de interface e a TASK-68.
  - **O que fazer.** (1) Repassar com o dono o que falta da TASK-67 (arrastar para fechar, service worker, privacidade, termos, capturas em Como usar, momento de conclusão e troca da fonte) e separar o que entra antes da promoção do que vira tarefa própria. (2) Rodar o checklist do §13 de `docs/GUIA-INTERFACE.md`, `npm test -- --run`, `npm run build` e o teto de bundle. (3) Conferir o beta nas três situações do §8 do plano do redesign, que são celular real, PC de laboratório e CPU limitada a 6x. (4) Com o aval do dono, promover pelo `REPOSITORIO.md` §7, com `git merge sandbox/main` no clone da produção. (5) Mover TASK-67 e TASK-68 para Concluída e reescrever Novidades.
  - **Zona de arquivos.** `src/ui/**` exceto `src/ui/telas/Checkin.tsx`, e `src/ui/novidades.ts`.
  - **Preparação em 12/12/2026 (branch `task-70-preparar-promocao`).** O dono definiu o corte. Sobe tudo o que está na `main` do sandbox, com a TASK-71 e a TASK-86. Ficam de fora a fase de inclusão e a prévia de grade com professores. Feito: Design citado em Como usar, Gestão da Informação e README, roadmap do Sobre sem os itens de inclusão e Novidades reescrita. Falta o dono validar no beta e autorizar o merge na produção.
  - **Ajuste antes da promoção (12/12/2026).** O dono achou um caso no Simulador. Trocar a Humanidades de 2027.1 por Metropolização, que só abre em semestre par, levava a escolhida para 2027.2 e punha outra de Humanidades em 2027.1, com 45h de excedente. O preenchimento automático passou a descontar as horas das matérias pedidas que ainda vão entrar. O aviso de Novidades ficou só com o botão Fechar.
  - **Prévia de grade incluída (12/12/2026).** O dono mudou o corte e a TASK-87 entra no pacote. O roadmap do Sobre a dá como entregue, e a escolha de professor segue planejada.
  - **Pronto quando.** A produção serve o redesign e o dono aprovou no beta.
  - **Promovida à produção em 13/12/2026**, por fast-forward da `main` do sandbox. Status corrigido no Tasks.md em 18/12/2026.

- **TASK-68 — Simulador de Formatura: matéria pedida entra além do mínimo, aviso de excedente e três ações por matéria:**
  - Spec em `docs/superpowers/specs/2026-11-19-simulador-fixadas-excedente-design.md`. Branch `simulador-fixadas-excedente`.
  - Caso real (matriz 981): Humanidades 90/135 com Presença Africana fixada; Planejamento de Carreira (60h) era recusado com "a categoria dela fecha sem ela". Matéria pedida (quero cursar ou presa a semestre) agora entra com a categoria fechada, e o excedente aparece como aviso e no cartão da categoria.
  - Ações por matéria: excluir (X, entra na lista de exclusão), tirar deste semestre (veto, não exclui) e trocar (a trocada só é vetada naquele semestre). Todas com "Desfazer".
  - Fora do escopo: o plano automático continua cursando só o mínimo.
  - **Promovida à produção em 13/12/2026**, por fast-forward da `main` do sandbox. Status corrigido no Tasks.md em 18/12/2026.

- **TASK-67 — Redesign de sobriedade (visual, acessibilidade e desempenho em PC fraco):**
  - Plano completo, diagnóstico e status por item em `docs/superpowers/plans/2026-11-18-redesign-sobriedade.md`.
  - Fase 1 feita na branch `redesign-sobriedade`. Fundação visual, varredura de efeitos caros e de vícios visuais, cabeçalho em uma linha, barra de abas no rodapé do celular, controle segmentado único, faixa de semestre recolhível, "Desfazer" em remoções e esqueleto de carregamento no `index.html`.
  - Fase 2 feita (duas levas): Resumo do Impacto em lista, paleta baixa, avisos neutros, cartões `rounded-xl`, ícones 1,5, menu de comandos Ctrl+K.
  - Fase 3 feita em parte: ofertas por curso sob demanda (JS inicial 414 para 247 KiB gzip), `content-visibility` nas listas longas, avaliação sem envio duplo. Faltam arrastar para fechar e service worker.
  - Fase 4 em parte: transição curta entre abas. Faltam privacidade, termos, capturas em "Como usar", momento de conclusão e a decisão da fonte, que dependem do dono.
  - **Promoção à produção (10/12/2026).** Coordenada pela TASK-70, no épico TASK-69. É lá que o dono separa o que falta e entra antes da promoção do que vira tarefa própria.
  - **Promovida à produção em 13/12/2026**, por fast-forward da `main` do sandbox. Status corrigido no Tasks.md em 18/12/2026.

#### Segurança e Privacidade (Hardening)
- **Auto-hospedagem de Fontes (Zero CDN Externo):** Substituição do `<link>` do Google Fonts por pacotes `@fontsource` empacotados no bundle (`Outfit` + `Plus Jakarta Sans`), eliminando a única requisição de rede externa e o vazamento de IP/referer ao Google — coerência real com o discurso de privacidade absoluta.
- **Content-Security-Policy no Build de Produção:** Plugin do Vite injeta uma CSP restritiva (`default-src 'self'`, sem `unsafe-eval`) apenas no build, calculando automaticamente o hash SHA-256 do script inline de tema para nunca dessincronizar. Verificada em runtime (fontes, worker do pdf.js e script anti-flicker sem violações).
- **Modo Privado de Sessão:** Toggle em Configurações que passa a guardar o histórico apenas em `sessionStorage` (apagado ao fechar a aba) em vez de `localStorage`, protegendo dados em máquina compartilhada; migração automática ao alternar.

#### Pipeline / Validação
- **TASK-14 — Validador de Turmas Independente da Fonte:**
  - O `tools/validate_turmas.py` confere o JSON gerado **contra o PDF de origem**, então não roda em oferta que não veio de PDF. É o caso das turmas de Eng. Comp. de 2025.2, extraídas do backup HTML do Grade na Hora por `tools/parse_gnh_html.py`: hoje esse arquivo entra em `data/` sem rede de proteção.
  - Implementado em `tools/validate_turmas_estrutura.py`: valida dia, turno, aula, sede, códigos e conflitos de local no mesmo slot para qualquer JSON de oferta. A repetição idêntica de horários do PDF é aceita, pois representa professores múltiplos da mesma turma.
  - Turma sem horário é aviso (legítimo em TCC e EaD); domínio inválido ou locais diferentes no mesmo slot são erros.

### Em Revisão

- **TASK-113 — Tela para o histórico de curso não mapeado:**
  - **Pedido do dono (29/12/2026).** Quem sobe o histórico de um curso sem matriz não pode bater num erro e largar o site. A tela explica, convida a mapear o curso para si e para os colegas e traz o formulário logo abaixo. Quem não quiser enviar monta só a grade.
  - **Feito.** `src/ui/telas/TelaCursoNaoMapeado.tsx` abre no lugar do erro, com o curso identificado em `src/domain/historico/cursoNaoMapeado.ts` e o histórico já na conferência do formulário da TASK-106. Vale na página inicial, nas Configurações e no PDF sem texto. Matriz antiga de curso mapeado leva à grade e ao e-mail.
  - **Desenho.** `docs/superpowers/specs/2026-12-29-curso-nao-mapeado-design.md`.
  - **Pendência.** Conferência do dono no sandbox.

- **TASK-112 — Google Analytics com consentimento:**
  - **Pedido do dono (29/12/2026).** Ter estatísticas mais completas que as do GoatCounter, sem back-end. Ele criou a propriedade `G-7HCS6RG7LY`. O GoatCounter continua como contagem geral, porque quem recusa ou bloqueia não aparece no Google.
  - **Feito.** `src/ui/analytics.ts` baixa o script do Google só depois do aceite e recebe as mesmas telas e eventos da TASK-92. O aviso e o interruptor das Configurações ficam em `src/ui/telas/AvisoMedicao.tsx`. Recusar depois para o envio e apaga os cookies. Limpar os dados e trocar de usuário voltam a perguntar.
  - **O que não vai.** O endereço enviado é montado pelo site, com o caminho virtual e as marcas `utm_`, porque a volta do login traz a credencial no endereço real. Sinais do Google e anúncios ficam desligados.
  - **Limites.** Só mede em `oasisutfpr.com.br`. No beta o aviso não aparece. A página de envio de curso não entra no Google Analytics.
  - **Pendência.** O texto novo da política de privacidade foi aprovado pelo dono em 29/12/2026. Falta ele registrar as dimensões `curso`, `entrada` (usuário) e `janela` (evento) no painel, promover à produção e conferir o tempo real.

- **TASK-111 — Tecnologia em Design Gráfico, matriz 970 (curso 217):**
  - **Pedido do dono (23/12/2026).** Incluir o curso no Oásis, porque ele vai entrar na divulgação. O material está em `Material Referência Design Gráfico 970` no acervo. No mesmo dia o dono pediu os créditos de Caroline e Nathan.
  - **Feito.** Matriz com 57 itens e 0 erros em `validate_matriz_970.py`, turmas de 2025.2 a 2026.2 da coleta do câmpus, descrição do curso, entrada pelo histórico e pelo catálogo, textos e créditos. O PDF da matriz não tem texto, então entrou `tools/palavras_sem_texto.ts` e a opção `--palavras` do parser.
  - **Equivalências inferidas.** A coluna sai cortada no PDF. `DIN7GS` (de DIN81A) e `DIN7AB` (de DIN84A) foram deduzidos pelo nome na matriz 976 e pela largura do texto. CSM44, DI84D e DIN7AG foram lidos inteiros. Um PDF da matriz em paisagem confirmaria os dois deduzidos.
  - **Testado.** Suíte completa, build e Chrome sem interface com um histórico real, que bate com o Quadro Resumo, no computador e no celular, nos temas claro e escuro.
  - **Avaliação de professor (23/12/2026).** O dono mandou ligar a avaliação no 970 e no Design 976 e publicar.
  - **Docente do histórico.** O Portal imprime o fim de um nome longo de matéria na frente do nome do docente, e o formulário já vinha preenchido assim. `reviews/alvos.ts` passou a limpar, para todos os cursos.
  - **Fora.** Item em Novidades sobre o curso.
  - **Publicação (23/12/2026).** O dono mandou publicar direto na produção, porque não tinha como testar no beta.

- **TASK-110 — IF69D conta como ICSV30 depois da nota:**
  - **Decisão do dono (22/12/2026).** A IF69D é equivalente da ICSV30 por curadoria e conta na categoria dela, sem aviso e sem pedido. A turma continua só na inclusão.
  - **Feito.** Marca `automatica` na equivalência das matrizes 981 (2º estrato) e 962 (trilha de Processamento Gráfico), e `motor/equivalenciaAutomatica.ts`, que move as horas de eletivas quando o histórico ainda não traz a ICSV30. Vão junto a correção BUG-17 e o módulo `motor/horasDoQuadro.ts`, feito na TASK-109.
  - **Onde.** Na `main` do sandbox desde 22/12/2026. Falta promover à produção.
  - **Não coberto.** A linha da IF69D nas eletivas com Validado "Não" e sem a ICSV30 é descartada pelo leitor. Só foi vista junto da ICSV30.

- **TASK-108 — Conferir o arquivo do envio de curso pelo cabeçalho:**
  - **Pedido do dono (22/12/2026).** O leitor de PDF sem texto serve, no envio de curso, para ver se o histórico e a matriz são os documentos certos. Se o curso do arquivo for outro, a tela pergunta "Você escolheu tal curso. Quis dizer tal outro?". A pessoa continua livre para enviar, e o dono corrige depois. A matriz é a lista de matérias gerada no Portal da própria pessoa, e não o diagrama.
  - **Feito.** `src/domain/feedback/cabecalho.ts` lê o cabeçalho e compara com o catálogo. A pergunta fica em `src/ui/feedback/DuvidaDeCurso.tsx`, com trocar, manter e desfazer. Matriz e histórico de números diferentes geram aviso. O diagrama é recusado com explicação. A troca muda a escolha de curso criada na TASK-106, e a pergunta substitui o `avisoDeOutroCurso` daquela tarefa.
  - **Sem texto.** A matriz passa a ser aceita, e a tela pede a versão com texto se der. O histórico continua recusado quando é o Oásis que cobre os dados, porque a cobertura precisa do texto. Em "Quero enviar do meu jeito" ele segue, com aviso se o documento ou o curso parecerem trocados.
  - **Testado.** Os 34 arquivos do acervo, com texto e como imagem, a suíte e o Chrome com receptor simulado, em 390 e 1366 pixels, claro e escuro. Os arquivos reais são todos de Curitiba.
  - **Política de privacidade.** Mudou a frase em "Se você enviar o PDF do seu jeito", que dizia que o Oásis não lia esse arquivo. Agora ela conta que o cabeçalho é lido no aparelho. O dono aprovou em 22/12/2026.
  - **Descartado.** Ler as 17 colunas da lista de matérias por OCR para gerar matriz. O dono esclareceu que não é esse o uso.

- **TASK-107 — Ler histórico em PDF sem texto:**
  - **Pedido do dono (22/12/2026).** Reconhecer o PDF sem texto, avisar que a leitura pode errar, pedir que o aluno concorde e oferecer ao lado o passo a passo do PDF certo. O mais importante é a leitura funcionar muito bem. Desenho e medidas em `docs/superpowers/specs/2026-12-22-leitura-pdf-sem-texto-design.md`, branch `task-107-ocr-historico`.
  - **Feito.** O PDF do Microsoft Print to PDF é lido pelo contorno das letras (`contornos.ts`), sem baixar nada além de uma tabela. O PDF em imagem usa OCR no navegador (`ocr/`), com motor e modelo servidos pelo próprio site. O diálogo fica em `src/ui/historico/` e vale na entrada e nas Configurações.
  - **Conferência.** Antes de usar os dados, o aluno vê a lista lida. O app aponta código desconhecido, média impossível, linha não entendida e soma de horas que não fecha com o Quadro Resumo. Código que não existe e se parece com um só da matriz é ajustado, e a lista mostra o ajuste.
  - **Parser.** A carga horária vem da coluna CHT mesmo quando há extensão, e cada linha do Quadro Resumo é lida por conta própria.
  - **Testado.** Suíte completa e Chrome com o build do beta, em 390 e 1366 pixels, tema claro e escuro, teclado, cancelamento e falha de rede. Não foi testado em iPhone, Safari, Firefox nem com foto real de papel.
  - **Limite conhecido.** Página torta ou com ruído ainda erra perto de uma matéria em dez, e nem todo erro gera aviso.
- **TASK-105 — Avaliação assinada com o nome do histórico, sem edição:**
  - **Decisão do dono (21/12/2026).** A avaliação não depende mais de a pessoa digitar o nome. Ao concordar, ela concorda em enviar o próprio nome, que já vem preenchido como está no histórico. Branch `task-105-nome-do-historico`.
  - **Feito.** O campo livre "Assinar como" e o botão "Usar nome do histórico" saíram de `src/ui/feedback/FormularioReview.tsx`. No lugar aparece "Assinado como" com o nome do histórico, sem edição. O histórico já traz o nome social de quem tem um. O consentimento diz "assinada com o meu nome, como está no histórico". Se o perfil não trouxer o nome, o formulário explica e pede para importar o PDF de novo, sem abrir o login. O envio manda `autor` igual ao nome do histórico e `nomeConfere` sempre verdadeiro, porque o receptor e a planilha já têm a coluna.
  - **Política de privacidade e Novidades.** A política passou a dizer que é publicado o nome como está no histórico, e saiu a menção à conferência do nome assinado. Data atualizada para 21/12/2026. O texto de Novidades sobre a assinatura mudou junto, sem reacender o aviso.
  - **Limite conhecido.** O nome sai do PDF lido no navegador, então alguém com conhecimento técnico ainda conseguiria trocá-lo. A proteção continua sendo o login da conta Google da UTFPR. As avaliações antigas ficam como estão.
  - **Testes.** `tests/review-formulario.test.ts` confere o nome fixo, a ausência do campo de edição, o envio e o bloqueio sem nome. Conferido nos dois temas, em 1366px e 390px.

- **TASK-15 — Alinhar e Retificar a Exibição de CR Absoluto e CR Normalizado:**
  - No cabeçalho de *Minha Situação*, CR Absoluto e CR Normalizado aparecem lado a lado sem explicar a diferença entre eles nem por que divergem tanto (ex.: `0.7583` contra `0.5653` no mesmo histórico), e com pesos visuais diferentes — o CR Absoluto vem destacado em amarelo e o Normalizado em cor neutra, sugerindo hierarquia que não existe.
  - Padronizar o tratamento visual dos dois, deixar explícito qual é usado na **priorização de vagas na matrícula**, e explicar em tooltip como cada um é calculado.
  - Conferir os dois números contra o Histórico Escolar oficial antes de qualquer ajuste de layout: a retificação é de **exibição**, e o valor exibido tem de continuar sendo exatamente o que o Portal informa.
  - **Conferido em 21/12/2026.** Os 19 históricos de referência do acervo local que trazem coeficiente (9 matrizes) dão na tela os mesmos quatro dígitos do PDF. Só o separador mudava, ponto na tela e vírgula no Portal. Um PDF sem coeficiente mostra a célula vazia. A conferência rodou fora do repositório, sem copiar dado pessoal.
  - **Entregue em 21/12/2026**, na branch `task-15-cr-situacao`. Os dois valores têm agora o mesmo peso e a mesma cor nos dois temas, e o amarelo do absoluto no tema escuro saiu. O valor aparece com vírgula, como no Portal, também na prévia de Configurações. Sob o normalizado, a frase "Vale na prioridade de vagas da matrícula". Cada rótulo abre uma dica no mouse, no toque e no teclado, com alvo de 44px, reaproveitando a `EtiquetaComOrigem` da TASK-98. Textos e formatador em `src/domain/coeficientes.ts` e teste em `tests/coeficientes.test.ts`. Conferido nos dois temas, em 1366px e 390px.
  - **Fontes das dicas.** As fórmulas vêm do "Detalhamento do Cálculo do Coeficiente" que o Portal imprime no histórico, conferido em históricos de 962, 973 e 981. O absoluto é a soma de nota final × carga dividida por 10 × a carga total. O normalizado é 0,5 + 0,125 × (CR − média do curso) ÷ desvio-padrão, com média e desvio dos estudantes ativos por semestre. A regra de que o normalizado ordena as vagas dentro de cada grupo de prioridade é o Art. 24 do RODP, já registrado em `docs/superpowers/plans/2026-12-10-roadmap-expansao.md` §2.1.
  - **Ajuste do dono em 21/12/2026,** na branch `ajustes-semestre-cr-registro`. A frase fixa sob o normalizado saiu da tela e virou a dica de um ponto de interrogação ao lado dele, curta e sem fórmula. O absoluto ficou sem dica.
  - **Achado para o dono.** Num histórico de referência da 981, o normalizado do cabeçalho fica 0,0010 abaixo do que o detalhamento do mesmo PDF calcula. A tela segue o cabeçalho, que é o valor oficial informado.

- **TASK-102 — Matrizes sob demanda, fora do JavaScript inicial:**
  - **Registrado em 21/12/2026, a pedido do dono,** depois da análise dos limites de infraestrutura para a expansão a todos os cursos e câmpus. Branch `task-102-104-infra-expansao`.
  - **Problema.** Cada matriz entrava no JavaScript inicial, uns 6 KiB comprimidos por curso, porque o check-in usava todas para reconhecer o curso do histórico. Com as 9 matrizes de hoje o arquivo inicial estava em 252,5 KiB, perto do teto de 300 KiB de `scripts/verificar-bundle.mjs`. Com matriz para os 185 cursos do catálogo seriam cerca de 1,1 MB, baixados por todo aluno.
  - **Feito.** Cada matriz virou um chunk próprio, baixado por `carregarMatrizDoCurso` em `src/domain/dadosCurso.ts`. Até ele chegar, o curso tem uma matriz vazia que já traz o número, e isso basta para o check-in. O App espera a matriz do curso com o `use()` do React 19, sob um `Suspense` em `src/main.tsx`, e a falha de rede mostra "Tentar de novo" (`src/ui/EsperaDoCurso.tsx`). A prévia do histórico já baixa a matriz do curso detectado, para a troca não esperar. `src/domain/cursos.ts` deixou de importar quatro matrizes só para montar a hierarquia de conjuntos. O mapa ficou escrito no arquivo, e um teste compara com a matriz. Os testes e `scripts/ingerir-reviews.ts` carregam tudo antes de começar.
  - **Resultado.** O arquivo inicial caiu de 252,5 KiB para 205,9 KiB comprimidos, e não cresce mais com curso novo. Testes em `tests/matrizes-sob-demanda.test.ts`.
  - **Curso novo com matriz.** Entra em `CARREGADORES_MATRIZ` e em `CURSOS`, em `dadosCurso.ts`.
  - **Zona de arquivos.** `src/domain/dadosCurso.ts`, `src/domain/cursos.ts`, `src/main.tsx`, `src/ui/EsperaDoCurso.tsx`, o trecho do App que escolhe o curso, `tests/setup-ofertas.ts`.

- **TASK-103 — Índice global das avaliações no lugar do download de todas as ofertas:**
  - **Registrado em 21/12/2026, a pedido do dono,** na mesma análise da TASK-102. Branch `task-102-104-infra-expansao`.
  - **Problema.** Depois de abrir o curso, o App baixava em segundo plano as ofertas e as matrizes de todos os cursos com matriz, uns 287 KiB comprimidos por visita. O roster de docentes das avaliações é global (§6.10), e o nome de uma matéria avaliada pode estar só em outro curso (`src/domain/reviews/alvos.ts`). Com matriz para todos os cursos, isso passaria de alguns megabytes por aluno.
  - **Feito.** `data/indice-global.json` guarda as unidades docentes, o nome de cada código e os códigos com professor, gerado por `npm run indice-global` (`scripts/gerar-indice-global.ts`). Tem 117 KB, ou 27 KiB comprimido. O roster passou a sair de `rosterDeUnidades`, com a mesma ordem e os mesmos ids de antes. A ficha e o formulário usam `carregarRosterGlobal`, e os alvos de avaliação usam `fonteGlobal()`, que responde pelo índice quando ele chega. O App baixa só o índice em segundo plano. A ingestão continua montando o roster das ofertas completas.
  - **Proteção.** `tests/indice-global.test.ts` reprova o deploy quando o índice versionado difere do que as ofertas e matrizes geram, confere que roster e nomes são os mesmos da busca antiga e que nenhuma tela volta a baixar tudo. Mudou oferta ou matriz, rode `npm run indice-global`.
  - **Zona de arquivos.** `src/domain/reviews/indiceGlobal.ts`, `professores.ts`, `alvos.ts`, `semestre.ts`, o ponto de carga do roster em `FichaMateria.tsx` e `FormularioReview.tsx`, o carregamento ocioso do App.

- **TASK-104 — Testes e validações por câmpus e semestre:**
  - **Registrado em 21/12/2026, a pedido do dono,** na mesma análise da TASK-102. Branch `task-102-104-infra-expansao`.
  - **O que a medição mostrou.** A suposição era que build e testes cresceriam com os 103 MB de ofertas. Não é bem assim. A publicação dos câmpus já valida por câmpus e semestre (`tools/publicar_campus.py --campus --semestre`), e `tools/validate_optativa.py` roda em menos de 1 segundo. O único teste que abre ofertas de câmpus inteiro se limita a Curitiba. Os arquivos de teste mais lentos (`simulador-formatura`, `tier3-dominio`, `sugestao-grade`) são lentos pela lógica, não pelo volume de dados. O que crescia com os dados era o setup, que carregava as ofertas de todos os cursos com matriz antes de cada um dos 100 arquivos de teste.
  - **Feito.** O setup (`tests/setup-ofertas.ts`) carrega só as matrizes. As ofertas vêm de `import "./comOfertas"`, presente nos 21 arquivos que as leem. `tests/testes-com-ofertas.test.ts` falha quando um teste lê ofertas sem esse import, com a mensagem do que fazer. A regra revelou dois testes que liam ofertas e continuavam passando com elas vazias (`conservacao-formatura` e `mostrar-cursadas`). Agora eles testam de verdade.
  - **Resultado.** O setup somado caiu de 31 s para 13 s. O tempo total da suíte quase não mudou hoje (de 9,0 s para 8,7 s), porque ele é dominado pelos testes lentos. O ganho aparece com a TASK-84, quando cada curso com matriz somaria as próprias ofertas ao setup de todos os arquivos.
  - **Próximo passo, quando houver dezenas de matrizes.** As matrizes também passam a ser carregadas por todos os arquivos de teste. Com matriz para os 185 cursos, isso daria uns 16 MB de JSON por arquivo. Aí vale a mesma divisão, com as matrizes pedidas por quem usa.
  - **Zona de arquivos.** `tests/setup-ofertas.ts`, `tests/comOfertas.ts`, `tests/testes-com-ofertas.test.ts` e a primeira linha dos testes que leem ofertas.

- **TASK-21 — Exibir a grade completa do colega ao inserir o código de match:**
  - Hoje a tela de Amigos/Match calcula e mostra o percentual de compatibilidade a partir do código informado, mas não exibe a grade do colega.
  - Ao inserir o código, exibir também a grade inteira montada pelo colega (não só o número do match), permitindo comparação visual lado a lado.
  - **Conferido em 21/12/2026.** O pedido ainda valia. O código de match já levava os pares matéria e turma do colega, mas a tela só usava isso para o percentual e as listas.
  - **Entregue em 21/12/2026**, na branch `task-21-grade-do-colega`, sem mudar o formato do código. Os códigos já compartilhados continuam valendo. `src/domain/social/gradeComparada.ts` cruza as duas seleções casa a casa e marca cada aula como sua, do colega ou "Juntos" quando é a mesma turma. `src/ui/telas/GradeComparada.tsx` desenha uma grade só, com cor por pessoa, código, dono e nome em cada bloco. A grade se refaz quando você usa o Unificar.
  - **Limite conhecido.** O código não leva semestre nem curso, então as turmas do colega são lidas na oferta que você tem aberta, como o percentual sempre fez. A turma que essa oferta não tem aparece num aviso, com o código, e não some calada. A turma sem horário fixo vai numa linha abaixo da grade. Levar o semestre no código exigiria uma versão nova do formato, e fica para decisão do dono.
  - Teste em `tests/grade-do-colega.test.ts`. Conferido nos dois temas, em 1366px e 390px.

- **TASK-20 — Exibir títulos das disciplinas na Grade, não só códigos:**
  - Hoje a Grade exibida (minigrade/tela Grade) mostra apenas os códigos das disciplinas nos blocos, com uma legenda separada abaixo relacionando código → nome — pouco intuitivo e difícil de compartilhar (quem recebe um print precisa da legenda junto para entender).
  - Adotar abordagem similar ao preview de grade do Grade na Hora (GNH): exibir o título/nome da disciplina diretamente no bloco da grade, dispensando a legenda separada.
  - **Conferido em 21/12/2026.** O pedido ainda valia. Na tela Minha grade cada bloco mostrava só o código e a sala, e a imagem baixada leva apenas a tabela, sem os cartões de baixo.
  - **Entregue em 21/12/2026**, na branch `task-20-titulos-na-grade`. O bloco de `src/ui/telas/Grade.tsx` mostra o código e a sala na primeira linha e o nome legível embaixo, inteiro e quebrando linha. O nome não é cortado porque a exportação em PNG não desenha reticências, e um nome cortado pareceria completo. As linhas com aula crescem até uns 75px no desktop e 90px no celular. Os cartões abaixo da grade continuam, porque trazem turma, categoria e ações. Teste em `tests/grade-titulos.test.ts`. Conferido nos dois temas, em 1366px e 390px, e na imagem baixada.
  - **Fora do escopo.** A MiniGrade da lateral tem células de 14px, sem espaço para texto, e a lista dela já mostra código e nome. A grade projetada do Simulador (`ModalGradeProjetada.tsx`) segue só com o código, porque o Simulador está com outra frente de trabalho. Pode virar tarefa própria.

- **TASK-98 — Mostrar de onde veio cada classificação feita por regra:**
  - **Registrado em 19/12/2026, a pedido do dono.**
  - **O que é.** Quando o Oásis classifica uma turma por regra, a etiqueta ganha um tooltip que diz a origem. O caso que motivou é o "Online" da TASK-91, deduzido da sala D-PTO.
  - **Por quê.** Quem for validar a informação consegue ver de onde ela saiu e conferir na fonte.
  - **Dois tipos de origem.** (1) A informação está escrita em Turmas Abertas, com texto como "Consta assim em Turmas Abertas". (2) O Oásis deduziu por regra, com o sinal usado, como "A sala no sistema é D-PTO". Os textos finais ficam para a implementação.
  - **Onde começar.** `src/domain/motor/modalidade.ts` (Online e híbrida) e `src/domain/motor/semHorario.ts` (Assíncrona, Sem aula fixa e Horário não informado). O segundo já tem `EXPLICACAO_SEM_HORARIO`, que explica o efeito na grade e ainda não diz a origem. O texto da origem deve sair do domínio, junto da regra, para as telas não divergirem.
  - **Cuidados.** A origem precisa abrir também no toque e no teclado, porque tooltip só de mouse não serve no celular. Seguir `docs/GUIA-INTERFACE.md`.
  - **Relação.** A TASK-77 devolve a categoria da turma com o motivo, e o mesmo tooltip pode mostrar esse motivo.
  - **Entregue em 19/12/2026**, na branch `task-98-origem-classificacao`. Os textos vivem em `src/domain/motor/origemClassificacao.ts` e citam a fonte da oferta em uso, Turmas Abertas ou Grade na Hora, porque semestres antigos de alguns cursos vieram do backup. "Online" diz que foi deduzido da sala D-PTO. "Assíncrona" diz que consta na fonte como EaD. "Sem aula fixa" diz que foi deduzida por ser TCC ou estágio. "Horário não informado" diz que a fonte não traz o horário.
  - **Na tela.** `EtiquetaOnline` e `EtiquetaSemHorario` (`src/ui/componentes.tsx`) abrem a dica por mouse, clique e foco, e fecham com Esc ou ao tocar fora. Valem em Matérias abertas, na prévia expandida da grade e na lista da Minha grade. Na célula da Minha grade a origem entra na dica que já existia.
  - **No celular.** O rótulo tem sublinhado pontilhado, para avisar que há explicação, e a área de toque é mais alta que a etiqueta. A lista da Minha grade ganhou a etiqueta "Online", ou "Online em parte" na turma híbrida, porque a dica da célula não abre no toque.
  - **Conferido em 19/12/2026.** Toque emulado em 390px em Matérias abertas, na Minha grade e na prévia expandida, com ICSE20 S01, EST70A e GEE74F S73. A dica abre, fecha ao tocar fora, não marca a turma e não sai da tela. Mouse e teclado conferidos em Matérias abertas. Testes em `tests/origem-classificacao.test.ts`.
  - **Pendência.** Conferir num celular físico. O modal da grade projetada do Simulador e a etiqueta "Online" do layout Grade na Hora (TASK-95) ainda não mostram a origem.

- **TASK-100 — Tutorial da ficha e das avaliações:**
  - **Registrado em 20/12/2026.** O dono achou que a volta das avaliações merecia um pop-up próprio, com setas e telas curtas, porque pouca gente lê as Novidades. Ele aprovou a proposta de cinco telas no mesmo dia.
  - **Entregue (branch `task-100-tutorial-da-ficha`).** `src/ui/telas/TutorialFicha.tsx` abre uma vez, no lugar das Novidades, que ficam só com o ponto no sino. Anda pelas setas da tela e do teclado e pelo gesto de deslizar. Dá para rever pelas Novidades, por Como usar e pelo Ctrl+K. Os desenhos são feitos em HTML e seguem o tema. Curso sem avaliação aberta vê só a ficha e o reporte.
  - **Conferido (20/12/2026).** 360, 390 e 1366 px, nos dois temas, no Edge com toque simulado. Falta num celular real.
  - **Teste do dono (20/12/2026).** Aprovado no celular, pelo beta, com ordem de promover à produção junto da abertura da avaliação (TASK-65).
  - **Publicação das avaliações.** No mesmo dia o dono pediu a rotina duas vezes ao dia. `ingerir-reviews.yml` roda às 10h07 e às 22h07 de Brasília.

- **TASK-99 — Mostrar matérias já cursadas em Matérias abertas:**
  - **Pedido do dono (20/12/2026).** A lista escondia a matéria já cursada ou convalidada e não havia como exibi-la. Sem isso, também era difícil chegar na ficha para avaliar o professor.
  - **O que mudou (branch `task-99-mostrar-cursadas`).** O filtro ganhou "Mostrar já cursadas ou convalidadas", desligado por padrão e só para quem tem histórico. As matérias entram com a etiqueta "já cursada", ou "contada como aprovada" quando estão em curso e o aluno as presumiu. Eletiva cursada fora da matriz também entra. A caixa "Com turma aberta" continua valendo para elas.
  - **Motor.** `listarElegiveis` recebe `incluirConcluidas` e marca `conclusao`. A Sugestão de Grade e o layout Grade na Hora não usam a opção. Testes em `tests/mostrar-cursadas.test.ts`.
  - **Promovida à produção em 20/12/2026.**

- **TASK-92 — Medição de telas e cursos no GoatCounter:**
  - **Registrado em 18/12/2026.** O painel do GoatCounter só mostrava o carregamento do site em "/". A troca de tela muda apenas o estado do React e o endereço nunca muda, então não dava para saber quais telas eram abertas nem de quais cursos eram os alunos.
  - **Entregue.** Cada tela vai como caminho virtual (`/checkin`, `/situacao/painel`, `/situacao/catalogo`, `/situacao/trilhas`, `/planejamento/cursar`, `/planejamento/grade`, `/simulador`, `/match`, `/sobre`, `/como-usar`, `/gestao-informacao`). O curso vai como evento `curso/<id>` e a forma de entrada como `entrada/historico` ou `entrada/modo-livre`, uma vez por visita e de novo se mudar. Antes do check-in nada disso é enviado. Configurações, Novidades, Grade mágica e Grade projetada contam como `janela/<nome>` ao abrir. O endereço do navegador continua igual. O texto do Sobre passou a dizer o que é contado. O módulo fica em `src/ui/telemetria.ts`, com testes em `tests/telemetria.test.ts`. Desenho em `docs/superpowers/specs/2026-12-18-medicao-telas-design.md`.
  - **Limites.** O GoatCounter não reconhece a mesma pessoa em dias diferentes, então o número por curso conta visitas e não alunos distintos. O beta tira o GoatCounter do HTML, então nada aparece no painel antes da promoção.
  - **Pendência.** Conferir o painel do GoatCounter depois da promoção à produção.

- **TASK-90 — Matéria já aprovada no quadro de matérias em curso e fim do aviso de horas a mais:**
  - **Registrado em 13/12/2026.** Um aluno matriculado em 8 matérias via 7 no quadro, porque a matéria de meio semestre já tinha saído como aprovada em "Disciplinas Matriculadas". Ele também recebia avisos de 15h e 30h a mais em 2º Estrato e Humanidades sem ter cursado nada nesses ciclos, só pelo tamanho das matérias que a projeção escolhe.
  - **Entregue.** A matéria já aprovada aparece no quadro marcada, travada e com o texto "Já aprovada", e entra na contagem. O Simulador não gera mais aviso de horas a mais em nenhuma categoria. O número continua no cartão do requisito, e os avisos de horas que faltam e de pedidos não atendidos seguem iguais. Testes em `tests/materia-aprovada-na-matricula.test.ts` e `tests/simulador-fixadas-excedente.test.ts`.
  - **Promovida à produção em 13/12/2026**, junto da TASK-88.

- **TASK-89 — Arrastar e zoom de pinça no fluxograma pelo celular:**
  - **Registrado em 13/12/2026.** Um usuário avisou que, no celular, não dava para arrastar nem dar zoom nas telas de árvore e trilhas. O canvas só escutava eventos de mouse e a roda do mouse. No toque, arrastar rolava a página e a pinça ampliava a página inteira.
  - **Entregue.** O canvas passou a usar Pointer Events e `touch-none`. Um dedo arrasta e dois dedos dão zoom e movem ao mesmo tempo. O arrasto pode começar em cima de um bloco, e o toque só abre a cadeia de pré-requisitos se o dedo ficar parado. No celular o canvas ocupa até 65% da altura da tela, para sobrar área onde rolar a página. A dica de navegação muda em tela de toque. O botão "Limpar cadeia" saiu da barra de cima e flutua no canto do canvas, porque no celular ele quebrava a linha da barra, empurrava o canvas 40px e o toque seguinte caía em outro bloco. O cálculo fica em `src/ui/gestos-canvas.ts`, com testes em `tests/gestos-canvas.test.ts` e um contrato em `tests/mobile-ui.test.ts`.
  - **Pendência.** Conferir num celular real.
  - **Promovida à produção em 13/12/2026**, por decisão do dono.

- **TASK-88 — Tirar as reviews da interface:**
  - **Registrado em 13/12/2026.** Um usuário encontrou problemas nas avaliações da comunidade, e o dono avaliou que a primeira rodada ficou solta, com pouco sentido e com barreira alta para avaliar. A decisão foi tirar as reviews de todas as telas e repensar a feature depois.
  - **Entregue.** Saem a estrela do cabeçalho e do menu mobile, a seção "Avaliar o semestre" da Situação, as estrelas com contagem no Catálogo, em Matérias abertas e na Grade, os painéis de disciplina e de professor, e os textos de Como usar e Sobre. O formulário continua aberto, e a ingestão semanal e o domínio `src/domain/reviews/` continuam no repositório.
  - **Arquivo.** A v1 completa fica na tag `arquivo/reviews-v1`, e `docs/arquivo/reviews-v1.md` explica o que saiu, o que ficou e como recuperar.
  - **Novidades.** Um aviso nas Novidades diz que o sistema de avaliações está em ajuste e melhoria e foi removido temporariamente. A versão das Novidades mudou para `reviews_pausa_2026_12_v1`, então o modal abre de novo para todos.
  - **Promovida à produção em 13/12/2026**, por decisão do dono.

- **TASK-87 — Prévia da grade com professores no Simulador:**
  - **Registrado em 12/12/2026.** Nasceu no protótipo `spike/simulador-previa-grade` e foi separada da fase de inclusão, para subir sozinha. Entra na promoção de dezembro (TASK-70), por decisão do dono em 12/12/2026.
  - **Entregue.** Cada semestre projetado ganha o botão "Ver grade", que abre a grade de dias e aulas com a turma que o motor reservou, a sala e a legenda com turma, professor e horários. Matéria sem horário aparece na legenda com o motivo. Na lista do semestre, cada matéria mostra a turma e o professor. Os horários vêm da oferta usada como base, e o modal avisa quando a oferta do semestre ainda não saiu. O modal usa a paleta da Grade, fecha com Esc e com o voltar do Android, e prende o foco do teclado enquanto está aberto. Testes em `tests/grade-projetada.test.ts`.
  - **Conferido em 12/12/2026.** Em 390px, sem rolagem lateral, e com histórico real de BSI 981 junto da correção de matéria pedida que abre depois.

- **TASK-86 — Matéria cancelada no semestre em curso:**
  - **Registrado em 12/12/2026.** O Portal mantém a matéria cancelada em "Disciplinas Matriculadas", com a situação "Cancelado" no lugar de "Cursando". O Oásis ignorava a situação, presumia a aprovação e tirava a matéria da grade do semestre seguinte. O formato foi confirmado em um histórico real, que fica fora do repositório.
  - **Entregue.** A regra fica em `src/domain/motor/matriculas.ts` e vale para a aprovação presumida, a elegibilidade, o Catálogo e o progresso da grade. Como é aplicada na hora de usar o dado, vale para históricos já importados. O quadro Matérias em curso mostra a cancelada em vermelho, desmarcada, com o texto "Matéria Cancelada", e pede para desmarcar o que foi cancelado depois da emissão do PDF. A leitura das cursadas passou a aceitar "Cancelada". Testes em `tests/materia-cancelada.test.ts`.
  - **Promovida à produção em 13/12/2026**, junto da TASK-70.

- **TASK-85 — Roadmap da página Sobre atualizado:**
  - **Registrado em 11/12/2026.** O roadmap parava em 5 de agosto, com a matriz 708 como único item futuro.
  - **Entregue.** Entram os marcos de agosto a dezembro (avaliações da comunidade, Simulador modelável, planejamento de 2027.1, redesign e Design 976) e um terceiro estado, "Em teste no beta", para o que já está no sandbox e ainda não foi ao site oficial. O futuro segue a ordem do dono, em etapas numeradas. Etapa 1 é Design e redesign no site oficial. Etapa 2 é a inclusão (turmas do câmpus, turma da matrícula ou só da inclusão, opção na Sugestão e no Simulador) e a grade com professores no Simulador. Etapa 3 são as Turmas Abertas de todo o Câmpus Curitiba e os novos cursos, incluindo as matrizes 708 e 540. Etapa 4 são os outros câmpus. Três ideias do backlog fecham a lista (TASK-64, TASK-65 e TASK-54).
  - **Manutenção.** Quando um item "Em teste" for promovido à produção, o estado dele passa a `concluido`.

> **Atualização (2026-09-07):** as TASK-45 a 50 saíram do sandbox e entraram na
> `main` oficial pela branch `feat/port-sandbox-45-50`, por `git merge
> sandbox/main` — merge limpo, sem conflito, verificado antes com
> `git merge-tree`. Os 13 commits que a `main` tinha a mais (reviews,
> Gestão da Informação, conservação de formatura) foram preservados.

- **TASK-61 — Acervo de referência configurável por `OASIS_MATERIAL`:**
  - Testes e ferramentas que leem PDFs pessoais apontavam para caminhos fixos de máquinas
    antigas (`I:\Meu Drive\...` em `historico-real.test.ts`, `parse_matriz.py`,
    `parse_turmas_pdf.py` e `validate_turmas.py`; `materiais-referencia\...` em
    `_check_nums.py`, `_peek_coords.py` e `diagnostico_matrizes.py`). Em qualquer outra
    máquina os blocos eram pulados em silêncio, sem aviso de que a rede de proteção estava
    desligada (o mesmo mecanismo do BUG-03).
  - `OASIS_MATERIAL` passa a apontar para a raiz do acervo (a pasta que contém os
    `Material Referência <curso> <matriz>/`). Os testes usam `tests/material.ts` e as
    ferramentas `tools/material.py`. Precedência nos testes: variável específica
    (`OASIS_MATERIAL_CONTROLE_978`, `OASIS_MATERIAL_MECATRONICA_823/973`, `OASIS_ACERVO`)
    > `OASIS_MATERIAL` > cópia legada `materiais-referencia/`. Sem nenhuma, tudo continua
    sendo pulado, como na CI.
  - Nas ferramentas, o PDF padrão de BSI 981 (`Lista de Matérias Matriz Curricular.pdf` e
    `Turmas Abertas - Portal do Aluno UTFPR.pdf`) é resolvido dentro do acervo; sem o
    argumento e sem a variável, o script encerra com uma mensagem clara.
  - **Medido (2026-10-13):** sem a variável, a suíte fecha em 678 aprovados, 23 pulados e 0
    falhas (igual a antes). Com ela apontando para o acervo, a suíte vai de 701 para 735 casos
    e os pulados caem de 23 para 8: 723 aprovados, 8 pulados e **4 reprovados**, todos por
    dado do acervo, não pelo ajuste de caminho:
    - O histórico de Controle 978 sem nome reconhecido e o de Eng. Comp. 962 lido com 0
      disciplinas reprovam em `historico-real.test.ts`, o de 962 também em
      `conservacao-formatura.test.ts`. São os **BUG-01** e **BUG-02**, já abertos.
    - **Achado novo:** o histórico da matriz 973 reprova em `conservacao-formatura.test.ts`
      (`soma das categorias optativas x coluna E do Quadro Resumo`: o motor soma **0h**, o
      Quadro Resumo traz **45h**). Causa não investigada; a hipótese a verificar é que as
      optativas da 973 vivam em ids que `CATEGORIAS_OPTATIVAS` não lista.
  - **Não alterado nesta tarefa:** os três casos nominais de `historico-real.test.ts`
    (`Histórico Completo.pdf`, `namie.pdf`, `historico2026-1.pdf`) apontam para arquivos
    que não existem mais na raiz do acervo; há históricos dos mesmos alunos dentro de
    `Material Referência BSI 981/`, com outros nomes. Seguem pulados até alguém confirmar que
    são os mesmos documentos.

- **TASK-57 — Modo Planejamento 2027/1: três estados de semestre e oferta projetada:**
  - O site tratava 2026.2 como pré-matrícula em verde meses depois de o semestre
    ter começado, e não havia como planejar 2027.1: o seletor só listava período
    com PDF de Turmas Abertas publicado, e o de 2027.1 só sai perto da matrícula.
  - O calendário virou um módulo, `src/domain/semestres.ts`, com
    `SEMESTRE_PLANEJAMENTO`, `SEMESTRE_CORRENTE`, `estadoDoSemestre` e
    `descritorDoSemestre`. As funções de semestre que moravam no
    `simuladorFormatura.ts` (`proximoSemestre`, `formatarSemestre`,
    `ofertaReferenciaDoSemestre`) foram para lá, reexportadas de onde estavam.
  - **Três estados, como a tela Como Usar já prometia:** planejamento (verde),
    corrente (laranja) e passado (cinza). Antes eram dois, e tudo que não fosse
    pré-matrícula era rotulado "Passado" — inclusive o semestre em curso.
  - **2027.1 não entra em `ofertas`.** `oferta.semestre` significa "de onde estas
    turmas vieram"; materializar uma cópia faria o site afirmar que tem um quadro
    oficial que a UTFPR não publicou, quebraria a identidade de objeto que a
    regressão da 823 afere e congelaria Mecatrônica vazia, cujas ofertas chegam
    por chunk assíncrono. A resolução acontece em `ofertaDoSemestre`, na leitura,
    pelo mesmo espelho de paridade que o simulador já usava.
  - Banner próprio explica de onde vieram as turmas e que elas vão mudar; montar
    grade e mandar ao simulador ficam liberados no semestre de planejamento.
  - Corrigido um caminho que morria em silêncio: em semestre projetado o
    `ofertas.find` de `gradeFixada` não achava nada e a importação da grade do
    Planejamento sumia sem erro.
  - `REPOSITORIO.md` §4 ganhou o checklist da virada de semestre, que não existia
    em lugar nenhum — a lista de literais a mexer era descoberta a cada período.

- **TASK-58 — Aprovação presumida das matérias em curso:**
  - Quem monta a grade do próximo semestre não está onde o histórico o coloca: as
    matérias de 2026.2 ainda não têm nota, mas as subsequentes delas abrem em
    2027.1. Sem contá-las o planejamento devolve um semestre travado em
    pré-requisitos que na prática vão estar cumpridos.
  - Painel em Minha Situação lista as disciplinas em curso com um marcador por
    matéria, ligado por padrão. Marcadas, contam como aprovadas: liberam
    pré-requisito, somam carga horária e saem da projeção de formatura.
  - **Aplicada uma vez, na borda da interface** (`motor/presuncao.ts`), num perfil
    derivado. Todo o motor lê desse perfil e nenhum módulo sabe que a presunção
    existe — um interruptor dentro do simulador consertaria só o simulador e
    deixaria Catálogo, Posso Cursar e o painel divergentes.
  - **A carga horária move junto.** `progressoGlobalDoCurso` e
    `cumpridoPorCategoria` leem de `resumoGeral`/`resumoConjuntos`, nunca de
    `aprovadas`; presumir só em `aprovadas` faria o simulador parar de planejar a
    matéria e continuar cobrando as horas dela.
  - Persistimos só os códigos, nunca o perfil presumido: gravá-lo o tornaria
    indistinguível do real no carregamento seguinte, e a suposição deixaria de
    ser reversível. A escolha viaja no savefile, em campo opcional — savefile
    antigo continua válido, sem bump de versão.
  - **Parser:** o cabeçalho `Disciplinas Matriculadas - 2026/2` passa a ter o
    semestre capturado. É o que distingue matéria em curso agora de um PDF
    emitido meses antes, cujas matérias já têm nota lançada.
  - **Bug morto corrigido de passagem:** `Catalogo.tsx` comparava
    `situacao === "matriculado"`, mas o parser emite o texto do Portal
    (`"Cursando"`) e as matriculadas nunca entraram em `perfil.cursadas`. A
    marcação era sempre falsa; agora lê `perfil.matriculadas`, como o resto do
    motor.

- **TASK-59 — Avisos e conflitos em pop-up, no canto inferior direito:**
  - Os alertas do Simulador empilhavam no topo da tela e empurravam a projeção
    para baixo; o choque de horário ao adicionar turma abria janela bloqueante.
  - `src/ui/toasts/` traz a pilha: `pilha.ts` é módulo puro (a suíte roda em
    ambiente `node` e não executa efeitos — timer e deduplicação precisavam ser
    testáveis fora do React), `contexto.tsx` bate o relógio, `PilhaToasts.tsx`
    renderiza.
  - **`publicarUmaVez` não republica nem reinicia o relógio.** O Simulador
    recalcula a projeção a cada mexida num controle; sem essa trava, arrastar o
    slider de ritmo reciclaria o mesmo aviso.
  - Tom `alerta` (choque de turma, pedido negado) não expira sozinho: substitui
    um modal e some só no X. Passar o ponteiro pausa a contagem.
  - `ModalConflitoTurma` foi apagado; `verificarChoqueAoAdicionar` e
    `descreverChoque` foram para `motor/grade.ts`, junto de `conflitosDaAdicao` e
    `rotuloSlot`, de onde a suíte já importava.
  - **Armadilha registrada:** ~20 componentes usam `animate-in` / `fade-in` /
    `zoom-in-95`, classes do plugin `tailwindcss-animate` que **nunca foi
    instalado** — são classes mortas que não animam nada. A pilha declara
    keyframes próprios via `@theme --animate-*` do Tailwind v4, com respeito a
    `prefers-reduced-motion`, e um teste de guarda impede que as classes mortas
    entrem ali.
  - O registro completo continua na página, recolhido num `<details>`: o toast
    some sozinho, e quem estava rolando perderia a informação para sempre.

- **TASK-60 — Simulador sob demanda, para caber no teto de bundle móvel:**
  - O port do sandbox levou o bundle inicial de 412 KiB para 422,9 KiB gzip,
    acima do limite de 420 KiB que `scripts/verificar-bundle.mjs` guarda.
  - `TelaSimuladorFormatura` passou a entrar por `React.lazy`: ele carrega a
    tela, os controles de modelagem e o motor de projeção, mas só abre com
    histórico importado e depois de um clique na navegação.
  - `ValorExclusoes`/`EXCLUSOES_VAZIAS` e `ValorModelagem`/`MODELAGEM_VAZIA`
    foram para `telas/valoresSimulador.ts`, sem React nem motor: o `App` guarda
    esse estado, e importá-lo dos componentes arrastava tudo de volta.
  - Resultado: **404,8 KiB** — abaixo até da linha de base anterior ao port, com
    o simulador num chunk próprio de 19,35 KiB gzip.

> As TASK-45, 46, 47, 49 e 50 foram desenvolvidas no repositório **sandbox**
> (`oasisutfpr-sandbox`), cada uma em sua branch e integradas na `main` de lá.

- **TASK-49 — Painel de filtros unificado e filtro de turno/horário no Planejamento:**
  - Os filtros abriam um **segundo cartão** solto abaixo da busca — duas caixas falando da mesma coisa. Agora o próprio bloco da busca expande para baixo.
  - Entram as duas travas da Sugestão de Grade: **turnos** (manhã/tarde/noite) e **janela de aulas**, com o rótulo `T2 · 13:50–14:40`.
  - **Os filtros agem em dois níveis:** escondem a matéria que não tem nenhuma turma no horário pedido e, dentro do card, escondem as turmas que não servem. Só o primeiro nível deixaria o aluno filtrar por noite e ainda escolher turma de manhã na hora de marcar.
  - Turma já marcada nunca some da lista, mesmo fora do filtro: ele perderia de vista o que escolheu e não teria como desmarcar. Janela invertida é ignorada com aviso, em vez de devolver lista vazia sem explicação.
  - Credita **Gabriela Jahn Henning** como revisora na página Sobre.

- **TASK-50 — Manipular a oferta de cada semestre no Simulador:**
  - Cada disciplina projetada ganha setas `‹ ›` para mover ao semestre vizinho, `✕` para tirar do plano (**nunca em obrigatória** — sem ela não há formatura) e **arrasto** para qualquer outro semestre.
  - Botão **adicionar matéria neste semestre**, com o que ainda falta **agrupado por categoria** e as horas faltantes de cada uma: o aluno escolhe pelo que falta, não decorando código.
  - No motor, `fixacoesPorSemestre` prende a disciplina a um semestre. Ela fica fora de todos os outros e ganha prioridade máxima no dela — acima até das obrigatórias, porque o aluno apontou o lugar.
  - **É pedido, não ordem:** se lá não couber (pré-requisito travado, teto de carga estourado, sem turma sem choque), o motor relata via `semestre-fixado` e devolve a disciplina ao pool. Sem essa devolução ela ficaria reservada para um semestre já passado, e a projeção deixaria de fechar por causa de um arrasto.
  - Duas guardas de borda: prender a semestre **anterior ao início** da projeção é recusado na entrada (aquele semestre nunca seria visitado), e fixação que o horizonte não alcançou é relatada no fim.
  - **Arrasto por Pointer Events, não pelo drag-and-drop do HTML5:** aquele simplesmente não existe em toque, e o recurso nascia restrito ao desktop. Pointer unifica mouse, dedo e caneta no mesmo caminho de código.
  - O gesto sai de uma **alça dedicada** (`⠿`), e não do bloco inteiro: `touch-none` desliga a rolagem no elemento que o recebe, e no bloco inteiro o dedo não conseguiria mais rolar a linha do tempo.
  - O destino é descoberto por `elementFromPoint` sobre `data-semestre`: no toque não existe "elemento sob o cursor" durante o gesto — os eventos continuam indo para quem iniciou o toque.
  - Etiqueta seguindo o ponteiro, com `pointer-events-none`. No toque é o único retorno visual (o dedo cobre a origem); sem o `pointer-events-none` ela seria o próprio alvo do `elementFromPoint`.
  - Soltar no semestre de origem não conta como mudança: sem essa guarda, um toque acidental fixaria a disciplina onde ela já estava e ela apareceria no painel de ajustes como pedido do aluno.
  - O `Card` passou a repassar os atributos ao elemento raiz; antes ele engolia o `data-semestre`.

- **TASK-45 — Pré-requisito liberado por reprovação com média ≥ 4,0 (todos os cursos):**
  - Desenho em `docs/superpowers/specs/2026-08-06-liberacao-janela-simulador-design.md` §1. Desenvolvimento no sandbox.
  - **Regra da UTFPR:** quem reprova na pré-requisito **por nota**, com `media >= 4.0`, fica liberado para cursar a subsequente. Reprovação **por frequência** (`frequencia < 75`) não libera, ainda que a média seja alta.
  - **A regra não pode entrar em `cumpre()`:** aquela função responde "isto integraliza?" e é a base do cálculo de carga de `situacao.ts`, `progressoGrade.ts` e do simulador. Creditar a reprovada ali inflaria o 1º estrato e anteciparia a formatura projetada. Vive isolada em `motor/prerequisitos.ts`, resolvendo o código pelo `MapaIdentidade` para valer também por equivalência.
  - **Dois gates recebem a regra:** `motor/elegiveis.ts` (Planejamento) e `motor/simuladorFormatura.ts` (projeção, em `alcancavel()` e no laço). O `motor/fluxograma.ts` chegou a ser listado no desenho e **não** é gate: nunca recebe `PerfilAluno`, desenha a cadeia institucional da matriz, e a tela só pinta o que está em `perfil.aprovadas`.
  - **Fim do bloqueio de adição:** hoje o card com pré-requisito pendente simplesmente não renderiza a lista de turmas. Passa a renderizar sempre, com o aviso como linha de alerta acima dela. A badge sobrevive, renomeada de `bloqueada` para `pré-requisito pendente` — depois desta mudança nada está bloqueado, e chamar de bloqueio o que o aluno consegue fazer é a interface mentindo.
  - **Não muda:** o bloqueio por conflito de horário, e a Sugestão de Grade continua não sugerindo matéria com pré-requisito pendente (sugerir ≠ permitir).

- **TASK-46 — Filtro de janela de aulas na Sugestão de Grade:**
  - Desenho em `docs/superpowers/specs/2026-08-06-liberacao-janela-simulador-design.md` §2.
  - Os checkboxes de turno são grossos demais: quem não consegue chegar antes das 13h50 não tem como pedir "tarde a partir de T2". Entram `aulaInicial`/`aulaFinal` sobre a régua contínua M1→N5, com rótulo `T2 · 13:50–14:40` (via `rotuloComHora`, que já existe) — o filtro se orienta pela estrutura de aulas da grade, nunca por horário solto.
  - **Turnos e janela compõem, não se substituem:** a turma passa se o turno está permitido **E** todos os slots caem na janela. É o que mantém expressável o caso não-contíguo ("manhã e noite, sem tarde, nada depois de N3"). Padrão M1–N5 = filtro inerte.
  - Guardas para janela invertida e para combinação que não deixa nenhum slot de pé.

- **TASK-47 — Simulador de Formatura modelável (trilhas, troca de matérias, ritmo e horário):**
  - Desenho em `docs/superpowers/specs/2026-08-06-liberacao-janela-simulador-design.md` §3.
  - Hoje `escolherTrilhasAlvo()` decide sozinho em quais trilhas o aluno investe, e ele só consegue dizer o que **não** quer (exclusões). Esta task inverte isso.
  - **Camada 1 (óbvia, junto do ritmo):** seletor de trilhas-alvo com progresso por trilha (`45/90h`); só renderiza em curso que tem trilha.
  - **Camada 2 (contextual, na linha do tempo):** botão *trocar* em cada disciplina projetada substituível, listando candidatas da mesma categoria/conjunto e re-simulando com a escolhida fixada. Obrigatória não tem substituta e não ganha botão.
  - **Camada 3 (painel avançado, o das exclusões):** ritmo por semestre, janela de horário na projeção (reusa TASK-46) e a lista bruta de disciplinas fixadas.
  - **Pedidos impossíveis** (trilha sem oferta que feche as 90h, optativa fixada em categoria já fechada) saem pelo canal que já existe: `TipoExclusao` alargado com `trilha-alvo` e `disciplina-fixada`, e a copy do painel passa a "pedidos que a integralização não permitiu atender". Segue valendo que são pedidos, não ordens.

- **TASK-48 — Janela de período na Sugestão de Grade e no Simulador:**
  - Desenho em `docs/superpowers/specs/2026-08-07-janela-periodo-design.md`.
  - **O caso:** o Histórico de Eng. Eletrônica (968) de um aluno no 6º período gerava Sugestão de Grade com **TCC1 (ELE91, 9º período) em segundo lugar**, e o Simulador punha o TCC no primeiro semestre projetado.
  - **Não faltava dado:** as 1.290 disciplinas das oito matrizes têm `periodo` preenchido, e nas 172 optativas da 968 ele já é idêntico ao `periodo_inicial` do conjunto. O defeito era que **`bloqueio()` nunca lia `d.periodo`** — iterava só sobre `d.prerequisitos`, e a 968 não declara pré-requisito para o TCC porque a trava é regimental, fora da tabela da matriz.
  - **A regra (decisão do dono, 2026-08-07):** é trava real de matrícula, não recomendação. Diferença de **até 2 períodos é permitida** — quem está no 7º alcança a do 9º; no 6º, não. Por ser trava, o motivo entra no `motivoBloqueio`, ao lado dos pré-requisitos, e o "Posso Cursar" o exibe sem trabalho adicional.
  - **Só limita para cima:** a dependência do 3º período continua à mão de quem está no 6º. E falha aberto onde falta período — histórico sem período, disciplina que só existe na oferta.
  - **No Simulador, contra o período projetado**, não o de hoje: o TCC não some da projeção, espera o 7º. Lá o gate lê o período declarado pelo histórico, **sem** o fallback `?? 1` que existe para a projeção andar — usá-lo como dado real fazia o modo livre simular um calouro e barrar tudo do 4º para cima (quebrou a invariante de pagamento duplo da 962 até ser isolado).
  - **Pontuação por distância, em commit separado:** o termo `(10 - período) × 12` era ancorado num 10 fixo e nunca ficava negativo, então o TCC voltava ao topo assim que o aluno chegava ao 7º. Vira assimétrico — atrasada é dívida e ganha até +40, adiantada paga −25 por período à frente, zero no próprio período para não inflar optativa contra obrigatória — e passa a valer para **toda** categoria (grupo de escolha não tinha noção de período nenhuma, parte do motivo de a 968 se comportar tão mal). Sem histórico, o termo antigo é o fallback.
  - **A UI acompanhou:** o modal de explicação dos cálculos citava `(10 - período) × 12` textualmente ao aluno.
  - **Fora de escopo, aberto:** a matriz 823 (Mecatrônica) não declara **nenhum** pré-requisito — 0 de 89 disciplinas, contra 105/201 na 968. Tem cara de coluna não lida pelo parser; a janela de período reduz o estrago, mas não substitui as cadeias ausentes.

- **TASK-29 — Savefile local, Novidades de lançamento e créditos organizados:**
  - O modal de **Novidades** abre automaticamente uma única vez por navegador após este lançamento, inclusive ao terminar o cadastro com PDF. A leitura só é marcada ao fechar; a chave versionada permite que o próximo lançamento volte a aparecer.
  - O conteúdo foi organizado em Avaliações da Comunidade, matriz 806 de Sistemas de Informação e savefile. A seção de avaliações mostra visualmente qual botão procurar no Planejamento; o savefile é explicado sem duplicar o botão das Configurações dentro do modal.
  - Em Configurações, o aluno pode baixar e importar um JSON versionado com o perfil já derivado do parser e as grades/planejamentos montados. O PDF original nunca entra no arquivo nem sai do navegador; a importação valida o formato e pede confirmação antes de substituir os dados locais.
  - Na página Sobre, revisores e outros apoiadores agora aparecem em grupos distintos, ambos em ordem alfabética.
  - O Como Usar passou a documentar as avaliações, o savefile, as matrizes cobertas e o tratamento de consignações. O Roadmap registra as datas de entrada de cada curso e mantém como objetivos as matrizes 708 de Controle e Automação e 973/823 de Mecatrônica.
  - As matrizes de expansão foram retiradas da raiz do acervo privado e organizadas fora do repositório em uma pasta por curso e matriz, no mesmo padrão dos materiais de referência existentes.
- **TASK-30 — Avaliações de disciplinas consignadas e identidade entre matrizes:**
  - A coleta aceita disciplinas `aprovado` e `consignado`; `reprovado`, `dispensado`, `cancelado` e `cursando` continuam fora. ENADE, estágio e atividades complementares permanecem não avaliáveis.
  - Nas consignações, o parser guarda o código canônico da matriz para progresso/Planejamento e, separadamente, o código original efetivamente cursado para nome, elenco e envio da avaliação.
  - Quando o histórico imprime docentes, eles são preservados e a tela tenta pré-selecionar a unidade correspondente no roster global. Se a unidade não existir nas ofertas versionadas, o nome lido continua disponível como sugestão explícita, sem inventar correspondência.
  - Nomes ausentes da matriz do aluno, como a eletiva externa `GE70L`, são resolvidos pelas matrizes e ofertas de todos os cursos. Testes sintéticos e regressão opt-in com a matriz 844 cobrem código original, professor, nome e round-trip para o código canônico do Planejamento.
- **TASK-31 — Entrada portátil, próximos cursos e identidade pública do site:**
  - O check-in inicial passa a aceitar diretamente um savefile exportado em outro navegador, usando a mesma validação versionada e a mesma confirmação já adotadas nas Configurações.
  - Mecatrônica e Design aparecem no seletor como objetivos “Em breve”. Controle e Automação permaneceu bloqueado até a validação da matriz 978 e foi habilitado pela TASK-33.
  - O compartilhamento recebe cartão Open Graph próprio em 1200×630, e a página passa a declarar canonical, identidade `WebSite`, favicon raster estável, sitemap e metadados sociais. No beta, as URLs sociais apontam para o próprio ambiente e o `noindex` permanece ativo.
  - A política de dados no Sobre explicita discretamente que o GoatCounter, open source, contabiliza o uso e é a única integração de telemetria externa; histórico, perfil e grades permanecem fora dessa contagem.
- **TASK-32 — Eletivas completas na coleta de avaliações:**
  - Eletivas reconhecidas passam a resolver o nome pela pool versionada; `ELN8CB` e `ELN82D`, observadas nos históricos BSI 981, ficam cobertas no catálogo futuro com seus nomes e cargas oficiais do documento.
  - Um alvo cujo nome não seja confirmado por matriz, oferta, pool ou histórico deixa de exibir o botão Avaliar, impedindo reviews identificadas apenas por código.
  - A tabela de eletivas do Histórico Escolar não contém professor e o pipeline não publica docentes fora do roster. Por isso, uma eletiva só aparece nas avaliações quando existe oferta versionada com docente; `ELN8CB` e `ELN82D` ficam ocultas da coleta até essa fonte existir, em vez de oferecer um botão que produziria resposta eternamente pendente.
  - Na rota geral “professor não está na lista”, a interface passa a exigir o nome completo antes de abrir o formulário e o envia preenchido, sem atribuir ao aluno um docente inventado.
- **TASK-33 — Engenharia de Controle e Automação (matriz 978):**
  - Implementada exclusivamente no sandbox com matriz oficial de 173 disciplinas, 3525h obrigatórias, 675h optativas, 420h de extensão, estágio `ELT78C` de 360h e as cinco trilhas de formação de 135h.
  - A quinta trilha agrega as subáreas 1146–1149: disciplinas de qualquer uma delas creditam o conjunto-pai 1140 sem duplicar a exigência. Situação, Catálogo, Planejamento, Grade Mágica e Simulador usam esse descritor próprio.
  - Importadas as ofertas de 2025/2, 2026/1 e 2026/2; a vigente tem 147 disciplinas, 410 turmas e 1371 horários. O parser de Turmas Abertas passou a reconhecer o cabeçalho e as colunas próprias do curso. O leitor de backup também passou a aceitar disciplinas sem o sufixo de aulas semanais, evitando anexar turmas e nomes ao bloco anterior.
  - Check-in, avaliações da comunidade, Como Usar, Novidades e roadmap foram atualizados. Há validador Python específico e regressão Vitest, inclusive auditoria opt-in contra histórico real mantido fora do repositório.
- **TASK-34 — Orientar a geração de PDF textual no check-in:**
  - O tutorial “Não sei gerar meu histórico” recomenda a opção nativa **Salvar como PDF** do navegador, preferencialmente no Chrome, e desaconselha explicitamente **Microsoft Print to PDF**, que pode rasterizar o documento e impedir a extração de texto.
  - A comparação visual destaca a opção correta e a incorreta, preserva a orientação de papel A3 e ensina a confirmar que uma palavra pode ser selecionada no arquivo antes do envio.
  - Validado no modal renderizado, em modo escuro, além da suíte completa com 384 testes aprovados e do build de produção.
- **TASK-35 — Régua qualitativa de Carga de Trabalho nas avaliações:**
  - Removidas da descrição as estimativas objetivas de horas semanais, que variavam demais conforme ritmo, experiência e organização de cada aluno.
  - Os cinco pontos agora usam somente qualificadores diretos de tempo, de **Muito leve** a **Muito pesada**, preservando a separação entre volume de trabalho e dificuldade conceitual.
  - Regressão automatizada impede a reintrodução de faixas de horas na régua exibida pelo site.
- **TASK-36 — Endurecimento e validação da experiência móvel:**
  - Controles principais de Planejamento, cenários de grade, filtros, modais e contato respeitam alvo mínimo de toque de 44px no celular; textos operacionais abaixo de 12px foram elevados sem inflar metadados auxiliares.
  - Barra de grade, contato e gavetas respeitam `safe-area-inset-bottom` e altura dinâmica (`dvh`), evitando sobreposição com a barra do navegador e o recorte de iPhones. O contato só sobe quando a barra de grade realmente está visível.
  - Grades e tabelas de Gestão da Informação mantêm a densidade necessária, mas passam a anunciar a rolagem horizontal, têm região acessível por teclado e mostram instrução explícita no celular.
  - O pdf.js e seu worker saem do carregamento inicial e só são baixados quando um PDF é escolhido. O bundle inicial caiu de **508,2 KiB para cerca de 400 KiB gzip**; o build agora reprova regressão acima de 420 KiB.
  - Contratos Vitest cobrem carregamento tardio, área segura, alvos de toque e rolagem. A validação visual nos viewports de 320, 360, 390 e 412px confirmou zero overflow global, controle cortado ou alvo visível abaixo de 44px antes da publicação exclusiva no sandbox.
- **TASK-37 — Classificação curricular no Catálogo e importação direta no Simulador:**
  - Os cards do Catálogo passam a exibir a categoria curricular da disciplina e, quando aplicável, a trilha específica para a qual suas horas contam, sem repetir a carga horária.
  - O Simulador de Formatura permite escolher diretamente uma grade A/B/C já montada no Planejamento de Matrícula e usá-la como primeiro semestre da projeção, reaproveitando a mesma ponte já oferecida na tela da grade.
- **TASK-38 — Engenharia Mecatrônica (matriz 973):**
  - Importada do PDF oficial do Portal a matriz 973: 208 componentes, 3435h obrigatórias, 300h optativas, 420h de extensão, Ciclo de Humanidades de 60h e duas trilhas formativas de 120h.
  - O projeto K-Matrizes serviu como apoio inicial, mas a consulta oficial local prevalece nas divergências. O parser ganhou perfil posicional próprio para a 973 e o validador específico encerra com 0 erros.
  - Check-in, Catálogo, Situação e Fluxograma reconhecem o curso, inclusive no Modo Livre. O Catálogo diferencia categoria, trilha e extensão; o Fluxograma cruza a matriz com as ofertas próprias.
  - A oferta oficial 2026.2 contém 176 disciplinas, 440 turmas e 1523 horários; os backups do Grade na Hora cobrem 2026.1 e 2025.2. A anomalia publicada de `ME79B S01` sem horário é preservada e documentada como R9.
  - Planejamento, Grade Mágica, Simulador e avaliações da comunidade usam as ofertas próprias de Mecatrônica, sem reutilizar dados de outro curso.
  - Os dois semestres históricos carregam depois da primeira renderização, mantendo 2026.2 no caminho crítico. Validado com 403 testes aprovados, 16 testes opt-in ignorados e bundle inicial de 417,5 KiB gzip, abaixo do limite de 420 KiB.
- **TASK-40 — Engenharia Mecatrônica (matriz 823 antiga):**
  - Importada e validada a matriz oficial com 89 componentes, 4066h obrigatórias, 90h de Humanidades, 240h eletivas, estágio obrigatório de 400h e 264 equivalências para códigos posteriores.
  - O histórico local de referência fecha sem divergências e permanece fora do repositório público; nenhum dado pessoal foi incorporado aos artefatos versionados.
  - As fontes de Turmas Abertas da pasta 823 são idênticas às da 973, portanto as duas matrizes compartilham exatamente as ofertas de 2026.2, 2026.1 e 2025.2 sem duplicação de dados.
  - Check-in, Situação, Catálogo, Planejamento, Grade Mágica, Simulador e avaliações reconhecem a matriz antiga e resolvem as turmas atuais pelas equivalências oficiais.
  - Validada no navegador, com busca por código antigo e atual, além da suíte completa de 412 testes aprovados e bundle inicial de 402,1 KiB gzip.
- **TASK-41 — Créditos por curso e matriz na página Sobre:**
  - Incluídos os quatro históricos de apoio usados para Controle e Automação 978 e Mecatrônica 973/823, com os nomes completos conferidos localmente e sem versionar os PDFs pessoais.
  - Todos os apoiadores e revisores passam a exibir curso e matriz; a revisora da matriz 978 foi identificada e os dois grupos permanecem em ordem alfabética.
  - A ordenação e os 15 créditos são cobertos por regressão automatizada. A página foi validada visualmente com nomes, selos e matrizes legíveis.
- **TASK-42 — Cursos disponíveis abaixo da importação:**
  - O check-in passa a listar, logo após os controles de PDF e savefile, os cinco cursos e as oito matrizes cobertas pela plataforma.
  - A relação inclui matrizes detectadas automaticamente pelo histórico mesmo quando não estão selecionadas no Modo Livre, como BSI 806.
  - Posicionamento, cursos e matrizes são cobertos por regressão automatizada e o card foi validado visualmente no check-in.
- **TASK-43 — Novos cursos e matrizes consolidados em Novidades:**
  - Os cards isolados de BSI 806 e Controle 978 foram reunidos em um único bloco de expansão do sandbox.
  - O bloco lista BSI 806, Controle e Automação 978 e Mecatrônica 823/973, com um resumo do suporte curricular entregue para cada curso.
  - Estrutura, conteúdo e posição antes do savefile são cobertos por regressão; o resultado foi validado visualmente no modal.
- **TASK-24 — Implementar Engenharia de Computação — Matriz 962** *(renumerado de TASK-17, colisão de ID — ver nota no topo do arquivo)*:
  - Obter e validar a matriz curricular oficial, seus conjuntos, cargas, equivalências, pré-requisitos e regras próprias, sem herdar automaticamente as regras da 844.
  - Importar e validar as Turmas Abertas correspondentes e parametrizar situação, catálogo, elegibilidade, grade, simulador e progressão.
  - Só habilitar a opção `962 (Nova)` no check-in depois de dados, motores e regressões estarem completos.

- **TASK-44 — Nova versão do aviso de cursos e matrizes:**
  - A chave versionada do aviso passou para `cursos_matrizes_2026_08_v1`, para exibir esta expansão uma vez também a quem já tinha fechado a edição anterior.
  - O Roadmap mantém a matriz 708 de Controle e Automação como objetivo planejado após as matrizes já implementadas, enquanto sua implementação não é iniciada.

### Em Andamento

- **TASK-56 — Ao escolher entre disciplinas equivalentes, preferir a que carrega mais extensão:**
  - **Registrado em 21/12/2026.** Branch `task-56-desempate-extensao`, a partir do sandbox. A descrição original segue abaixo.
  - **Zona de arquivos.** `src/domain/motor/desempateExtensao.ts` (novo), a ordenação das candidatas em `src/domain/motor/simuladorFormatura.ts` e `tests/desempate-extensao.test.ts`.
  - **Feito em 21/12/2026.** A prioridade do Simulador virou a função `prioridade`, e depois dela roda `desempatarPorExtensao`. Ele só troca a ordem de candidatas que a prioridade deixou empatadas (mesma carga total, período, raridade de oferta e cadeia de dependentes) e que fecham a mesma exigência (a trilha, o grupo de escolha ou a categoria). Entre elas vem antes a de mais extensão creditável (`chextCreditavel`), então a 978 e a 976, que só creditam extensão de obrigatória, não mudam. Carga maior nunca passa à frente por causa da extensão, e candidatas de exigências diferentes não trocam de lugar. A turma continua conferida depois, candidata por candidata.
  - **Medido.** Rodei o Simulador com e sem o desempate nas nove matrizes (ritmos 4 a 7, períodos 1, 3 e 5, início em 2026-2 e 2027-1, com a oferta real). Só uma projeção mudou. Na 968 com ritmo 4, CAART02 entrou no lugar de ELH05 (60h cada) e a extensão de fora caiu de 315h para 255h, com os mesmos 17 semestres. A suíte inteira, com os testes de conservação e regressão, passou sem nenhum ajuste. Com oferta sem choque de turma e a matriz em ordem invertida, a 973 caiu de 420h para 360h e a 981 de 210h para 165h (FCH7XB no lugar de FCH7XF). Os testes novos falham quando o desempate é desligado.
  - **A confirmar com o dono.** (1) Na 962 as humanidades fecham com LEM7F1 e LEM7A1 (60h, sem extensão) e não com CAART02 e CAART03 (60h, toda de extensão). Isso não é empate, porque o passo da cadeia mais longa conta Francês 2 e Alemão 2 como dependentes, embora sejam optativas. Mudar esse passo afetaria todas as optativas, então ficou de fora. (2) A ordem da matriz ainda muda a extensão por caminhos que não são empate, como o teto de carga do semestre e o choque de turma. Exemplos são FCH7XA (60h de extensão) contra EDU7AG (45h) na 973 e FCH7PC contra duas de 45h na 981. A regra pedida cobre só o empate.
    - **Medido (2026-08-16), matriz 968.** O conjunto 1215 tem disciplinas intercambiáveis — mesmo conjunto, mesmo período 2, sem pré-requisito — mas com CHEXT diferente: `CAART02` e `CAART03` valem 60h, `CAART04` a `CAART07` valem 90h. Para o guloso do simulador elas são equivalentes; **para o aluno não são**.
    - **Efeito observado:** fechando o conjunto com `CAART03` + `CAART02` (120h de CHEXT) em vez de `CAART02` + `CAART05` (150h), o aluno passa a precisar de **345h** de extensão em projeto próprio em vez de **315h**. São 30h que ele poderia receber embutidas numa disciplina que cursaria de todo jeito.
    - **Como apareceu:** não é bug de extensão, é falta de critério de desempate. A janela de período da TASK-48 (commit `81eb1b3`) reordenou o guloso e a escolha mudou junto — ver §6.4. A janela está certa e o adiamento do TCC que ela produz vale mais que as 30h; o que falta é o desempate.
    - **Regra proposta:** quando duas candidatas satisfazem a mesma exigência e disputam a mesma vaga, desempatar pela **maior CHEXT**. Extensão embutida é carga que o aluno cumpre assistindo a uma aula que já ia assistir; extensão genérica é projeto que ele precisa procurar sozinho. Preferir a primeira é sempre melhor, nunca pior.
    - **Cuidado ao implementar:** o desempate vale só entre candidatas **realmente equivalentes** (mesma exigência atendida, mesma disponibilidade de turma). Não pode virar preferência por disciplina maior — trocar 60h por 90h só compensa quando as 30h extras são de extensão, e não carga a mais para integralizar.
    - Vale para todos os cursos com extensão: 968 (465h), 978 (420h), 973 (420h), 962 (420h) e 981 (330h).

- **TASK-22 e TASK-64 — Estágio e extensão como pendência, e o que aguarda registro:**
  - **Registrado em 21/12/2026.** Branch `task-22-64-estagio-extensao`, a partir do sandbox. Plano em `docs/superpowers/plans/2026-12-21-task-22-64-estagio-extensao.md`. As duas descrições originais seguem abaixo.
  - **Zona de arquivos.** `src/domain/motor/componentesRegistro.ts` (novo), `src/domain/motor/presuncao.ts`, `src/domain/motor/simuladorFormatura.ts`, `src/domain/savefile.ts`, o campo `declarada` e `extensao.chDeclarada` em `src/domain/tipos.ts`, `src/ui/telas/PainelRegistrosPendentes.tsx` (novo), `src/ui/telas/Situacao.tsx`, `src/ui/telas/TelaSimuladorFormatura.tsx`, `src/ui/telas/Catalogo.tsx`, a ligação em `src/ui/App.tsx`, o aviso novo em `src/ui/toasts/avisos.ts` e os testes novos.
  - **Feito em 21/12/2026.** `componentesDeRegistro` (`motor/componentesRegistro.ts`) lê da matriz estágios, complementares e provas do ENADE. O teste confere 981, 806, 844, 962, 968 e 978 e a concordância com `cursos.ts` nas nove matrizes. A marcação vira perfil derivado em `perfilComRegistros`, aplicado depois da presunção, e só as marcações persistem (`oasis.marcacoes_registro.v1` e o campo opcional `marcacoesRegistro` do savefile). No Simulador, estágio e extensão saíram das horas e da data estimada e viraram a seção "Fora da grade". O estágio fica um por semestre, na ordem da matriz, e aparece no semestre sem horas. A formatura só aparece como integralizada quando as pendências também estão cumpridas. O painel recolhido "aguardando registro" fica na Minha Situação e no Simulador, e o selo aparece também no Catálogo e nas linhas de extensão e estágio. Quando um histórico novo traz o registro, a marcação sai e o aviso aparece uma vez. Para extensão parcial ficam as duas contas. Testes em `tests/registro-pendente.test.ts` e `tests/registro-pendente-ui.test.ts`. Conferido nos dois temas, em 1366px e 390px, com perfil fictício.
  - **A confirmar com o dono.** (1) Os textos do selo ("Concluído, aguardando registro"), do resumo do painel e da nota de declaração. (2) O tom neutro do selo, cinza e sem amarelo, para não competir com o acento da tela. (3) "Falta extensão" e "Disciplinas cumpridas, veja o que é fora da grade" na formatura estimada, quando só sobram pendências. (4) A cópia de dados do reporte agora leva as marcações, dado acadêmico da mesma natureza do perfil. A página de privacidade não foi alterada. (5) A seção "Fora da grade" não fixa o estágio em semestre algum. Ela usa a vaga projetada como sugestão.
  - **Fica para outras frentes.** Trocar `cursos.ts#estagios` por `estagiosDaMatriz` na coleta de avaliações cabe à TASK-101, dona de `src/domain/reviews`. A matriz 981 traz o nome "Atividades Complementares Complementares" para ICSX50, defeito que já existia no dado e aparece na linha do tempo do Simulador.
  - **TASK-22 — Corrigir cálculo e exibição de Extensão e Estágio (1 e 2) no motor de formatura:**
    - Extensão Universitária e Estágio (1 e 2) não devem entrar no cálculo de horas/tempo do motor de formatura como as demais categorias — hoje são tratadas como carga horária computável, o que distorce a projeção.
    - Devem aparecer como **avisos** do motor (pendência a cumprir), sinalizando a necessidade de realizar a atividade, sem representar horas ou tempo calculado.
    - Regra específica de Estágio: **Estágio 1 e Estágio 2 devem ser alocados um em cada semestre** (não os dois no mesmo semestre, nem exigência de carga horária somada).
  - **TASK-64 — Marcar Estágio, Atividades Complementares, ENADE e Extensão como "concluídos, ainda não registrados no histórico":**
    - **Registrado em 2026-11-09.** Esses quatro componentes só aparecem no histórico depois que a coordenação lança o registro, e o lançamento chega semanas ou meses depois de o aluno ter cumprido a atividade: o relatório de estágio aprovado, as horas complementares entregues, o certificado de extensão protocolado, a prova do ENADE feita ou a dispensa emitida. Nesse intervalo o Oásis trata tudo como pendente, e o Simulador empurra a formatura para um semestre em que o aluno não tem mais nada a fazer.
    - **Componentes na BSI 981, para referência:** `ICSX50` Atividades Complementares, `ICSX51` Estágio 1, `ICSX52` Estágio 2, `ENADEI` e `ENADEC` (ingressante e concluinte) e as 330h de extensão (`cargas.extensao`), que no Simulador são a linha sintética `EXTENSAO`, não disciplina. Os outros cursos têm equivalentes com código próprio (ex.: `CSX50` na 806). A identificação sai da matriz de cada curso, nunca de lista de códigos fixa no código; `src/domain/reviews/forms.ts` já reconhece estes componentes para tirá-los da coleta de avaliações e é o ponto de partida.
    - **Mesmo padrão da TASK-58:** a marcação é aplicada uma vez, na borda da interface (`motor/presuncao.ts`), num perfil derivado. Todo o motor lê desse perfil (Situação, Simulador, Fluxograma, Posso Cursar) e nenhum módulo precisa saber que a marcação existe. Persistem só as marcações, nunca o perfil derivado, e elas viajam no savefile em campo opcional, sem bump de versão.
    - **Cada componente tem uma forma de marcação diferente:**
      - **Estágio:** um marcador por estágio. Estágio 1 e Estágio 2 são independentes, porque o aluno pode ter concluído só o primeiro.
      - **Atividades Complementares:** marcador único, porque o histórico registra o componente inteiro ou nada.
      - **Extensão:** horas, não marcador. O aluno informa quantas horas cumpriu e ainda não foram lançadas, e o número soma ao registrado até o teto da exigência do curso. Extensão costuma ser concluída em vários projetos ao longo do curso, então "tudo ou nada" não serve.
      - **ENADE:** marcador por prova (ingressante e concluinte). Não tem carga horária; tira só a pendência, que importa para a colação de grau.
    - **Desligado por padrão**, ao contrário da TASK-58: lá a presunção é sobre matérias em curso que o histórico mostra; aqui é declaração do aluno sobre algo que o histórico ainda não confirma.
    - **Sempre visível como declaração:** o componente marcado aparece com selo próprio ("Concluído, aguardando registro") e nunca se mistura ao que o Portal validou. É a mesma preocupação do BUG-05 de não mostrar dois números para a mesma pergunta sem rótulo.
    - **Fim natural da marcação:** quando um histórico novo já traz o registro, a marcação ficou redundante. Retirá-la sem ação do aluno e avisar uma vez ("o Portal registrou o seu Estágio 1"). Se o histórico novo trouxer menos horas de extensão do que o aluno declarou, manter a diferença e mostrar as duas contas.
    - **Relações:** TASK-22 (estágio e extensão como aviso do motor, e não como hora de grade; a marcação é o que desliga esse aviso, e convém implementar as duas juntas ou a 22 antes), TASK-23 (o guia explica como conseguir o registro; a marcação cobre o tempo de espera por ele), TASK-58 (padrão de implementação) e BUG-06 (quem marca tudo pode chegar ao estado "curso integralizado", que hoje mostra um traço no Simulador).
    - **Fluxo:** nasce em branch no sandbox e só chega à produção depois de validada (`REPOSITORIO.md` §7).

- **TASK-106 — Envio de matriz e histórico coberto pelo próprio site:**
  - **Pedido do dono (21/12/2026).** O site cobre notas e dados pessoais do histórico no navegador, mostra o resultado para a pessoa revisar e só então envia. O nome é opcional. Desenho em `docs/superpowers/specs/2026-12-21-envio-de-curso-design.md`, branch `task-106-envio-de-curso`.
  - **Feito (21/12/2026).** `src/domain/historico/cobertura.ts` decide o que cobrir e confere o resultado com o que o parser leu do original. `cobrir-pdf-browser.ts` desenha as páginas e refaz o PDF só com imagens. O formulário fica em "Deixe seu Oásis mais completo". O receptor ganhou `curso.js`, com aba, pasta e teto próprios.
  - **Medido.** Nos 19 históricos do acervo, de 9 matrizes, a segunda conferência não achou sobra. O maior arquivo coberto tem 2 MB e o mais demorado leva 1,4 s num PC comum. O protótipo deixava naturalidade e ingresso à mostra da segunda página em diante, porque o Portal repete o cabeçalho. Está corrigido e tem teste.
  - **Ajuste pedido pelo dono (21/12/2026).** A identificação sai num bloco da largura da tabela, e só o curso, a matriz e o nome de quem se identifica ficam à mostra. A tarja da reprovação usa os traços da tabela como limite, porque antes avançava sobre o nome da matéria vizinha. A posição de cada letra vem do desenho do PDF (`glifos.ts`), e não mais de estimativa. Nos 19 históricos, nenhum nome de matéria aprovada fica coberto. A tela ganhou passo a passo, especificação dos arquivos e a lista do que é enviado.
  - **Limite conhecido.** PDF com desenho vetorial no lugar de letra não tem texto para o Oásis achar. A conferência da pessoa, página por página, cobre esse caso.
  - **E-mail obrigatório (22/12/2026).** Pedido do dono, com a mesma regra do reporte (`recusaDoEmail` em `envio.ts`). A política de privacidade e a página do envio foram ajustadas. O dono aprovou em 22/12/2026 a frase nova da política sobre o e-mail. O receptor continua aceitando e-mail vazio.
  - **Ajuste pedido pelo dono (22/12/2026).** A pessoa não consegue mais censurar o que serve para conferir o curso, como curso, matriz, trilhas, códigos, nomes, carga, semestre e situação. Professor e texto solto continuam livres. A regra está em `essenciais` (`cobertura.ts`). Nos 19 históricos, mesmo tentando censurar tudo, o leitor tira os mesmos dados. O documento virou uma rolagem só, sem a obrigação de passar por todas as páginas, e ganhou os modos Censurar e Remover censura. As tarjas automáticas não saem. O histórico segue opcional, com destaque para a importância dele, e entrou o aviso sobre dado sensível enviado sem querer.
  - **Compromisso de apagar (22/12/2026, a pedido do dono).** O aviso sobre dado sensível enviado sem querer agora diz que ele é apagado assim que for percebido. A frase está nas regras, na conferência do histórico e na política. Quem conferir o histórico e achar um dado desses precisa apagar o arquivo na hora, sem esperar o fim da conferência.
  - **Página de privacidade aprovada (dono, 22/12/2026).** O aval vale para a página inteira como está no sandbox em `943de9f`, com o envio de curso, o aviso de dado sensível, o compromisso de apagar e a avaliação assinada.
  - **Envio aberto a qualquer pessoa (22/12/2026, a pedido do dono).** O formulário ganhou o endereço `/enviar-curso/`, com entrada na página inicial e no rodapé. Quem vem de um curso o encontra preenchido e pode enviar outro. Quem chega sem curso escolhe o câmpus e o curso. O histórico pode ir coberto pelo Oásis ou como a pessoa quiser, com autorização própria.
  - **Símbolo de carregando travado (22/12/2026).** O dono fez um envio real, que deu certo, e o símbolo ficou parado até o fim. O Windows dele está com as animações desligadas, e a regra de menos movimento parava o `CarregadorPontos` no site inteiro. Agora ele pulsa devagar nesse caso, e o envio tem aviso fixo com a etapa e os segundos.
  - **Textos novos da privacidade aprovados (dono, 22/12/2026).** O PDF do jeito da pessoa, o envio por e-mail e a frase sobre o arquivo original.
  - **`curso.js` novo publicado no Apps Script (dono, 22/12/2026).**
  - **Textos para a promoção (22/12/2026, a pedido do dono).** Novidades com seis itens novos e versão `todos_os_campus_2026_12_v1`, que reacende o sininho. Saíram os itens de Design, visual novo, Simulador, matéria cancelada e barra de progresso, já vistos na promoção anterior. O roadmap do Sobre ganhou o que ficou pronto em dezembro, e os planos passaram a falar em visão completa. Os asteriscos soltos do Oásis Match saíram. Se a promoção for em outro dia, acertar a data "22 dez 2026" em `TelaSobre.tsx`.
  - **Textos da promoção aprovados (dono, 22/12/2026).**
  - **Confirmação em destaque e vitrine com mais contraste (22/12/2026, a pedido do dono).** O dono testou o envio do jeito da pessoa, que deu certo, e achou a confirmação apagada. Agora ela é um bloco verde (`ConfirmacaoDeEnvio.tsx`), com o círculo de carregando que vira check. Quem desligou as animações do sistema vê o círculo pronto e o check aparecendo aos poucos. Os cartões de recursos ganharam fundo e borda mais fortes nos dois temas. Branch `task-106-confirmacao-do-envio`.
  - **Histórico obrigatório (22/12/2026, a pedido do dono).** O PDF da matriz não diz quantas trilhas validar nem que extensão conta. Essa regra das trilhas está no histórico de 6 das 9 matrizes e em nenhum PDF de matriz. Nos 18 históricos do acervo lidos no teste, a cobertura do Oásis deixa à mostra a regra, quando ela existe, e as linhas de extensão. O formulário, o `curso.js`, os textos e a política passaram a exigir o histórico. Quem só tem a matriz pode mandar por e-mail, e o curso espera até chegar um histórico. Branch `task-106-historico-obrigatorio`.
  - **Frase nova da política aprovada para o sandbox (dono, 22/12/2026).** É a que diz que a matriz e o histórico são obrigatórios nesse envio.
  - **Falta.** O dono publicar o `curso.js` novo no Apps Script e mandar promover à produção.
- **TASK-101 — Matérias pendentes, avaliação do semestre e notas na ficha:**
  - **Pedido do dono (21/12/2026).** As notas de 2026.2 fecharam e o histórico reimportado mistura matérias finalizadas e pendentes. O dono pediu um quadro só com as pendentes, um menu de destaque para avaliar os professores do semestre, um atalho no tutorial da TASK-100 e notas visíveis na ficha da matéria, com o X9 Acadêmico como referência de exibição.
  - **Desenho aprovado em 21/12/2026.** Especificação em `docs/superpowers/specs/2026-12-21-materias-pendentes-e-avaliacao-do-semestre-design.md` e plano em `docs/superpowers/plans/2026-12-21-materias-pendentes-e-avaliacao-do-semestre.md`. Branch `task-101-pendentes-e-avaliacao`.
  - **Decisões que mudam regras antigas.** A nota geral volta, com a média de didática e relação com a turma. As médias aparecem desde a primeira avaliação. O rótulo "Trato" vira "Relação com a turma". A matéria reprovada na tabela de matriculadas deixa de contar como em curso.
  - **Feito (21/12/2026).** O quadro "Matérias pendentes" mostra só o que falta sair no histórico, com a reprovada travada e as aprovadas recolhidas. O menu "Avalie os professores de 2026.2" em Minha Situação lista o semestre e, num segundo menu, os anteriores. O tutorial ganhou o atalho para ele, e a ficha mostra nota geral, quesitos, etiquetas e comentários. A matriculada aprovada sob código equivalente (ELEC20 para EEC21) guarda o código da turma, como a consignação, e traz o professor da turma quando a oferta do semestre o publica. Sem oferta, o formulário pede o nome. Os botões Avaliar são neutros, e o amarelo fica só no cabeçalho. O contador de pendentes deixou de ficar verde. Conferido nos dois temas, em 1366px e 390px.
  - **Fica para depois.** Três ajustes menores da revisão final e alguns testes de borda, entre eles o do atalho do tutorial, que hoje só tem verificação manual.

- **TASK-91 — Regras de leitura e de classificação da oferta:**
  - **Registrado em 15/12/2026.** Branch `task-91-regras-oferta`. Reúne as regras de leitura de Turmas Abertas e de classificação das matérias levantadas em `docs/pesquisa/revisao-classificacao-materias.md`, revisão que parte da BSI. Prepara a TASK-77 e a retomada da inclusão.
  - **Regras do dono.** (1) A turma só pode ser pedida na matrícula quando o código dela está na matriz do aluno, como disciplina própria ou como equivalente explícita. Fora disso, só na inclusão. O caso de origem é IF69D S11. (2) A sala D-PTO é aula online, avaliada por horário. Uma turma pode ter um dia em sala física e outro em D-PTO. (3) Na inclusão não há regra de reserva. Entram as turmas com vaga sobrando, por ordem de chegada, e tipo de reserva, prioridade de curso e coeficiente deixam de valer.
  - **Feito.** A regra D-PTO vive em `src/domain/motor/modalidade.ts`. A aula online saiu do alerta de deslocamento e do filtro de sedes da Sugestão de Grade, e as telas mostram "Online" no lugar de Centro ou D-PTO. A regra também entrou como R10 em `tools/validate_turmas.py`. Testes em `tests/modalidade-turma.test.ts`.
  - **Resolvido na segunda etapa da TASK-80 (19/12/2026).** A eletiva presumida somava 0h no planejamento. Por decisão do dono em 18/12/2026, ela espera a base de turmas do câmpus da TASK-80, sem solução parcial antes disso. A eletiva não está na matriz e a linha de matriculadas do histórico não traz carga, então hoje só há fontes parciais (a oferta do próprio curso e as 8 disciplinas de `data/eletivas.json`). O casamento por nome na oferta fica como está, por decisão do dono em 16/12/2026, até a inclusão ser retomada.
  - **Marca de origem nas equivalências (18/12/2026).** `tools/aplicar_anotacoes.py` grava `"origem": "curadoria"` em toda disciplina e equivalência que acrescenta, e recusa a anotação que traga o campo escrito à mão. O que vem do PDF fica sem o campo, e a ausência significa fonte oficial. Isso evita regenerar as outras oito matrizes, que não têm curadoria. `data/matriz-981.json` foi refeita pela camada de anotação e mudou só nas 20 marcas (13 disciplinas e 7 equivalências, entre elas IF69D para ICSV30). O tipo `OrigemDado` está em `src/domain/tipos.ts`, e `tests/anotacoes-981.test.ts` confere que só a curadoria leva a marca. Nenhuma tela usa a marca ainda. Ela prepara a classificação da TASK-77.
  - **Validador da coluna Optativa (18/12/2026).** `tools/validate_optativa.py` cruza a coluna Optativa de todas as ofertas com todas as matrizes de `data/`, sem precisar do PDF. As regras O1 a O8 estão na docstring. Código marcado precisa estar na matriz e não pode ser obrigatório nela, e optativa própria ofertada precisa vir marcada. O conjunto de eletivas fica de fora, e a divergência em item da curadoria vira aviso. Nas 17 ofertas contra as 9 matrizes deu 0 erros. Os 8 avisos são as 7 ofertas de backup das engenharias que perderam a coluna (lacuna L12) e ICSM49 S73 no backup de 2025/2 da BSI, marcada só com 981 quando os PDFs de 2026/1 e 2026/2 marcam 962 e 981 (regra O8). O JSON original desse backup saiu do ar, então não houve texto cru para reauditar. O validador acusou os quatro erros plantados num teste à parte. Ficou em arquivo próprio, e não em `validate_turmas.py`, porque não depende do PDF e porque a TASK-80 vai mexer nesse arquivo.
  - **Turma sem horário no planejamento (18/12/2026).** `src/domain/motor/semHorario.ts` classifica a turma sem horário em Assíncrona, Sem aula fixa (TCC e estágio) ou Horário não informado, com os rótulos decididos pelo dono em 17/12/2026. `listarElegiveis` e `buscarOfertaParaPlanejamento` deixaram de descartar essas turmas. Elas aparecem nas listas de turmas dos dois layouts, no card da grade e na grade projetada do simulador, com etiqueta e sem ocupar horário. A Sugestão de Grade continua sem elas, para a janela de aulas valer. Conferido nos dois temas, no desktop (1366px) e no celular (390px), nos layouts Oásis e Grade na Hora. A etiqueta de horário não informado, que usa o tom de aviso do `Badge`, só foi coberta por teste.
  - **Equivalentes no layout Grade na Hora (18/12/2026).** O layout procurava só o código exato na matriz e marcava como "Eletiva / Outro Curso" toda turma aberta sob equivalente, como a EST70A da 981. `estadoDaOfertaNaMatriz` (`elegiveis.ts`) aplica a mesma regra do layout Oásis: código próprio, equivalente declarada e nome igual. Em 2026/2 as disciplinas reconhecidas passaram de 9 para 69 na 806, de 10 para 121 na 844 e de 7 para 118 na 823. O pré-requisito pendente também passou a aparecer nessas turmas.
  - **Carga da equivalente no planejamento (18/12/2026).** A convalidação entra no histórico com a carga da disciplina da matriz do aluno (conferido em histórico, ver seção 10.5 do relatório). A primeira turma equivalente já aparecia na linha da própria disciplina, com essa carga, e as seguintes caíam na carga da oferta. `cargaNaMatriz` (`elegiveis.ts`) iguala as duas, exceto na equivalência em grupo, que fica com a carga da oferta. Em 2026/2 mudam 37 linhas, 22 delas em matriz nova (EST70B passa de 30h para 60h na 981). Simulador, presunção e progresso já usavam a carga da matriz. Falta a eletiva presumida, que hoje soma 0h. As 9 disciplinas da 978 com aulas presenciais negativas em 2026/2 vêm assim do próprio PDF (regra R8). A fonte subtrai as assíncronas de um total que já não as incluía. `corrigirOferta` (`aulasOferta.ts`) soma de volta na leitura, sem mexer no JSON, e o número fecha com a carga da matriz nos 9 casos. O validador agora dá erro se a soma publicada for negativa.
  - **Curadoria corrigida (16/12/2026).** Depois da resposta da coordenação da BSI, ED70U e FCH7XC saíram das humanidades da 981 e viraram eletivas de 30h em `data/anotacoes-981.json`. A matriz foi regenerada e o teste do Simulador passou a usar FCH7XB. Regra do dono para a tela, descrita na seção 8.1 da revisão: sem equivalência declarada a matéria é eletiva, e se nome e carga batem ela ganha um ícone de ajuda que explica a possível convalidação junto à coordenação.
  - **Telas com turma online conferidas (18/12/2026).** Com ICSE20 S01 (toda em D-PTO) e GEE74F S73 (dois horários no CC-205 e dois em D-PTO) na grade de 2027.1, no modo livre da 981. Nos dois temas, no desktop (1366px) e no celular (390px), a lista de turmas dos layouts Oásis e Grade na Hora mostra "Online" com o ícone de monitor, e a híbrida mostra Centro e Online. A grade semanal e a prévia trazem "Online" nos horários em D-PTO e a sala física nos demais. A grade projetada do Simulador e o Oásis Match não foram abertos, porque pedem histórico e outra pessoa.
  - **Zona de arquivos.** `src/domain/motor/modalidade.ts`, `src/domain/motor/grade.ts`, `src/domain/motor/grade-magica.ts`, as telas que mostram sede ou sala, `tools/validate_turmas.py`, `tools/validate_optativa.py`, `tools/aplicar_anotacoes.py`, o campo `origem` em `src/domain/tipos.ts`, `data/anotacoes-981.json`, `data/matriz-981.json` e o relatório da revisão.

### Pendente

- **TASK-94 — Validar o reporte de verdade antes de integrar o formulário nativo:**
  - **Registrado em 18/12/2026.** O receptor do Apps Script foi publicado no passo D2 e o endereço entrou em `src/domain/feedback/receptor.ts` na branch `task-65-formulario-nativo`. Em 19/12/2026, depois do primeiro envio real, o dono autorizou a integração na `main` do sandbox (merge `def8336`). A produção ainda não tem o formulário.
  - **Como testar.** Abrir o beta em https://bdsromulo.github.io/oasisutfpr-sandbox/.
    - Abrir a ficha de uma matéria e enviar um reporte com uma imagem anexa, a cópia do Oásis ligada e o comentário `=1+1 teste de reporte`.
    - Enviar um segundo reporte pelo botão flutuante "Reportar ou sugerir".
  - **O que conferir.**
    - A aba `Reportes` da planilha tem as duas linhas com a situação "novo".
    - O comentário aparece como texto, e não como o número 2.
    - A pasta "Oásis UTFPR · Anexos de reportes" tem a imagem e a cópia.
    - A cópia não tem nome, RA, CR nem notas.
    - O resumo chega por e-mail às 7h do dia seguinte.
    - No celular, o voltar do Android fecha a ficha e o formulário um de cada vez, inclusive durante "Abrindo a ficha". O visual fica certo em 390px e 1366px, nos dois temas.
  - **Primeiro envio real (19/12/2026).** O dono enviou uma sugestão pelo botão flutuante. A linha chegou à planilha com a situação "novo" e o link da cópia. O ambiente saiu "producao" porque o build local não usa a marca do beta.
  - **Ajustes pedidos no teste.** A explicação do que a cópia leva aparece antes de a pessoa marcar a caixa. A confirmação deixou de ser uma tela quase vazia no painel. Agora o painel fecha, ou volta para a ficha, e um toast diz "Reporte recebido". Testes em `tests/reporte-confirmacao.test.ts`, com conferência em 1366px e 390px usando resposta simulada.
  - **Nomes no Drive (19/12/2026).** Os arquivos continuam numa pasta só, e o nome passou a dizer dia, curso, matéria, tipo e começo do `id`. Subpasta por reporte ficou de fora, porque quase todo reporte tem um arquivo ou nenhum. Vale só depois que o dono colar `receptor.js` e `nucleo.js` no Apps Script e publicar uma nova versão.
  - **Falta conferir.** Reporte pela ficha com imagem anexa, o comentário `=1+1` como texto, o conteúdo da cópia, o resumo das 7h e o voltar do Android.
  - **Depois.** Com tudo certo, o dono autoriza a promoção à produção. O teste de login (D1, Tarefa 11) segue à parte.

#### Épico TASK-69 — Inclusão entre cursos, todos os câmpus, curso de Design e promoção do redesign

> Mapa, linha do tempo, marcos de aprovação e protocolo de sessões paralelas em
> `docs/superpowers/plans/2026-12-10-roadmap-expansao.md`. Leia o §6 dele antes de pegar
> qualquer tarefa deste bloco. Cada tarefa declara a zona de arquivos em que pode escrever,
> e nenhuma passa de um marco sem o aval do dono.

- **TASK-69 — Épico de expansão e roadmap com marcos de aprovação:**
  - **Registrado em 10/12/2026.** Onda 0. Termina no marco G0.
  - **O que é.** Organiza quatro pedidos do dono numa ordem só. São eles a etapa de inclusão com matérias de outros cursos, a captação de matrizes, PPCs e turmas de todos os câmpus, o curso de Design (matriz 976) e a promoção do redesign que está no sandbox.
  - **Entregue nesta task.** O roadmap, os blocos TASK-70 a TASK-84 e o apontamento em `CLAUDE.md`, `AGENTS.md` e `REPOSITORIO.md` §5.
  - **Pronto quando.** O dono aprova o roadmap e as decisões D1 a D6 do §3 dele, e a data entra na tabela do §4.
  - **Absorve.** TASK-52 (inclusão e eletivas), e liga TASK-55 e TASK-63 (captação) à TASK-74.

- **TASK-71 — Curso de Design, matriz 976 (Câmpus Curitiba):**
  - **Registrado em 10/12/2026.** Onda 1. Depende de G0. Termina no marco GD. Roda em paralelo com a TASK-70, porque as zonas não se cruzam.
  - **Material.** `Material Referência Design Nova 976` no acervo. Consulta da matriz 976 (8 páginas, curso 213), Turmas Abertas 2026-2 em PDF, Grade na Hora 2026-1 e 2026-2 em JSON, um histórico, equivalências 540 para 976 e regulamentos de Atividades Complementares e TCC.
  - **O que a fonte declara.** 2160h obrigatórias, 420h optativas, 300h de extensão, eletiva zero e `CHTOTALPPC` 2880 (tipo 1). Conjuntos 1128 Optativas Gerais (120h, períodos 2 a 8) e 1129 Optativas Específicas Projeto de Design (300h, períodos 4 a 8).
  - **O que fazer.** (1) Perfil de colunas da 976 em `parse_matriz.py`, porque a extração já mostra texto sobreposto nas primeiras linhas. Auditar no texto cru antes de mexer no parser, como manda o `CLAUDE.md`. (2) `validate_matriz_976.py` com 0 erros e as anomalias registradas na docstring. (3) Ofertas 2026-2 pelo PDF e 2026-1 pelo JSON do Grade na Hora, para ter as duas paridades. (4) `DescricaoCurso` em `cursos.ts`, chunk `src/domain/ofertas/design.ts`, entrada em `dadosCurso.ts` e Design disponível no check-in. (5) Teste de regressão com o histórico de referência, que fica fora do Git.
  - **Fora do escopo.** A matriz 540, até existir a Consulta dela. Os regulamentos de AC e TCC servem à TASK-23.
  - **Zona de arquivos.** `tools/parse_matriz.py`, `tools/parse_turmas_pdf.py`, `tools/validate_matriz_976.py`, `data/design/**`, `src/domain/cursos.ts`, `src/domain/dadosCurso.ts`, `src/domain/ofertas/design.ts`, `src/ui/telas/Checkin.tsx`, `tests/*design*`.
  - **Pronto quando.** O dono importou um histórico real de Design no beta e os números batem com o Quadro Resumo do Portal.
  - **Status (10/12/2026).** Em Revisão, na branch `task-71-design-976`. O dono pediu Design no sandbox antes do G0 para testar com um histórico real e mostrar a outras pessoas.
  - **Entregue.** Matriz com 174 disciplinas e 0 erros em `validate_matriz_976.py`, ofertas 2026-2 (PDF oficial, 0 erros em `validate_turmas.py`) e 2026-1 (Grade na Hora), descrição do curso, chunk de ofertas, check-in e `tests/regressao-design-976.test.ts`. As outras sete matrizes e as cinco ofertas 2026-2 foram reextraídas com os parsers alterados e saíram idênticas às versionadas.
  - **O que a fonte ensinou.** A Consulta da 976 é a única em A4 retrato, com nomes centralizados que começam acima do código e terminam abaixo do "Turmas". O parser ganhou extração com tolerância vertical de 1pt e delimita a disciplina pelas bordas da célula de Período. As anomalias estão na docstring do validador (A1 a A5). A extensão de 300h vem de componentes extensionistas, não de disciplina, e por isso o curso usa `extensaoSoObrigatorias`. Não existe oferta de 2025-2 do curso 213, então `dadosCurso.ts` passou a declarar os semestres por grupo de oferta.
  - **Fora da zona, com motivo.** `src/domain/reviews/professores.ts` passou a partir a dupla sem vírgula quando só o primeiro docente é conhecido, porque a oferta de Design traz uma docente que nunca aparece sozinha. O roster dos cursos atuais ficou idêntico (451 unidades). `tests/ofertas-sob-demanda.test.ts` e `tests/reviews.test.ts` acompanharam.
  - **Primeiro teste no beta (10/12/2026).** Com o histórico real de Design, a barra de progresso dizia faltar 600h quando faltavam 120h. Eram 180h de Projeto que o Portal só valida quando o conjunto fecha e 300h de extensão em atividades que a régua ignorava. `progressoGlobalDoCurso` passou a contar cada conjunto optativo até a própria carga, com o validado do Portal como piso, e a somar a extensão que o rodapé da matriz declara por fora das disciplinas (`ch_total_ppc − soma_sem_ext`, que vale 270h na 981, 420h na 962 e na 973, 465h na 968 e 300h na 976). A premissa antiga, de que a extensão vinha embutida nas disciplinas, deixava 962, 968, 973 e 976 abaixo de 100% mesmo com o curso cumprido. Um teste fixa que o curso inteiro fecha 100% nas nove matrizes, e os 17 históricos legíveis do acervo foram conferidos (a concluinte de 844 segue em 100%). A presunção de aprovação tira a obrigatória marcada da lista de pendentes e só credita o CHEXT que a matriz reconhece. ENADE, AC e estágio sem turma passam a aparecer como "Fora da grade" no Catálogo e no Simulador, e não mais como "Sem Oferta".
  - **Pendências.** Avaliações seguem desligadas para a 976 (`MATRIZES_COM_REVIEWS`). Os textos de Sobre, Como usar e Gestão da Informação ainda listam só as oito matrizes antigas, e ficam para a TASK-70, dona de `src/ui/**`. O total de Optativas do Simulador soma o excedente de um conjunto no outro, como já acontece na 978, e pode mostrar a categoria como atendida com projeto em aberto. A projeção em si fecha os dois conjuntos.

- **TASK-72 — Pesquisa das regras de inclusão e de enriquecimento curricular:**
  - **Registrado em 10/12/2026.** Onda 1. Depende de G0. Termina no marco G2. Só documento, sem código.
  - **Já levantado.** RODP (Resolução COGEP 81/2019) Art. 20, 21 §2, 23, 24, 24 §4, 26 e 28. O resumo está no §2.1 do roadmap.
  - **Perguntas a fechar.** (1) Como a tela de inclusão do Portal lista turmas de outros cursos. A wiki só tem imagens, então o caminho é o dono capturar a tela ou descrevê-la. (2) Se turma Fechada aceita aluno em enriquecimento. (3) Como uma matéria de outro curso aparece no histórico em cada caso (optativa pela marca `Matriz:NNN`, eletiva nas matrizes com carga de eletiva, enriquecimento). (4) Se as eletivas da 981, 806, 844 e 823 aceitam qualquer matéria de outro curso ou só uma lista. (5) Estado do novo REGRAD e o que ele muda. (6) Instruções de matrícula de 2027/1 de Curitiba e as datas.
  - **Entrega.** `docs/pesquisa/inclusao-regras.md`, com cada regra ligada ao artigo ou documento de onde saiu e marcada como confirmada ou inferida.
  - **Zona de arquivos.** `docs/pesquisa/inclusao-regras.md`.

- **TASK-73 — Inventário de câmpus, cursos, matrizes e PPCs:**
  - **Registrado em 10/12/2026.** Onda 1. Depende de G0. Termina no marco G2. Só documento e dado público.
  - **O que levantar.** Para cada um dos 13 câmpus, os cursos de graduação, as matrizes vigentes e antigas, o link do PPC e da matriz na página da coordenação e o turno. Mapear também as 39 matrizes citadas nas ofertas de Curitiba que o Oásis não cobre (906, 957, 985, 979, 980 e outras) para o curso a que pertencem.
  - **Entrega.** `docs/pesquisa/inventario-cursos.md` e `data/catalogo/cursos-utfpr.json`, só com dado público. Esse JSON é a semente do catálogo que o check-in vai ler depois da TASK-81.
  - **Zona de arquivos.** `docs/pesquisa/inventario-cursos.md`, `data/catalogo/**`.

- **TASK-74 — Acesso às fontes em todos os câmpus e generalidade dos parsers:**
  - **Registrado em 10/12/2026.** Onda 1. Depende de G0. Termina no marco G2.
  - **Perguntas a fechar.** (1) Turmas Abertas e Consulta Curso e Matriz exigem login? O login de Curitiba mostra cursos de outros câmpus? (2) O Grade na Hora cobre quais câmpus e cursos? (3) Termos de uso do Portal e condições das TASK-55 e TASK-63. (4) Quantos perfis de coluna novos os parsers precisam. Medir rodando `parse_matriz.py` e `parse_turmas_pdf.py` em amostras de dois outros câmpus, numa pasta temporária, sem commit em `tools/`.
  - **Entrega.** `docs/pesquisa/fontes-e-acesso.md`, com o caminho de captação recomendado por fonte (PDF manual, HTML salvo, Grade na Hora ou crawler offline) e o custo estimado por curso.
  - **Zona de arquivos.** `docs/pesquisa/fontes-e-acesso.md`.

- **TASK-75 — Desenho do modelo de dados de vários câmpus:**
  - **Registrado em 10/12/2026.** Onda 2. Depende de G2. Termina no marco G3. Só desenho.
  - **O que decidir.** (1) Identidade do curso com câmpus e matriz, no lugar de `bsi-981` e `eng-comp`. (2) Pastas de `data/` por câmpus, curso e semestre, incluindo onde ficam ofertas de cursos sem matriz no Oásis (insumo da TASK-80). (3) Matrizes sob demanda, porque hoje as oito entram no bundle inicial e o teto é de 300 KiB. (4) Migração de `localStorage` e do savefile sem perder o planejamento de quem já usa. (5) Check-in lendo o catálogo da TASK-73 em vez das listas fixas de `Checkin.tsx`. (6) Validador genérico dirigido pela descrição do curso.
  - **Entrega.** Spec em `docs/superpowers/specs/`, com plano de migração e de testes.
  - **Zona de arquivos.** `docs/superpowers/specs/*-multicampus-design.md`.

- **TASK-76 — Desenho da experiência da inclusão:**
  - **Registrado em 10/12/2026.** Onda 2. Depende de G1 (base visual nova) e G2 (regras). Termina no marco G3. Só desenho e protótipo.
  - **O que decidir.** (1) Onde a inclusão vive, por exemplo um modo do Planejamento de Matrícula que abre depois da grade montada. (2) Como o aluno acha uma turma de outro curso, com busca por nome ou código em toda a oferta do câmpus e filtro por horário livre na grade, curso ofertante, sede e vaga restante. A reserva não entra no filtro, porque na inclusão ela não vale (regra do dono, 15/12/2026). (3) Os rótulos por turma, que dizem se ela conta como obrigatória, optativa, eletiva ou enriquecimento, ou se o Oásis não sabe. (4) Os avisos de carga máxima (RODP Art. 21 §2), do limite de três enriquecimentos (Art. 28) e do coeficiente (Art. 20). Não há aviso de prioridade de curso, porque na inclusão a vaga restante vai por ordem de chegada e o Art. 24 vale só na matrícula. (5) Como fica no Modo Livre e no celular. (6) Efeito no Simulador de Formatura.
  - **Entrega.** Spec em `docs/superpowers/specs/` e protótipo navegável para o dono reagir, seguindo `docs/GUIA-INTERFACE.md`.
  - **Zona de arquivos.** `docs/superpowers/specs/*-inclusao-design.md`, protótipo fora de `src/`.

- **TASK-77 — Classificar cada turma em relação à matriz do aluno:**
  - **Registrado em 10/12/2026.** Onda 3. Depende de G3. Faz parte do marco G4.
  - **O que fazer.** Módulo de domínio puro que recebe turma e matriz e devolve a categoria (obrigatória, optativa da matriz, optativa pela marca `Matriz:NNN`, eletiva, enriquecimento ou não reconhecida), com o motivo. Consome `optativa_matrizes`, que hoje é gravado e nunca lido. Tira de `listarElegiveis` o "eletiva por exclusão". As regras do RODP ficam todas aqui, para que uma mudança do REGRAD seja local.
  - **Pode sair antes da tela.** Se a matrícula de 2027/1 apertar, os rótulos novos já melhoram Posso Cursar, Grade e Catálogo como estão.
  - **Em Revisão desde 20/12/2026** na etapa 1, na branch local `task-77-fase-da-turma`. As etapas 2 e 3 seguem pendentes. O dono aprovou o desenho em `docs/superpowers/specs/2026-12-20-fase-da-turma-e-inclusao-design.md`, que separa fase (matrícula ou inclusão) de crédito e divide o trabalho em três etapas. Plano da primeira em `docs/superpowers/plans/2026-12-20-fase-da-turma-etapa-1.md`.
  - **Etapa 1 no código (20/12/2026).** Regra, marca na lista nos dois layouts, prévia, grade ampliada, Minha grade e texto copiado. Conferida em 1366px e 390px nos dois temas. A imagem baixada da grade leva a hachura e a legenda, também conferida nos dois temas. A exceção da hachura está no `docs/GUIA-INTERFACE.md`, e a revisão e as perguntas às coordenações deixaram de tratar CSX41, CSM43, ES70H e EST70B como declarados pela 981. São da curadoria. O TCC conta sempre como matrícula, porque não tem aula nem vaga que sobre para a inclusão (decisão do dono em 20/12/2026). A produção só recebe as três etapas juntas.
  - **Regra de fase (dono, 20/12/2026).** Código escrito na matriz do aluno é matrícula, o resto é inclusão. Vale também para turma fora da lista do curso. Curadoria, convalidação e nome igual só decidem crédito.
  - **Zona de arquivos.** `src/domain/motor/faseDaTurma.ts` (novo), `src/domain/motor/elegiveis.ts`, `src/domain/motor/grade.ts`, `tests/fase-da-turma.test.ts`. A marca nas telas usa `src/ui/componentes.tsx`, `src/ui/MiniGrade.tsx`, `src/index.css` e as telas Posso Cursar, Grade na Hora e Grade.

- **TASK-78 — Oferta consolidada do câmpus:**
  - **Registrado em 10/12/2026.** Onda 3. Depende de G3. Faz parte do marco G4.
  - **O que fazer.** Juntar as ofertas de todos os cursos do câmpus num índice só, sem repetir disciplina e turma e guardando de qual relação de Turmas Abertas cada turma veio. Carregar sob demanda, no mesmo padrão de `src/domain/ofertas/`.
  - **Zona de arquivos.** `src/domain/ofertas/**`, `src/domain/dadosCurso.ts`.
  - **Em Revisão desde 21/12/2026** na branch local `task-79-turma-de-outro-curso`, junto com a TASK-79, como etapa 2 do desenho da fase da turma. Plano em `docs/superpowers/plans/2026-12-21-fase-da-turma-etapa-2.md`. O índice ganha um irmão, `turmas.json`, com as turmas de todos os cursos do câmpus. Por isso a zona inclui `tools/gerar_indice_campus.py` e `tools/parse_turmas_html.py`.
  - **Feito (21/12/2026).** `gerar_indice_campus.py` grava `turmas.json` em cada pasta de semestre, e `publicar_rodada` também, para que rodada nova já saia com ele. Cada turma aparece uma vez, com os cursos em que está, e guarda só o que a tela usa. Reserva e prioridade ficam de fora. Os quatro semestres de Curitiba têm de 1800 a 1875 turmas, sem nenhuma diferente entre cursos, e cerca de 73 KB comprimidos cada. `tools/tests/test_turmas_campus.py` confere que o arquivo publicado está em dia. No app, `src/domain/ofertas/turmasDoCampus.ts` baixa o arquivo só quando o modal abre e acha sozinho câmpus novo que ganhar `turmas.json`.

- **TASK-79 — Tela da inclusão e integração com Grade e Simulador:**
  - **Registrado em 10/12/2026.** Onda 3. Depende de TASK-77 e TASK-78. Termina no marco G4.
  - **O que fazer.** Implementar o desenho aprovado na TASK-76. A turma incluída entra na grade com teste de choque (`motor/grade.ts`) e no Simulador com a categoria da TASK-77. Novidades explica a função nova.
  - **Zona de arquivos.** `src/ui/telas/Inclusao*.tsx` (novos), `src/ui/App.tsx`, `src/ui/novidades.ts`, testes da tela.
  - **Em Revisão desde 21/12/2026** na branch local `task-79-turma-de-outro-curso`, como etapa 2 do desenho da fase da turma (botão "Turma de outro curso"). A etapa 3, com Sugestão de Grade e Simulador, fica para depois. O dono pediu em 21/12/2026 que o modal separe as turmas do câmpus do aluno das turmas dos outros câmpus.
  - **Feito (21/12/2026).** Botão ao lado das abas do Planejamento, fora dos cursos da Tier 3. O modal tem as abas do câmpus do aluno e de outros câmpus, busca, os filtros "Cabe na minha grade" e "Só de matrícula" e 30 matérias por vez. Turma que já está na lista do curso fica de fora. A matéria de inclusão leva a etiqueta da etapa 1, e a de matrícula leva o aviso "Fora da lista do seu curso, confirme no Portal". A turma escolhida guarda os próprios dados na seleção (`SelecaoTurma.externa`), sobrevive a recarregar a página e ganha no cartão da Minha grade a lista de onde veio. Conferido em 1366px e 390px nos dois temas, sem erro no console.
  - **Ficou de fora.** A aba de outros câmpus diz que ainda não há dados, porque só Curitiba foi coletado. Novidades não ganhou entrada. A Sugestão de Grade e o Simulador ainda não sabem da turma externa (etapa 3). A grade copiada de outro semestre deixa a turma externa como incompatível. O código de compartilhar grade leva só código de disciplina e turma, então o amigo não vê a turma externa.
  - **Achado ao juntar com a Tier 3.** Curso sem matriz tem a matriz vazia, e a regra da etapa 1 marcaria todas as turmas dele como só na inclusão. `faseDoCodigo` passou a devolver matrícula quando a matriz não tem disciplinas.
  - **Pronto quando.** O dono aprova no beta com a oferta de 2027/1 importada, e a promoção à produção acontece antes da matrícula.

- **TASK-80 — Todas as Turmas Abertas do Câmpus Curitiba:**
  - **Registrado em 10/12/2026.** Onda 3. Depende de G2 (caminho de captação) e G3 (pastas de `data/`). Faz parte do marco G4.
  - **Em Revisão desde 19/12/2026**, na branch `task-80-turmas-curitiba`, iniciada em 18/12/2026. O dono decidiu adiantar a tarefa antes dos marcos G2 e G3. Só Curitiba, coleta pelo navegador com o login do dono. Desenho em `docs/superpowers/specs/2026-12-18-turmas-curitiba-design.md`, aprovado pelo dono em 18/12/2026. Plano em `docs/superpowers/plans/2026-12-18-turmas-curitiba.md`, com seis tarefas. Quem retomar começa pela seção "Para quem retomar" do plano.
  - **Tasks 1 a 5 feitas (18/12/2026).** Leitor de HTML (`tools/parse_turmas_html.py`), validador de cobertura e conferência com o PDF (`tools/validate_turmas_html.py`), índice do câmpus (`tools/gerar_indice_campus.py`), publicação de rodada inteira (`parse_turmas_html.py --rodada`) e coletor (`tools/coletar_turmas_campus.py`). 49 testes em `tools/tests/`. Só biblioteca padrão nos quatro primeiros. O coletor importa o Playwright dentro de `main`, e ele só é instalado com aval do dono. Com os cinco HTML de 2026/2 dos cursos do Oásis, a rodada simulada publicou 0 erros e um índice de 381 disciplinas, sem divergência entre cursos.
  - **Task 6 feita com o dono (19/12/2026).** Os 44 cursos que o Portal lista para Curitiba foram coletados em 2026/2 e 2026/1, sem falha, com Playwright 1.66.1. Estrutura e cobertura deram 0 erros nos 88 arquivos. O Portal devolve 2026/1 pela mesma chamada, embora a tela destaque só o semestre atual.
    - 2026/2 tem 1155 disciplinas e 1800 turmas distintas. O `indice.json` tem 328.667 bytes (20.771 com gzip) e os 44 cursos somam 6.759.228 (349.393 com gzip).
    - 2026/1 tem 1154 disciplinas e 1805 turmas distintas. O `indice.json` tem 327.872 bytes (20.783 com gzip) e os 44 cursos somam 6.938.504 (356.818 com gzip).
    - Sete cursos vieram sem turma em cada semestre e entraram como lista vazia. Em 2026/2 são 35, 208, 209, 210, 216, 218 e 317. Em 2026/1 são 35, 191, 208, 209, 210, 218 e 317. O Portal responde "Não existem turmas abertas" nessas páginas.
  - **2025 incluído a pedido do dono (19/12/2026).** Os mesmos 44 cursos foram coletados em 2025/2 e 2025/1, sem falha e com 0 erros de estrutura e cobertura nos 88 arquivos.
    - 2025/2 tem 1160 disciplinas e 1845 turmas distintas. O `indice.json` tem 330.471 bytes (21.030 com gzip) e os 44 cursos somam 6.930.106 (360.432 com gzip).
    - 2025/1 tem 1165 disciplinas e 1875 turmas distintas. O `indice.json` tem 331.463 bytes (21.175 com gzip) e os 44 cursos somam 7.559.038 (384.394 com gzip).
    - Cinco cursos vieram sem turma nos dois semestres (35, 208, 209, 210 e 218).
    - A BSI de 2025/2 tem 186 turmas no Portal e 185 no JSON do Grade na Hora de 04/08/2025, com 183 em comum. A diferença não foi investigada turma a turma.
  - **Conferência com o PDF.** Controle e Automação bateu sem diferença nas 398 turmas. A BSI teve 10 diferenças em 173 turmas, todas por defeito do leitor de PDF, que corta o nome do curso na coluna Prioridade. Detalhes em `docs/pesquisa/conferencia-turmas-html.md`. O mesmo defeito estava nas ofertas de 2026/2 já publicadas e foi corrigido no BUG-10.
  - **Integrada ao sandbox (19/12/2026).** Merge `e258f0e`, com ordem do dono e deploy do beta concluído.
  - **Segunda etapa feita (19/12/2026, branch `task-80-app-le-indice`).** O app lê o `indice.json` e a eletiva de outro curso presumida como aprovada soma a carga dela.
    - `src/domain/cargasDoCampus.ts` procura a carga no semestre da matrícula e depois nos outros, do mais novo para o mais antigo. Cada índice é um chunk à parte, de cerca de 21 KB com gzip, baixado só quando o histórico tem matéria em curso fora da matriz. Semestre novo em `data/ofertas/curitiba/` entra sozinho.
    - `perfilComPresuncao` soma em eletivas até a exigência do curso, e o excedente fica só na carga cursada. Antes a matéria somava 0h e era listada entre as obrigatórias. As eletivas do conjunto 1199 da 981 somavam em optativas e passaram para eletivas.
    - Quando a base não tem a carga, o painel Matérias em curso avisa que a matéria soma 0h.
    - Nas matrizes 962, 968, 973, 976 e 978 a exigência de eletiva é zero, então a matéria aparece como cursada e não muda o progresso.
    - Conferido no navegador com perfil fictício da 981, em 1366px claro e 390px escuro. Dos históricos locais, só um da 844 tem matérias em curso de fora (GEE72D e ICSG10), e as duas cargas foram achadas. As eletivas dele já estavam completas, e o progresso não mudou.
  - **Promovida à produção em 20/12/2026.**
  - **O que a fonte ensinou.** O HTML traz o que o PDF perdia, como o segundo professor e a sala de cada um quando a turma é dividida (ICSX10 S73 e S74 e ELT76F S21 em 2026/2). `validate_turmas_estrutura.py` passou a aceitar duas salas no mesmo horário como aviso quando a turma tem a lista de professores e um professor por sala. Sem a lista, a regra antiga continua, e a saída sobre os 17 JSON versionados ficou idêntica. A própria fonte repete horário às vezes (ELT7DG S01, 3N2 duas vezes) e o leitor preserva. Curso sem turma no semestre vira lista vazia.
  - **Relação.** A base publicada pela Task 6 também alimenta o Tier 3 (TASK-96), a camada sem histórico e sem matriz. O que o Tier 3 vai pedir dela são todos os cursos do câmpus por semestre, com busca por professor, horário, sede e vagas. Os JSON por curso já trazem esses campos por turma (`professores`, `horarios` com sala e sede, `vagas_total`, `vagas_calouros`), e o `indice.json` traz só disciplina, cursos e turmas. Semestres passados continuam vindo do JSON do Grade na Hora.
  - **O que fazer.** Captar a relação de Turmas Abertas de todos os cursos de Curitiba pelo caminho escolhido na TASK-74, com o parser de turmas generalizado e `validate_turmas_estrutura.py` com 0 erros. Ofertas de cursos sem matriz no Oásis entram só como oferta. Absorve a TASK-55 se o crawler for o caminho escolhido.
  - **Zona de arquivos.** `tools/parse_turmas_pdf.py`, `tools/validate_turmas*.py`, `data/ofertas/curitiba/**`.

- **TASK-81 — Implementar o modelo de vários câmpus:**
  - **Registrado em 10/12/2026.** Onda 4. Depende de G4. Termina no marco G5.
  - **O que fazer.** Aplicar o desenho da TASK-75. Identidade nova de curso, matrizes sob demanda, pastas de `data/` por câmpus, check-in pelo catálogo e migração de `localStorage` e savefile.
  - **Zona de arquivos.** `src/domain/tipos.ts`, `src/domain/cursos.ts`, `src/domain/dadosCurso.ts`, `src/domain/savefile.ts`, `src/ui/App.tsx`, `src/ui/telas/Checkin.tsx`, movimentação em `data/**`. Concentra quase todos os pontos quentes, então roda sozinha.
  - **Pronto quando.** Os cursos atuais funcionam no beta sem regressão, com a suíte inteira verde e quem já usa o site mantendo o planejamento salvo.

- **TASK-82 — Piloto de outro câmpus:**
  - **Registrado em 10/12/2026.** Onda 4. Depende de G5. Termina no marco G6.
  - **O que fazer.** Um câmpus escolhido pelo dono, com a oferta de todos os cursos e uma matriz completa. Mede o custo real por curso e por câmpus e alimenta a decisão de escala.
  - **Zona de arquivos.** `data/<câmpus>/**`, `tools/**`.

- **TASK-83 — Ofertas dos demais câmpus:**
  - **Registrado em 10/12/2026.** Onda 4. Depende de G6. Tarefa contínua, em lotes por câmpus.
  - **O que fazer.** Repetir a captação da TASK-80 câmpus a câmpus, na ordem que o dono definir. Cada lote passa pelo fluxo normal de sandbox.
  - **Zona de arquivos.** `data/ofertas/<câmpus>/**`.

- **TASK-84 — Matrizes de outros cursos por demanda:**
  - **Registrado em 10/12/2026.** Onda 4. Depende de G6. Tarefa contínua.
  - **Prioridade.** Pela frequência das marcas `Matriz:NNN` nas ofertas e pelos pedidos de alunos. Cada matriz segue o caminho das anteriores, com perfil de parser, validador com 0 erros e histórico de referência.
  - **Zona de arquivos.** `data/<câmpus>/<curso>/**`, `tools/validate_matriz*.py`.

#### Demais pendentes

- **TASK-95 — Aposentar o layout Grade na Hora:**
  - **Registrado em 18/12/2026, a pedido do dono.** Não é para executar agora. É uma decisão de rumo.
  - **Por quê.** O layout Grade na Hora da aba Matérias Abertas teve pouca adesão e já não é o padrão. O dono acha que ele não precisa mais ser mantido como está e pode ser removido.
  - **O que vale desde já.** Mudanças e conferências do site não precisam mais cobrir esse layout. Ele não entra em checklist de tela, em captura nem em conferência de tema ou de largura. Correção nele só se quebrar algo que o aluno ainda vê.
  - **Quando for executar.** Tirar `src/ui/telas/LayoutGNH.tsx`, o tipo `Layout` e o ramo `"gnh"` em `src/ui/App.tsx`, a opção em `src/ui/telas/Configuracoes.tsx` e o que `tests/toasts-ui.test.ts` cobre dele. Quem já escolheu o layout precisa cair no Oásis sem erro, então a preferência `"gnh"` salva no navegador e no savefile vira `"oasis"` na leitura. Revisar textos que citam o layout em Como usar, Gestão da Informação e Novidades. Lógica que só ele usa sai junto. `estadoDaOfertaNaMatriz` (`elegiveis.ts`) hoje serve só a ele na tela, mas `tests/turma-sem-horario.test.ts` também a usa, então decidir se o teste muda ou se a função fica.
  - **Fora do escopo.** O Modo Livre ("Entrar sem histórico (Grade na Hora)") e os backups do Grade na Hora usados como fonte de oferta são outra coisa e continuam. Se o nome do botão do Modo Livre deve perder a menção ao Grade na Hora fica para o dono decidir.

- **TASK-96 — Tier 3 do Oásis sobre a base de turmas do câmpus:**
  - **Registrado em 18/12/2026, a pedido do dono.**
  - **Feito em 20/12/2026, na branch `task-96-tier-3`.** O dono pediu o plano e a execução. Desenho e medições em `docs/superpowers/specs/2026-12-20-tier-3-design.md`. A página inicial lista os cursos dos 13 câmpus. Os 39 de Curitiba com turma abrem, 33 deles na Tier 3 e 6 na visão completa. A Tier 3 tem o Planejamento, com simulação de 2027/1, e a página "Deixe seu Oásis mais completo". Ficaram de fora Match, Sugestão de Grade, categoria, liberadas e já cursadas.
  - **Página inicial, opção A agora e opção B depois (dono, 21/12/2026).** A página inicial põe o histórico e a escolha de curso lado a lado. O histórico fica à esquerda, com o único botão amarelo, porque continua sendo o propósito do Oásis. A escolha de curso fica à direita, com botão escuro, para que os cursos sem visão completa achem a entrada sem rolar a página. Quando todos ou quase todos os cursos da UTFPR tiverem matriz no Oásis, a página passa para a opção B. Nela o histórico ocupa a largura toda no topo e é a primeira coisa pedida, e a escolha de curso vira uma faixa compacta abaixo, com a lista aberta só pela busca.
  - **Coleta dos outros 12 câmpus (21/12/2026).** Feita com o login do dono, 191 cursos e 764 páginas em 2025/1, 2025/2, 2026/1 e 2026/2. Os 52 pares de câmpus e semestre foram publicados com 0 erros, e o catálogo tem 175 cursos com turma. A fonte ensinou três coisas. Há códigos de disciplina de até 11 caracteres e com espaço (DPR01MEIU, PROJETOS00H, TCC II). Fora de Curitiba uma aula pode usar várias salas ao mesmo tempo com um professor só, o que vira aviso no validador e uma aula só na tela. E 18 cursos de idiomas, mais o Técnico Integrado em Informática para Internet de Campo Mourão, ganharam nome por extenso em `NOMES`.
  - **Idiomas fora da lista e explicação da previsão (22/12/2026, a pedido do dono).** O Portal dá código de curso às turmas de idioma e às atividades extracurriculares, e a coleta as trouxe para a lista. São 22 códigos em 11 câmpus, que agora ficam em `NAO_SAO_CURSOS` no gerador do catálogo. As turmas continuam em `data/ofertas/`. Quem tinha um deles salvo volta para a página inicial. Cada etiqueta de previsão passou a explicar a regra com os semestres daquela matéria, ao passar o mouse, ao tocar e pelo teclado. Os nomes passaram a ser Muito provável, Provável, Possível e Improvável, escolhidos pelo dono.
  - **Conferência dos cursos da lista (22/12/2026, a pedido do dono).** Os 163 cursos foram cruzados com a lista pública do Portal, consultada de novo no dia, com o Grade na Hora e com o site da UTFPR. 162 estão no Portal. O outro é o Técnico Integrado em Informática para Internet de Campo Mourão, de nível médio, com página e exame de seleção próprios. `test_todo_curso_esta_na_lista_do_portal` falha se entrar outro curso de fora. O 62 de Campo Mourão, Inteligência Artificial Aplicada, saiu da lista por decisão do dono, porque o site da UTFPR só reconhece o 63. A lista ficou com 162 cursos. Os 12 polos da Licenciatura em Computação ganharam nome por extenso.
  - **"Deixe seu Oásis mais completo" mais visual (22/12/2026, a pedido do dono).** A tela tinha texto demais. Agora são dois quadros, a matriz em azul e o histórico em verde, três passos com prints do Portal nas mesmas cores e o envio. Regras, próximas etapas e e-mail ficam recolhidos no fim. O print da matriz vem do PDF público da 806. O print antigo do histórico mostrava nome e RA do dono, que agora estão cobertos. A produção ainda serve o print sem a cobertura.
  - **Vitrine do Oásis completo (22/12/2026, a pedido do dono).** A tela mostra o que o curso ganha antes de pedir os arquivos. É uma faixa de cinco imagens que a pessoa passa com o dedo, com os botões ou com o teclado. Traz o Simulador de Formatura, a matriz interativa, o Oásis Match, a Sugestão de Grade e a Minha Situação. As imagens são telas reais da 981 com um aluno fictício, em tema claro e escuro, sem nome de professor. Ficam em `public/vitrine/` e precisam ser refeitas quando a tela delas mudar. O código está em `VitrineCompleta.tsx`.
  - **Falta.** (1) Aval do dono para as regras de envio do histórico e um parágrafo na política de privacidade sobre histórico recebido por e-mail. (2) Enviar ao sandbox e promover à produção, por ordem do dono.
  - **O que o dono quer.** Usar a coleta da TASK-80 também para separar as camadas de usuário. O Tier 3 deixa qualquer aluno de Curitiba usar o Oásis como hoje usa o Grade na Hora. O Oásis entra como uma versão um pouco melhor dele, com mais filtros e mais opções de busca, sem depender de muita informação. Sem histórico e sem matriz mapeada.
  - **Numeração.** Vale a do brainstorm de 13/12/2026 (`docs/superpowers/specs/2026-12-13-tiers-de-usuario-design.md`). Tier 1 é o aluno com histórico, Tier 2 é o curso mapeado sem histórico e Tier 3 é o curso que o Oásis não mapeou. Confirmado pelo dono em 18/12/2026.
  - **Por que a TASK-80 destrava.** A pergunta 1 do brainstorm era de onde viria a oferta dos cursos sem matriz. Para Curitiba, a base que a TASK-80 publica em `data/ofertas/curitiba/` traz todos os cursos do câmpus no semestre corrente.
  - **Histórico de abertura de turmas (dono, 18/12/2026).** O JSON do Grade na Hora não é descartado. Ele é a fonte dos semestres passados, para o aluno do Tier 3 ver em que semestres uma matéria abriu turma, como o Grade na Hora já mostra. A ideia é guardar mais semestres que ele, porque o site só aponta para o atual e o anterior e o resto se perde (ver a docstring de `tools/coletar_gnh.py`). 2026/1 de Curitiba já está no acervo, em `Turmas Abertas 2026-1 Curitiba (Grade na Hora)/`, com 34 cursos, 1164 disciplinas e 1831 turmas, convertidos e com 0 erros em `validate_turmas_estrutura.py`. Falta decidir como o histórico entra no site (um arquivo por semestre ou um resumo só com código, semestre e turmas) e de que semestres para trás ainda dá para coletar. A pergunta do brainstorm sobre termos de uso do Grade na Hora continua valendo para publicar esse dado.
  - **Ponto de partida no código.** O §3 do brainstorm lista o que já roda só com a oferta (busca, ordenação, montagem com prévia, choque de horário, grades A, B e C, exportar imagem). O trabalho principal é fazer isso funcionar sem matriz, porque hoje o Planejamento e o `DadosCurso` exigem uma. A camada de entrada usa o layout Oásis. O layout Grade na Hora vai sair (TASK-95) e não entra aqui.
  - **A decidir com o dono.** Quais filtros e buscas são o "um pouco melhor" (por exemplo professor, horário livre, turno, sede, online, vagas e reserva). Como a página inicial recebe quem não tem histórico (o §4 do brainstorm tem uma proposta). Se o curso escolhido fica salvo para a próxima visita.
  - **Relações.** TASK-80 (oferta do semestre corrente), coleta do Grade na Hora (semestres passados), TASK-95 (fim do layout Grade na Hora), TASK-91 (modalidade online e turma sem horário já aparecem para qualquer turma) e o brainstorm dos tiers.

- **TASK-62 — TCC: o Oásis como artefato e caso de uso de pesquisa acadêmica:**
  - **Registrado em 2026-10-13.** Fase de **planejamento e pesquisa**, não de implementação: antes de escrever código ou texto, decidir como articular o projeto com base e bibliografia acadêmicas.
  - **O que o projeto já oferece como material:** `Estrategia.md` (Engenharia de Requisitos, Gestão da Informação com PEN, PETI e ciclo de vida, dimensões de Qualidade da Informação, heurísticas de IHC), o pipeline de dados com validadores e a arquitetura sem back-end (`REPOSITORIO.md`), o histórico de decisões e medições em `Tasks.md`, e a camada de avaliações da comunidade. O problema de origem está documentado no projeto: planejar a matrícula na UTFPR exige cruzar matriz, pré-requisitos, equivalências e oferta do semestre, e o Oásis existe para fazer esse cruzamento.
  - **Perguntas a fechar primeiro:** qual é a pergunta de pesquisa (ex.: o que um planejamento de matrícula assistido muda na decisão do aluno, ou como manter a qualidade da informação curricular sem back-end); qual é a contribuição (artefato, método, avaliação ou todas); e quais exigências o regulamento de TCC do curso de BSI e o orientador impõem a formato, banca e prazos.
  - **Candidatos de enquadramento (a verificar, nada disso está adotado):** *Design Science Research* trata o software como artefato avaliado (Hevner, March, Park e Ram, 2004, *Design Science in Information Systems Research*, MIS Quarterly; Peffers et al., 2007, *A Design Science Research Methodology for Information Systems Research*, JMIS). Áreas de literatura a levantar: mineração de dados educacionais e *learning analytics* (ex.: Romero e Ventura, 2010, IEEE Trans. SMC-C), sistemas de recomendação e planejamento acadêmico, qualidade da informação e IHC (a base de `Estrategia.md` §2 e §4). **Conferir cada referência na fonte antes de citar**; as acima são pontos de partida, não bibliografia validada.
  - **Evidência que o projeto pode gerar:** medições que já existem (tempo de processamento, cobertura de matrizes, auditoria de integralização por curso, §6 do `Tasks.md`) e, se houver coleta com usuários, questionário de usabilidade e avaliação da decisão de matrícula. O sandbox é o ambiente natural de um estudo com usuários, porque publica uma versão de teste sem tocar no site final.
  - **Ética e dados:** pesquisa com participantes humanos pode exigir submissão a Comitê de Ética (CEP, via Plataforma Brasil) e Termo de Consentimento. Decidir isso **antes** de coletar qualquer dado de uso ou de aluno, e respeitar a LGPD. Liga-se à TASK-63: dados de terceiros obtidos pelo crawler só viram corpus de pesquisa com consentimento e aprovação cabíveis.
  - **Entregáveis sugeridos, em ordem:** (1) pergunta de pesquisa e contribuição em uma página; (2) mapa da literatura; (3) método e plano de avaliação; (4) consulta ao orientador e ao regulamento; (5) só então o cronograma, que dita quais das TASK-52 e TASK-63 entram no escopo.
  - **Relações:** TASK-52 e TASK-63 podem virar contribuição ou ameaça à validade; o `Estrategia.md` é o primeiro rascunho de fundamentação.
  - **Levantamento feito em 11/12/2026.** TCCs correlatos da UTFPR e da UFPR, formatos aceitos pelo BSI Curitiba e três enquadramentos possíveis estão em `docs/pesquisa/tcc-oasis-levantamento.md`.

- **TASK-63 — Crawler autenticado do Portal do Aluno, para coleta automatizada e em massa:**
  - **Registrado em 2026-10-13.** Amplia a TASK-55 (oferta pública de Turmas Abertas, sem login): o objetivo agora é rodar, com credenciais do mantenedor ou de terceiros, uma coleta automatizada e em escala dos dados que o Portal da UTFPR expõe depois do login, no lugar do ciclo manual "baixar PDF do Portal e passar no parser".
  - **O que destrava:** matrizes e ofertas de cursos fora dos cinco cobertos (insumo da TASK-52), diff frequente entre revisões da oferta (TASK-51), reimportação semestral sem trabalho manual (TASK-55) e, se aprovado, um corpus para a TASK-62.
  - **Ligada ao épico TASK-69 (10/12/2026).** A TASK-74 levanta se Turmas Abertas de outros câmpus exige login e se este crawler é necessário. As condições abaixo continuam valendo para qualquer caminho escolhido.
  - **Condições que bloqueiam o início do código:**
    1. **Credenciais de terceiros só com consentimento informado:** por escrito, específico (o que se coleta, para quê e por quanto tempo) e revogável. Sem isso, o crawler roda apenas com a credencial do próprio mantenedor sobre os próprios dados. Usar a conta de outra pessoa sem consentimento é acesso não autorizado e está fora do escopo do projeto.
    2. **Política do Portal:** ler os termos de uso e, se exigirem, obter autorização formal da UTFPR (setor de TI ou coordenação). A política define o que "em massa" pode ser. Coleta educada: intervalo entre requisições, sem paralelismo agressivo, identificação honesta (mesma disciplina da TASK-55).
    3. **LGPD (Lei 13.709/2018):** histórico escolar é dado pessoal. Definir base legal, minimização e retenção. Dado bruto **nunca** entra no repositório, que é público (regra 2 do `AGENTS.md`); só derivados agregados ou anonimizados chegam a `data/`.
    4. **Manejo de credenciais:** nunca no repositório, nunca em log, nunca em argumento de linha de comando (fica no histórico do shell). Entrada por variável de ambiente, cofre do sistema ou prompt; sessão só em memória; senha nunca gravada em disco.
    5. **Onde roda:** ferramenta offline de `tools/`, na máquina do mantenedor. Nunca no navegador do aluno, e nunca em Action com credencial de terceiros (para a credencial do próprio mantenedor, vale a discussão da TASK-55).
  - **Se o Portal impuser CAPTCHA ou autenticação em dois fatores:** não contornar. É sinal da política de acesso, e o caminho passa a ser pedir autorização ou uma API oficial à UTFPR.
  - **Rede de proteção inalterada:** o JSON produzido passa pelos validadores existentes (`validate_turmas_estrutura.py` etc.) com **0 erros** antes de entrar em `data/`. Se a coleta falhar ou o layout do Portal mudar, mantém-se o último JSON bom e o pipeline falha alto no log; nunca se publica dado parcial.
  - **A descobrir antes de projetar:** o que o Portal expõe por login além do que já é público; formato das respostas (HTML ou JSON interno); limites de taxa; e se existe canal oficial (API, exportação, convênio) que torne o crawler desnecessário.
  - **Ética de pesquisa:** se dados de terceiros forem usados no TCC, ver a TASK-62 (CEP e consentimento) antes da primeira coleta.
  - **Dependências:** TASK-55 (base técnica e política de acesso), TASK-62 (decisão sobre uso em pesquisa).

- **TASK-65 — Sistema de avaliações nativo no Oásis, com autenticação:**
  - **Abertura no site oficial (20/12/2026, branch `task-65-abrir-avaliacao`).** O dono publicou o app do Google para todas as contas. O login segue restrito à UTFPR pelo site e pelo receptor. A branch abre a avaliação e a leitura das antigas em todos os cursos habilitados, troca o aviso de pausa nas Novidades e sai do roadmap do Sobre. Falta promover, fechar o Forms e trocar o endereço da planilha.
  - **Registrado em 2026-11-09.** Esta task reabriu uma decisão já homologada. **Atualização (2026-12-17):** o dono escolheu o caminho do Apps Script para o reporte e para a review. A fase 1 (reporte) está implementada no branch `task-65-formulario-nativo` e aguarda o passo D2. A fase 0 (teste do login Google) aguarda o D1. A fase 2 (review de professor) ganha plano próprio depois da fase 0.
  - **O que roda hoje:** o botão *Avaliar* monta um link pré-preenchido do Google Forms (`src/domain/reviews/forms.ts`); o Forms exige login em conta `@*.utfpr.edu.br`; as respostas caem numa planilha privada; a moderação marca `aprovado` toda semana; o Action `ingerir-reviews.yml` regenera `data/reviews.json`. Funciona e custa zero, mas o aluno sai do Oásis para avaliar, o prefill não trava campo (`Estrategia.md` §6.11, item 5), a publicação leva até uma semana e não existe teto automático por pessoa (§6.9).
  - **Fase 0:** teste do login Google no site, restrito ao domínio da UTFPR, antes de qualquer review.
  - **Fase 1 (2026-12-17):** reporte e sugestão pelo site, sem login. Ficha da matéria aberta pelo nome da matéria, com o botão "Reportar um problema" e cinco tipos: "Obrigatória, optativa ou eletiva", "Equivalência ou convalidação", "Pré-requisito", "Turma, horário ou professor" e "Outra coisa". Botão flutuante "Reportar ou sugerir" para o reporte geral. Até 3 anexos de até 5 MB, cópia limpa do Oásis opcional e e-mail opcional que nunca é publicado. Receptor em Apps Script (`tools/apps-script/`) e planilha privada. Desenho em `docs/superpowers/specs/2026-12-17-formulario-nativo-design.md` e plano em `docs/superpowers/plans/2026-12-17-formulario-nativo-fase-1.md`.
  - **E-mail obrigatório no reporte (22/12/2026, branch `reporte-email-obrigatorio`).** Pedido do dono, com ordem de ir direto para a produção. `validarReporte` recusa o envio sem e-mail ou sem um `@` com texto dos dois lados. O receptor do Apps Script continua aceitando e-mail vazio, para não recusar quem está com a página antiga aberta.
  - **Rascunho do formulário (20/12/2026, branch `task-65-rascunho-reporte`).** Pedido do dono. O que foi escrito fica ao fechar e reabrir, um rascunho por matéria e um do reporte geral, e só sai quando o envio dá certo. O texto vai para o `sessionStorage`, que some com a aba do navegador, e os anexos ficam só na memória. Limpar dados e trocar de usuário apagam tudo. Código em `src/domain/feedback/rascunho.ts`, testes em `tests/reporte-rascunho.test.ts`, conferido no navegador em 1366px escuro e 390px claro.
  - **Fase 0 concluída (20/12/2026).** O dono entrou no beta com a conta institucional. O domínio chegou como `alunos.utfpr.edu.br`, com e-mail verificado, então a UTFPR não bloqueia o login. A tela `src/ui/feedback/TesteLogin.tsx` (`?teste-login`, só no beta) sai na fase 2. O app do Google segue em modo de teste. Para abrir a todos, o Google exige página inicial e política de privacidade. A medição do tamanho de envio ficou de fora.
  - **Fase 2 em andamento (20/12/2026, branch `task-65-avaliacao-professor`).** Review de professor com login Google. Plano em `docs/superpowers/plans/2026-12-20-avaliacao-professor-fase-2.md`. Prontas as tarefas 1 (modelo, etiquetas, réguas, validação e ingestão) e 2 (rota `review` em `tools/apps-script/avaliacao.js`), só com testes simulados. O script ainda não foi colado no Apps Script. Prontas também as tarefas 3 (login), 4 (formulário com rascunho por matéria e semestre) e 5 (ficha da matéria), só no beta por `avaliacaoAberta()` em `src/domain/reviews/config.ts`. O percurso foi conferido em 390px e 1366px, nos dois temas, com Google e receptor simulados. Faltam a política de privacidade, a publicação e conferir o botão real do Google no tema escuro. Abrir no site oficial pede trocar `avaliacaoAberta()`. **Receptor conferido na planilha real (20/12/2026).** O dono publicou o script e enviou pelo beta. A avaliação chegou, e a segunda da mesma matéria trocou a linha da primeira. **Ingestão (20/12/2026, branch `task-65-avaliacoes-antigas-congeladas`).** As avaliações do Google Forms ficaram congeladas em `data/reviews-forms.json`, por decisão do dono, e a rotina semanal soma a elas as da planilha nova. A planilha antiga pode ser desativada depois da troca de `URL_CSV_REVIEWS`. A rotina também pede o deploy quando o acervo muda. Antes a gravação do Action não atualizava o site sozinha. Política de privacidade aprovada pelo dono em 20/12/2026 e montada em `public/privacidade/index.html`, com link no rodapé, no Sobre e no login da avaliação.
  - **Passos do dono pendentes.** D1, criar no Google Cloud (conta oasisutfpr@gmail.com) o identificador de cliente OAuth do tipo "Aplicativo da Web", com as origens `https://oasisutfpr.com.br` e `https://bdsromulo.github.io`, para o teste da fase 0. D2, criar a planilha "Oásis UTFPR · Reportes e reviews" na pasta "Oásis UTFPR", colar os arquivos de `tools/apps-script/`, rodar `configurar()`, publicar como app da web (executar como o dono, acesso para qualquer pessoa) e informar o endereço em `src/domain/feedback/receptor.ts`. Enquanto o endereço estiver vazio, o botão flutuante só mostra o e-mail e o reporte não abre.
  - **Desatualização corrigida:** a TASK-25 citava `tools/apps-script/recebe-review.gs`, que nunca existiu. Ela agora aponta para `tools/apps-script/`.
  - **Objetivo:** avaliar sem sair do Oásis, com identidade verificada por algum mecanismo, e com o formulário dentro do site (o seletor de professor da TASK-28, por exemplo, deixa de depender do prefill).
  - **O que esta decisão reabre:** a RNF02 ("100% estático, zero backend") e a `Estrategia.md` §5, hoje com status "não é o caminho adotado". A própria §5 indica o gatilho para retomá-la: autenticação mais forte ou controle de volume que a §6 não oferece. Registrar a decisão nova lá, com data, e revisar o texto da RNF02 se ela mudar.
  - **Caminhos considerados na decisão de 2026-11-09 (o dono escolheu o 1 em 2026-12-17, para o reporte e para a review):**
    1. **Login Google no próprio site, restrito ao domínio da UTFPR** (Google Identity Services), com um endpoint que verifica o token antes de gravar. É o mais próximo do que existe: mesma identidade do Forms, mesma planilha e mesmo pipeline semanal. O site continua estático; o endpoint (Apps Script ou função serverless) é a única peça nova em runtime.
    2. **BaaS só para a camada de comunidade** (`Estrategia.md` §5.5: Supabase, com login por link mágico e Row-Level Security, ou Cloudflare Workers + D1). Dá envio imediato, uma avaliação por pessoa e disciplina garantida pelo banco, e teto de vazão real. Custa uma dependência em runtime e um serviço para manter.
    3. **Identidade GitHub** (avaliação via GitHub App ou PR a um repositório curado). Mantém o Git como banco, mas exclui quem não tem conta GitHub e não prova vínculo com a UTFPR. Registrado para descartar com motivo, não como candidato forte.
  - **Requisitos que valem para qualquer caminho:**
    - **Ler continua anônimo.** Só quem contribui se autentica.
    - **O site não pode quebrar se o serviço de autenticação cair.** A leitura segue servida pelo JSON gerado no build; o que degrada é só o botão de avaliar, como já acontece hoje com `URL_BASE_FORMS` vazio.
    - **Histórico continua 100% client-side.** Nenhum PDF, nota, CR ou RA sai do navegador para autenticar (`Estrategia.md` §5.3). O que vai é o código da disciplina, o semestre e a avaliação.
    - **Nenhum segredo no repositório**, que é público (§5.6).
    - **Moderação humana continua sendo a última camada**, e a camada de professor (TASK-08) segue com moderação mais rígida.
    - **LGPD:** finalidade, consentimento e retratação continuam valendo (§5.7, §6.7). O e-mail institucional é dado pessoal: guardar só o necessário para impedir duplicidade (de preferência um hash) e nunca publicá-lo.
  - **Migração:** as avaliações já publicadas em `data/reviews.json` precisam continuar valendo. Definir se o Forms fica como canal paralelo durante a transição ou se é desligado de uma vez.
  - **Limite que nenhum caminho remove:** o login prova que a pessoa é da UTFPR, não que cursou a disciplina avaliada; o PDF do histórico não tem assinatura verificável (§5.1). Avaliação de disciplina não cursada continua sendo assunto da moderação.
  - **Entregáveis sugeridos, em ordem:** (1) decisão do dono sobre a RNF02; (2) comparação dos caminhos com custo, manutenção e o que cada um garante; (3) desenho em `docs/superpowers/specs/`; (4) só então implementação, no sandbox.
  - **Relações:** TASK-13 (modelo da avaliação, que não muda), TASK-25 (pipeline atual), TASK-26 (convite pós-semestre, que passa a abrir o formulário nativo), TASK-27 e TASK-28 (painel e seletor de professor), TASK-08 (camada de professor) e TASK-10 (o portal de administração pode virar a tela de moderação).

- **TASK-66 — Reformular a apresentação de Novidades e remover o pop-up automático:**
  - **Registrado em 2026-11-09.**
  - **Como funciona hoje:** o conteúdo vive em `src/ui/novidades.ts` (lista `NOVIDADES` e a constante `VERSAO_NOVIDADES`). `App.tsx` monta a chave `oasis.novidades_lidas.<versão>.<beta|release>` no `localStorage` e um `useEffect` abre o `ModalNovidades` sozinho logo após o check-in, enquanto a versão atual não foi lida. Fechar o modal marca a leitura. Há ainda um botão "Novidades" no cabeçalho do celular e na barra lateral do computador, com indicador de não lido.
  - **Problemas:**
    - **O pop-up interrompe.** Ele abre por cima da tela justamente quando o aluno acabou de fazer o check-in e quer usar o site, e cada troca de versão o reabre para toda a base.
    - **Não há histórico.** Cada lançamento substitui a lista inteira; o que saiu na versão anterior desaparece do site. Quem ficou semanas sem entrar só vê a leva mais recente.
    - **Modal não serve para conteúdo longo.** Quatro itens com parágrafo e marcadores já exigem rolagem dentro de uma janela de 88% da altura, pior ainda no celular.
  - **Remover:** a abertura automática (o `useEffect` em `App.tsx`) e o próprio `ModalNovidades`. Nenhuma novidade abre sozinha, em nenhuma tela.
  - **Reformular (desenho a fechar antes de codar):**
    - Novidades vira uma **tela própria**, acessada pelo mesmo botão de hoje, no padrão visual de `TelaComoUsar.tsx` e `TelaSobre.tsx`.
    - **Histórico por lançamento:** cada leva ganha data e título, a mais recente no topo, e as anteriores continuam acessíveis. O dado passa de lista única para lista de lançamentos, cada um com seus itens.
    - **Indicador de não lido continua**, só que discreto: o ponto no botão some quando o aluno abre a tela. Os itens do lançamento ainda não visto podem ganhar um selo "Novo".
    - **Sem pop-up substituto.** Se algum lançamento precisar mesmo de aviso ativo (ex.: mudança que altera números já vistos pelo aluno), decidir à parte se vale um aviso no canto, no padrão da TASK-59, que não bloqueia a tela. O padrão é não ter.
  - **O que precisa de nova casa:**
    - O botão **"Avaliar uma disciplina"**, que hoje só aparece dentro do modal (`onAvaliar`). Levar para a tela nova ou para o convite da TASK-26, sem que a coleta de avaliações perca a porta de entrada.
    - A **chave de leitura** passa a guardar o último lançamento visto, e não um booleano por versão. Manter o sufixo `beta`/`release` que separa sandbox e produção.
  - **Cuidados:** manter a guarda do BUG-04 (o botão só aparece depois do check-in ou com histórico carregado); atualizar `tests/novidades.test.ts`, que hoje cobre estrutura e posição dos itens do modal; e conferir se TASK-29, TASK-43 e TASK-44, que descrevem o modal, precisam de nota apontando para esta.
  - **Fluxo:** nasce em branch no sandbox e só chega à produção depois de validada (`REPOSITORIO.md` §7).

- **TASK-52 — Eletivas e matérias de inclusão: mapear e adicionar dentro do aplicativo** *(promovida do backlog em 2026-10-13; renumerada de TASK-31, colisão de ID: ver nota no topo do arquivo)*:
  - **Absorvida pelo épico TASK-69 (10/12/2026).** A inclusão segue nas TASK-72, TASK-76, TASK-77, TASK-78 e TASK-79, e o lado das eletivas na TASK-77. Este bloco fica como registro do pedido original.
  - **Objetivo original, mantido:** uma visão que consolide o conjunto de matérias de outros cursos que o aluno pode contemplar, para que ele se planeje na **fase de inclusão**, o período após a matrícula em que escolhe matérias fora da grade padrão.
  - **Hoje são dois problemas, e convém tratá-los separados:**
    1. **Inclusão:** consolidar a oferta dos cursos cobertos (`data/<curso>/turmas/`) e filtrar pelo que o aluno pode contemplar, testando choque de horário contra a grade dele (`motor/grade.ts`). Para cursos que o Oásis ainda não cobre, a fonte de dados é a TASK-63.
    2. **Eletivas:** o aluno poder **adicionar** uma eletiva ao planejamento e ao Simulador, sabendo quanto ela conta. Hoje `data/eletivas.json` só resolve o nome de uma eletiva a partir do código lido no histórico (a pool cresce por evidência), e a carga horária de eletivas vem sempre do *Resumo Eletiva* do histórico, nunca da soma dessa lista.
  - **Decisões antes de codar:** o que "pode contemplar" significa em cada matriz. Há cursos que declaram `cargas.eletiva: 0` (`REPOSITORIO.md` §3), e um piso fixo de eletivas já causou sugestão errada, então a regra tem de sair da hierarquia de conjuntos e do que a matriz declara, nunca de número solto. Também decidir se a visão entra em *Planejamento de Matrícula* ou no *Catálogo*, e como aparece para quem está no Modo Livre, sem histórico.
  - **Cenário pós-matrícula:** junto da TASK-51 (aviso de mudança na oferta) e da TASK-26 (convite de avaliação pós-semestre), fecha o que o Oásis oferece depois que a matrícula acontece. A TASK-05D cobre *quando* o aluno planeja; estas três cobrem o que vem depois.
  - **Relações:** TASK-54 (a página de conceitos explica "eletiva"), TASK-56 (escolha entre equivalentes), TASK-63 (dados de cursos não cobertos) e `motor/simuladorFormatura.ts`.
  - **Fluxo:** nasce em branch no sandbox e só chega à produção depois de validada (`REPOSITORIO.md` §7).

- **TASK-54 — Páginas de conceitos da formação (o vocabulário curricular explicado):**
  - **O problema:** a plataforma usa o tempo todo *estrato*, *trilha*, *optativa*, *eletiva*, *disciplina extensionista*, *projeto de extensão* e *atividade complementar* como se fossem conhecidos. Não são — e a confusão entre eles é justamente onde o aluno erra a matrícula e descobre tarde. O Como Usar explica **a plataforma**; falta explicar **o currículo**.
  - **Ligada ao épico TASK-69 (10/12/2026).** Entra na lista o enriquecimento curricular (RODP Art. 28), porque a tela de inclusão da TASK-79 vai usar o termo e o aluno precisa saber que ele não conta para a formatura.
  - **Conceitos a cobrir:** 1º e 2º estratos; trilhas de aprofundamento/formação; disciplinas optativas; disciplinas eletivas; grupos de escolha ("Opções de…", desenho próprio da 968); Ciclo de Humanidades; disciplinas extensionistas (CHEXT embutida na disciplina); projetos/atividades de extensão (carga que o aluno busca fora da matriz); atividades complementares; estágio supervisionado; TCC; ENADE; consignação e equivalência.
  - **Três camadas por conceito, e a terceira é a que não existe em lugar nenhum hoje:**
    - `a)` **Definição formal** — o que o PPC e a UTFPR entendem por aquilo.
    - `b)` **Contexto prático por curso** — o mesmo nome significa coisas diferentes conforme a matriz, e é isso que confunde. Exemplos reais já medidos: a **968** concentra o curso em 25 grupos de escolha e por isso tem bloco optativo (2.385h) **maior que o obrigatório** (1.710h), o que parece erro de leitura e não é; a **978** modela cinco trilhas como cinco exigências de 135h, não como "escolha N trilhas"; a **823** não cobra extensão nenhuma, enquanto a 973 cobra 420h; a **806** não tem extensão curricular, ao contrário da 981.
    - `c)` **Como aquilo aparece no Oásis** — em que tela, com que rótulo, e o que faz o número subir. Fecha o laço entre o vocabulário oficial e o que está na tela.
  - **Encaixe:** mesma estrutura visual de `TelaComoUsar.tsx` e `TelaSobre.tsx` (seções numeradas, `Card`, `Badge`). Acessível antes do check-in, porque é material do projeto e não do aluno. Os códigos com tooltip da TASK-03 são o gancho natural para linkar do dado para o conceito.
  - **Fonte:** PPCs e matrizes oficiais já no acervo. Onde a prática divergir do documento, a divergência vai para a camada de anotações — nunca sobrescrevendo a fonte.

- **TASK-55 — Crawler de Turmas Abertas direto do Portal:**
  - **Ligada ao épico TASK-69 (10/12/2026).** A decisão sobre o caminho de captação sai da TASK-74. Se for o crawler, a execução fica na TASK-80 (Curitiba) e na TASK-83 (demais câmpus).
  - **O que resolve:** hoje toda oferta entra por PDF baixado à mão do Portal do Aluno e processado por `tools/parse_turmas_pdf.py`. São cinco cursos × cada revisão da oferta, e a reimportação de 06/08/2026 já mostrou que a UTFPR **revisa a oferta depois de publicada** (`EST70A S02/S03` saíram, `ELTA8 S11` mudou de enquadramento). O trabalho manual é o que faz essas revisões passarem despercebidas.
  - **Casa com a TASK-51:** o aviso de mudança na oferta precisa de um diff entre revisões. Coleta automática é o que torna esse diff frequente o bastante para o aviso chegar antes da matrícula, em vez de depois.
  - **Restrições inegociáveis:** o site é estático e sem backend, então o crawler é ferramenta **offline** de `tools/`, no mesmo padrão dos parsers — roda na máquina do mantenedor (ou num Action agendado, como a ingestão de avaliações), versiona o JSON derivado, e **nunca** é chamado pelo navegador do aluno em runtime. Nenhuma credencial de aluno entra no repositório.
  - **Pontos a resolver antes de escrever código:** se a listagem pública de Turmas Abertas exige sessão autenticada; se há caminho sem login (a relação de turmas costuma ser pública); e a política de acesso do Portal — coleta educada, com intervalo entre requisições e identificação honesta, sem paralelismo agressivo.
  - **A validação não muda:** o JSON produzido passa por `validate_turmas_estrutura.py` com **0 erros** antes de entrar em `data/`, exatamente como o backup do Grade na Hora já faz. O crawler troca a origem do dado, nunca a rede de proteção.
  - **Degradação obrigatória:** se a coleta falhar ou o layout do Portal mudar, o pipeline mantém o último JSON bom e falha alto no log — nunca publica oferta parcial. Mesma disciplina do "erro alto > erro silencioso" que rege os parsers.

- **TASK-53 — Cascata de leitores com detector explícito, para históricos que o `pdf.js` estilhaça:**
  - **Superada em 19/12/2026.** O BUG-02 foi resolvido com um ajuste de tolerância no worker do `pdf.js`, sem reescrever o leitor, e o BUG-01 ganhou recusa explicada. O texto abaixo fica como registro, para o caso de aparecer um PDF que o ajuste não resolva.
  - **Resolve BUG-02** e converte a saída silenciosa do **BUG-01** numa recusa explicada. Desenhada a partir da avaliação da ferramenta `markitdown` (§5): o que vale copiar de lá não é o Markdown nem o Python — é a arquitetura de **conversores tentados em ordem, com um detector explícito no meio** — e, isolando o motor, o algoritmo de segmentação de palavras do `pdfminer.six` (o `word_margin`: lacuna comparada à largura do caractere, não a um limiar absoluto em pontos).
  - **Passo 1 — o detector, sozinho, já vale a pena.** Hoje o `pdf.js` estilhaçado devolve perfil vazio em silêncio (BUG-02). Medir a proporção de espaços dentro do `str` bruto (histórico saudável: 13,8%–14,8%; espécime doente: 20,5%, medidos em seis cursos e um caso patológico) e recusar a importação com mensagem explícita quando o limiar estoura, em vez de deixar `parseHistorico` devolver um perfil sem cursadas. Sem motor novo, sem dependência nova — é a "mitigação barata" já registrada no BUG-02, promovida a primeiro passo desta task porque não depende do resto para entregar valor.
  - **Passo 2 — reescrever `extrair-linhas.ts` sobre `getOperatorList`.** As posições de glifo (`showText`/`moveText`) já estão disponíveis no `pdf.js` sem dependência nova (confirmado em 2026-08-14: 4.730 `showText` no espécime do BUG-02, batendo com a contagem de glifos da causa medida). Só roda quando o detector do Passo 1 dispara — os 6 de 8 históricos saudáveis continuam no caminho rápido de hoje (~0,1s).
  - **Oráculo de validação:** o `markitdown`/`pdfminer.six` já lê o espécime do BUG-02 corretamente (`ELEX10`, notas, situações, sem estilhaço — ver BUG-02). Gerar offline o texto de referência com ele e comparar com a saída da reescrita fecha o maior risco da correção robusta: regredir os 15 históricos que hoje passam.
  - **Fora de escopo desta task:** motor OCR/WASM para o BUG-01 (arquivo sem nenhuma camada de texto — duas implementações independentes, `pdf.js` e `pdfminer.six`, concordam nisso). Exigiria CSP mais permissiva (`wasm-unsafe-eval`, hoje ausente) e alguns MB auto-hospedados pela política de zero CDN. Fica registrado como extensão futura do detector, não como parte desta correção. Feito na TASK-107 em 22/12/2026, sem mudar a CSP.
  - **Não adotar:** o `markitdown` em si no caminho do aluno — é Python, exigiria servidor, e viola de uma vez as regras invioláveis de histórico 100% client-side e de site estático sem backend. Também não muda a flexibilidade com formatos novos de Turmas Abertas: quem absorve variação de formato hoje é o perfil posicional por curso em `tools/parse_turmas_pdf.py`, que já lê `w["x0"]` do `pdfplumber` — nenhuma variação do markitdown expõe coordenada.

- **TASK-51 — Aviso de mudança na oferta oficial (cenário pós-matrícula):**
  - **Desenho completo e homologado, implementação zero.** `docs/superpowers/specs/2026-08-06-mudancas-oferta-design.md` descreve as dez seções da funcionalidade — camada de dados, domínio, visual, persistência, degradação, testes e carga inicial por curso. Auditoria de 2026-08-14 confirmou que **nenhum** dos artefatos existe, nem na `main` nem no sandbox: `tools/diff_turmas.py`, `src/domain/motor/mudancasOferta.ts`, `src/ui/telas/FaixaMudancasOferta.tsx`, `tests/mudancas-oferta.test.ts` e os JSONs `mudancas-<semestre>.json`. O desenho estava fora do rastreador — esta task o traz para dentro.
  - **O defeito que a motiva é ativo hoje:** `itensDaSelecao`, em `src/domain/motor/grade.ts`, percorre a seleção salva e só emite o item quando acha disciplina **e** turma na oferta atual. Não há `else`. Quando a UTFPR tira a turma da oferta, a matéria some da grade do aluno **sem aviso nenhum** — desaparecimento silencioso, pior que a ausência de aviso.
  - **É o cenário pós-matrícula por excelência:** cobre o intervalo entre a grade montada e a oferta que a UTFPR revisa depois. Complementa os dois modos da TASK-05D, que tratam *quando* o aluno planeja, mas não o que fazer quando a fonte muda debaixo de um plano já feito.
  - **Casos reais que dispararam o desenho** (reimportação de Turmas Abertas 2026/2 em 06/08/2026): `EST70A S02` e `S03` saíram da oferta de BSI e Eng. Computação; `ELTA8 S11` (Eng. Eletrônica) deixou de ser `EaD` e passou a `Presencial`.
  - **O dado bruto sobrevive:** as cestas ficam em `localStorage` como pares `{codDisciplina, codTurma}` gravados verbatim e **não** são podados na escrita — a poda é só de renderização. Há do que reconstruir o aviso sem migração de schema.
  - Escopo do aviso: `removida`, `horario`, `sede` e `enquadramento`. Fora: professor, vagas, reserva e prioridade — nenhum muda o que o aluno consegue cursar, e professor tornaria a estreia ruidosa (este import preencheu `MAT7PC S25` e `S15`, que estavam vazios).
  - **Ordem de execução a documentar no `REPOSITORIO.md`:** o diff roda **antes** do commit da oferta nova; com o dado já em `HEAD`, a comparação sai vazia.

- **TASK-23 — Seções de Apoio (BSI, extensível a outros cursos):**
  - Criar seções explicativas de apoio ao aluno, iniciando por BSI e com estrutura pensada para reaproveitar em outros cursos no futuro, cobrindo:
    - `a)` Como validar Estágio;
    - `b)` Como validar Eletivas;
    - `c)` Como validar Atividades Complementares;
    - `d)` Como validar Atividades de Extensão.
  - **Ampliado em 2026-11-09.** Começar por BSI, porque é o curso com material mais acessível ao mantenedor, e priorizar Atividades Complementares, Extensão e Estágio (as eletivas ficam para depois).
  - **Conteúdo de cada guia:** o que a exigência é e quantas horas pede na matriz do aluno (na BSI 981: `ICSX50`, `ICSX51`/`ICSX52` e as 330h de extensão); o que conta e o que não conta; quais documentos juntar; a quem e por onde entregar; quanto tempo leva até aparecer no histórico; e os erros comuns. Cada guia cita o regulamento de onde a regra sai (regulamento de atividades complementares do curso, regulamento de estágio da UTFPR, regulamento de curricularização da extensão), com link e data de consulta. Regra lida do documento, nunca de memória.
  - **Sugestões de projetos da UTFPR que podem ser usados para validar** cada exigência: projetos e programas de extensão, equipes de competição, empresas juniores, PET, iniciação científica, monitoria e eventos. Para cada um: o que é, que exigência costuma validar (complementar, extensão ou estágio) e onde se inscrever. Esses projetos abrem e fecham, então a lista fica em arquivo de dados curado (ex.: `data/apoio/bsi.json`) com fonte e data de verificação por item, e a tela mostra essa data.
  - **Encaixe:** mesma estrutura visual da TASK-54 (`TelaComoUsar.tsx`). A TASK-54 explica o que cada conceito é; esta explica como cumprir. Linkar uma à outra, sem repetir o conteúdo.
  - **Relações:** TASK-54 (conceitos), TASK-64 (marcar como concluído enquanto o registro não sai), TASK-22 (o aviso de pendência do motor pode apontar para o guia) e TASK-09 (eletivas e extensões já validadas por alunos).
  - **Ampliado em 29/12/2026.** O dono pediu o Enade junto dos três primeiros guias. Desenho em `docs/superpowers/specs/2026-12-29-guias-de-horas-design.md`, branch `task-23-guias-de-horas`.
  - **Feito (29/12/2026).** Guias de Atividades Complementares, Extensão, Estágio e Enade para Sistemas de Informação (981 e 806) e Engenharia de Computação (962 e 844). A 806 e a 844 não exigem extensão e ficam sem esse guia. Os textos estão em `data/guias/`, com fonte e data de consulta em cada regra, e a tela é `src/ui/telas/TelaGuia.tsx`. Chega-se a ela pela Minha Situação, pelo painel de registros pendentes, pelo Ctrl+K e por link próprio (`?guia=estagio&matriz=981`), que abre sem histórico. No painel, "ENADE" passou a ser escrito "Enade".
  - **Onde.** No sandbox desde 29/12/2026, com o aval do dono para o envio. Ainda não foi à produção. O aviso no sino de Novidades fica para a promoção à produção.
  - **Perguntas em aberto para a coordenação de Sistemas de Informação.**
    1. Quem é o responsável pela extensão e qual é o e-mail?
    2. Como o aluno pede o registro das horas de extensão?
    3. Matéria extensionista de fora da matriz conta?
    4. Quem responde hoje pelo estágio obrigatório?
    5. O formulário de envio e o cadastro no sistema de estágio ainda valem depois da mudança para o Portal do Aluno?
    6. Na 806, o estágio começa no 4º e no 5º período, como diz a página do curso, ou no 5º e no 6º, como traz a matriz?
  - **Perguntas em aberto para a coordenação de Engenharia de Computação.**
    1. A validação de trabalho como estágio começa no 8º ou no 9º período?
    2. A entrega de cinco documentos no Moodle em até 60 dias ainda vale?
    3. O termo e o plano vão pelo Portal do Aluno ou por e-mail ao professor responsável, como diz o art. 7º da IN COENC-CT nº 4/2026?
    4. O cadastro em estagio.utfpr.edu.br ainda é necessário?
  - **Pendências.**
    - O guia de eletivas, item `b)` desta tarefa, não foi feito.
    - As eletivas extensionistas e as demais matérias de fora da matriz não entram na lista do guia de extensão. O guia traz só a regra em texto.
    - Os outros cursos não têm guia.
    - A matriz 962 traz nomes de matérias com as palavras embaralhadas, e a lista de extensão deixa isso à vista. Em `data/eng-comp/matriz-962.json`, a FCH7SF aparece como "Política, Paraná Instituições E Cidadania No" e a FCH7XB como "Presença Tecnologia, Africana No Brasil: Trabalho E Cultura". O conserto é no leitor da matriz e pede tarefa própria.

- **TASK-08 — Seção de Feedbacks, Acervo e Documentações de Professores:**
  - Dentro da página própria da disciplina/turma, abrir espaço (via repositório auxiliar ou marcações locais) para agregar documentações antigas, ementas detalhadas e feedbacks construtivos da vivência dos estudantes.
  - **Governança:** avaliações direcionadas a professores são camada distinta e mais sensível (risco de difamação/LGPD) da avaliação da disciplina descrita na TASK-13 — exigem moderação reforçada e devem ser mantidas separadas. Na arquitetura homologada (`Estrategia.md` §6.7), as duas camadas convivem no **mesmo pipeline** mas em **streams discriminados no registro**, para que a de professor receba moderação mais rígida sem travar a outra. O critério de admissão de tags (§6.5) — só comportamento observável, nunca traço de personalidade — é a principal salvaguarda contra conteúdo difamatório.

- **TASK-13 — Sistema de Avaliações da Comunidade (Professor + Disciplina):**
  - **Status da decisão (2026-08-02):** infraestrutura **homologada** — pipeline sem back-end descrito em `Estrategia.md` §6. A alternativa com BaaS (§5) foi **preterida**; a RNF02 permanece intacta. Implementa RF15.
  - **Chave da avaliação:** `(professorId, código da disciplina, semestre cursado)` — não a disciplina isolada. A mesma matéria muda conforme quem ministra, e é essa chave que sustenta a consulta por professor da TASK-27.
  - **Composição (5 estrelas):** nota geral; classificações específicas de **Didática**, **Dificuldade** e **Carga de Trabalho**; **sistema avaliativo principal** (Provas Síncronas | Trabalhos | Misto); **tags de comportamento observável** (vocabulário fechado, `Estrategia.md` §6.5); comentário livre de até **1000 caracteres**.
  - **Origem restrita:** o botão *Avaliar* só existe na tela de quem carregou o histórico e apenas em disciplinas **concluídas**. O site monta a URL pré-preenchida do formulário com código, semestre, situação, turma e professor. O bloqueio efetivo contra submissão forjada é o **validador na fronteira**, não o transporte.
  - **Campos vindos prontos do parser (sem trabalho novo):** `ano`/`semestre` e `situacao` (aprovado/reprovado) já existem em `DisciplinaCursada` — verificado em 4 históricos reais, 0 ausências em 32 cursadas por documento.
  - **Dados publicados (RNF06 + RNF07):** o **nome completo** do autor (ou **nome social completo**) **é público**, por decisão do dono de 2026-08-02, que revoga neste ponto a cláusula de minimização anterior. Permanecem privados ou proibidos: RA, notas, frequência, CR e o PDF. Exige consentimento explícito e canal de retratação.
  - **Limite honesto:** não autentica RA (o PDF não tem assinatura verificável). O anti-abuso é a moderação humana semanal, não a verificação institucional.

- **TASK-25 — Pipeline de Ingestão Semanal de Avaliações (Git como Banco):**
  - Formulário **nativo** no site → Apps Script Web App → planilha **privada** de respostas → coluna `aprovado` revisada semanalmente pelo moderador → GitHub Action agendado que baixa o CSV, valida e **regenera** `data/reviews.json` por inteiro.
  - **Endpoint de escrita:** os arquivos de `tools/apps-script/` (`nucleo.js`, `receptor.js`, `appsscript.json` e `README.md`), colados no editor de Apps Script da planilha e publicados como App da Web (executar como o dono, acesso para qualquer pessoa). Hoje o receptor atende só a rota do reporte da TASK-65. Ele recusa comentário vazio ou acima de 2000 caracteres, categoria fora da lista, mais de 3 anexos, anexo acima de 5 MB ou de tipo não aceito, savefile acima de 2 MB, campos de contexto acima do tamanho, o campo isca preenchido e envio com menos de 3 segundos entre abrir e enviar. Aplica o teto de 30 reportes por hora, confirma sem gravar de novo quando o `id` se repete, manda um resumo por e-mail todo dia às 7h e apaga os anexos 30 dias depois de "corrigido" ou "descartado". A rota da review fica para a fase 2 e vai precisar de validação de notas, vocabulário de tags, consentimento, exclusividade entre as duas rotas de professor, guarda de PII e verificação do token do login Google. O site envia `Content-Type: text/plain` com corpo JSON. O tipo `application/json` dispara um preflight que o Apps Script não responde.
  - **Regeneração total, nunca append:** com `id` estável por linha, o JSON é função pura das linhas aprovadas — rodar duas vezes dá o mesmo resultado, e desaprovar uma linha a remove da publicação seguinte.
  - **Validador no padrão `validate_turmas.py` (`0 erros`):** código existe na matriz/oferta; `(código, turma, semestre)` coerente com a oferta oficial; notas em 1–5; enum de sistema avaliativo; tags no vocabulário fechado; limite de caracteres; e **guarda de PII por regex** (RA, e-mail, telefone) reprovando a linha.
  - **Duas abas, fronteira física:** a aba `Respostas` (com RA) **não** é publicada; uma aba `Homologado`, gerada por `FILTER`/`QUERY`, projeta **só as linhas aprovadas e só as colunas públicas** e é essa que recebe a URL de CSV. O RA não está entre as colunas projetadas — o CSV público é incapaz de contê-lo por construção, sem depender do validador.
  - **Custo zero e sem segredo no repo:** o CSV é lido sem chave de API. O site **nunca** consulta o Google em runtime — se a automação falhar, a plataforma segue servindo o último JSON bom.
  - **Anti-abuso (`Estrategia.md` §6.9):** **rate limiting por IP não é implementável** — o formulário não expõe IP do respondente e não há servidor próprio no caminho. O disponível é login obrigatório (chave de dedupe), throttle por identidade via gatilho Apps Script, e a absorção do flood pelo portão de moderação. Exigir bloqueio por IP é o gatilho para reabrir a §5.

- **TASK-26 — Convite de Avaliação Pós-Semestre (Pop-up):**
  - Implementa RF16. Ao acessar com histórico carregado, convidar **uma vez por semestre** para avaliar as disciplinas de `periodoDocumento`.
  - O estado de "já respondido" é gravado **por semestre** (ex.: `promptRespondido:2026/1`), não global — senão quem reenviar o histórico no semestre seguinte nunca mais seria convidado.
  - Dispensável e não bloqueante.

- **TASK-27 — Painel Lateral de Avaliações por Professor no Planejamento de Matrícula:**
  - Implementa RF17. Tornar acionável o nome do professor associado à turma, abrindo painel lateral com agregados por classificação, tags mais frequentes e comentários daquele docente.
  - **Limiar de exibição:** abaixo de um N mínimo, mostrar comentários mas **não** a estatística agregada — com N baixo, uma única avaliação vira "100%".
  - Implementado em `src/ui/telas/PainelProfessor.tsx`, acionado pelos nomes de docente nos cards de turma de `Grade.tsx`. Cada docente da turma é um acionador próprio (a fonte traz vários por turma, separados por vírgula em `professores_raw`). O painel separa "nesta disciplina" de "em todas as disciplinas" e resolve equivalência de código pela matriz do curso de quem lê (§6.10).

- **TASK-28 — Seletor de Professor e Roster Curado (`professorId`):**
  - Pré-requisito de TASK-13 e TASK-27. Detalhamento em `Estrategia.md` §6.4.
  - **O professor não é lido do PDF — é selecionado pelo aluno**, numa lista montada a partir da **união das ofertas cobertas** daquela disciplina (`data/turmas/<sem>.json`, dado oficial já validado). Coleta ampla, filtragem na exibição.
  - **O formulário é nativo do site**, não um Google Form: uma lista de professores que muda por disciplina não cabe num formulário de campos estáticos. O envio vai para um Apps Script publicado como Web App (`tools/apps-script/recebe-review.gs`), que valida antes de gravar e devolve sucesso ou erro de verdade.
  - **Rota "Professor Não Ofertado":** diálogo que explica o significado, pede confirmação, oferece contato via a constante `EMAIL_CONTATO` de `src/ui/telas/Contato.tsx` (**nunca** endereço repetido em literal) e **captura o nome em texto livre**. A avaliação é aceita e **retida**; a moderação semanal promove o docente ao **roster curado** em `data/` e a avaliação passa a ser publicável.
  - **Dimensionamento medido:** 127 de 128 cursadas dos históricos de referência têm elenco disponível. Quanto aos docentes em si, o elenco cobre **100%** dos professores de quem está no meio do curso e falha em **17%** (elenco só de BSI) ou **11%** (elenco global de todos os cursos) no histórico mais adiantado. O escape é minoria, mas cresce com a senioridade — justamente quem tem mais a dizer —, por isso não pode descartar a avaliação. O roster cresce com o uso e a taxa cai sozinha.
  - **O roster é global, não por curso:** unir o elenco de todos os cursos cobertos derruba a falha de 17% para 11%, porque docentes lecionam em mais de um curso. Ver `Estrategia.md` §6.11.
  - Slug normalizado (minúsculas, sem acento, sem titulação) + mapa de apelidos, no mesmo padrão que `motor/identidade.ts` já usa para códigos equivalentes.
  - **Alternativa descartada (registro):** extrair o professor do PDF é viável — a coluna `Situação/Professores` é padronizada e o pdf.js entrega `"Nome - Titulação"` num único item, sem precisar de lógica posicional. Descartada por desnecessária, não por impossível; o modo de falha era truncamento por largura de coluna (2, 8 e 10 nomes cortados conforme a variante de export). Retomar por aqui se o pré-preenchimento automático virar requisito.

- **TASK-09 — Catálogo Colaborativo de Eletivas e Matérias Externas:**
  - Mapear histórico de alunos fundadores (Yago, Rômulo, Namie) e identificar disciplinas cursadas em outros cursos da UTFPR que foram validadas como Eletivas ou Extensão para BSI, recomendando-as para futuros estudantes.

- **TASK-10 — Portal de Administração (Repositório / Subdomínio Dedicado):**
  - Criação de uma plataforma de gestão separada, protegida por autenticação (ou subdomínio com senha), onde os administradores do projeto poderão curar, alterar e homologar dados semestrais e descrições de turmas através de uma interface visual sem precisar editar arquivos JSON manualmente no Git.

- **TASK-11 — Evolução para Trabalho Grupal / Multi-Agente:**
  - Transição da metodologia solo de Vibe Coding para um fluxo de contribuição open-source em equipe, com templates de PR, CI/CD automatizado no GitHub Actions rodando `vitest` e validadores de invariantes antes do merge em `main`.

- **TASK-12 — Linha do Tempo Curricular e Análise de Progressão Longitudinal (Comparativo Multi-Histórico):**
  - Permitir que o estudante armazene mais de um Histórico Escolar (`perfil`) localmente em `localStorage`/`IndexedDB`, criando uma linha do tempo/histórico temporal de emissões (`[Histórico 2024.2] -> [Histórico 2025.1] -> [Histórico 2026.1]`).
  - Implementar tela ou modal de **Relatório de Progressão**, calculando e visualizando graficamente a variação longitudinal de Coeficiente de Rendimento (CR Absoluto/Normalizado), evolução de carga horária concluída por estrato e avanço nas trilhas semestre a semestre, sem expor nenhum dado à rede.

---

## 2. Bugs

### Concluída
- **BUG-03 — A varredura de históricos locais reprovava documentos-fonte e desligava a rede de proteção em silêncio:**
  - **Sintoma medido (2026-08-14):** `npm test` na `main` fechava em **436 aprovados e 16 reprovados**. As 16 falhas saíam todas de `tests/historico-real.test.ts`, na asserção `nome do aluno — a UI recusa o PDF sem ele`.
  - **Causa:** a varredura era `globSync("materiais-referencia/**/*.pdf")` e assumia que **todo** PDF da pasta é histórico de aluno. Depois da reorganização do acervo por curso e matriz (TASK-29 e TASK-40), matrizes curriculares, PPCs, listas de matérias e relações de Turmas Abertas passaram a morar nas mesmas pastas. A varredura os recolhia e reprovava cada um por `perfil.nome` vazio — corretamente, porque de fato não têm nome de aluno, mas testando a coisa errada.
  - **Nenhum defeito de parser envolvido:** dos 24 PDFs da pasta local, 8 são históricos de verdade e **os 8 sempre passaram**. Os 16 reprovados eram documentos-fonte: `matrizengcomp.pdf`, `trilhas eng comp.pdf`, `Turmas Abertas *.pdf`, `Matriz Curricular *.pdf`, `806Consulta Curso e Matriz Curricular`, entre outros.
  - **Por que passou despercebido:** o `describe.skipIf` desliga o bloco inteiro quando a pasta não existe, que é o caso da CI. A suíte remota seguia verde e a regressão só aparecia na máquina do dono — exatamente a rede de proteção que o projeto trata como inegociável ficando inerte sem ninguém notar.
  - **Correção (2026-08-14):** `tests/historico-real.test.ts` ganhou o filtro `ehHistorico`, que restringe a varredura a arquivos cujo nome começa com "Histórico" (normalizado sem acento, case-insensitive) — o acervo já nomeia todo histórico assim. Mantém a propriedade original: histórico novo continua coberto só de ser copiado para a pasta, sem nome de aluno entrando no repositório público, e sem lista mantida à mão.
  - **Validado:** `historico-real.test.ts` fecha em 8 aprovados, 14 pulados (os documentos-fonte, agora corretamente excluídos da varredura), 0 falhas. Suíte completa: 36/36 arquivos, 436 aprovados, 17 pulados, 0 falhas.
  - **Achado colateral, ainda aberto:** a pasta local `materiais-referencia/` cobre só BSI 981/806, Eng. Comp. 844/962 e Eletrônica 968. Os históricos de Controle 978 e Mecatrônica 823/973 citados na TASK-41 estão no acervo do Drive, não nela — as auditorias opt-in desses três cursos não rodam nesta máquina como está.

- **BUG-04 — No celular, a barra de grade e o convite de Novidades ficavam ativos na própria tela de check-in, antes de curso ou histórico:**
  - **Reproduzido (2026-08-14) em viewport 375×812, sessão limpa:** com `localStorage`/`sessionStorage` vazios — visitante nunca antes na plataforma —, a tela de check-in no celular já trazia, abaixo do rodapé, a barra flutuante `Grade A · 0 turmas · Abrir Grade`. Tocar nela abre a gaveta **Mini-Grade no Celular** completa: grade semanal M1–N5, filtro de turno, e o botão `+` para criar `Grade B`/`C`. Testei o `+` e ele **de fato criou uma Grade B funcional**, com botão de remover — não é vazamento só visual, é o mesmo estado (`cestaGrades`) que a tela de Planejamento usa depois do check-in, mutado antes de o aluno escolher curso.
  - **Segundo vazamento, mesma causa raiz:** o ícone `★ Novidades` do cabeçalho mobile também aparecia na tela de check-in e abria o modal completo de avaliações da comunidade — citando telas e botões (`Planejamento`, `Configurações`) que quem ainda não entrou na plataforma nunca viu.
  - **Causa:** dois blocos de UI exclusivos do celular (`sm:hidden`/`lg:hidden` em `src/ui/App.tsx`) checavam apenas o estado de **aba/tela** (`aba === "planejamento"`, `sobreAberta`, etc.) ou de **disponibilidade de feature** (`reviewsHabilitadasPara`), nunca o gate de **sessão** (`perfil`/`checkinConcluido`). O bloco irmão do desktop (linha ~752) já envolvia as mesmas ações em `{(perfil || checkinConcluido) && (...)}` — a assimetria mobile/desktop é o defeito. Como `aba` nasce como `"planejamento"` quando não há perfil salvo (`useState(() => (lerPerfil() ? "situacao" : "planejamento"))`), a condição da barra de grade dava verdadeiro exatamente na primeira visita.
  - **Por que o dado exibido era enganoso além de prematuro:** sem curso escolhido, a barra usa o curso padrão (`cursoAtivo ?? "bsi-981"`) em silêncio — um visitante pretendendo Eng. Elétrica veria/mexeria numa grade de BSI sem indicação nenhuma disso.
  - **Confirmado que é o caminho de celular real, não só tela estreita:** `sm:` e `lg:` são os breakpoints padrão do Tailwind v4 (640px/1024px) — o projeto não sobrescreve nenhum dos dois nem faz detecção de dispositivo em lugar nenhum. Qualquer telefone real, retrato ou paisagem, fica bem abaixo de 640px. O teste usou o perfil `mobile` da ferramenta de preview, que emula Android Chrome de verdade (user-agent, 5 pontos de toque, tradução de mouse para toque) e não apenas redimensiona a janela — mesmo mecanismo de breakpoint que o resto do "mobile" do projeto já usa (`MenuMobile`, barra inferior de `SidebarNavegacao`, validação de viewport da TASK-36).
  - **Correção:** `barraGradeMobileVisivel` e o botão `Novidades` do cabeçalho mobile passaram a exigir `(!!perfil || checkinConcluido)`, replicando a condição já usada no bloco desktop. Nenhum código novo, só a mesma guarda de sessão aplicada nos dois lugares que faltava.
  - **Validado:** suíte completa 36/36 arquivos, 436 aprovados, 0 falhas; `tsc --noEmit` limpo; build de produção sem mudança de tamanho (407,6 KiB gzip). Reproduzido no navegador em 375×812 com storage limpo — sem `Abrir Grade` nem `Novidades` na tela de check-in — e confirmado que o fluxo pós-check-in (Modo Livre) segue mostrando os dois normalmente. Viewport desktop (1280×720), que já estava correto, sem mudança.
  - Publicado em `main` (merge de `fix/mobile-gating-pre-checkin`).

### Em Revisão
- **BUG-06 — Quem já integralizou o curso não recebe data de formatura, recebe um traço:**
  - **Medido (2026-08-16)** com histórico real da matriz 844, 10º período, 68 disciplinas cursadas. O Quadro Resumo do Portal confirma que **nada falta**: obrigatórias 3460/3460 `faltante: 0`, optativas 270/270, eletivas 90/90.
  - **O que o motor devolve:** `semestreFormatura: null`, `semestres: []`, `horasRestantes: 0`, e **todos os requisitos com `atendido: true`**. Ou seja, o motor sabe que está tudo cumprido — ele só não tem um semestre projetado para chamar de formatura, porque não há nada a projetar.
  - **O que a aluna vê:** em `TelaSimuladorFormatura.tsx`, `Formatura estimada` cai no ramo `: "—"` e o subtítulo com o semestre por extenso não renderiza. A pessoa mais perto de colar grau recebe a tela **menos** informativa da plataforma — um traço, sem nenhuma explicação.
  - **Testado em ritmos 4, 6 e 8 e horizontes 24 e 40:** o resultado é idêntico em todos. Não é questão de horizonte curto; é o caso "conjunto vazio" não tratado.
  - **Correção sugerida:** tratar `horasRestantes === 0 && semestres.length === 0` como estado próprio — "curso integralizado" — em vez de deixá-lo cair no mesmo ramo de "não fecha". São situações opostas exibidas igual.
  - **Cobertura:** `tests/conservacao-formatura.test.ts` reconhece o caso e o isenta da asserção de fechamento, com a exceção comentada e apontando para este bug. Ao corrigir, remover a exceção.
  - **Corrigido em 18/12/2026**, na branch `bug-06-curso-integralizado`. O motor ganhou `cursoIntegralizado` em `ResultadoSimulacao`, verdadeiro quando a projeção fecha sem nenhum semestre a projetar. A tela do Simulador mostra "Integralizado" com "Todas as exigências cumpridas" no lugar do traço, e a linha do tempo diz que não há semestre a projetar. `semestreFormatura` continua null nesse caso, porque não existe semestre para nomear.
  - **Testes.** Dois casos novos em `tests/simulador-formatura.test.ts`, um perfil sintético da 981 com tudo cumprido e um de fim de curso que não pode ser chamado de integralizado. A exceção de `tests/conservacao-formatura.test.ts` caiu. O teste agora exige que a projeção feche ou que o curso esteja integralizado. Com o acervo do Drive, a concluinte da 844 cai no caso novo e passa. As duas falhas que sobram com o acervo completo já existiam na main do sandbox (o BUG-02 na 962 e a soma de optativas de um histórico da 973).
  - **Promovida à produção em 18/12/2026.**
  - **Tela conferida em 19/12/2026** com o histórico da concluinte da 844, nos dois temas, em 1366px e 390px.

- **BUG-07 — Disciplina aprovada aparecia como consignada por causa da observação da vizinha:**
  - **Sintoma.** No histórico do Portal, a linha ">> Consignação Manual - Programa de Convalidação" fica abaixo da disciplina consignada. Na camada de texto ela cai no bloco da disciplina seguinte, logo acima da situação dela. Como `acharSituacao` (`src/domain/historico/parser.ts`) testava a consignação antes da aprovação, a disciplina seguinte saía como consignada.
  - **Correção (16/12/2026, branch `fix-situacao-consignacao`).** A linha que começa com `>>` só decide a situação quando o bloco não traz outra. A consignada cuja única marca é a observação continua consignada. Teste sintético em `tests/historico-sintetico.test.ts`, com a situação sozinha na linha, colada a um pedaço do nome e no formato "Aprovado Por Nota/Frequência".
  - **Efeito no acervo.** Cinco cursadas mudam, todas de consignada para aprovada e todas conferidas no texto cru (981, 806 e Design 976). O progresso não muda.
  - **Integrada à `main` do sandbox em 18/12/2026.** Suíte com 841 testes aprovados. Com o acervo do Drive, as quatro falhas restantes já existiam antes (BUG-01 na 978, BUG-02 na 962 e a soma de optativas de um histórico da 973).
  - **Promovida à produção em 18/12/2026.**

- **BUG-08 — Texto ilegível na prévia da grade no tema escuro:**
  - **Sintoma.** Na grade expandida do tema escuro, o nome das matérias saía quase preto sobre fundo escuro. O contraste das oito cores ficava entre 2,0 e 3,0, e o guia pede 4,5.
  - **Causa.** `CORES_GRADE` (`src/ui/MiniGrade.tsx`) trocava só o fundo no tema escuro. A paleta da Minha grade já trocava o texto.
  - **Correção (19/12/2026, branch `bug-08-contraste-grade-escura`).** As oito cores ganharam texto claro no tema escuro. O código da turma e a sede perderam a transparência, que baixava o contraste. `tests/contraste-grade.test.ts` mede as duas paletas nos dois temas e reprova abaixo de 4,5.
  - **Conferido.** Grade expandida em 1366px, nos dois temas, com cinco matérias.
  - **Promovida à produção em 20/12/2026.**

- **BUG-09 — Grade expandida mostrava o semestre errado e chamava matéria de aula:**
  - **Sintoma.** O título dizia "2026-1" para quem planejava 2027.1, porque lia o semestre da oferta usada como base. O rodapé dizia "5 aulas semanais selecionadas" com cinco matérias na grade.
  - **Correção (19/12/2026, branch `bug-09-textos-grade-expandida`).** O título usa o semestre planejado, e o rodapé mostra as duas contagens, como "5 matérias · 18 aulas semanais". Testes em `tests/textos-grade-expandida.test.ts`.
  - **Promovida à produção em 20/12/2026.**

- **BUG-10 — Nome do curso com prioridade saía cortado na oferta de 2026/2:**
  - **Sintoma.** "Lic Fisica 9" virava "Lic Fisica", "Lic Letras Inglês" virava "Lic Letras" e "Educação Física" virava "Educação". Eram 10 turmas na BSI, 10 em Engenharia de Computação, 10 em Eletrônica e 15 em Mecatrônica. Em MAT7GA S81 da BSI o "9" entrou na sala, e CE-208 virou CE-9208. Achado na TASK-80.
  - **Causa.** O perfil `COLS_ENG_COMP` de `tools/parse_turmas_pdf.py` encerrava a Prioridade em x=360. A última palavra da coluna começa até x≈366, e o horário só começa em x≈389.
  - **Correção (19/12/2026).** A fronteira passou para 378 e as quatro ofertas saíram de novo dos mesmos PDFs de agosto. Só mudaram os nomes, a sala e o campo `_hor_lixo`. Controle e Automação e Design usam outro perfil, que está certo em 360. A regra R11 de `validate_turmas.py` e `tests/prioridade-oferta.test.ts` impedem a volta.
  - **Promovida à produção em 20/12/2026.**

- **BUG-11 — Carga errada em disciplina com aula assíncrona e lacunas no validador da coleta:**
  - **Sintoma.** Disciplina fora da matriz com aula assíncrona saía com carga a menos. ELN8CB aparecia com 45h e vale 60h. Na sugestão de grade, as assíncronas nem entravam na conta.
  - **Causa.** O Portal desconta as assíncronas duas vezes em muitas disciplinas. O app só corrigia quando o resultado ficava negativo.
  - **Correção (19/12/2026, branch `bug-carga-e-validador-turmas`).** `corrigirAulas` (`src/domain/motor/aulasOferta.ts`) também corrige quando a turma tem tantos horários quanto a soma publicada. As 46 disciplinas da 978 com assíncrona em 2026/2 fecham com a matriz, e antes eram 10. `cargaPelasAulas` virou a conta única da carga fora da matriz. O `indice.json` dos quatro semestres ganhou `carga_horaria`, pela mesma regra.
  - **Medido na base do câmpus.** A regra acerta 161 de 168 disciplinas com carga conhecida, e a antiga acertava 27. Erram GEE73F nos quatro semestres, GEE74F em 2025/1 e ELT75E em 2025/2 e 2026/1. No app a carga dessas vem da matriz. `carga_horaria` fica nula em 11 a 13 disciplinas por semestre, que vêm sem aulas no cabeçalho.
  - **Validador.** Linha com classe desconhecida agora é erro de leitura, e a cobertura conta a linha de turma sem depender da classe. Página com nome de curso diferente do combo bloqueia a rodada. As divergências entre cursos aparecem no resumo da publicação. As quatro rodadas foram refeitas com 0 erros e saíram iguais ao publicado, fora o campo novo.
  - **Promovida à produção em 20/12/2026.**

- **BUG-20 — Matéria consignada em dobro contava duas vezes na trilha:**
  - **Sintoma.** Na trilha Banco de Dados da 981, ICSB56 (Ciência de Dados) e ICSB53 (Introdução à Ciência de Dados) apareciam com OK para quem só cursou a primeira. O bloco das trilhas mostrava 390 de 345h.
  - **Causa.** O próprio Portal consignou a ICSB53 a partir da ICSB56, com a mesma nota, e somou as 60h outra vez no Resumo Optativas.
  - **Correção (29/12/2026).** `semAproveitamentoDuplicado` (`src/domain/motor/aproveitamento.ts`) mantém só a cursada e desconta a carga repetida do conjunto, do bloco e do Quadro Resumo. O bloco passa a mostrar 330 de 345h. O histórico guardado não muda. Testes em `tests/aproveitamento-duplicado.test.ts`.
  - **Pendência.** Integrar ao sandbox e promover à produção.

- **BUG-19 — Falhas de tela achadas na bateria de testes de 22/12/2026:**
  - **Como foi achado.** 504 telas abertas em Chromium, Firefox e WebKit, nos nove cursos, em computador e celular, claro e escuro. Mais 74 ações com clique em cada navegador e uma passada no Chrome do dono.
  - **Modais.** Configurações, Sugestão de Grade, "Como o Oásis calcula", importar de outro semestre, grade ampliada e mini-grade do celular não fechavam com Esc nem se anunciavam a leitor de tela. Todos usam `useCamadaModal`. O aviso nativo da Sugestão de Grade virou mensagem dentro do modal.
  - **Cores.** Seis tons do amarelo eram usados sem existir no tema, e o navegador ignorava a classe. O botão "Importar grade pronta do Planejamento" ficava ilegível no escuro. A escala está completa em `src/index.css`. Os textos das telas varridas passam de 4,5:1, fora o nome "Oásis", que é logotipo.
  - **Textos.** Arquivo que não é PDF mostrava erro em inglês. "Nenhuma grade de 2026/2" era texto fixo e agora segue o semestre escolhido. Nomes de matéria e trilha saíam com "Da" e "E" em maiúscula em cinco lugares.
  - **Prévia da grade.** Limpar e remover agem na hora e oferecem "Desfazer", como na aba Minha grade.
  - **Fontes.** A política de segurança recusava as fontes pequenas que o Vite embutia no CSS. Elas agora saem como arquivo.
  - **Testes** em `tests/bateria-telas.test.ts`.
  - **No sandbox** desde 22/12/2026. **Falta** promover à produção.

- **BUG-18 — Falhas de lógica achadas na bateria de testes de 22/12/2026:**
  - **Como foi achado.** Perfis gerados para as nove matrizes, conferidos por regras independentes do motor. As 867 obrigatórias dos 19 históricos do acervo batem com o Portal.
  - **Identidade da matéria.** Um código próprio da matriz podia ser trocado pelo de uma equivalente, e turma de outra matéria entrava só por ter o mesmo nome. O código manda quando a matriz o conhece (`canonicoDaOferta`).
  - **Simulador.** O plano podia fechar com grupo de optativas incompleto, perder matéria fixada que não coube e parar antes da hora quando faltava turma. Na 968, matéria presa atrás de um grupo já fechado nunca entrava. Tudo em `simuladorFormatura.ts`.
  - **Sugestão de Grade.** Não reconhecia a matéria já escolhida ou excluída quando a turma usava código equivalente.
  - **Cargas.** O impacto da grade supunha 400h de estágio em todo curso e agora lê da matriz. ELTD12 e ELTD13 da 968 valiam 0h. Turma externa sem aulas no cabeçalho conta pelos horários.
  - **Conferido.** 1.900 simulações, 262 sugestões e 8.658 casos de integração sem violação.
  - **Testes** em `tests/bateria-logica.test.ts`.
  - **Aguardam o dono.** Equivalência em grupo dá crédito com uma só matéria do grupo na 806, 844, 968, 973 e 823. Matéria equivalente a duas da matriz credita uma. Perfil sem período não passa em requisito de período.
  - **No sandbox** desde 22/12/2026. **Falta** promover à produção.

- **BUG-17 — Matéria em curso não somava no grupo pai e passava do conjunto completo:**
  - **Sintoma.** Achado em 22/12/2026. Ao presumir uma matéria de subárea, o painel mostrava 0h no grupo pai (1140 na 978, 1174 e 1187 na 968, 1122 na 973). Presumir matéria de um conjunto já completo ainda aumentava o progresso do curso. Num perfil fictício da 981, o progresso ia de 360h para 420h.
  - **Causa.** `perfilComPresuncao` (`src/domain/motor/presuncao.ts`) somava só no conjunto direto da matéria e no agregador de trilhas. O total optativo do Quadro Resumo recebia a carga inteira, sem olhar o que o requisito ainda pedia.
  - **Correção (22/12/2026, branch `bug-17-horas-em-curso`).** As horas sobem por todos os ancestrais, uma vez por linha. O total optativo avança só o que falta no agregador, para trilha, ou no grupo de topo. A carga cursada continua inteira. A linha que o histórico não traz nasce com a carga exigida da matriz. Testes em `tests/presuncao-horas.test.ts`.
  - **No sandbox** desde 22/12/2026. **Falta** promover à produção.

- **BUG-16 — Matéria com crédito consignado lida como reprovada depois do TCC:**
  - **Sintoma.** Achado em 21/12/2026, na conferência da TASK-106. Uma matéria consignada saía como reprovada e ficava fora das aprovadas.
  - **Causa.** Uma linha de TCC pode vir sem média nem frequência, e o parser não a reconhece como linha principal. O "Reprovado" dela caía no bloco da matéria seguinte e vencia o "Crédito Consignado" que está logo acima dessa matéria.
  - **Correção (21/12/2026, branch `bug-16-consignada`).** `acharSituacaoAcima` (`src/domain/historico/parser.ts`) usa a situação mais próxima da linha principal. A observação ">>" continua valendo só quando não há outra situação. O teste sintético está em `tests/historico-sintetico.test.ts`.
  - **Medido no acervo.** Dos 19 históricos com texto, só um mudou, da 976. Uma matéria passou de reprovada a consignada e entrou nas aprovadas. O resto do perfil saiu idêntico em todos.
  - **Fica como estava.** A tentativa de TCC sem média continua fora das cursadas, porque a linha dela ainda não é lida. A conferência da TASK-106 (`conferirCobertura`) mantém o contorno que fez para este caso.
  - **No sandbox** desde 21/12/2026 (`72b34db`). **Falta** promover à produção.

- **BUG-15 — Quem voltava ao site abria em 2026.2, e não em 2027.1:**
  - **Sintoma.** Na revisão de 21/12/2026, quem tinha 2026.2 guardado de antes da virada continuava nele. Só no sandbox. A produção não tem a TASK-102 e abre certo.
  - **Causa.** O App espera a matriz com `use()` (TASK-102), e o React descarta a primeira montagem. A leitura das preferências gravava a marca da virada nessa passada, e a segunda leitura achava a virada feita.
  - **Correção (21/12/2026, branch `ajustes-semestre-cr-registro`).** `src/ui/preferenciasIniciais.ts` só lê. A marca é gravada junto com as preferências, com a tela já aberta. A TASK-102 não muda. Quem escolhe 2026.2 depois disso continua nele. Testes em `tests/preferencias-iniciais.test.ts`, e um deles reprova gravação no estado inicial do App.
  - **Conferido no navegador.** Cinco aberturas com 2026.2 guardado foram para 2027.1. A primeira visita também abre em 2027.1.

- **BUG-14 — Login do Google e cartões quebrados no celular:**
  - **Sintoma.** No teste do beta em 20/12/2026, o dono recebeu o erro 400 do Google ao entrar pelo Chrome do iPhone. Os botões da turma cobriam o texto em Matérias abertas, e a etiqueta "Ativo" saía do cartão em Configurações.
  - **Causa.** O Google não aceita o login em janela no iPhone e exige redirecionamento (https://developers.google.com/identity/siwg/supported-browsers). O erro não foi reproduzido fora do iPhone. Nos cartões, o texto encolhia até zero e os botões nunca iam para a linha de baixo.
  - **Correção (20/12/2026, branch `bug-14-login-e-layout-no-celular`).** O login abre a página do Google na mesma aba e volta para a avaliação (`src/domain/feedback/retornoLogin.ts`), em todos os aparelhos. A escolha de conta pede só contas institucionais. O site não carrega mais nenhum script do Google. O receptor não muda. Os cartões quebram a linha nos dois layouts.
  - **Conferido (20/12/2026).** Endereços de volta cadastrados, e o login funcionou no iPhone do dono. Promovida à produção no mesmo dia. A avaliação segue aberta só no sandbox.

- **BUG-13 — Comentário com fórmula era calculado na planilha de reportes:**
  - **Sintoma.** No teste do beta em 20/12/2026, o dono enviou `=100000*100000` e a planilha mostrou `10000000000`. Qualquer pessoa poderia mandar uma fórmula para a planilha.
  - **Causa.** O formato texto da célula não impede que o `setValues` do Apps Script calcule a fórmula.
  - **Correção (20/12/2026, branch `bug-13-formula-na-planilha`).** `celulaDeTexto` (`tools/apps-script/nucleo.js`) põe um apóstrofo antes de todo texto gravado, e a planilha não o mostra. Vale para todos os campos, porque o envio pode ser forjado fora do site. Testes em `tests/apps-script-formula.test.ts`, com a planilha simulada.
  - **Conferido na planilha real (20/12/2026).** O dono colou os dois arquivos, publicou a nova versão e repetiu o envio. O comentário chegou como texto.
  - **Promovida à produção em 20/12/2026.**

- **BUG-01 — PDF de histórico sem texto era recusado sem explicação:**
  - **Sintoma.** O app dizia que não reconheceu o histórico e que o nome do aluno não foi encontrado.
  - **Causa.** O Microsoft Print to PDF grava a página como desenho, sem camada de texto. O `pdf.js` e o `pdfminer.six` devolvem zero caracteres no espécime da 978. Ler esse arquivo exigiria OCR, que não cabe no site estático.
  - **Correção (19/12/2026, branch `bug-12-leitura-pdf-espacado`).** `motivoDaRecusa` (`src/domain/historico/recusa.ts`) reconhece o PDF sem texto, explica o motivo e orienta a usar Salvar como PDF. A varredura do acervo passou a esperar essa recusa.
  - **Não confirmado.** Três relatos antigos, de PDFs gerados no Opera, no Edge e no Chrome do Windows, não têm arquivo guardado. Podem ter sido este caso ou o BUG-02.
  - **Promovida à produção em 20/12/2026.**
  - **Atualização (22/12/2026).** A TASK-107 passou a ler esse arquivo. No envio de curso o histórico sem texto continua recusado (TASK-108).

- **BUG-02 — Histórico com as letras espaçadas não era lido:**
  - **Sintoma.** Um histórico da 962 salvo pelo Chrome no Windows era recusado, porque nenhuma disciplina cursada era encontrada.
  - **Causa.** O PDF posiciona cada letra em pixel inteiro. A sobra passa de 10,2% do corpo da fonte, e o `pdf.js` fabrica um espaço ali. `ICSD20` virava `IC SD20`.
  - **Correção (19/12/2026, branch `bug-12-leitura-pdf-espacado`).** O limite do worker do `pdf.js` passou para 20%. `scripts/worker-pdf.ts` troca o valor, e o build e os testes usam a mesma função. Se uma atualização do `pdf.js` mudar esse trecho, o build falha. O `pdf.js` não tem opção para isso. `scripts/perfil-cli.ts`, de uso local, ainda usa o worker original.
  - **Junto dela.** O conjunto optativo sem nome na linha, como o 1135 da 973, tinha as horas lidas uma coluna para o lado.
  - **Medido no acervo.** Dos 20 históricos, 18 saíram idênticos, no texto e no perfil. O da 962 passou a trazer as 10 cursadas, com 330h aprovadas, igual ao Quadro Resumo. No da 973 só mudou o conjunto 1135.
  - **Testes.** `tests/pdf-historico.test.ts` monta PDFs sintéticos e roda no CI. Com o acervo, as quatro falhas antigas acabaram. A da 973 era do teste, que cobrava em optativas as horas de um conjunto extensionista de 0h.
  - **Conferido no navegador.** Importação dos dois espécimes no build (1366px claro e 390px escuro) e no servidor de dev.
  - **Promovida à produção em 20/12/2026.**

### Em Andamento
*(nenhuma no momento)*

### Pendente

- **BUG-05 — Situação e Simulador exibem números diferentes para o mesmo bloco de trilhas (BSI 806):**
  - **Medido (2026-08-16)** com histórico real da 806, na `main` e no sandbox — não é regressão, já está em produção.
  - **O aluno vê três números para a mesma pergunta.** Na tela **Situação**, somando trilha a trilha: **315h** (cada trilha capada no próprio piso de 90h por `prog()`, em `motor/situacao.ts`). No `blocoOptativo` do mesmo painel e no **Simulador**: **450h**, o agregado bruto do conjunto 934. O Portal, por sua vez, valida **345h** das 450h cursadas (`conj 934 exig=345 cursAprov=450 valid=345`).
  - **Origem:** o aluno superinvestiu numa trilha — `937 "Desenvolvimento Baseado Em Plataformas"` tem 210h cursadas para um piso de 90h, e `935` tem 105h para 90h. O excedente é real, mas só 345h integralizam.
  - **Não compromete a formatura:** o requisito é atendido corretamente (`faltante: 0`), e o Portal confirma `valid=345 = exig=345`. Ninguém formaria a menos por isso. É defeito de **exibição**, não de integralização — por isso Pendente e não urgente.
  - **Por que corrigir mesmo assim:** é exatamente o que o próprio código combate. O comentário de `progressoGlobalDoCurso` diz que "duas contas para uma pergunta só é sempre uma delas errada, e o aluno não tem como saber qual" — e aqui são três.
  - **Decisão a tomar antes de mexer:** qual número é o certo a exibir. Candidato natural é o **validado pelo Portal (345h)** para "quanto conta", mantendo as 450h visíveis como "quanto você cursou", explicitamente rotulado — em vez de escolher um e esconder o outro.

## 3. Tarefas em Backlog / Visão Futura (`[ ]`)

- **Três tiers de usuário (brainstorm de 13/12/2026).** Como abrir o Oásis a cursos sem matriz mapeada e levar cada aluno até a visão completa. Registrado para consulta. O Tier 3 virou a TASK-96 em 18/12/2026. Especificação em [`docs/superpowers/specs/2026-12-13-tiers-de-usuario-design.md`](docs/superpowers/specs/2026-12-13-tiers-de-usuario-design.md).

- **TASK-52 — Eletivas e matérias de inclusão** foi promovida a **Pendente** em 2026-10-13 (seção 1, Features), com escopo ampliado: ver lá.

- **TASK-93 — Vídeos de tutorial do Oásis para YouTube e Reels:**
  - **Registrado em 12/12/2026.** Status Pendente.
  - **O que é.** Produzir vídeos que ensinem o aluno a usar o Oásis, em dois formatos. No YouTube, tutoriais em formato horizontal (16:9) com o passo a passo completo. No Instagram, Reels verticais (9:16) curtos, um assunto por vídeo.
  - **Temas sugeridos.** Check-in com o histórico ou no Modo Livre, leitura da tela Situação, montagem da grade no Planejamento e Simulador de Formatura. As avaliações de professores saíram da interface na TASK-88 e ficam fora dos vídeos.
  - **Dados pessoais.** As gravações não podem mostrar o histórico, o nome ou o RA de um aluno real. Usar o Modo Livre ou um perfil fictício. Os arquivos de vídeo ficam fora do repositório.
  - **Quando gravar.** De preferência depois da TASK-70, para que as telas dos vídeos sejam as mesmas da produção.

- **Limites de infraestrutura para acompanhar na expansão (registrado em 21/12/2026):**
  - **GitHub Pages.** O site publicado pode ter até 1 GB, a banda tem limite flexível de 100 GB por mês e o repositório deve ficar abaixo de 1 GB. Os dados de ofertas somam 103 MB com 4 semestres de 13 câmpus, e cada semestre novo soma uns 25 MB. Há espaço para muitos anos. O que cresce sem aviso é o histórico do Git, porque cada coleta regrava os JSON. A médio prazo, tirar semestres antigos do site ou guardá-los fora da árvore principal.
  - **Apps Script, planilha e Drive.** O e-mail é um resumo diário e fica longe da cota de 100 e-mails por dia da conta gratuita. Numa campanha grande, o que aperta é o pico de envios, porque o Apps Script aceita cerca de 30 execuções ao mesmo tempo e o receptor grava sob trava. Os anexos dos reportes ocupam os 15 GB da conta, divididos com o Gmail.
  - **GoatCounter.** O plano gratuito tem limite mensal de visitas. Conferir o teto antes da campanha de expansão.

---

## 4. Auditoria de Ambientes (2026-08-14)

Estado medido dos dois ambientes na data. Esta seção é um retrato, não um backlog:
quando o merge do sandbox acontecer, ela é substituída pelo retrato seguinte.

### 4.1 Ambientes

| | Repositório | Endereço | `HEAD` | Data | Deploy |
|---|---|---|---|---|---|
| Produção | `bdsromulo/Oasis-UTFPR` | `oasisutfpr.com.br` | `ac7f3de` | 10/08 | success |
| Sandbox | `bdsromulo/oasisutfpr-sandbox` | `bdsromulo.github.io/oasisutfpr-sandbox/` | `b2d9023` | 07/08 | success |

Cada repositório carrega os dois workflows de deploy e cada um se desliga no
outro pela guarda `if: github.repository == …`. Nenhum PR aberto nos dois lados.

**O `gh api .../compare` entre os dois repositórios mente.** O sandbox não é fork
do repositório de produção, então a sintaxe `owner:repo:ref` não resolve e a API
devolve `identical` por ter comparado a produção consigo mesma. A comparação
verdadeira exige adicionar o sandbox como remote e usar `git rev-list`.

### 4.2 Divergência

Sandbox está **11 commits à frente** (TASK-45 a TASK-50); produção está **5
commits à frente**, todos de ingestão de avaliações — os dois `fix(reviews)` de
Mecatrônica e três execuções semanais.

**O merge é limpo e não perde avaliações.** `git merge-tree` não acusa conflito.
O ponto de risco era `data/reviews.json`, que a produção regenera e o
`CLAUDE.md` proíbe editar à mão: contra a base comum (`0b707e4`), o sandbox
**não tocou** nem `data/reviews.json` nem `scripts/ingerir-reviews.ts`. As **29**
avaliações publicadas sobrevivem ao merge; as **10** do sandbox, de 06/08, não
voltam por cima.

### 4.3 Saúde da `main`

- **Build:** 407,6 KiB gzip, dentro do teto móvel de 420 KiB.
- **Suíte:** 436 aprovados, **16 reprovados**, 17 pulados. As 16 falhas são o
  **BUG-03** e não indicam defeito de produto.
- **Ingestão semanal:** segundas 09:00 UTC, última execução em 10/08 com
  sucesso, 29 avaliações publicadas.

### 4.4 Acervo de referência

O acervo canônico é o Google Drive local, em `J:\Meu Drive\Oásis UTFPR`, com
**45 PDFs** e cobertura dos oito cursos/matrizes. A pasta `materiais-referencia/`
do repositório é uma **cópia parcial com nomenclatura diferente** (`Eng-Comp-844`
contra `Material Referência Eng. Comp Antiga 844`): tem 24 PDFs e não cobre
Controle 978 nem Mecatrônica 823/973. Os caminhos citados no BUG-01 e no BUG-02
seguem a nomenclatura do Drive, não a da pasta local — daí os espécimes não serem
encontráveis por quem procura só no repositório. Nada disso entra no Git; os dois
locais são gitignorados.

---

## 5. Avaliação de Ferramenta: `markitdown` (2026-08-14)

Avaliação pedida pelo dono: `microsoft/markitdown` como alternativa ao parsing
atual, medida sobre os 45 PDFs do acervo do Drive. Versão testada: **0.1.7**.

**Veredito: não substitui nenhum dos dois pipelines, mas resolve o BUG-02 e vira
ferramenta de apoio.**

### 5.1 O que impede a substituição

- **Histórico escolar é client-side por regra inviolável.** O `markitdown` é
  Python. Adotá-lo para históricos exigiria servidor, violando de uma vez a
  regra 2 (PDF de aluno nunca sai do navegador) e a regra 3 (sem backend). Não é
  questão de qualidade: é incompatibilidade arquitetural.
- **Ele descarta a coordenada, que é exatamente o que os parsers usam.** O
  `parse_turmas_pdf.py` abre com `pdfplumber`, chama `extract_words()` e lê
  `w["x0"]` para descobrir a faixa horizontal de cada coluna. O `markitdown`
  entrega texto corrido e tabelas Markdown sintetizadas — **zero coordenadas**.
  Trocar seria remover o sentido em que o pipeline enxerga, e reintroduzir por
  heurística de texto as anomalias que as regras R1–R9 e M1–M7 já domam por
  posição.
- **A síntese de tabela atrapalha em vez de ajudar.** Nos históricos, o
  `markitdown` produz tabelas Markdown desalinhadas com o conteúdo — cabeçalhos
  quebrados em colunas vazias e as linhas de disciplina caindo **fora** da tabela,
  como texto solto intercalado. O dado continua lá, mas menos estruturado do que
  no texto plano.
- **A fusão de colunas não é culpa dele e não some.** `MAT7GAGeometria` (código
  colado ao nome) aparece igual no `pdfplumber`: está gravado assim no PDF. Quem
  separa hoje é a lógica posicional; sem ela o problema fica pior, não melhor.

### 5.2 Desempenho medido

| Alvo | Pipeline atual | `markitdown` | Razão |
|---|---|---|---|
| Histórico (6 págs, 981) | 0,08s (`pdf.js`) | 2,49s | **~31x** |
| Histórico (média dos saudáveis) | 0,06–0,15s | 0,9–3,6s | **~20–30x** |
| Turmas Abertas BSI (19 págs) | 5,91s (`pdfplumber`) | 6,97s | 1,18x |
| Turmas Abertas Mecatrônica (5 MB) | — | 191,19s | — |
| PDF sem camada de texto | 0,43s | 64,05s | **~149x** |

Na leitura de histórico a diferença é de ordem de grandeza e seria sentida pelo
aluno. No pipeline Python a diferença é pequena — os dois lados são
`pdfminer` por baixo —, o que confirma que ali o custo da troca não é tempo, é a
perda da coordenada. Três PDFs consumiram entre 29s e 191s, e **dois deles
devolveram 0 caracteres** depois de todo esse trabalho.

### 5.3 Precisão medida — pipeline atual sobre o acervo do Drive

| Caso | Tempo | Cursadas | Avisos |
|---|---|---|---|
| 981 Rômulo | 0,08s | 44 | nenhum |
| 962 Deborah | 0,06s | 36 | nenhum |
| 973 Beatriz | 0,06s | 22 | nenhum |
| 823 Rafael | 0,09s | 56 | nenhum |
| 978 Maria H | 0,15s | 48 | nenhum |
| 806 Vitor | 0,15s | 73 | nenhum |
| **962 espécime do BUG-02** | 0,16s | **0** | 2 avisos |
| **978 espécime do BUG-01** | 0,43s | **0** | 3 avisos |

Seis dos oito históricos fecham com **zero avisos**, cobrindo as seis matrizes
com histórico disponível. O parser atual não tem problema de precisão geral: tem
duas patologias de fonte nomeadas, que são exatamente os dois bugs abertos.

### 5.4 O ganho real, e onde ele entra

O `markitdown` **lê o espécime do BUG-02 corretamente** — ver o registro no
próprio BUG-02. Mas o mérito é do `pdfminer.six`, não da camada Markdown, e a
conclusão que interessa é sobre o `pdf.js`: o arquivo é são, o estilhaço é
fabricado pelo leitor. Isso promove a "correção robusta" do BUG-02 de hipótese a
caminho comprovado.

Usos legítimos, todos **fora** do caminho do aluno:

- **Oráculo de validação** para a reescrita do `extrair-linhas.ts`: gerar offline
  o texto de referência e comparar com o que o `pdf.js` reconstruído produz.
- **Triagem de acervo novo:** detectar em lote qual PDF não tem camada de texto,
  ainda que caro (64s no espécime do BUG-01).

Não adotar para: leitura de histórico no site, `parse_matriz.py`,
`parse_turmas_pdf.py` e `validate_turmas.py`. E a flexibilidade com formatos
novos de Turmas Abertas **não** aumenta com ele: o que absorve variação de
formato hoje é o perfil posicional por curso, e é justamente o que ele não tem
como expressar.

---

## 6. Auditoria de Integralização por Curso (2026-08-16)

Auditoria pedida pelo dono, com foco declarado nos cursos **fora de BSI e Eng.
Comp.**: lendo históricos reais, tudo que a formatura exige está sendo cobrado?
Sete históricos do acervo, cruzados contra o Quadro Resumo oficial do Portal e
contra as cargas da matriz. Rodada na `main` e no sandbox, com resultados
idênticos.

### 6.1 Resultado: os cursos auditados estão corretos

**Conservação da exigência** — a soma do que o simulador cobra reconstrói as
cargas declaradas, curso a curso:

| Curso | Categorias cobradas | Soma | PPC |
|---|---|---|---|
| Eletrônica 968 | 1710 + 210 + 1875 + 300 (+465 ext) | 4095 | 4560 |
| Controle 978 | 3525 + 675 | 4200 | 4200 |
| Mecatrônica 973 | 3435 + 60 + 240 (+420 ext) | 3735 | 4155 |
| Mecatrônica 823 | 4066 + 90 + 240 | 4396 | 4396 |
| BSI 806 | 2095 + 360 + 60 + 345 + 180 | 3040 | 3040 |

Nenhuma categoria declarada na matriz fica sem ser cobrada. Estágio e TCC
pendentes entram na projeção em todos os casos. As projeções fecham: 968 em
2029.1, 978 em 2028.1, 973 em 2030.2, 823 em 2027.2, 806 em 2027.1.

**Fidelidade ao Quadro Resumo** — seis dos sete históricos reproduzem a **coluna
E** exatamente: 968 795h, 978 240h, 823 90h, 806 795h, 981 495h, 962 120h.

Único achado real: **BUG-05** (divergência de exibição na 806).

### 6.2 Rede de proteção criada

`tests/conservacao-formatura.test.ts`, em dois blocos:

- **Conservação (48 testes, roda na CI, sem nenhum PDF).** A exigência sai da
  matriz, não do aluno — então perfil sintético zerado basta. É o bloco que pega
  **matriz nova com categoria órfã**, que era o modo de falha temido.
- **Fidelidade (12 testes, opt-in via `OASIS_ACERVO`).** Confere o cumprido
  contra a coluna E e exige que estágio/TCC pendentes entrem na projeção.

### 6.3 Armadilhas de medição, registradas para não se repetirem

Quatro falsos positivos apareceram antes do resultado final. Ficam aqui porque
qualquer auditoria futura cairá nos mesmos:

1. **Coluna C x coluna E.** Comparar o cumprido contra `optativas.aprovada`
   (coluna C, só o validado) produz "sobre-crédito" em **todos** os cursos. O
   Oásis usa `aprovadaTotal` (coluna E) de propósito. Foi a universalidade do
   sintoma — inclusive nos cursos-controle já auditados — que denunciou o erro.
2. **Ofertas de Mecatrônica são carregadas sob demanda.** Sem aguardar
   `carregarOfertasHistoricasMecatronica()`, a simulação roda com oferta vazia,
   acusa "sem oferta recente" para 42 disciplinas e a 973 não fecha. A App faz
   isso num `useEffect`; o teste precisa imitar.
3. **`OfertaSemestre.disciplinas` é array, não `Record`.** `Object.keys` devolve
   índices e faz parecer que a matriz inteira está ausente da oferta.
4. **`ch_total_ppc` não é função uniforme das cargas.** Na 978 o PPC já é
   exatamente obrigatórias + optativas; na 981 a soma das categorias dá 3280h
   contra PPC de 3220h, e as 60h são extensão contada duas vezes. Invariante
   única sobre o PPC reprova matriz correta.

### 6.4 As 30h de extensão da 968 entre `main` e sandbox — resolvido

**Diagnóstico concluído em 2026-08-16.** A extensão restante informada ao aluno
da 968 é **315h na `main`** e **345h no sandbox**. Os requisitos batem nos dois
(`extensao 0/465`); diverge só o aviso.

**Aritmética.** `horasExtensaoGenerica` é o que sobra da exigência depois de
descontar o CHEXT das disciplinas que a projeção agenda. As duas versões
escolhem disciplinas diferentes do **mesmo conjunto 1215** (humanidades, todas
de período 2, sem pré-requisito, portanto intercambiáveis):

| | Escolha | CHEXT somado | 465 − CHEXT |
|---|---|---|---|
| `main` | `CAART02` (60h) + `CAART05` (90h) | 150h | **315h** |
| sandbox | `CAART03` (60h) + `CAART02` (60h) | 120h | **345h** |

**Causa isolada por bisect:** commit `81eb1b3` ("barra disciplina adiantada mais
de dois períodos"), a janela de período da TASK-48. No pai dele (`1ad2bac`) o
número ainda é 315h; a partir dele, 345h.

**A janela está certa — o efeito colateral é que não está.** Na `main`, o
primeiro semestre projetado traz `ELE91` (TCC 1) e `ELO91`, ambos de **período
9**, para um aluno que não chegou lá: é exatamente o defeito que motivou a
TASK-48. O sandbox corretamente os adia para 2027-1. O rearranjo, porém,
reordenou o guloso e ele passou a fechar o conjunto 1215 com duas disciplinas de
60h em vez de uma de 60h e uma de 90h.

**Consequência para o aluno:** 30h a mais de extensão que ele precisa caçar em
projeto fora da matriz, em vez de receber embutidas numa disciplina que cursaria
de todo jeito. Nenhuma das duas projeções é inválida; a da `main` é
**estritamente melhor** neste eixo.

**Não bloqueia a publicação do sandbox:** adiar o TCC de período 9 vale muito
mais que 30h de extensão. Fica registrado como **TASK-56**.
