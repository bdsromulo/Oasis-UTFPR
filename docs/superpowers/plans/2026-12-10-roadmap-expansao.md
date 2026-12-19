# Roadmap de expansão do Oásis (épico TASK-69)

Registrado em 10/12/2026. Este documento é o mapa do épico TASK-69. Ele junta as quatro
frentes pedidas pelo dono, propõe a ordem de execução e marca os pontos em que o trabalho
para e espera aprovação. O bloco detalhado de cada tarefa fica em `Tasks.md` (TASK-69 a
TASK-84). Toda sessão que pegar uma dessas tarefas lê este arquivo antes, em especial o §6.

---

## 1. O que foi pedido

1. **Etapa de inclusão.** O aluno planeja dentro do Oásis as matérias que vai pedir na
   inclusão, do próprio curso ou de outros. O exemplo do dono é o aluno de Engenharia de
   Computação que quer incluir uma matéria ofertada só para Sistemas de Informação. A
   turma pode estar na relação de Turmas Abertas do próprio curso ou na de outro curso.
2. **Todos os câmpus.** Captar planos pedagógicos, matrizes curriculares e relações de
   turmas abertas de todos os cursos de todos os câmpus, conforme estiverem disponíveis.
3. **Curso de Design.** Incluir o Bacharelado em Design (matriz 976, Câmpus Curitiba) no
   Oásis como ele funciona hoje.
4. **Redesign pendente.** As reformas visuais da TASK-67, junto da TASK-68, estão no
   sandbox e ainda não chegaram à produção.

---

## 2. O que a pesquisa inicial encontrou

### 2.1 Regras da UTFPR que governam a inclusão

A base é a Resolução COGEP nº 81/2019, o Regulamento da Organização Didático-Pedagógica
dos Cursos de Graduação (RODP), conferida no texto integral, e a página de matrícula da
UTFPR.

| Regra | O que diz | O que muda no Oásis |
|---|---|---|
| Art. 21 §2 | A carga máxima do semestre é a do período mais pesado da matriz somada a 90h, com teto de 600h. | A grade com as inclusões precisa caber nesse teto, e a tela avisa quando passar. |
| Art. 23 | O aluno pode adiantar matérias de até dois períodos à frente, com pré-requisito e vaga. | Já modelado pela janela de período (TASK-48). |
| Art. 24 | A vaga segue prioridade. Formandos primeiro, depois alunos do curso, depois alunos de outro curso. Dentro de cada grupo vale o coeficiente normalizado. | A prioridade vale só na matrícula. Na inclusão vale a vaga restante, por ordem de chegada, e a tela não fala em prioridade de curso. |
| Art. 24 §4 | Matrícula em outro câmpus é permitida a quem mantém ao menos uma matéria no câmpus de origem. | A inclusão entre câmpus entra no desenho, com essa trava. |
| Art. 26 | A alteração de matrícula tem três etapas. Ajuste no próprio curso, inclusão no próprio curso e em outros, e inclusão depois do início das aulas. | A segunda etapa é a que o dono chama de inclusão. É nela que a oferta de outros cursos importa. |
| Art. 28 | Enriquecimento curricular é a matéria que não está na matriz do aluno nem tem equivalente nela. Até três por período, sem exigência de pré-requisito, proibido para estágio, TCC e atividades complementares. Não dá direito a diploma. | É uma categoria que o Oásis ainda não conhece. Precisa de rótulo próprio e do limite de três. |
| Art. 20 | Os coeficientes contam todas as matérias cursadas, inclusive as de enriquecimento. | Aviso ao aluno. Reprovar numa matéria de enriquecimento derruba o coeficiente. |

