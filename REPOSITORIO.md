# REPOSITORIO.md — Guia e Contrato para Agentes (LLMs) e Mantenedores do Oásis UTFPR

Este documento é o **contrato de trabalho e manual canônico de arquitetura** para qualquer assistente de IA ou desenvolvedor que atue neste repositório. Leia-o **inteiro** antes de qualquer alteração. Se a alteração toca interface (tela, componente, estilo ou texto visível), leia também **`docs/GUIA-INTERFACE.md`**, que é parte deste contrato. Ele descreve o protocolo inviolável de autoria, a arquitetura em 3 camadas, o pipeline de dados, a metodologia de validação e a estrutura documental do projeto.

---

## 0. Protocolo de Autoria — INVIOLÁVEL

**Nenhuma LLM ou IA pode se autocreditar em nada versionado neste repositório.** Isto vale para qualquer assistente (Claude Code, Gemini, Antigravity, GPT, Llama ou outro), em qualquer contexto e ferramenta.

**Proibido, sem exceção:**
- Trailers `Co-Authored-By:` citando uma IA em mensagens de commit.
- Trailers `Co-Authored-By:` de qualquer pessoa que não seja o mantenedor do commit.
- "Generated with", "Assisted by", créditos de IA, emojis de robô (🤖), ou assinaturas em mensagens de commit, corpos de PR, comentários de código ou arquivos versionados.
- Adicionar a IA como contribuidora no Git ou GitHub.

**Obrigatório:**
- Todo commit tem como autor **exclusivamente o dono do projeto** (`Rômulo Silva <romulo.supersons@gmail.com>`). Confirme sempre com `git log --format="%an <%ae>" -1` após commitar.
- A configuração `.claude/settings.json` traz `includeCoAuthoredBy: false`. Mantenha intacta.
- Mensagens de commit descrevem **o quê e por quê**, em português, de forma clara e limpa.

---

## 1. O que é o projeto e Metodologia de Desenvolvimento

O **Oásis UTFPR** é uma plataforma web moderna, local-first e independente para estudantes da UTFPR Câmpus Curitiba. Hoje atende ao **Bacharelado em Sistemas de Informação (matrizes 981 e 806)**, à **Engenharia de Computação (844 e 962)**, à **Engenharia Eletrônica (968)**, à **Engenharia de Controle e Automação (978)** e à **Engenharia Mecatrônica (823 e 973)**. As categorias curriculares, trilhas, estágios e extensão são parametrizados pela matriz ativa; não presuma que uma regra de um curso se aplica a outro — na 968 quase todo o currículo são grupos de escolha, a 978 exige separadamente 135h em cada uma de cinco trilhas de formação, e a 823 traz 264 equivalências para a nomenclatura atual de disciplinas.

### Metodologia e Escalação de Trabalho
Atualmente, o projeto adota uma metodologia de **Desenvolvimento Ágil Individual com Vibe Coding / IA Assistida (Antigravity & Claude Code)**. Para garantir escalabilidade e transição suave para **trabalho grupal de mantenedores no futuro**, a documentação é dividida em **três documentos canônicos especializados**:

1. **`REPOSITORIO.md` (Este arquivo):** O manual arquitetural, regras invioláveis, pipeline de extração de dados e como navegar e testar o repositório.
2. **`Estrategia.md`:** O planejamento estratégico de produto, Engenharia de Requisitos, Governança de Informação (GI, PETI, PEN), Dimensões e Atributos de Qualidade da Informação (`d1: Atualidade`) e diretrizes de Interação Humano-Computador (IHC/Heurísticas).
3. **`Tasks.md`:** O backlog operacional vivo e rastreador de tarefas divididas em *Concluídas*, *Pendentes (Prio Alta/Média)* e *Backlog / Futuro*.

### Princípios de Produto
- **Local-first & Privacidade Absoluta:** O processamento de históricos escolares é executado 100% no navegador (`pdfjs-dist`). Nenhum dado pessoal é transmitido a servidores externos.
- **100% Estático:** O site é hospedado no GitHub Pages (`base: "/Oasis-UTFPR/"`).
- **Erro Alto > Erro Silencioso:** Validações de importação de dados (`validate_matriz.py`, `validate_turmas.py`) bloqueiam a ingestão se houver qualquer linha não justificada (`0 ERROS`).
- **Fidelidade à Fonte vs. Vivência Prática:** Os arquivos `data/` refletem os documentos oficiais da universidade. Correções da vivência (ex.: pré-requisito de TC1 que na prática não trava) entram em camada de anotação/regras específica do domínio, nunca adulterando o dado cru oficial.

---

## 2. Como Navegar no Repositório (Estrutura de Pastas)

