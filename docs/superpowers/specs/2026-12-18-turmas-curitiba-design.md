# Base de turmas ofertadas do Câmpus Curitiba (TASK-80)

Desenho de 18/12/2026, feito com o dono a partir da TASK-91. Aprovado pelo dono em 18/12/2026.
Plano de implementação em `docs/superpowers/plans/2026-12-18-turmas-curitiba.md`.

## 1. Intenção

Hoje o Oásis só conhece as turmas dos cursos que cobre (BSI, Eng. de Computação, Eletrônica,
Controle e Automação, Mecatrônica e Design). Uma turma de outro curso é invisível para ele.
Isso já trava três coisas.

- **Carga da eletiva presumida.** O histórico não traz a carga das matérias em curso. Quando
  o aluno presume aprovada uma eletiva de outro curso, o app não acha a carga e soma 0h
  (achado da TASK-91, `perfilComPresuncao`).
- **Inclusão.** A tela de inclusão (TASK-76 e TASK-79) precisa buscar em toda a oferta do
  câmpus.
- **Planejamento.** Cada curso precisa ver as próprias turmas e também as de todos os outros.

O dono quer uma base única com as turmas de todos os cursos de Curitiba, coletada a cada
semestre, para cada curso enxergar a própria oferta e a do câmpus inteiro.

## 2. Metas

1. Coletar as Turmas Abertas dos 36 cursos de Curitiba que a lista pública do Portal mostra
   (`docs/pesquisa/portal-cursos-por-campus.json`, branch `pesquisa/portal-do-aluno`).
2. Converter cada curso no mesmo formato de JSON que `tools/parse_turmas_pdf.py` já gera,
   para que os validadores e o app leiam sem adaptação.
3. Gerar um índice pequeno do câmpus, com uma linha por disciplina, que resolva a carga da
   eletiva presumida sem carregar todas as turmas.
4. Primeira coleta com 2026/2 e 2026/1. A 2027/1 entra quando o Portal publicar.

## 3. Fora do escopo

- Outros câmpus (TASK-82 e TASK-83).
- Matrizes de cursos que o Oásis não cobre (TASK-84).
- Carregar o índice no app e corrigir a eletiva presumida. Fica para uma segunda etapa, com
  desenho próprio, porque mexe em `src/domain/dadosCurso.ts`, que é ponto quente.
- Tela de inclusão (TASK-76 e TASK-79).
- Trocar a fonte das ofertas que o app já usa. Os arquivos de `data/<curso>/turmas/` seguem
  vindo do PDF. A troca só se discute depois que a conferência da seção 6.3 provar que o HTML
  dá o mesmo resultado.

## 4. O que não pode acontecer

- Gravar cookie, senha, nome ou RA em disco, em log ou no repositório.
- O site chamar o Portal. O Oásis é estático, e a coleta roda só na máquina do dono.
- Contornar CAPTCHA ou dois fatores. Se aparecerem, a coleta para.
- Fazer chamadas em paralelo ou sem pausa.
- Publicar oferta parcial. Se a coleta falhar no meio, nada novo entra em `data/`.
- O HTML bruto entrar no repositório. Ele fica no acervo do Drive, como os PDFs.

## 5. Abordagens consideradas

| Abordagem | Como funciona | Custo por semestre | Decisão |
|---|---|---|---|
| A. Coletor local com o navegador logado | Um script abre um navegador, o dono faz login à mão, e o script percorre os 36 cursos com as chamadas da tela de Turmas Abertas | um login e alguns minutos | escolhida pelo dono |
| B. Salvar os 36 HTML à mão | O dono abre cada curso no Portal e salva a página | de 20 a 30 minutos, com risco de esquecer um curso | descartada |
| C. PDF de cada curso | Igual a hoje, com o parser por coordenadas | 36 PDFs e perfis de coluna novos | descartada, porque oito matrizes já pediram cinco perfis |

A e B usam o mesmo leitor de HTML. A troca de A por B, se um dia for preciso, não mexe no
resto do desenho.

## 6. Desenho

### 6.1 Coletor (`tools/coletar_turmas_campus.py`)

- **Ferramenta.** Python com Playwright, instalado só na máquina do dono
  (`pip install playwright` e `python -m playwright install chromium`). Não entra no
  `package.json`. A instalação baixa o Chromium e pede o aval do dono.