O cabeçalho de todo PDF de Turmas Abertas define três tipos de reserva (Sem Reserva,
Aberta e Fechada) e diz que elas valem para "os cursos que tenham a disciplina na matriz
curricular". Essas regras de reserva governam só a matrícula. Na inclusão não há regra de
reserva (informação do dono, 15/12/2026). Entram as turmas que ficaram com vaga, e a vaga vai
por ordem de chegada. Isso responde à dúvida sobre a turma Fechada. Na inclusão ela aceita
qualquer aluno, inclusive em enriquecimento, enquanto houver vaga. A TASK-72 segue procurando
uma norma escrita que confirme essa prática.

O RODP está em revisão. A comissão do novo regulamento (REGRAD), instituída pela Portaria
Gabir nº 32/2025, previa submeter a minuta ao COGEP até 30/09/2026 e analisá-la em 2026/2.
A página não informa se isso aconteceu. As regras acima podem mudar, e a TASK-72 acompanha.

### 2.2 O dado da inclusão já está em `data/` e não é usado

O relatório de dados institucionais de 16/11/2026 (pasta do Drive) mostrou que cada turma
do PDF de Turmas Abertas traz a coluna "Optativa (Observar Equivalências)", com uma linha
`Matriz:NNN` para cada matriz em que a turma vale como optativa. O parser grava isso em
`optativa_matrizes`, mas nenhuma linha de `src/` lê o campo. Nas cinco ofertas de 2026-2
são 1066 turmas com marca e 47 matrizes citadas, das quais o Oásis cobre 8. Hoje toda
matéria que não casa com a matriz do aluno vira "eletiva" por exclusão, o que na maior
parte dos casos é falso.

Para a inclusão entre os cursos que o Oásis já cobre, a matéria-prima existe. O primeiro
passo não depende de crawler nem de outro câmpus. O JSON do Grade na Hora de Design também
traz `optativa_matrizes`.

### 2.3 Quanto cada matriz aceita de eletiva

| Matriz | 981 | 806 | 844 | 823 | 962 | 968 | 978 | 973 | 976 (Design) |
|---|---|---|---|---|---|---|---|---|---|
| Eletiva declarada | 105h | 180h | 90h | 240h | 0 | 0 | 0 | 0 | 0 |

As matrizes vigentes das engenharias e a de Design não têm carga de eletiva. Para o aluno
de Engenharia de Computação 962, uma matéria de BSI só conta para a formatura se a turma
trouxer a marca `Matriz:962`. Sem a marca ela entra como enriquecimento e não integraliza.
No exemplo do dono, a resposta muda de aluno para aluno, e a tela precisa mostrar qual é o
caso antes de ele pedir a vaga.

### 2.4 Fontes e acesso nos outros câmpus

- A UTFPR tem 13 câmpus (Apucarana, Campo Mourão, Cornélio Procópio, Curitiba, Dois
  Vizinhos, Francisco Beltrão, Guarapuava, Londrina, Medianeira, Pato Branco, Ponta Grossa,
  Santa Helena e Toledo). O site cita 48 cursos de graduação, contando o tipo de curso. O
  mesmo curso existe em vários câmpus, cada um com matriz própria.
- As páginas de coordenação seguem o padrão
  `utfpr.edu.br/cursos/coordenacoes/graduacao/<câmpus>/<sigla>/documentos`, onde costumam
  ficar PPC e matriz. Foram achados PPCs públicos de Pato Branco e Ponta Grossa e uma matriz
  de Pato Branco (640) impressa no mesmo formato da Consulta Curso e Matriz Curricular.
- Turmas Abertas fica dentro do Portal do Aluno, com login por câmpus. Não foi achada
  consulta pública sem login. É a maior incerteza da frente de captação (TASK-74).
- Os parsers leem por coordenada e já precisaram de cinco perfis de coluna para oito
  matrizes. Cada matriz nova pode pedir perfil próprio. A Consulta da 976 já mostra texto
  sobreposto nas primeiras linhas da extração.
- No acervo do Drive só existe o PPC da 844. As regras das outras matrizes foram inferidas
  do Quadro Resumo de históricos reais.

### 2.5 Sandbox e produção