```text
oasis-utfpr/
├── REPOSITORIO.md            # Contrato de trabalho e manual arquitetural (este arquivo)
├── Estrategia.md             # Planejamento estratégico, GI (PEN/PETI/Processos) e IHC
├── Tasks.md                  # Backlog vivo de tarefas e features
├── CLAUDE.md                 # Resumo rápido de diretrizes para IAs
├── index.html                # Ponto de entrada web (carrega fontes Outfit/Plus Jakarta Sans)
├── docs/superpowers/         # Planos e specs de features maiores (ex.: troca do formulário de reviews)
├── data/                     # JSONs canônicos servidos à aplicação estática
│   ├── matriz-981.json       # Matriz curricular de BSI 981
│   ├── matriz-806.json       # Matriz curricular de BSI 806 (matriz antiga)
│   ├── reviews.json          # Acervo de avaliações da comunidade (Estrategia.md §6), regenerado por Action
│   ├── guias/                # Guias de complementares, extensão, estágio e Enade, escritos à mão (§4)
│   ├── turmas/               # Ofertas semestrais de BSI
│       ├── 2026-1.json       # Oferta primária gerada via PDF do Portal do Aluno
│       └── 2025-2.json       # Oferta secundária (Grade na Hora)
│   ├── eng-comp/             # Matrizes 844 e 962 e ofertas de Engenharia de Computação
│   ├── eng-eletronica/       # Matriz 968, oferta e o complemento de conjuntos
│   ├── eng-controle/         # Matriz 978 e ofertas próprias de Controle e Automação
│   └── eng-mecatronica/      # Matrizes 823 e 973 e ofertas próprias de Mecatrônica
├── tools/                    # Pipeline de extração e validação de dados em Python 3
│   ├── parse_matriz.py       # Extrai Lista de Matérias PDF -> matriz-<n>.json
│   ├── aplicar_anotacoes.py  # Soma a curadoria (anotacoes-981.json) ao parse do PDF, com "origem": "curadoria"
│   ├── validate_matriz.py    # Valida invariantes M1 a M7 da matriz 981
│   ├── validate_matriz_806.py / _823.py / _968.py / _973.py / _978.py # Invariantes por matriz
│   ├── validate_matriz_equivalencias.py # Invariantes E1 a E3 das equivalências (qualquer matriz)
│   ├── parse_turmas_pdf.py   # Extrai PDF de Turmas Abertas -> turmas/<sem>.json
│   ├── validate_turmas.py    # Valida invariantes R1 a R7 das turmas
│   ├── validate_turmas_estrutura.py # Invariantes independentes da fonte
│   ├── validate_optativa.py  # Cruza a coluna Optativa das ofertas com as matrizes (O1 a O8)
│   ├── parse_gnh.py          # Leitor secundário de JSON do Grade na Hora
│   ├── parse_gnh_html.py     # Leitor terciário: página salva do GNH (ofertas passadas)
│   ├── gerar_formas_letras.py # Medidas das letras do Windows -> data/formas-letras.json
│   └── publicar_reviews.py   # Roda o fluxo inteiro de reviews (CSV -> validação -> testes -> push)
├── scripts/                  # Automação em TypeScript, fora do pipeline Python de dados
│   ├── ingerir-reviews.ts    # Ingestão diária do CSV de reviews -> data/reviews.json
│   ├── gerar-indice-global.ts # Docentes e nomes de todos os cursos -> data/indice-global.json
│   ├── gerar-codigos-conhecidos.mjs # Códigos de disciplina de data/ -> data/codigos-conhecidos.json
│   ├── semear-reviews.ts     # Gera reviews sintéticas para desenvolvimento local
│   └── verificar-bundle.mjs  # Reprova o build se o bundle inicial passar do teto gzip
├── src/                      # Código fonte da aplicação web (Vite + React 19 + TypeScript)
│   ├── index.css             # Tokens Tailwind v4 e estilos base (--color-utfpr-*)
│   ├── main.tsx              # Montagem do React no DOM
│   ├── domain/               # Lógica de negócio pura (sem dependências de UI/React)
│   │   ├── tipos.ts          # Contratos canônicos de dados (Matriz, Oferta, Perfil)
│   │   ├── historico/        # Leitura de posições PDF e parser de histórico
│   │   ├── motor/            # Regras de situação curricular, elegibilidade e choques de grade
│   │   ├── reviews/          # Domínio das avaliações da comunidade (tipos, acervo, roster, forms.ts)
│   │   └── savefile.ts       # Exportação/importação portátil do perfil e planejamento local
│   └── ui/                   # Camada visual React + Tailwind
│       ├── App.tsx           # Orquestrador de estado e cabeçalho da plataforma
│       ├── componentes.tsx   # Componentes base (Card, Botao, Badge, Barra)
│       ├── icons.tsx         # Ícones SVG minimalistas (sem emojis) e LogoUTFPR
│       └── telas/            # Telas especializadas (Situacao, PossoCursar, Grade, savefile)
└── tests/                    # Suíte de testes automatizados (Vitest)
    ├── fixtures/             # PDFs e arquivos sintéticos de teste (aluno fictício)
    ├── historico-sintetico.test.ts # Testes que rodam sempre em CI/CD
    └── historico-real.test.ts      # Testes locais com históricos de mantenedores (skip em CI)
```

---

## 3. Arquitetura em Três Camadas Estratificadas

Respeite os limites arquiteturais: a lógica de domínio (`src/domain/`) não importa React nem classes CSS; a interface visual (`src/ui/`) apenas consome dados do domínio e aciona eventos.