- **Sessão.** O script abre um Chromium visível, num contexto sem persistência, na página de
  login do Portal. O dono entra com a própria conta. O script espera até a sessão estar
  ativa e nunca toca no formulário de login. Ao fechar o navegador, a sessão some.
- **Lista de cursos.** Vem de `pcComboCurso` com `p_unidcodnr=1`, a mesma chamada da tela.
  O script grava `cursos.json` com código e nome de cada curso, que é dado público. A coleta
  pega todos os códigos que a chamada devolver, mesmo que sejam mais que os 36 da lista
  pública. Curso sem turma no semestre vira arquivo com a lista vazia. A rodada só está
  completa quando todo código da lista tem arquivo.
- **Coleta.** Para cada curso e semestre, faz `pcMostrarHTML` e depois `pcExibirTurmas`, como
  descrito em `docs/pesquisa/portal-do-aluno-endpoints.md` §3. As chamadas usam o próprio
  contexto do navegador, então o cookie nunca sai dele.
- **Ritmo.** Uma chamada por vez, com pausa de 1 a 2 segundos entre elas. Para os dois
  semestres são cerca de 150 chamadas, ou de 3 a 5 minutos.
- **Saída.** Uma pasta por rodada,
  `<OASIS_MATERIAL>/Turmas Abertas HTML/<semestre>/<AAAA-MM-DD>/<código>.html`, usando
  `tools/material.py` para achar o acervo. O mesmo semestre pode ser coletado várias vezes,
  como deve acontecer com 2027/1 perto da matrícula.
- **Falha.** Se uma chamada falhar ou a sessão cair, o script para e diz em qual curso parou.
  Rodar de novo no mesmo dia retoma a rodada e pula os arquivos que já existem. Rodar em outro
  dia abre uma rodada nova.

### 6.2 Leitor de HTML (`tools/parse_turmas_html.py`)

- **Entrada e saída.** Lê um HTML salvo e gera o JSON no formato de `parse_turmas_pdf.py`,
  com curso, semestre e fonte, e para cada disciplina o código, o nome, as aulas presenciais
  e assíncronas, as horas extensionistas e as turmas. Cada turma tem código, enquadramento,
  vagas totais e de calouros, reserva, prioridade de cursos, horários com sala e sede,
  professores e as matrizes em que é optativa.
- **Fiel à fonte.** O valor publicado é preservado. As aulas presenciais negativas da 978
  (regra R8) ficam como estão, e o app corrige na leitura (`src/domain/motor/aulasOferta.ts`,
  na TASK-91). A sede sai dos marcadores `*` (Ecoville) e `**` (Neoville), como a legenda da
  página explica.
- **Codificação.** A página salva da BSI está em ISO-8859-1. O leitor detecta a codificação
  pelo cabeçalho e não supõe UTF-8.
- **Data.** O JSON guarda a data da rodada e, se a página trouxer, a data em que o Portal gerou
  o arquivo.

### 6.3 Validação

1. **Estrutura.** `tools/validate_turmas_estrutura.py` com 0 erros em cada um dos 36
   arquivos.
2. **Cobertura.** Um validador novo, `tools/validate_turmas_html.py`, confere que o JSON tem
   todas as disciplinas, turmas e horários que o HTML tem, no espírito da regra R1 de
   `validate_turmas.py`.
3. **Conferência com o PDF.** Prova de uma vez só que o leitor novo funciona. Na primeira
   rodada, o dono baixa também o PDF de Turmas Abertas de BSI e de Controle e Automação, na
   mesma hora da coleta. A 978 entra por ter as anomalias conhecidas (R7 e R8). Os dois PDFs
   passam por `parse_turmas_pdf.py`, e o resultado é comparado com o do HTML turma por turma,
   em código, horário, vagas, reserva e coluna Optativa. Comparar com os JSON que já estão em
   `data/` não serve, porque o PDF de 2026/2 é de 06/08/2026 e a oferta mudou desde então.
   Cada diferença precisa de explicação, que fica registrada num relatório em
   `docs/pesquisa/`.

Os itens 1 e 2 bloqueiam a publicação e rodam em toda rodada. O item 3 roda só na primeira, e
uma diferença sem explicação nele bloqueia a primeira publicação.

