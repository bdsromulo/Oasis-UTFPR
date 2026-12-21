# Oásis UTFPR — instruções do projeto

> Guia completo e agnóstico de fornecedor para agentes: **`REPOSITORIO.md`**.
> Leia-o antes da primeira alteração. Este arquivo é o resumo.
> Qualquer mudança de interface (tela, componente, estilo ou texto visível): leia também
> **`docs/GUIA-INTERFACE.md`** antes de escrever código. É obrigatório e vale para todo agente.

## Regras invioláveis

1. **Autoria**: commits deste repositório são autorados exclusivamente pelo dono do
   projeto. NUNCA adicione trailers `Co-Authored-By`, créditos de IA em mensagens de
   commit, PRs ou qualquer metadado que registre assistente como contribuidor.
2. **Dados pessoais**: históricos escolares (PDFs de alunos) JAMAIS entram no
   repositório — ele é público. O processamento de histórico é 100% client-side.
3. **Sem backend**: tudo precisa funcionar como site estático (GitHub Pages).
   Features que exijam servidor ficam fora do escopo até decisão explícita do dono.

## Contexto

Plataforma de acompanhamento acadêmico para UTFPR Curitiba. Cobre **Sistemas de
Informação (matrizes 981 e 806)**, **Engenharia de Computação (844 e 962)**,
**Engenharia Eletrônica (968)**, **Engenharia de Controle e Automação (978)** e
**Engenharia Mecatrônica (823 e 973)**. Documentos-fonte (PDFs do Portal do Aluno)
ficam fora do repo, na pasta local do dono do projeto. `data/` contém apenas dados
públicos derivados.

## Ambientes: produção e sandbox

O mesmo código vive em **dois repositórios**, com papéis diferentes (detalhes e
comandos em `REPOSITORIO.md` §7):

- **Sandbox** (`bdsromulo/oasisutfpr-sandbox`, https://bdsromulo.github.io/oasisutfpr-sandbox/):
  ambiente de teste. Publica um site à parte, com faixa de beta e `noindex`, para
  validar versão nova sem tocar no site final. É normal que fique à frente da produção.
- **Produção** (`bdsromulo/Oasis-UTFPR`, https://oasisutfpr.com.br/): o site final. Só
  recebe o que já foi validado no sandbox, por `git merge sandbox/main`, nunca por cópia
  de arquivos.

Feature nova nasce em branch no sandbox. Os workflows de deploy têm guarda pelo nome do
repositório, e `data/reviews.json` é gerado só na produção (nunca editar à mão).

## Épico em andamento (TASK-69)

Inclusão entre cursos, todos os câmpus, curso de Design e promoção do redesign estão
organizados em `docs/superpowers/plans/2026-12-10-roadmap-expansao.md`. Antes de pegar uma
das TASK-69 a TASK-84, leia o §6 dele. Ele diz como reservar a tarefa, em quais arquivos
cada uma pode escrever e quais marcos só o dono aprova.

## Pipeline de dados

- `tools/parse_matriz.py` + `tools/validate_matriz*.py` → `data/matriz-<n>.json` por
  curso (a 981 tem camada curada em `data/anotacoes-981.json` via
  `tools/aplicar_anotacoes.py`; as demais matrizes saem só do parse). Validador
  específico por matriz: `validate_matriz_806/823/968/973/978.py`.
- `tools/parse_turmas_pdf.py` + `tools/validate_turmas.py` → `data/<curso>/turmas/{sem}.json`
  (fonte primária: PDF oficial de Turmas Abertas); `validate_turmas_estrutura.py` valida
  qualquer fonte de oferta, inclusive backup. `validate_optativa.py` cruza a coluna
  Optativa de todas as ofertas com todas as matrizes, sem precisar do PDF.
- `tools/coletar_turmas_campus.py --campus` (com o login do dono) + `tools/publicar_campus.py`
  → `data/ofertas/<câmpus>/<semestre>/`, as turmas de todos os cursos do câmpus. No fim,
  `tools/gerar_catalogo_cursos.py` refaz `data/catalogo/cursos.json`, a lista da página
  inicial. Curso sem matriz entra por aí, como Tier 3 (TASK-96).
- `tools/parse_gnh.py` / `tools/parse_gnh_html.py` → leitor secundário (backup do
  Grade na Hora).
- `scripts/gerar-indice-global.ts` (`npm run indice-global`) → `data/indice-global.json`,
  docentes e nomes de todos os cursos com matriz para as avaliações (TASK-103). Mudou
  oferta ou matriz, regenere. `tests/indice-global.test.ts` reprova o deploy se não.
- `scripts/ingerir-reviews.ts` → `data/reviews.json`, avaliações da comunidade
  (Estrategia.md §6). Roda às 10h e às 22h via `.github/workflows/ingerir-reviews.yml`, só
  no repositório de produção — nunca editar `data/reviews.json` à mão.

Toda importação exige suíte de validação com 0 erros. Os parsers leem por posição
de palavras (coordenadas x fixas por coluna); as anomalias conhecidas da fonte estão
documentadas nos docstrings dos validadores (regras R1–R8 e M1–M7, com variantes por
curso). Ao encontrar anomalia nova: auditar no texto cru do PDF antes de mexer no
parser, e registrar a regra aprendida no validador correspondente.

## Interface

Qualquer tela, componente, estilo ou texto visível novo ou alterado segue
**`docs/GUIA-INTERFACE.md`** (princípios do redesign de sobriedade, TASK-67). Leia o guia
antes de escrever e confira o checklist do §13 antes de concluir. `tests/sobriedade-ui.test.ts` falha se emoji,
degradê, blur, `transition-all`, escala no hover ou peso 800/900 voltarem.

## Convenções

- Código e comentários em português.
- Identidade visual: amarelo UTFPR como cor de acento sobre base neutra; temas claro
  e escuro. Não derivar cores do nome "Oásis".
- Dados oficiais podem divergir da prática (ex.: pré-requisito de TC1); correções da
  vivência entram em camada de anotações separada, nunca sobrescrevendo a fonte.
- **Dependências declaradas, nunca supostas.** O projeto é trabalhado em duas máquinas.
  Não conte que uma biblioteca está ou não está instalada. Python fica em
  `requirements.txt` (`python -m pip install -r requirements.txt`) e Node em
  `package.json`. Script ou teste que importa biblioteca nova entra no mesmo commit que a
  declara. Plano ou tarefa não registra "já instalado na máquina" como fato. Detalhes em
  `REPOSITORIO.md` §4.