1. **Camada 1 — Dados e Pipeline (`data/` + `tools/`):**
   - Extração posicional por colunas (`COLS`) no `parse_turmas_pdf.py` a partir do PDF oficial.
   - Auditoria rigorosa: `validate_turmas.py` cruza a oferta com PDF; `validate_turmas_estrutura.py` protege qualquer fonte de oferta. O validador de matriz atual ainda é específico da 981; `validate_matriz_equivalencias.py` vale para qualquer matriz e cruza as equivalências com o texto cru do PDF.
   - **Camada de anotação (`data/anotacoes-981.json`).** A Consulta oficial da 981 não imprime como linha as 11 eletivas do conjunto 1199 (declara só a CH total do conjunto no rodapé) nem ED70U/FCH7XC, e omite 7 equivalências que aparecem nos históricos. Isso vivia editado à mão dentro do JSON, e um `parse_matriz.py` apagava tudo em silêncio. Agora a curadoria fica em arquivo próprio e `aplicar_anotacoes.py` a soma ao parse — a matriz servida à aplicação continua sendo `data/matriz-981.json`, mas voltou a ser reprodutível a partir do PDF. A anotação **só acrescenta**: se a fonte passar a trazer o que ela adiciona, a aplicação falha em vez de duplicar. A matriz 962 tem a sua anotação em `data/anotacoes-962.json`, e a 844 sai inteira do PDF. Uma equivalência marcada com `automatica` é creditada pela coordenação sem pedido do aluno, e `motor/equivalenciaAutomatica.ts` conta as horas na matéria da matriz mesmo com o histórico ainda listando a cursada como eletiva.

2. **Camada 2 — Domínio (`src/domain/`):**
   - `historico/parser.ts`: Transforma texto extraído em `PerfilAluno` (identificando matérias aprovadas por equivalência, aproveitamento ou notas).
   - `motor/situacao.ts`: Converte perfil nas métricas de cumprimento de 1º estrato, 2º estrato, ciclo de humanidades, trilhas em computação e horas de extensão.
   - `motor/elegiveis.ts`: Cruza matérias aprovadas com pré-requisitos da matriz e turmas ativas no semestre.
   - `motor/grade.ts`: Detecta choques de horário (`turno + aula`) e divergências de sede (`Centro`, `Ecoville`, `Neoville`) em um mesmo turno.
   - `motor/simuladorFormatura.ts`: Projeta a trajetória até a integralização cursando o
     mínimo de cada categoria. Cada semestre futuro espelha a oferta real conhecida de
     mesma paridade (2027.1 usa 2026.1; 2027.2 usa 2026.2) e o motor reserva turma sem
     choque, para a grade projetada nunca conflitar consigo mesma. Aceita `gradeFixada`,
     a grade montada no Planejamento de Matrícula, como semestre de partida.
   - `motor/grade-magica.ts`: Sistema de Recomendação de Grade (Grade Mágica) maximizando carga horária e avanço em matérias obrigatórias, aplicando pesos diferenciados para turmas S73 (Prioridade 1, +100pts) e S71 (Prioridade 2, +30pts) de BSI, e validando restrições de turnos.
     Todo teto de categoria é resolvido pela hierarquia de conjuntos e pelo que a
     matriz declara — nunca por número solto nem por piso fixo. Comparar
     `conjunto === 1174` fazia o teto de humanidades nunca disparar em Eng.
     Eletrônica, e um piso fixo de 120h de eletivas era sugerido a cursos que
     declaram `cargas.eletiva: 0`. A sugestão também consolida pelo código
     canônico (`criarMapaIdentidade`): a mesma exigência abre turma sob códigos
     diferentes, e sem isso a grade saía com a matéria repetida.

3. **Camada 3 — Interface Visual (`src/ui/`):**
   - **Design Aesthetics:** Visual limpo, sem emojis, tipografia de alta fidelidade com `Outfit` (cabeçalhos) e `Plus Jakarta Sans` (corpo), paleta neutra `zinc` contrastando com amarelo dourado `utfpr` (`--color-utfpr-500`).
   - Ícones estritamente vetoriais em `src/ui/icons.tsx`.

---

## 4. Rodando, Testando e Validando