### 6.4 Dados no repositório

- **Pasta.** `data/ofertas/curitiba/<semestre>/`, a pasta que o roadmap já reserva para a
  TASK-80. Ela é provisória até a TASK-75 decidir o desenho de pastas de vários câmpus.
- **Um arquivo por curso**, `<código do curso no Portal>.json`, mais o `cursos.json` da
  coleta.
- **Só a rodada completa mais nova** entra em `data/`, por cima da anterior. O histórico do
  git guarda as rodadas passadas. Uma rodada incompleta nunca é publicada.
- **Índice do câmpus**, `indice.json`, gerado por `tools/gerar_indice_campus.py` a partir dos
  arquivos do semestre. Ele tem uma linha por código de disciplina, com nome, aulas
  presenciais e assíncronas como publicadas, horas extensionistas, os cursos em cuja lista ela
  aparece e os códigos de turma. A mesma disciplina aparece na lista de vários cursos, e o
  índice junta tudo numa linha só.
- **Tamanho.** O desenho registra o tamanho do índice e dos 36 arquivos, cru e comprimido,
  para a segunda etapa decidir como o app carrega cada um.

## 7. Restrições do projeto

- **Autoria.** Commits só do dono, sem crédito de IA.
- **Dados pessoais.** Nenhum dado de aluno entra em `data/`. A coleta lê só Turmas Abertas,
  que não tem dado pessoal além do nome dos professores, já presente nas ofertas atuais.
- **Validadores.** Toda importação precisa de 0 erros.
- **Zona de arquivos.** A zona da TASK-80 é `tools/parse_turmas_pdf.py`, `tools/validate_turmas*.py`
  e `data/ofertas/curitiba/**`. Este desenho acrescenta três arquivos novos em `tools/`
  (`coletar_turmas_campus.py`, `parse_turmas_html.py` e `gerar_indice_campus.py`), e a
  aprovação do desenho vale como autorização do dono. Nenhum ponto quente é tocado.
- **Condições da TASK-63.** A coleta usa só a credencial do próprio dono, sobre dados que a
  tela já mostra a qualquer aluno logado. A senha não passa pelo script. A pausa entre
  chamadas cumpre a coleta educada.
- **Marcos.** Os marcos G2 e G3, de que a TASK-80 depende no roadmap, ainda não têm data. O
  dono decidiu adiantar a tarefa em 18/12/2026.

## 8. Decisões do dono

- Só Curitiba na primeira entrega.
- Coleta pela abordagem A, com o login do dono.
- Foco nas matrizes novas e nos cursos de matriz única (memória de 18/12/2026). Isso não muda
  esta coleta, que pega todos os cursos, mas orienta a segunda etapa.

## 9. Escolhas feitas na redação, para o dono conferir

- Python e Playwright no coletor, porque `tools/` é todo em Python e o Playwright em Node só
  existe em outro projeto da máquina.
- 2026/1 junto com 2026/2 na primeira coleta, porque o app projeta 2027/1 a partir de 2026/1.
- Nomes de arquivo pelo código do curso no Portal, porque o nome muda e o código não.
- Índice com aulas cruas, sem calcular carga, porque a correção da R8 já vive no app e a
  conta de carga fica num lugar só.
- Coletar todo código que o Portal devolver, e não só os 36 da lista pública, para que a
  rodada completa tenha uma referência que vem da própria coleta.
- Uma pasta por rodada no acervo, e só a rodada completa mais nova em `data/`.
- Conferência com PDF baixado na mesma hora, de BSI e de 978, porque os PDFs de agosto já
  estão desatualizados. Isso pede ao dono dois downloads a mais na primeira coleta.
- Validadores de estrutura e cobertura bloqueiam toda rodada. A conferência com o PDF bloqueia
  só a primeira publicação.

## 10. Para quem for construir

- Os seletores exatos do HTML, conferidos na página salva da BSI.
- Como o script percebe que o login terminou.
- O que fazer com curso sem nenhuma turma no semestre. A sugestão é gravar o arquivo com a
  lista vazia, para distinguir "sem turma" de "não coletado".
- Como `validate_turmas_html.py` conta horários, já que a fonte repete o bloco de horários
  uma vez por professor (regra R2).