A `main` do sandbox tem 16 commits que a produção não tem. São as fases 1 e 2 e parte das
fases 3 e 4 do redesign (TASK-67), o guia de interface e a TASK-68. Da TASK-67 ainda faltam
arrastar para fechar, service worker, páginas de privacidade e termos, capturas reais em
"Como usar", momento de conclusão e a troca da fonte do corpo. A fase 3 levou as ofertas
para carregamento sob demanda, mas as matrizes continuam no bundle inicial.

### 2.6 O curso de Design no acervo

A pasta `Material Referência Design Nova 976` traz a Consulta da matriz 976 (8 páginas,
curso 213), Turmas Abertas 2026-2 em PDF, Grade na Hora 2026-1 e 2026-2 em JSON (69
disciplinas em 2026-2), um histórico, a tabela de equivalências 540 para 976 e os
regulamentos de Atividades Complementares e de TCC.

O rodapé da matriz declara 2160h obrigatórias, 420h optativas, 300h de extensão, eletiva
zero e `CHTOTALPPC` 2880 (tipo 1, extensão somada por fora). São dois conjuntos, 1128
Optativas Gerais (120h, períodos 2 a 8) e 1129 Optativas Específicas Projeto de Design
(300h, períodos 4 a 8). Faltam o PPC, a Consulta da matriz antiga 540 e um segundo
histórico de referência.

### 2.7 O que na arquitetura atual não escala

- As oito matrizes entram no bundle inicial (`src/domain/dadosCurso.ts`). Dezenas de
  matrizes estouram o teto de 300 KiB do `scripts/verificar-bundle.mjs`.
- O curso não tem câmpus na identidade (`bsi-981`, `eng-comp`) e os dados ficam em
  `data/<curso>/`. Dois câmpus com o mesmo curso colidiriam.
- O check-in tem listas fixas de câmpus e cursos em `src/ui/telas/Checkin.tsx`.
- Cada matriz tem validador próprio. Falta um validador genérico dirigido pela descrição
  do curso, já apontado no relatório de 16/11.
- As chaves de `localStorage` e o savefile guardam o id do curso. Mudar o id exige migração.

---

## 3. Decisões que este plano propõe

O dono aprova ou corrige cada uma no marco G0.

- **D1. Promover o redesign antes de qualquer tela nova.** A inclusão vai seguir o guia de
  interface, e um sandbox muito à frente da produção torna a promoção mais arriscada. Os
  itens que faltam da TASK-67 viram tarefas próprias, sem segurar a promoção. O corte final
  é do dono, na TASK-70.
- **D2. Separar cobertura de oferta de cobertura de matriz.** Para planejar a inclusão, o
  Oásis só precisa da oferta dos outros cursos. A matriz de um curso só é necessária para
  atender os alunos daquele curso, e cada matriz custa perfil de parser, validador e
  histórico de referência. Por isso a captação de turmas mira todos os cursos, e a de
  matrizes anda por demanda.
- **D3. Inclusão primeiro em Curitiba, depois vários câmpus.** Os seis cursos com oferta
  no acervo bastam para entregar a inclusão e testar o desenho com dado real. O modelo de
  vários câmpus vem em seguida.
- **D4. Design 976 agora, pelo caminho dos cursos anteriores.** A matriz 540 fica fora até
  existir a Consulta dela.
- **D5. A regra de site estático continua.** Coleta de oferta automatizada, se houver, é
  ferramenta offline de `tools/`, como já dizem as TASK-55 e TASK-63. O histórico continua
  100% no navegador.
- **D6. Sessões paralelas seguem o protocolo do §6.**

---

## 4. Linha do tempo e marcos de aprovação

As janelas são indicativas e andam conforme as aprovações. Nenhuma sessão passa de um
marco sem o aval do dono. Quando o dono aprovar um marco, a sessão que recebeu a aprovação
preenche a coluna "Aprovado em".