```bash
# Instalar dependências Node
npm install

# Instalar dependências Python do pipeline de dados e dos testes de tools/
python -m pip install -r requirements.txt

# Testes Python das ferramentas
python -m pytest tools/tests -q

# Rodar servidor de desenvolvimento local
npm run dev

# Rodar suíte completa de testes automatizados (Obrigatório antes de qualquer push)
# O setup carrega só as matrizes. Teste que lê ofertas de curso começa com
# import "./comOfertas"; e tests/testes-com-ofertas.test.ts cobra isso (TASK-104).
npm test -- --run

# Gerar build de produção para checagem de tipos e bundle
npm run build

# Validação do pipeline de dados (quando atualizar PDFs de turmas ou matriz)
python tools/validate_turmas.py "Turmas Abertas - Portal do Aluno UTFPR.pdf" data/turmas/2026-1.json
python tools/validate_turmas_estrutura.py data/eng-comp/turmas/2025-2.json
python tools/validate_optativa.py   # sem PDF: todas as ofertas × todas as matrizes de data/

# Depois de mudar uma oferta ou uma matriz de curso com matriz: regenerar o índice
# global das avaliações (docentes e nomes de todos os cursos, TASK-103). O teste
# tests/indice-global.test.ts reprova o deploy enquanto ele estiver desatualizado.
npm run indice-global
python tools/validate_matriz.py
python tools/validate_matriz_equivalencias.py data/eng-comp/matriz-844.json "matrizengcomp.pdf"

# Reimportar a matriz 981: o parse do PDF passa pela camada de anotação antes de
# virar o arquivo servido à aplicação (a 844 não tem anotação, é só o parse)
python tools/parse_matriz.py "Lista de Matérias Matriz Curricular.pdf" /tmp/base-981.json
python tools/aplicar_anotacoes.py /tmp/base-981.json data/anotacoes-981.json data/matriz-981.json
# A 962 segue o mesmo caminho, com data/anotacoes-962.json sobre data/eng-comp/matriz-962.json

# Reimportar a matriz de Engenharia Eletrônica (o 3º argumento traz os conjuntos
# que a legenda da matriz não declara — ver o cabeçalho do complemento)
python tools/parse_matriz.py "materiais-referencia/Eng-Eletronica-968/Matriz Curricular Eng. Eletrônica 968.pdf" data/eng-eletronica/matriz-968.json data/eng-eletronica/conjuntos-968-complemento.json
python tools/validate_matriz_968.py

# Reimportar e validar a matriz 978 de Controle e Automação. O perfil de colunas
# é detectado pelo número da matriz; as fontes pessoais permanecem fora do Git.
python tools/parse_matriz.py "Matriz Curricular Eng. Controle e Automação 978.pdf" data/eng-controle/matriz-978.json
python tools/validate_matriz_978.py

# Reimportar e validar as matrizes de Engenharia Mecatrônica (973 atual e 823 antiga,
# com 264 equivalências para a nomenclatura vigente)
python tools/parse_matriz.py "Matriz Curricular Eng. Mecatrônica 973.pdf" data/eng-mecatronica/matriz-973.json
python tools/validate_matriz_973.py
python tools/parse_matriz.py "Matriz Curricular Eng. Mecatrônica 823.pdf" data/eng-mecatronica/matriz-823.json
python tools/validate_matriz_823.py

# Reimportar e validar a matriz 806 de BSI (matriz antiga)
python tools/parse_matriz.py "Matriz Curricular BSI 806.pdf" data/matriz-806.json
python tools/validate_matriz_806.py

# Reimportar e validar Design 976. A Consulta sai em A4 retrato e o parser usa
# perfil próprio (ver a docstring do validador). A oferta 2026-1 vem do Grade na
# Hora, e o curso não tem 2025-2, por isso declara os semestres no próprio grupo
# em src/domain/dadosCurso.ts (SEMESTRES_DO_GRUPO)
python tools/parse_matriz.py "Matriz Curricular Design 976.pdf" data/design/matriz-976.json
python tools/parse_turmas_pdf.py "Turmas Abertas 2026-2 Design.pdf" 2026-2 data/design/turmas/2026-2.json
python tools/validate_turmas.py "Turmas Abertas 2026-2 Design.pdf" data/design/turmas/2026-2.json
python tools/parse_gnh.py "Grade na Hora 2026-1 Design.json" 2026-1 data/design/turmas/2026-1.json
python tools/validate_matriz_976.py

# Reimportar e validar Design Gráfico 970. O PDF não tem camada de texto, então as
# palavras são lidas antes pelo contorno das letras. O complemento traz os códigos
# de equivalência que saem cortados na margem. As ofertas vêm da coleta do câmpus.
npx tsx tools/palavras_sem_texto.ts "Matriz Curricular Design Gráfico 970.pdf" palavras-970.json
python tools/parse_matriz.py "Matriz Curricular Design Gráfico 970.pdf" data/design-grafico/matriz-970.json data/design-grafico/complemento-970.json --palavras=palavras-970.json
python tools/validate_matriz_970.py

# Ingestão diária das avaliações da comunidade (Estrategia.md §6) — roda via Action
# no repositório de produção; local só para depurar, nunca para publicar direto
# As avaliações antigas do Forms vêm de data/reviews-forms.json, e só as novas vêm da planilha
URL_CSV_REVIEWS="<url do CSV publicado da aba Homologado>" npx tsx scripts/ingerir-reviews.ts
```

### Dependências em mais de uma máquina

O projeto é trabalhado em duas máquinas, e o que está instalado numa não vale para a outra.
Por isso nenhuma biblioteca é suposta instalada, nem dada como ausente.

- **Python** fica em `requirements.txt`, na raiz. Instale com
  `python -m pip install -r requirements.txt` antes de rodar `tools/`.
- **Node** fica em `package.json` e `package-lock.json`. Instale com `npm install`.
- **Biblioteca nova** entra no arquivo de dependências no mesmo commit do script ou teste
  que a importa. Se a biblioteca ainda depende de aval do dono, como o Playwright da
  TASK-80, ela fica fora até o aval e o script avisa com mensagem clara quando faltar.
- **Planos e tarefas** não registram "já instalado na máquina do dono" como fato. Quando o
  ambiente importa, o plano manda instalar pelo arquivo de dependências.
- **Versão de leitor de PDF.** Os parsers leem por coordenada de palavra. Uma versão diferente
  do `pdfplumber` pode mudar a extração, então a reextração que precisa sair idêntica aos
  JSON versionados deve usar a mesma versão nas duas máquinas.

### Acervo de referência (`OASIS_MATERIAL`)

Os PDFs-fonte e os históricos reais ficam **fora do repositório** (dado pessoal). A variável
de ambiente `OASIS_MATERIAL` aponta para a raiz desse acervo: a pasta que contém os
`Material Referência <curso> <matriz>/`.

- **Testes** (`tests/material.ts`): os blocos que leem históricos reais só rodam quando a
  variável está definida; sem ela são pulados, como na CI e em outra máquina. Precedência:
  variável específica do teste (`OASIS_MATERIAL_CONTROLE_978`, `OASIS_MATERIAL_MECATRONICA_823`,
  `OASIS_MATERIAL_MECATRONICA_973`; `OASIS_ACERVO` para a varredura) > `OASIS_MATERIAL` > cópia
  legada `materiais-referencia/`.
- **Ferramentas** (`tools/material.py`): `parse_matriz.py`, `parse_turmas_pdf.py` e
  `validate_turmas.py` usam o acervo como padrão quando o PDF não é passado como argumento.
- **Definir**: `$env:OASIS_MATERIAL = "<pasta>"` no PowerShell (sessão) ou `export
  OASIS_MATERIAL="<pasta>"` no bash. Rodar `npm test` com ela definida ativa os testes de
  históricos reais, que podem acusar problemas conhecidos do acervo (ver `Tasks.md`, TASK-61).
- Os exemplos de comando acima que citam `materiais-referencia/` vêm da cópia legada; no
  acervo atual a pasta equivalente é `Material Referência <curso> <matriz>/`.

### Virada de semestre (1x por período letivo)

O calendário da plataforma vive em **`src/domain/semestres.ts`**, e a virada é a
edição de duas constantes:

```ts
export const SEMESTRE_PLANEJAMENTO = "2027-1";  // o próximo, ainda sem PDF
export const SEMESTRE_CORRENTE = "2026-2";      // o que está acontecendo agora
```

Ordem do trabalho:

1. **Antes de tudo**, importar a oferta nova pelo pipeline acima e validar com 0
   erros. Sem ela o semestre que era de planejamento vira corrente sem turmas.
   Depois rode `node scripts/gerar-codigos-conhecidos.mjs`. A leitura de histórico em imagem
   usa essa lista para conferir os códigos (TASK-107). Vale também quando entra matriz nova.
2. Registrar a oferta no chunk do curso: um `import` do JSON e uma chave no
   objeto exportado de `src/domain/ofertas/<curso>.ts` (Mecatrônica em
   `src/domain/ofertasMecatronicaHistoricas.ts`), e a mesma chave em
   `SEMESTRES_COM_OFERTA`, em `src/domain/dadosCurso.ts` (Design declara a lista
   própria em `SEMESTRES_DO_GRUPO`, porque entrou sem 2025-2). As ofertas não entram
   no bundle inicial: cada curso baixa as suas sob demanda, e até chegarem cada
   semestre de `SEMESTRES_COM_OFERTA` aponta para uma oferta vazia. Por isso as
   chaves precisam bater, senão a lista de períodos muda no meio do carregamento.
3. Empurrar as duas constantes de `semestres.ts` um período para a frente. O
   `semestrePadrao` de cada curso acompanha sozinho (`SEMESTRE_PLANEJAMENTO`) —
   ele é sempre o semestre de planejamento, porque quem abre o Oásis está
   montando a grade do período que vem.
4. Trocar a chave `CHAVE_VIRADA` em `App.tsx` para o novo semestre. É ela que
   move, uma vez só, quem estava no semestre que era o padrão antes da virada —
   sem ela, quem já usava o site continuaria abrindo no período cuja matrícula
   já passou. Quem escolheu um período mais antigo de propósito não é movido.
5. Rodar `npm test`. Os testes que fixam a lista de semestres são os de regressão
   por curso e o `tests/semestres.test.ts`; asserções sobre **dado** usam
   `semestresReaisDoCurso` e mudam junto da oferta, asserções sobre **navegação**
   usam `semestresDoCurso` e ganham o semestre novo.
6. Reescrever `src/ui/novidades.ts` e trocar `VERSAO_NOVIDADES` — é o que faz o
   modal de Novidades reaparecer para toda a base.

Quatro coisas que **não** mudam, e não devem ser "corrigidas":

- **As duas paridades são obrigatórias.** Cada curso precisa manter ao menos uma
  oferta de semestre par e uma de ímpar: o semestre de planejamento não tem PDF
  próprio e é projetado sobre a oferta real de mesma paridade
  (`ofertaReferenciaDoSemestre`). `tests/semestres.test.ts` guarda isso.
- **Nunca leia `curso.ofertas[...]` direto por semestre.** Use
  `ofertaDoSemestre`: o padrão do curso é o semestre projetado, que não tem
  entrada própria, e a indexação direta devolve `undefined` em silêncio. Pelo
  mesmo motivo o último recurso do acessor é a oferta conhecida mais recente, e
  não `semestrePadrao` — um curso pode ter só uma paridade disponível, como
  Mecatrônica nos instantes antes de o chunk de ofertas chegar.
- **O semestre projetado não entra em `ofertas`.** `oferta.semestre` significa
  "de onde estas turmas vieram"; ele é resolvido em tempo de leitura por
  `ofertaDoSemestre`. Materializar uma cópia faria o site afirmar que tem um
  quadro oficial que a UTFPR ainda não publicou — e congelaria Mecatrônica
  vazia, porque as ofertas dela chegam por chunk assíncrono.