| Onda | Janela indicativa | Tarefas | Marco | O dono aprova | Aprovado em |
|---|---|---|---|---|---|
| 0 | 10 a 13/12/2026 | TASK-69 | G0 | Este roadmap e as decisões D1 a D6 | |
| 1 | 14/12/2026 a 08/01/2027 | TASK-70 | G1 | Redesign no beta e promoção à produção | |
| 1 | 14/12/2026 a 08/01/2027 | TASK-71 | GD | Design 976 no beta com histórico real e promoção | |
| 1 | 14/12/2026 a 08/01/2027 | TASK-72, TASK-73, TASK-74 | G2 | Regras da inclusão, inventário e caminho de captação | |
| 2 | 11/01 a 22/01/2027 | TASK-75, TASK-76 | G3 | Modelo de dados de vários câmpus e protótipo da inclusão | |
| 3 | 25/01/2027 até a matrícula de 2027/1 | TASK-77, TASK-78, TASK-79, TASK-80 | G4 | Inclusão de Curitiba no beta e promoção | |
| 4 | depois de G4 | TASK-81 | G5 | Modelo de vários câmpus no beta, sem regressão | |
| 4 | depois de G5 | TASK-82 | G6 | Piloto de outro câmpus e decisão de escala | |
| 4 | contínua | TASK-83, TASK-84 | sem marco | Cada lote passa pelo fluxo normal de sandbox | |

A data da matrícula de 2027/1 em Curitiba ainda precisa ser conferida no calendário
acadêmico. A virada de semestre para 2027/1 segue o processo do `REPOSITORIO.md` §4 assim
que a UTFPR publicar as turmas, e a inclusão deve sair com essa oferta já importada.

```
               dez/2026          jan/2027               fev/2027              mar/2027 em diante
Interface      [70 redesign] G1  [76 UX da inclusão] G3 [79 tela] G4          [81 vários câmpus] G5
Design 976     [71 dados e tela] GD
Pesquisa       [72] [73] [74] G2 [75 modelo de dados] G3
Domínio                                                 [77 classificação] [78 oferta do câmpus]
Captação                                                [80 turmas de Curitiba]  [82 piloto] G6 [83] [84]
```

---

## 5. As tarefas