- **Os literais de semestre em `App.tsx` que migram `localStorage`** (`CHAVE_CESTA`,
  `CHAVE_CESTA_EXCLUSOES`, `CHAVE_GRADE`) ficam onde estão. Eles apontam para
  dados gravados por versões antigas, num semestre que já passou; trocá-los
  arquiva o planejamento de quem migra num período em que ele nunca existiu.

### Guias de horas (`data/guias/`)

A tela do guia explica como cumprir Atividades Complementares, Extensão, Estágio e
Enade (TASK-23). Os textos são escritos à mão a partir de fontes oficiais.

- `geral.json` guarda o que vale para a UTFPR inteira. Cada curso tem o seu arquivo,
  com as matrizes que ele cobre.
- **Fonte e data são obrigatórias.** Toda regra e todo contato apontam para uma fonte
  do mesmo arquivo, com nome, endereço `https` e `consultadaEm` no formato AAAA-MM-DD.
  Uma regra aceita uma fonte só. Quando a informação vem de duas, escreva duas regras.
  Leia a regra no documento, nunca de memória.
- **Horas exigidas saem da matriz.** Não as digite nesses arquivos. Na extensão, vale o
  total do histórico do aluno quando ele o traz. As matérias do
  guia de extensão também saem da matriz, por `creditaExtensao`.
- `chave` marca um assunto. A regra ou o contato do curso ocupa o lugar do geral que
  tem a mesma chave.
- `matrizes` restringe o item a algumas matrizes do arquivo. Sem o campo, vale para todas.
- `ate` é o último dia em que a regra vale. `depois` é o texto que entra no lugar dela
  a partir do dia seguinte. Sem `depois`, a regra some. Regra com `chave` e `ate`
  precisa de `depois`.
- `confirmar: true` mostra a etiqueta "Falta confirmar com o curso". Use quando as
  fontes divergem ou não respondem.
- `grupo` só vale em `passos`. Os passos de mesmo grupo aparecem sob um subtítulo, com
  numeração própria, na ordem da primeira aparição. Numa lista, ou todos os passos têm
  grupo ou nenhum tem, já contando os do geral. O estágio usa "Antes de começar",
  "Durante o estágio", "Ao terminar" e "Se vai validar trabalho ou pesquisa".
- **Matéria em curso não entra na conta do guia** nem na do painel de registros pendentes.
  A Minha Situação a conta como aprovada e diz isso no rodapé da linha.
- E-mail de contato é sempre `@utfpr.edu.br`.

Para incluir um curso, a matriz dele precisa já estar no app, com os dados validados.

1. Crie `data/guias/<curso>.json` com `curso`, `matrizes`, `fontes` e `guias`.
   Extensão e estágio não têm passos no `geral.json`, então o curso precisa trazer os seus.
   O contato do Enade usa a chave `coordenacao`, só com o que a página do curso publica.
   As páginas da UTFPR montam parte do conteúdo por JavaScript. Confira os contatos no
   navegador.
2. Em `src/domain/guias/indice.ts`, inclua o nome do arquivo no tipo de `GUIAS_POR_MATRIZ`
   e uma entrada por matriz com os guias que ela tem. Matriz sem extensão obrigatória
   não recebe o guia de extensão. Antes de listar o `enade`, confira no manual do ano se o
   curso foi avaliado e escreva a frase dele em `oQueE`, como nos cursos que já existem.
3. Em `src/domain/guias/carregar.ts`, inclua o arquivo em `CARREGADORES`. O carregamento
   é sob demanda, por causa do teto do pacote inicial.
4. Em `tests/guias.test.ts`, inclua o arquivo e as matrizes novas nos testes dos
   arquivos reais e rode a suíte. O validador é `src/domain/guias/validar.ts`.
   Os testes também recusam ponto e vírgula, dois pontos, travessão, hífen entre espaços,
   "não é X, é Y", "ENADE" em maiúsculas e horas exigidas nos textos.
5. Confira a tela no navegador e abra cada link de fonte.

### Hierarquia de conjuntos na matriz

A legenda das optativas declara `Período inicial/final` **apenas** nos conjuntos
de topo; um conjunto sem período é subárea do topo declarado logo acima dele. É
a única marca de aninhamento na fonte, e o `parse_matriz.py` a converte no campo
`pai` de cada conjunto — que é o que separa um grupo de escolha de uma subárea
dele. Em Eng. Eletrônica a árvore chega a quatro níveis
(`1180 → 1226 → 1228 → 1230`). Ao ler um conjunto no domínio, suba a hierarquia
(`categoriaSimples`, `grupoOpcaoDe`) em vez de comparar o número direto: a
disciplina aponta para a folha, e quem tem carga a cumprir é o topo. Na 978 isso
ocorre em `1146..1149 → 1140`: as subáreas oferecem as disciplinas, mas a carga
é creditada uma única vez à Trilha de Formação Complementar.

---

## 5. Regras de Contribuição e Manutenção
- Toda nova funcionalidade deve ser planejada e registrada primeiro em `Tasks.md`.
- Se a feature envolver mudanças de arquitetura de informação ou usabilidade, consulte e registre em `Estrategia.md`.
- Garantir que `git status` esteja limpo e que `npm test` e `npm run build` tenham sido executados localmente com sucesso antes de concluir uma tarefa.
- Feature nova nasce no sandbox e só chega à produção depois de validada lá (§7).
- Toda mudança de interface segue `docs/GUIA-INTERFACE.md` (sobriedade visual, acessibilidade, desempenho e texto). O checklist de PR está no §13 dele.
- Épico com várias sessões em paralelo segue o protocolo do plano dele. O ativo hoje é a TASK-69, com protocolo no §6 de `docs/superpowers/plans/2026-12-10-roadmap-expansao.md` (reserva por branch, zona de arquivos por tarefa, pontos quentes e marcos que só o dono aprova).

---

## 6. Registro de Feedbacks de IHC e Refinamentos de UX/UI Concluídos
Este repositório consolida as seguintes definições canônicas de interface e experiência (feedback contínuo dos mantenedores e usuários BSI):

1. **Navegação Principal Estratificada (`App.tsx`):**
   - **Abas de Nível Superior:** Separadas de forma limpa em **`Minha Situação`** (`situacao`), **`Planejamento de Matrícula`** (`planejamento`) e **`Catálogo de Matérias`** (`catalogo`).
   - **Bloqueio Dinâmico sem Histórico:** Quando o estudante acessa a plataforma no Modo Livre sem um PDF carregado (`!perfil`), ele cai diretamente na aba de *Planejamento de Matrícula*. A aba *Minha Situação* é bloqueada (`disabled={!perfil}`) com ícone de cadeado 🔒 e tooltip orientando a importação em Configurações. Ao carregar o PDF, a aba é liberada automaticamente.

2. **Hierarquia e Posição dos Comutadores de Layout (`App.tsx` & `PossoCursar.tsx`):**
   - O seletor de visualização (`Layout Oásis` vs. `Layout Grade na Hora`) não reside no cabeçalho superior global nem no final da página do feed.
   - Ele está posicionado **diretamente no cabeçalho da sub-navegação de Planejamento de Matrícula**, ao lado das abas `Posso Cursar` e `Minha Grade`, eliminando duplicidades e apresentando o controle exatamente no momento de escolha de horários.

3. **Catálogo e Lista Completa de Disciplinas por Estrato (`Catalogo.tsx`):**
   - Todos os cards de estrato em *Minha Situação* (`Obrigatórias (1º estrato)`, `2º Estrato`, `Ciclo de Humanidades`, `Eletivas`, `Extensão`) permitem clique no card inteiro ou no link de rodapé para abrir a tela dedicada **`Catálogo e Lista de Matérias do Curso`** já filtrada para o estrato selecionado.
   - O catálogo oferece abas de filtro por estrato, filtro rápido por status (`Todas`, `Concluídas`, `Pendentes`) e barra de busca por código ou nome com normalização de acentos e case-insensitive.

4. **Visão Sintetizada vs. Expandida das Trilhas (3º Estrato):**
   - **No Menu Principal (*Minha Situação*):** As Trilhas em Computação são exibidas em **bloco único sintetizado** (`CardTrilhasResumo`), consolidando as metas globais do estrato: total de trilhas validadas (`X de 3 trilhas`), carga horária total acumulada vs. mínima exigida (`345h`) e saldo de horas excedentes (`+Xh acima do mínimo`).
   - **Na Visão Expandida (*Catálogo -> Trilhas*):** Ao clicar no bloco sintetizado, o usuário acessa o detalhamento de cada uma das 6 trilhas, com barras de progresso individuais e listagem completa de disciplinas vinculadas com status (`OK`, `Oferta no semestre`, `Pendente`).

5. **Terminologia Limpa e Feedbacks Interativos (`Situacao.tsx`):**
   - O título para disciplinas faltantes em cards foi padronizado de `Pendentemente:` para **`Pendente:`**.
   - Qualquer menção a códigos de disciplina em *Minha Situação* (lista de pendentes, dependências, avisos de importação) passa pela função `renderizarTextoComCodigos`, recebendo sublinhado interativo pontilhado e revelando em tooltip instantâneo o código, nome completo, período e carga horária.

6. **Camada de avaliações da comunidade, savefile e Modo Livre:**
   - **Fora da interface desde 13/12/2026 (TASK-88).** A v1 das avaliações saiu de todas as telas. O código de interface está na tag `arquivo/reviews-v1`, e `docs/arquivo/reviews-v1.md` explica o que saiu, o que ficou e como recuperar. A coleta pelo Google Forms e a ingestão diária continuam rodando, e `src/domain/reviews/` segue no repositório (o roster de `professores.ts` também serve a prévia de grade e o Simulador).
   - Arquitetura e pipeline completos em `Estrategia.md` §6, não repetidos aqui. A coleta é um Google Forms externo (`src/domain/reviews/forms.ts` monta a URL de prefill) e o acervo publicado é `data/reviews.json`, regenerado só pelo workflow `ingerir-reviews.yml`.
   - **Publicação sob demanda:** `python tools/publicar_reviews.py` roda localmente a mesma sequência do workflow — baixa o CSV homologado, valida, regenera `data/reviews.json`, roda a suíte e publica com confirmação. Serve para não esperar o cron de segunda; o Action continua sendo o caminho normal. Use `--somente-gerar` para inspecionar sem publicar. A URL do CSV fica em `.env.local` (coberto pelo `.gitignore`) ou na variável `URL_CSV_REVIEWS` do repositório. As avaliações do Google Forms estão congeladas em `data/reviews-forms.json` e entram em toda rodada. Para tirar uma, apague o bloco dela nesse arquivo. Quando o acervo muda, o workflow também pede o deploy do site.
   - **Modo Livre:** o aluno pode navegar sem carregar histórico, escolhendo curso e matriz manualmente. Sem `perfil`, a aba *Minha Situação* fica bloqueada e o Planejamento vira ponto de entrada (item 1 acima).
   - **Savefile** (`src/domain/savefile.ts`): exportação/importação de um JSON versionado com o perfil já derivado e as grades montadas — nunca o PDF original. É o mecanismo de portar dados entre navegadores sem backend.