| ID | Tarefa | Onda | Depende de | Marco | Zona de arquivos |
|---|---|---|---|---|---|
| TASK-69 | Épico e este roadmap | 0 | nada | G0 | este arquivo, `Tasks.md`, `CLAUDE.md`, `AGENTS.md`, `REPOSITORIO.md` §5 |
| TASK-70 | Promover redesign e TASK-68 à produção | 1 | G0 | G1 | `src/ui/**` exceto `Checkin.tsx`, `src/ui/novidades.ts` |
| TASK-71 | Curso de Design, matriz 976 | 1 | G0 | GD | `tools/parse_matriz.py`, `tools/parse_turmas_pdf.py`, `tools/validate_matriz_976.py`, `data/design/**`, `src/domain/cursos.ts`, `src/domain/dadosCurso.ts`, `src/domain/ofertas/design.ts`, `src/ui/telas/Checkin.tsx`, `tests/*design*` |
| TASK-72 | Pesquisa das regras de inclusão e enriquecimento | 1 | G0 | G2 | `docs/pesquisa/inclusao-regras.md` |
| TASK-73 | Inventário de câmpus, cursos, matrizes e PPCs | 1 | G0 | G2 | `docs/pesquisa/inventario-cursos.md`, `data/catalogo/**` |
| TASK-74 | Acesso às fontes e generalidade dos parsers | 1 | G0 | G2 | `docs/pesquisa/fontes-e-acesso.md` (testes de parser só em pasta temporária) |
| TASK-75 | Desenho do modelo de dados de vários câmpus | 2 | G2 | G3 | `docs/superpowers/specs/*-multicampus-design.md` |
| TASK-76 | Desenho da experiência da inclusão | 2 | G1, G2 | G3 | `docs/superpowers/specs/*-inclusao-design.md`, protótipo fora de `src/` |
| TASK-77 | Classificação da turma em relação à matriz do aluno | 3 | G3 | G4 | `src/domain/motor/classificacaoOferta.ts` (novo), `src/domain/motor/elegiveis.ts`, `tests/classificacao-oferta*.test.ts` |
| TASK-78 | Oferta consolidada do câmpus | 3 | G3 | G4 | `src/domain/ofertas/**`, `src/domain/dadosCurso.ts` |
| TASK-79 | Tela da inclusão e integração com Grade e Simulador | 3 | TASK-77, TASK-78 | G4 | `src/ui/telas/Inclusao*.tsx` (novos), `src/ui/App.tsx`, `src/ui/novidades.ts` |
| TASK-80 | Todas as Turmas Abertas do Câmpus Curitiba | 3 | G2, G3 | G4 | `tools/parse_turmas_pdf.py`, `tools/validate_turmas*.py`, `data/ofertas/curitiba/**` |
| TASK-81 | Implementar o modelo de vários câmpus | 4 | G4 | G5 | `src/domain/tipos.ts`, `src/domain/cursos.ts`, `src/domain/dadosCurso.ts`, `src/domain/savefile.ts`, `src/ui/App.tsx`, `src/ui/telas/Checkin.tsx`, `data/**` (movimentação) |
| TASK-82 | Piloto de outro câmpus | 4 | G5 | G6 | `data/<câmpus>/**`, `tools/**` |
| TASK-83 | Ofertas dos demais câmpus | 4 | G6 | lote a lote | `data/ofertas/<câmpus>/**` |
| TASK-84 | Matrizes de outros cursos por demanda | 4 | G6 | lote a lote | `data/<câmpus>/<curso>/**`, `tools/validate_matriz*.py` |

---

## 6. Protocolo para sessões paralelas

O objetivo é que várias sessões trabalhem ao mesmo tempo sem que uma desfaça ou atropele o
trabalho da outra. Vale para qualquer agente, de qualquer fornecedor.

**Antes de começar**
1. Ler `REPOSITORIO.md`, este arquivo e o bloco da tarefa em `Tasks.md`. Mudança de
   interface exige também `docs/GUIA-INTERFACE.md`.
2. Rodar `git fetch sandbox` e conferir que as dependências da tarefa estão na
   `sandbox/main` e que o marco anterior tem data na tabela do §4.
3. Conferir que ninguém pegou a tarefa. Os dois comandos abaixo precisam voltar vazios.
   ```bash
   git branch --list "task-NN-*"
   git ls-remote --heads sandbox "task-NN-*"
   ```

**Reservar a tarefa**
4. Criar a branch `task-NN-<descricao>` a partir de `sandbox/main`. A branch existir é a
   reserva, e worktrees do mesmo clone a enxergam. O primeiro commit muda o status da
   tarefa para Em Andamento, mexendo só no bloco dela em `Tasks.md`.
5. Enviar a branch ao sandbox só com autorização do dono.

**Durante o trabalho**
6. Escrever só nos arquivos da zona da tarefa (§5). Precisou de arquivo fora da zona?
   Parar e perguntar ao dono.
7. Pontos quentes aceitam uma branch aberta por vez. São eles `src/domain/tipos.ts`,
   `src/domain/cursos.ts`, `src/domain/dadosCurso.ts`, `src/domain/semestres.ts`,
   `src/domain/savefile.ts`, `src/ui/App.tsx`, `src/ui/telas/Checkin.tsx`,
   `src/ui/novidades.ts`, `tools/parse_matriz.py`, `tools/parse_turmas_pdf.py`,
   `package.json` e `vite.config.ts`. A tabela do §5 já distribui esses arquivos para que
   duas tarefas da mesma onda não peguem o mesmo.