---

## 7. Ambientes: produção e sandbox

O mesmo código vive em **dois repositórios do GitHub**. Cada um publica o próprio site
no GitHub Pages, o que permite publicar uma versão de teste sem tocar no site final.

| | Produção | Sandbox |
|---|---|---|
| Repositório | `bdsromulo/Oasis-UTFPR` | `bdsromulo/oasisutfpr-sandbox` |
| Site | https://oasisutfpr.com.br/ | https://bdsromulo.github.io/oasisutfpr-sandbox/ |
| Workflow de deploy | `.github/workflows/deploy.yml` | `.github/workflows/deploy-sandbox.yml` |
| Build | padrão (`base` `/`, com `CNAME`) | `OASIS_BASE=/oasisutfpr-sandbox/` e `OASIS_BETA=1`, sem `CNAME` |
| Papel | site final, só o que já foi validado | canal de homologação, pode ficar à frente |

O sandbox **não é um fork**: são dois repositórios independentes com histórico comum, e
por isso o `gh api .../compare` entre eles não serve. A comparação verdadeira exige o
outro repositório como remote (abaixo).

### O que o build de sandbox muda

O código-fonte é o mesmo; a diferença está no build e nos workflows. `OASIS_BETA=1`
troca a constante `__OASIS_BETA__`, que liga a faixa de aviso `AvisoBeta.tsx`, o `noindex`
(o sandbox exibe nomes reais de quem avaliou) e o sufixo `beta` nas chaves de
`localStorage`. O `CNAME` é removido do artefato, senão o sandbox reivindicaria
`oasisutfpr.com.br` e brigaria com a produção pelo domínio.

### Fluxo de trabalho

1. Criar uma branch da feature no sandbox (`task-NN-descricao`).
2. Integrá-la na `main` do sandbox. O `push` na `main` dispara o `deploy-sandbox.yml` e
   publica o site beta, onde a feature é testada.
3. Com a feature validada, promover para a produção. No clone da **produção**:
   ```bash
   git fetch sandbox
   git log main..sandbox/main        # o que vai subir
   git merge sandbox/main
   npm test -- --run && npm run build
   git push origin main              # dispara o deploy.yml
   ```
4. O sentido inverso (acervo de reviews e correções feitas só na produção) é um merge de
   `producao/main` na `main` do sandbox, no clone do **sandbox**.

O merge leva **todo** o histórico da `main` do sandbox. Para promover só parte das
mudanças, mantenha cada feature em branch própria até a hora de integrar na `main` do
sandbox. Não copie arquivos de um repositório para o outro: o histórico em comum é o que
permite o `fast-forward` e o merge limpo.

### Remotes (convenção local)

`origin` é sempre o próprio GitHub do clone. Cada clone adiciona o outro como remote:

```bash
# no clone da produção
git remote add sandbox https://github.com/bdsromulo/oasisutfpr-sandbox.git
# no clone do sandbox
git remote add producao https://github.com/bdsromulo/Oasis-UTFPR.git
```

`git rev-list --left-right --count main...sandbox/main` (na produção) mostra quantos
commits cada lado tem a mais. **Nunca** dê `push` para o remote do outro repositório:
envie sempre com `git push origin <branch>`.

### Como publicar

- **Normal:** `push` na `main` do repositório. Cada repositório só publica o próprio site.
- **Sem alterar código** (republicar o que já está na `main`):
  ```bash
  gh workflow run deploy-sandbox.yml -R bdsromulo/oasisutfpr-sandbox
  gh workflow run deploy.yml -R bdsromulo/Oasis-UTFPR
  ```
  Equivale a *Actions → workflow → Run workflow* na interface do GitHub.
- **O ambiente `github-pages` só aceita deploy vindo da `main`.** Uma branch de feature
  não publica direto, nem pelo disparo manual. Para testar uma branch no beta, integre-a na
  `main` do sandbox ou libere a branch em *Settings → Environments → github-pages*.

### Guardas entre os dois

- `deploy.yml` roda só em `bdsromulo/Oasis-UTFPR` e `deploy-sandbox.yml` só em
  `bdsromulo/oasisutfpr-sandbox` (`if: github.repository == …`). Sem a guarda, o
  repositório de produção tentaria publicar um build de subpasta por cima do site real.
- A ingestão diária de reviews (`ingerir-reviews.yml`) é gerada **só na produção**. No
  sandbox o job aparece como `skipped`. `data/reviews.json` chega ao sandbox pelo merge da
  `main` e nunca é editado à mão: dois geradores divergiriam o arquivo e quebrariam a
  relação de fast-forward entre os repositórios.