8. Em `Tasks.md`, `REPOSITORIO.md` e neste arquivo, cada sessão edita só o trecho da
   própria tarefa. Isso mantém o merge sem conflito.

**Ao terminar**
9. Rodar `npm test -- --run` e `npm run build`. Tarefa de dados roda também o validador
   correspondente com 0 erros. Tarefa de interface passa pelo checklist do §13 do guia.
10. Mudar o status para Em Revisão e relatar ao dono o que foi feito, o que foi verificado
    e o que ficou de fora.
11. Integrar na `main` do sandbox e promover à produção só por ordem do dono. Marco nunca é
    aprovado por uma sessão sozinha.
12. Commits seguem o protocolo de autoria do `REPOSITORIO.md` §0. Nenhum crédito de IA.

---

## 7. Riscos e perguntas em aberto

- **Mudança de regulamento.** O novo REGRAD pode alterar enriquecimento, prioridade de vaga
  ou carga máxima. As regras ficam em um só módulo de domínio (TASK-77) para que a troca
  seja local.
- **Acesso ao Portal.** Se Turmas Abertas de outros câmpus exigir login de aluno daquele
  câmpus, a captação depende de pessoas de lá ou de autorização da UTFPR. CAPTCHA ou dois
  fatores não se contornam (TASK-63).
- **Prazo da matrícula de 2027/1.** Se a janela for curta, o marco G4 pode sair em duas
  partes. Primeiro os rótulos honestos da TASK-77 nas telas atuais, depois a tela própria.
- **Volume de dados.** Ofertas de todos os cursos de Curitiba multiplicam o tamanho de
  `data/`. O carregamento sob demanda da fase 3 do redesign é o ponto de partida, e a
  TASK-75 decide o recorte por câmpus e semestre.
- **Documentos que só o dono consegue.** Capturas da tela de inclusão do Portal, PPCs que
  não estão no site, históricos de referência de cursos novos e a Consulta da matriz 540.
- **Rótulo errado custa caro.** Dizer que uma matéria conta para a formatura quando ela é
  só enriquecimento leva o aluno a perder uma vaga ou um semestre. Na dúvida a tela diz que
  não sabe, como o relatório de 16/11 já recomendou para o rótulo "eletiva".

---

## 8. Fontes consultadas

- Resolução COGEP nº 81/2019 (RODP), cópia na página do curso de Agronomia de Pato Branco.
  https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/pato-branco/pb-agronomia/documentos/sei_utfpr-0929563-grad-_-resolucao-cogep-rodp.pdf/@@download/file
- Matrícula de veteranos, etapas e intercâmpus. https://www.utfpr.edu.br/secretaria/matricula
- Calendário de matrícula de Pato Branco 2026/2. https://www.utfpr.edu.br/secretaria/pato-branco/calendario-de-matricula
- Wiki de matrícula de veteranos. https://wiki.utfpr.edu.br/doku.php?id=publico:academico:matricula_veteranos
- Comissão do novo REGRAD. https://www.utfpr.edu.br/comissoes/temporarias/novo-regrad
- Cursos de graduação e câmpus. https://www.utfpr.edu.br/cursos/graduacao
- Exemplos de PPC e matriz de outros câmpus.
  https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/pato-branco/pb-engenharia-de-computacao/documentos/ppc-eng-computacao.pdf/@@download/file
  e https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/pato-branco/pb-engenharia-de-computacao/documentos/640-matrizes-curriculares.pdf/@@download/file
- Relatório "Dados institucionais e classificação curricular", 16/11/2026, na pasta do
  Drive `Relatório dados institucionais 2026-11-16`.
- Acervo do Drive `Material Referência Design Nova 976`, conferido em 10/12/2026.

Pontos que a pesquisa inicial não conseguiu ler e que ficam para a TASK-72. A wiki da tela
de inclusão do Portal só tem imagens, e o PDF da instrução de matrícula de Campo Mourão
2026/2 não teve texto extraível.
