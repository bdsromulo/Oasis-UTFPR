# Revisão metodológica da classificação de matérias, com a BSI como ponto de partida

Feita em 15/12/2026, na TASK-91. Insumo para a TASK-77 (classificação da turma em relação à matriz do
aluno) e para a retomada da `spike/inclusao`.

## 0. Escopo e método

A revisão cobre como o Oásis lê e usa quatro informações sobre cada matéria.

1. Se o aluno pode pedir a turma na matrícula ou só na inclusão.
2. O tipo da matéria para aquela matriz (obrigatória, 2º estrato, trilha, humanidades, eletiva).
3. A modalidade da turma (presencial, online, híbrida, assíncrona).
4. A relação entre códigos diferentes da mesma matéria (equivalência declarada, curadoria, nome igual).

O ponto de partida foi a BSI. A matriz 981 foi cruzada com as ofertas de 2025/2, 2026/1 e
2026/2 em `data/turmas/`. A 806 entrou como contraste, porque usa a mesma oferta. Depois o
mesmo cruzamento foi feito contra a oferta do câmpus inteiro (`data/ofertas/curitiba/2026-2.json`,
que existe só na `spike/inclusao`) e repetido nas matrizes 962, 844, 968, 978, 973 e 823 para
medir o alcance de cada lacuna. O texto cru do PDF de Turmas Abertas 2026/2 da BSI foi lido
para conferir o que o parser descarta. Nenhum histórico de aluno foi aberto.

A regra de partida é a que o dono definiu em 15/12/2026. **A turma só pode ser pedida na
matrícula quando o código dela aparece na matriz curricular do aluno, como disciplina
própria ou como equivalente explícita. Fora disso, só na inclusão.** O caso de origem é
IF69D turma S11 (Processamento Digital de Imagens), detalhado na seção 5.

## 1. Resumo para decisão

1. **A própria fonte confirma a regra.** A legenda de Tipos de Reserva do PDF de Turmas
   Abertas diz que toda turma, nos três tipos, fica disponível "para todos os cursos que
   tenham a disciplina na matriz curricular". A presença da matéria no PDF do curso não
   basta. IF69D aparece no PDF da BSI e mesmo assim não está na matriz 981 oficial.
2. **A matriz oficial e a coluna Optativa das Turmas Abertas concordam sempre.** Nas três
   ofertas da BSI e na oferta do câmpus inteiro, para 981, 962 e 806, não há nenhuma
   divergência entre o que o PDF da matriz diz e o que a coluna Optativa marca. Todas as
   divergências encontradas vêm da camada de curadoria (`data/anotacoes-981.json`).
3. **O app lê e descarta metade da informação da oferta.** Enquadramento (modalidade),
   tipo de reserva, prioridade de cursos e a coluna Optativa são extraídos pelo parser,
   gravados no JSON e não são usados em nenhum ponto de `src/`.
4. **A equivalência não guarda a origem.** A curadoria acrescenta equivalências à 981 e o
   resultado final fica igual a uma equivalência do PDF. É por isso que o app oferece
   IF69D ao aluno da 981 na matrícula.
5. **O casamento por nome está ativo na oferta.** Na 962 ele transforma IF69D em turma de
   PDI. Na 978 há 8 matérias da matriz cuja turma só é achada pelo nome.
6. **Tudo o que não casa com a matriz vira "eletiva".** Na 823 isso atinge 58 das 176
   matérias ofertadas, na 978 atinge 30, na 844 atinge 28. Pela regra, essas turmas são
   de inclusão, e o crédito como eletiva não está garantido.
7. **A modalidade está invisível e às vezes errada.** A sala "D-PTO" significa aula online
   (regra do dono, seção 6.1), mas o parser grava sede Centro. A regra vale por horário, e
   há turmas híbridas com um dia em sala física e outro em D-PTO. O enquadramento não ajuda,
   porque a própria IF69D S11 está toda em D-PTO e vem rotulada "Presencial". A turma EaD
   sem horário some do planejador.

## 2. As fontes e o que cada uma diz

### 2.1 Matriz curricular (Consulta Curso e Matriz Curricular)

Por disciplina, a matriz dá código, nome, período, conjunto, modelo, aulas semanais, horas
(AD, CHEXT, CHEAD), pré-requisitos e a coluna Equivalentes. O conjunto define o tipo.
Disciplina sem conjunto é obrigatória. Na 981, o 1159 é o 2º estrato, o 1161 é o Ciclo de
Humanidades, do 1162 ao 1173 são as trilhas do 3º estrato e o 1199 é o de eletivas.

A 981 tem 163 disciplinas no arquivo servido. Dessas, 150 vêm do PDF e 13 da curadoria.

| Tipo na 981 | Do PDF | Da curadoria |
|---|---|---|
| Obrigatória (1º estrato) | 34 | 0 |
| 2º estrato (1159) | 10 | 0 |
| Humanidades (1161) | 14 | 2 (ED70U, FCH7XC) |
| Trilhas (1162 a 1173) | 92 | 0 |
| Eletivas (1199) | 0 | 11 |

O PDF da 981 só mostra o conjunto 1199 no rodapé, com a carga total, sem listar as
disciplinas. As 11 eletivas foram acrescentadas a partir de Turmas Abertas e de históricos.
Das 14 equivalências do arquivo, 7 vêm do PDF e 7 da curadoria (EST70B, ES70H, ES81A,
CSM43, IF69D, CSX41 e QB70J).

### 2.2 Turmas Abertas (Portal do Aluno)

O PDF se chama "Disciplinas da Matriz do Curso" e traz, para cada matéria, um cabeçalho com
aulas semanais presenciais, aulas assíncronas e horas extensionistas. Para cada turma traz
estas colunas.

| Coluna | Exemplo | Lida pelo parser | Usada pelo app |
|---|---|---|---|
| Turma | S73 | sim | sim |
| Enquadramento | Presencial, EaD, texto de turma híbrida | sim | **não** |
| Vagas total e calouros | 44, 0 | sim | não |
| Reserva | Sem Reserva, Aberta, Fechada | sim | **não** |
| Prioridade | 1 Sist De Informação, 2 Eng De Computação | sim | **não** |
| Horário | 4M3(CB-105), sede por asterisco | sim | sim |
| Professor | texto | sim | sim |
| Optativa (Observar Equivalências) | Matriz:981 Matriz:962, ou Não | sim | **não** |

Três pontos do texto cru importam para o desenho.

- **A legenda das reservas.** Sem Reserva prioriza só o coeficiente. Aberta e Fechada
  priorizam os cursos da lista e depois o coeficiente. As três se aplicam aos "cursos que
  tenham a disciplina na matriz curricular". O parser filtra essa legenda como lixo de
  cabeçalho. Essas regras valem só na matrícula (ver o quadro abaixo).

> **Regra do dono, registrada em 15/12/2026.** Na inclusão não existe regra de reserva.
> Entram as turmas que ficaram com vaga sobrando, e a vaga vai por ordem de chegada. Tipo de
> reserva, lista de prioridade de cursos e coeficiente deixam de valer nessa etapa. Uma turma
> Fechada para outros cursos na matrícula fica aberta a qualquer aluno na inclusão, desde que
> tenha vaga.
>
> O roadmap (`docs/superpowers/plans/2026-12-10-roadmap-expansao.md` §2.1) e o bloco da
> TASK-76 no `Tasks.md` previam aviso de prioridade menor para quem vem de outro curso e
> filtro por reserva na inclusão. Os dois foram corrigidos na TASK-91, com aprovação do dono
> em 15/12/2026. O Art. 24 continua valendo para a matrícula.
- **A coluna Optativa olha só o código impresso.** Apesar do título "Observar
  Equivalências", ela lista as matrizes em que aquele código exato é optativo. ICSV30
  marca 981 e não marca 806, embora a 806 aceite ICSV30 como equivalente de CSV30. A
  coluna também nunca marca obrigatória nem eletiva. Ela serve como validador do código
  próprio, e não sozinha como classificador.
- **Não existe menção a estrato nem a eletiva.** A distinção entre 2º estrato, trilha e
  humanidades vem só da matriz.

### 2.3 Histórico escolar

O parser do histórico separa Obrigatórias Cursadas, Optativas Cursadas, Resumo Optativas
por conjunto e Resumo Eletiva. Ele registra consignações e guarda o código realmente
cursado quando o Portal o mostra. É a fonte da verdade sobre o que já foi creditado, e
também a melhor evidência de equivalências que a matriz não imprime.

### 2.4 Camada de curadoria

`data/anotacoes-981.json` só acrescenta, e `tools/aplicar_anotacoes.py` falha se a fonte
passar a trazer o mesmo item. O problema está no produto final. `data/matriz-981.json` sai
sem marca de origem, então o app não distingue uma equivalência do PDF de uma levantada de
históricos. Só a 981 tem essa camada.

## 3. Como o sistema funciona hoje

1. `parse_turmas_pdf.py` lê o PDF por coordenadas e grava `data/<curso>/turmas/<sem>.json`.
   A ausência de asterisco no horário vira sede Centro.
2. `criarMapaIdentidade` (`src/domain/motor/identidade.ts`) monta o mapa de código para
   código canônico com as disciplinas da matriz e todos os equivalentes, sem distinção de
   origem. Também monta um índice por nome normalizado.
3. `buscarOfertaParaPlanejamento` (`src/domain/motor/elegiveis.ts`) acha a turma de cada
   disciplina da matriz na ordem código próprio, equivalente de mesmo nome, **qualquer
   oferta de mesmo nome**, demais equivalentes. Turma sem horário é descartada.
4. O segundo laço de `listarElegiveis` percorre o que sobrou da oferta. A matéria herda a
   categoria da disciplina da matriz casada por código ou, na falta dele, **por nome**. O
   que não casa entra com categoria "eletiva".
5. `cumpre` considera a disciplina cumprida por código, por equivalência ou **pelo nome**
   de uma cursada no histórico.
6. A Sugestão de Grade filtra por sede e o detector de conflitos alerta deslocamento entre
   sedes, ambos lendo `horario.sede`.
7. Na `spike/inclusao`, `ofertaComInclusao` trata como matrícula toda turma presente na
   oferta do curso. Do câmpus, só acrescenta como inclusão o que resolve pelo mapa de
   identidade, ou seja por código ou equivalência, inclusive a curada. Nome igual fica de fora.

## 4. Auditoria da BSI

### 4.1 Oferta 2026/2 contra a 981

As 80 matérias da oferta da BSI casam com a 981 de algum modo.

| Como casa | Matérias |
|---|---|
| Código próprio do PDF | 69 |
| Equivalente do PDF (EST70A, de EST70C) | 1 |
| Código próprio da curadoria | 7 |
| Equivalente da curadoria (CSX41, EST70B, IF69D) | 3 |
| Só pelo nome | 0 |
| Fora da matriz | 0 |

Nas 70 que casam pelo PDF, a coluna Optativa concorda em 100% dos casos. Obrigatória nunca
vem marcada como optativa da 981 e toda optativa ofertada vem marcada.

As 8 divergências são todas da curadoria.

| Código | Matéria | Como a curadoria classifica | O que a coluna Optativa diz |
|---|---|---|---|
| IF69D | Processamento Digital de Imagens | equivalente de ICSV30 (2º estrato) | não optativa na 981 (marca só 616 e 543) |
| ED70U | Libras B | humanidades | não optativa na 981 |
| FCH7XC | Presença Africana no Brasil | humanidades | não optativa na 981 |
| DIN83A | Projeto de Interfaces e Experiências Digitais | eletiva | sem marca |
| FCH7SB | Tecnologia e Sociedade | eletiva | sem marca |
| FCH7SD | Sociedade e Política no Brasil | eletiva | sem marca |
| FCH7XE | Políticas Públicas | eletiva | sem marca |
| GE70H | Gestão Financeira | eletiva | sem marca |

Nas eletivas a falta de marca é esperada, porque a coluna não trata de eletiva. As
divergências que contradizem a fonte de fato são IF69D, ED70U e FCH7XC.

Em 2026/1 o quadro se repete com 9 divergências, todas curadas (entram GEE74F e QB54B). Em
2025/2 são 16, todas curadas (entram as equivalências CSM43, ES70H, ES81A e QB70J e as
eletivas GE79A, GEE73F, GEE74F, MAT7T1 e QB7AH).

### 4.2 A mesma oferta lida pela 806

| Como casa | Matérias |
|---|---|
| Código próprio | 9 |
| Equivalente do PDF | 60 |
| Fora da matriz | 11 |

O aluno da 806 alcança quase tudo por equivalência, o que confirma que a equivalência
explícita precisa valer para a matrícula. Por isso mesmo, a coluna Optativa diverge em 33
casos. Ela não marca 806 em ICSB41, ICSV30, ICSR41 e outras optativas que a 806 alcança
por equivalente.

As 11 fora da matriz (EDU70K, EST70B, FCH7PC, FCH7SB, FCH7SD, FCH7XE, GE70H, GEE7E1, GEE7G1,
ICSX41 e MAT7C1) aparecem hoje para o aluno da 806 com o rótulo "eletiva". Entre elas estão
ICSX41 (o TCC 2 da 981) e MAT7C1 (Cálculo 1 da matriz nova).

### 4.3 Coluna Optativa contra a matriz, no câmpus inteiro

Na oferta de 2026/2 do câmpus (1.162 matérias), para 981, 962 e 806, não há nenhum código
marcado como optativo da matriz que esteja fora dela, nem nenhuma obrigatória marcada como
optativa. As únicas disciplinas de conjunto ofertadas sem marca são 11 entradas da curadoria
da 981, sendo 2 de humanidades e 9 de eletivas.

Isso transforma a coluna Optativa num validador gratuito para toda importação de matriz e
de oferta.

## 5. Processamento Digital de Imagens e os casos parecidos

### 5.1 Como PDI está em cada matriz

| Matriz | Código da disciplina | Equivalentes impressos no PDF | IF69D na matrícula |
|---|---|---|---|
| 806 (BSI antiga) | CSV30 | ICSV30, IF69D, IF6BM | sim |
| 844 (Eng. Comp. antiga) | CSV30 | ICSV30, IF69D, IF6BM | sim |
| 981 (BSI nova) | ICSV30 | nenhum (IF69D só pela curadoria) | não |
| 962 (Eng. Comp. nova) | ICSV30 | nenhum | não |
| 973 (Mecatrônica nova) | ELTD2 "Processamento de Imagens" | CSV30 | não |

A turma IF69D S11 de 2026/2 é Fechada, com prioridade para Eng. de Computação, Eng.
Eletrônica e Sist. de Informação, e a coluna Optativa marca só as matrizes 616 e 543.

| Situação | 981 | 962 |
|---|---|---|
| Regra do dono | só inclusão | só inclusão |
| App em produção | turma de ICSV30 na matrícula, pela equivalência curada | turma de ICSV30 na matrícula, pelo nome |
| `spike/inclusao` | matrícula, porque está na oferta do curso | descartada, porque não resolve por código |

Os dois caminhos de hoje erram na mesma direção. A spike erra nas duas matrizes, cada uma de
um jeito.

### 5.2 Casos parecidos

**Mesmo nome, código fora da 981 oficial.** São 35 na oferta do câmpus de 2026/2. Os que
mais importam para o planejamento são estes.

| Matéria da 981 | Códigos de outros cursos com o mesmo nome |
|---|---|
| ICSW40 Sistemas Microcontrolados | ELEW31, ELF52, ELN76B, ELT73A, ELT83B |
| ICSW41 Sistemas Embarcados | ELEW32, ELF74 |
| ICSW42 Lógica Reconfigurável | ELEW33, ELTE3 |
| ICSR31 Comunicação de Dados | ELET30 |
| ICSB56 Ciência de Dados | ELN8BA |
| ICSM45 Computação em Nuvem | ELN8AB |
| ICSR47 Redes Sem Fio | ELN84A |
| ICSW4B Eletricidade | ELEB20, ELN81A |
| ELEW41 Robótica | MEC79B |
| MAT7AL Álgebra Linear | MAT74C |
| MAT7GA Geometria Analítica | MAT73C |
| GEE7A1 Fundamentos de Administração | GEE71D |
| ICSX40 e ICSX41 (TCC) | FIS77F, FIS85E, FIS86E |

**Nome parecido.** São mais 61, e a maioria são TCCs e estágios de outros cursos. Os que
merecem atenção são ICSW20 contra ELEW30, ELF61 e ELN8DA (Arquitetura e Organização de
Computadores), ICSW22 contra ELEB30, ELF41 e ELN75B (Circuitos Digitais), ICSV41 contra ELTD5
(Visão Computacional) e ICSI50 contra ELT84A (Introdução à Inteligência Artificial).

Nenhum desses casos pode entrar na matrícula. Na inclusão, o crédito de cada um depende de a
coordenação consignar, e o histórico de alunos que já passaram por isso é a única evidência.

### 5.3 Alcance do casamento por nome nas outras matrizes

| Matriz | Turma da matriz achada só pelo nome | Oferta que herda categoria só pelo nome | Oferta mostrada como eletiva |
|---|---|---|---|
| 981 | 0 | 0 | 0 de 80 |
| 806 | 0 | 0 | 9 de 80 |
| 962 | 0 | 1 (IF69D) | 6 de 150 |
| 844 | 1 (MA72A por MAT7C2) | 2 | 28 de 150 |
| 968 | 2 (ELP65 por ELP62, ELTB8 por ICSR30) | 2 | 16 de 147 |
| 978 | 8 (GEE7E2 por GEE7E1, GEE7F2, GEE7G2, GEE7M2, ELT7AK, ELT7BN, ELT7FA, ELT7FE) | 10 | 30 de 147 |
| 973 | 0 | 0 | 7 de 176 |
| 823 | 1 (MA72A por MAT7C2 e MECP72B) | 3 | 58 de 176 |

O caso da 978 foi conferido em 16/12/2026 (pergunta 6 da seção 9). O parser não perdeu
coluna. As oito disciplinas são optativas de trilha, e não obrigatórias, e as versões
ofertadas têm outro código sem equivalência declarada na 978.

## 6. Modalidade

### 6.1 Regra de leitura da sala D-PTO

Regra registrada pelo dono em 15/12/2026. **A sala "D-PTO" significa aula online.** O
horário existe e é fixo, mas não há sala física. A regra vale para cada horário, e não para
a turma inteira. Uma turma pode ter um dia em sala de verdade e outro dia em D-PTO.

Os dados confirmam a regra e mostram que o enquadramento não é confiável para isso.

- A maioria das turmas que só têm D-PTO vem rotulada como "Presencial". É o caso da
  própria IF69D S11 de 2026/2, que tem todos os horários em D-PTO. Também é o caso de TCCs
  do Design (DIN78A, DI68L), de optativas da Eletrônica (ELTA1, ELTA2, ELTE2, ELTE6) e de
  ELT77D em Controle.
- Turmas mistas existem. GEE74F S73 tem dois horários no CC-205 e dois em D-PTO. Em 2025/2
  ela veio rotulada como turma híbrida, e em 2026/1 a mesma composição veio como
  "Presencial". Na oferta do câmpus há 15 turmas mistas em 2026/1 e 12 em 2026/2, quase
  todas de Administração (GEE71D, GEE72D, GEE73E, GEE73F na turma S63).
- Turmas rotuladas "EaD" com horário também usam D-PTO (ICSE20 S01 e S02, ICSI31 S71,
  ICSXG0 S71, INF71A S01).

Contagem de turmas com D-PTO em 2026/2.

| Fonte | Só D-PTO | Mistas |
|---|---|---|
| Oferta da BSI | 4 | 0 |
| Oferta do câmpus | 23 | 12 |

### 6.2 Modalidade derivada dos horários

Com a regra acima, a modalidade sai da composição dos horários da turma, e o enquadramento
fica como informação secundária.

| Modalidade | Como reconhecer | Exemplos |
|---|---|---|
| Presencial | todos os horários em sala física | quase todas |
| Online síncrona | todos os horários em D-PTO | IF69D S11, ICSE20 S01, ICSI31 S71 |
| Híbrida | parte dos horários em sala física e parte em D-PTO | GEE74F S73, GEE73F S63 |
| Assíncrona | sem horário, com aulas assíncronas no cabeçalho | EST70A (10 turmas), EST70B (2 turmas) |

No cabeçalho, "aulas semanais presenciais" quer dizer aulas com horário, inclusive as
online. A turma toda em D-PTO declara 4 aulas presenciais e 0 assíncronas.

### 6.3 O que o app faz

- Nem o enquadramento nem a sala D-PTO chegam à tela como modalidade. O aluno não sabe que
  a aula é online.
- Todo horário em D-PTO entra com sede Centro, porque vem sem asterisco. A Sugestão de Grade
  exclui a turma quando o aluno desmarca o Centro, e o detector de deslocamento pode acusar
  conflito entre uma aula online e uma aula no Ecoville no mesmo turno. Na turma híbrida o
  erro atinge só os horários online.
- A turma EaD assíncrona some do planejamento, porque `buscarOfertaParaPlanejamento` só
  aceita turma com horário. Ela nunca choca com nada e é justamente a mais fácil de encaixar.
- O validador aceita só Presencial e EaD (regra R6). A turma híbrida veio de um backup do
  Grade na Hora, que não passa pelo validador.
- Os backups em HTML do Grade na Hora usados nas engenharias perdem reserva e a coluna
  Optativa. Hoje isso atinge Controle, Eletrônica e Mecatrônica em 2025/2 e 2026/1, e Eng.
  Comp. em 2025/2. Os backups da BSI e do Design preservam os dois campos.

## 7. Lacunas

| # | Lacuna | Efeito para o aluno | Onde mexer |
|---|---|---|---|
| L1 | Equivalência sem origem | IF69D oferecida à 981 na matrícula | `aplicar_anotacoes.py`, `tipos.ts`, `identidade.ts` |
| L2 | Casamento por nome na oferta | IF69D oferecida à 962, 8 obrigatórias da 978 resolvidas por nome | `elegiveis.ts` |
| L3 | Sobra da oferta vira "eletiva" | 58 matérias rotuladas de eletiva na 823, TCC 2 da 981 como eletiva na 806 | `elegiveis.ts` |
| L4 | Oferta do curso tratada como matrícula na spike | a regra do dono fica invertida | `ofertaComInclusao` |
| L5 | Curadoria de humanidades contrariada pela fonte | ED70U e FCH7XC creditadas como humanidades sem confirmação | `anotacoes-981.json` |
| L6 | Eletivas da 981 dentro da matriz | DIN83A e as demais podem parecer pedíveis na matrícula | `anotacoes-981.json`, classificação |
| L7 | Modalidade invisível | aluno não vê aula online nem turma híbrida | parser, tipos, tela |
| L8 | Horário em D-PTO com sede Centro | filtro de sede e alerta de deslocamento errados, inclusive em turma rotulada "Presencial" | `parse_turmas_pdf.py`, `grade.ts`, `grade-magica.ts` |
| L9 | EaD assíncrona fora do planejamento | Estatística EaD não aparece como opção | `elegiveis.ts`, grade |
| L10 | Reserva e prioridade ignoradas na matrícula | nenhuma noção de chance de vaga na fase em que elas valem. Na inclusão elas não valem, e o que importa é a vaga restante | classificação, tela da inclusão |
| L11 | Coluna Optativa não validada | erro de matriz ou de curadoria passa calado | novo validador em `tools/` |
| L12 | Backups perdem campos | três cursos sem reserva nem marca de optativa em semestres antigos | captação (TASK-74) |
| L13 | `cumpre` aceita nome igual no histórico | risco baixo, porque o histórico registra consignação | `elegiveis.ts` |

## 8. Proposta de modelo para a TASK-77

### 8.1 Uma função de classificação por turma e matriz

Para cada par (turma ofertada, matriz do aluno), a função devolve quatro respostas
independentes.

**Pertencimento**, em ordem de força.

1. `propria` quando o código está na matriz oficial.
2. `equivalente_oficial` quando o código está na coluna Equivalentes do PDF.
3. `equivalente_curada` quando a equivalência só existe na curadoria.
4. `mesmo_nome` quando só o nome bate.
5. `fora` nos demais casos.

**Fase.** Matrícula para `propria` e `equivalente_oficial`. Inclusão para todo o resto.

**Crédito esperado.**

| Pertencimento | Crédito |
|---|---|
| `propria`, `equivalente_oficial` | categoria da disciplina da matriz, garantido |
| `equivalente_curada` | categoria da disciplina da matriz por consignação, com o nível de certeza abaixo |
| `mesmo_nome` | depende da coordenação, nível possível |
| `fora` | eletiva quando a matriz tem carga eletiva, ou enriquecimento curricular |

Pedido do dono em 15/12/2026. O crédito por consignação ganha três níveis, para a tela
diferenciar o caso conhecido do caso incerto.

| Nível | Quando | Exemplo |
|---|---|---|
| Confirmada | há convalidação real conhecida, por histórico ou por relato verificado | IF69D S11 vale como PDI (ICSV30) para as matrizes novas |
| Provável | a curadoria ou o catálogo indicam a equivalência, sem caso confirmado | demais equivalências da `anotacoes-981.json` |
| Possível | nome e carga horária iguais, sem caso confirmado, crédito depende de pedido à coordenação | ELEW31 para Sistemas Microcontrolados |
| Fora da escala | carga ou horas extensionistas diferentes | FCH7XC para FCH7XB, ED70U para EDU70J (negados pela coordenação) |

Critério da coordenação da BSI (16/12/2026). Sem equivalência no sistema, carga horária
diferente ou horas extensionistas diferentes impedem a convalidação. Esses pares saem da
escala e são tratados como disciplina fora da matriz, e não como consignação possível. Os
pares de nome igual e mesma carga continuam dependendo de pedido à coordenação, como no caso
confirmado de Eletricidade.

**Regra geral e aviso na tela (dono, 16/12/2026).** A convalidação direta só existe quando a
equivalência está declarada no sistema, ou seja, na matriz do aluno. Fora disso, alguns casos
podem ser convalidados por pedido à coordenação do curso. O site expressa isso assim.

| Situação | Rótulo | Aviso |
|---|---|---|
| Equivalência declarada na matriz | categoria da disciplina da matriz | nenhum |
| Mesmo nome e mesma carga, sem equivalência declarada (ELEW31 para ICSW40, ELEB20 para ICSW4B) | eletiva | ícone de ajuda (`IconHelp`) que abre a explicação de que a matéria pode ser convalidada junto à coordenação do curso |
| Carga ou extensão diferente (ED70U, FCH7XC) | eletiva | nenhum |

O ícone segue o guia de interface. É `BotaoIconeComDica`, com cor neutra, e o texto completo
abre por clique, em revelação progressiva. A frase curta pode ser "Pode valer como ICSW40 se a
coordenação convalidar". A explicação diz que o crédito como eletiva é o garantido, que a
convalidação depende de pedido por e-mail à coordenação e que ela não acontece quando a carga
horária ou a extensão diferem.

O nível precisa morar no dado, junto da evidência que o sustenta. A camada de curadoria é o
lugar natural, e ela vale para qualquer matriz, e não só para a 981.

**Modalidade.** Presencial, online síncrona, híbrida ou assíncrona, derivada dos horários
pela regra da seção 6.1. Cada horário em D-PTO é online e não tem sede. A sede só vale para
os horários em sala física.

**Vaga.** Depende da fase. Na matrícula contam o tipo de reserva, a posição do curso do
aluno na lista de prioridade e o coeficiente. Na inclusão nenhuma dessas regras vale. A
turma entra se sobrou vaga, e a vaga vai por ordem de chegada. A fonte para essa etapa é o
relatório de vagas restantes (há dois exemplos de 2024/2 no acervo do Drive), e não a coluna
Reserva. A tela da inclusão não deve esconder turma Fechada nem ordenar por prioridade de
curso.

### 8.2 Mudanças de dado

1. Cada equivalente ganha `origem` com valor `pdf` ou `curadoria`. Cada disciplina acrescentada
   pela curadoria ganha a mesma marca. A mudança é no `aplicar_anotacoes.py`, que já sabe a
   origem de tudo o que acrescenta.
2. **Feito na TASK-91.** A regra D-PTO entrou sem mudar o dado. `src/domain/motor/modalidade.ts`
   reconhece o horário online pela sala e calcula a modalidade da turma. O detector de
   deslocamento e o filtro de sedes ignoram os horários online, e as telas mostram "Online".
   A regra está registrada como R10 em `tools/validate_turmas.py`. Se um dia o parser passar
   a gravar a sede vazia no horário online, o módulo continua valendo.
3. Um validador novo cruza a coluna Optativa com a matriz a cada importação. A regra é que
   todo código próprio optativo ofertado precisa vir marcado, e nenhum código marcado pode
   estar fora da matriz ou ser obrigatório nela. O conjunto de eletivas fica de fora da
   checagem. Hoje ele passaria limpo no dado oficial e apontaria só ED70U e FCH7XC, as duas
   humanidades da curadoria.
4. O parser passa a guardar a legenda de reservas com a data do arquivo, para detectar se a
   UTFPR mudar a regra.

### 8.3 Ordem sugerida

1. Marca de origem e validador da coluna Optativa. Não mudam nada na tela e protegem o resto.
2. Função de classificação com testes, cobrindo IF69D na 806, 844, 981 e 962 como casos de
   referência.
3. Trocar o casamento por nome de `elegiveis.ts` pela classificação. O nome passa a gerar só
   sugestão de inclusão.
4. Modalidade no parser, na sede e na tela.
5. Retomar a spike sobre essa função, quando o dono liberar.

## 9. Perguntas para o dono

1. **IF69D para a 962.** Ela não aparece nem na curadoria. Deve aparecer como opção de
   inclusão com o aviso de que o crédito depende de consignação?

   **Resposta do dono (15/12/2026).** Sim. No caso de IF69D a convalidação com PDI (ICSV30,
   turma S73) é conhecida e, segundo um aluno que passou por ela, foi automática. Por isso
   ela entra no nível confirmada da seção 8.1, e as demais consignações ficam como
   provável ou possível.

   **Conferência no acervo.** Dois históricos foram lidos, só nas linhas de PDI.

   - **Aluno da 844 que cursou IF69D.** A matéria aparece sob o código da matriz, CSV30, com
     situação "Crédito Consignado", média 9,6, 2024/2. A linha traz a observação "[disciplina
     IF69D - Fechamento de Turmas - Cursou Disciplina(s) Equivalente(s)]". O quadro de
     disciplinas cursadas por equivalência repete o caso, IF69D para CSV30 na Trilha em
     Processamento Gráfico (961), validado. A consignação foi automática, feita pelo sistema
     no fechamento de turmas, o que bate com o relato do aluno. Na 844, IF69D é equivalente
     explícita de CSV30, então essa é a forma como o Portal registra a matéria cursada pelo
     código equivalente. O parser do histórico já lê essa observação e guarda IF69D como
     código cursado (`acharCodigoOriginal`).
   - **Aluno da 806 que cursou PDI.** A matéria aparece como CSV30, turma S73, 2023/1,
     aprovado por nota, no 2º estrato (947), sem consignação. A turma foi a do próprio
     código, e não a de IF69D.

   Nenhum dos dois é das matrizes novas. Nos cinco históricos da 981 e nos três da 962 do
   acervo, IF69D só aparece em "Disciplinas Matriculadas - 2026/2", turma S11, situação
   Cursando, em dois alunos da 981. A forma como a consignação aparece na matriz nova só vai
   ser vista quando esses históricos forem gerados de novo, depois do fechamento de 2026/2.
2. **Eletivas da 981 (DIN83A, FCH7SB e as demais do 1199).** O aluno da 981 consegue pedir
   essas turmas na matrícula, ou só na inclusão? A resposta decide se o 1199 existe para o
   sistema de matrícula ou só para o crédito.

   **Critério do dono (15/12/2026).** Se o código está na matriz, a matéria pode ser pedida
   na matrícula, seja eletiva ou não. A conferência foi feita contra a Consulta Curso e
   Matriz Curricular da 981, a página da matriz no site do DAINF e as Turmas Abertas da BSI
   (2026/1 e as duas exportações de 2026/2, de 24/07 e de 06/08).

   | Código | Matéria | Na Consulta da 981 | Nas Turmas Abertas da BSI | Na matriz 806 |
   |---|---|---|---|---|
   | ED70U | Libras B | não | 2026/1 e 2026/2 | equivalente de ED70H |
   | FCH7XC | Presença Africana no Brasil | não | 2026/1 e 2026/2 | equivalente de ES70J |
   | DIN83A | Projeto de Interfaces e Experiências Digitais | não | 2026/1 e 2026/2 | equivalente de CSM44 |
   | GEE74F | Comportamento Organizacional | não | só 2026/1 | equivalente de GE73A |
   | GEE73F | Teorias Organizacionais | não | nenhuma | equivalente de GE72A |
   | MAT7T1 | Tópicos Matemáticos 1 | não | nenhuma | equivalente de MA70E |
   | FCH7SB | Tecnologia e Sociedade | não | 2026/1 e 2026/2 | não |
   | FCH7SD | Sociedade e Política no Brasil | não | 2026/1 e 2026/2 | não |
   | FCH7XE | Políticas Públicas | não | 2026/1 e 2026/2 | não |
   | GE70H | Gestão Financeira | não | só a exportação de 06/08 | não |
   | QB54B | Energia e Meio Ambiente | não | só 2026/1 | não |
   | QB7AH | Educação Ambiental | não | nenhuma | não |
   | GE79A | Gestão de Pessoas | não | nenhuma | não |

   - **Na matriz 981.** Nenhum dos 13 códigos aparece na Consulta nem na página do DAINF. A
     Consulta só traz a "Legenda da Eletiva", com 105h, do 4º ao 8º período e pré-requisito
     de estar no 4º período, sem lista de disciplinas. A página do DAINF define eletiva como
     "disciplinas das matrizes de outros cursos que o aluno pode escolher livremente (a
     partir do 4º período)", também chamada de enriquecimento curricular.
   - **Código e nome.** Onde o código aparece nas Turmas Abertas, o nome é o mesmo da
     curadoria. Nenhum vem marcado como optativo da 981.
   - **Pela regra, só inclusão para a 981.** Como nenhum código está na matriz 981, o aluno
     da 981 só pede essas turmas na inclusão. O conjunto 1199 é uma carga a cumprir, e não
     uma lista de disciplinas. A curadoria deveria guardar esses 13 códigos como evidência
     de eletiva ou de humanidade já creditada, e não como disciplinas da matriz.
   - **Matrícula para a 806 em seis casos.** ED70U, FCH7XC, DIN83A, GEE74F, GEE73F e MAT7T1
     são equivalentes explícitas na 806, e isso explica a presença das quatro primeiras no
     PDF de turmas da BSI.
   - **Ponto em aberto.** FCH7SB, FCH7SD, FCH7XE, GE70H e QB54B aparecem no PDF "Disciplinas
     da Matriz do Curso" da BSI sem estar na 981 nem na 806. Nenhuma das fontes explica por
     quê. GE70H entrou entre a exportação de 24/07 e a de 06/08, o que mostra que a lista
     muda durante o semestre. Só um teste na matrícula responde se o Portal deixa o aluno da
     981 pedir essas turmas fora da inclusão.
3. **ED70U e FCH7XC.** A curadoria as coloca nas humanidades da 981, e a coluna Optativa
   diz que não são optativas da 981. Algum histórico mostra como elas foram creditadas?

   **Conferência no acervo (16/12/2026).** Nos cinco históricos da 981 e nos três da 962,
   ED70U não aparece. FCH7XC aparece uma vez, num aluno da 981, turma S02 de 2025/2, com
   situação Cancelado, dentro de "Detalhes das Disciplinas Eletivas". O Portal tratou a
   matéria como eletiva da 981, e não como humanidades. Isso confirma a coluna Optativa das
   Turmas Abertas e contradiz a curadoria, que põe FCH7XC no conjunto 1161. A recomendação é
   tirar ED70U e FCH7XC das humanidades da 981 e tratá-las como eletivas, como as outras
   onze da pergunta 2.

   **Segunda conferência, a pedido do dono (16/12/2026).** A conferência usou a Consulta Curso e
   Matriz Curricular da 981 exportada em 16/12/2026, a de 15/07/2026, as Turmas Abertas de
   2026/1 e de 2026/2 e o quadro de eletivas do histórico citado acima. A matriz traz
   Presença Africana no conjunto [1161], Optativas do Ciclo de Humanidades. O código dessa
   entrada é FCH7XB. Existe uma segunda matéria com quase o mesmo nome, FCH7XC, que é outra
   disciplina.

   | Fonte | FCH7XB, Presença Africana no Brasil: Tecnologia, Trabalho e Cultura | FCH7XC, Presença Africana no Brasil |
   |---|---|---|
   | Matriz 981 (Consulta de 15/07 e de 16/12) | [1161] humanidades, 2 teóricas e 1 prática, 45h, todas extensionistas, sem equivalentes | não aparece |
   | Turmas Abertas 2026/1 | turmas S01 e S02, coluna Optativa marca 981 | turmas S01 e S02, coluna Optativa sem 981 |
   | Turmas Abertas 2026/2 (PDF da BSI) | sem turma | turma S01, 2 aulas, sem horas extensionistas, coluna Optativa sem 981 nem 806 |
   | Histórico de aluno da 981 | não aparece | turma S02 de 2025/2, 30h, em "Detalhes das Disciplinas Eletivas", cancelada |
   | Curadoria (`anotacoes-981.json`) | não mexe, vem do parse da matriz | posta em [1161] com 3 teóricas, 45h e nenhuma hora extensionista |

   Matriz, Turmas Abertas e histórico concordam entre si. Presença Africana é humanidade da
   981 pelo código FCH7XB. FCH7XC não está na matriz, não é marcada como optativa da 981 e o
   Portal a lançou como eletiva.

   A contradição está na curadoria, que diverge das três fontes em três pontos.

   - **Categoria.** Coloca FCH7XC nas humanidades [1161], quando a matriz só tem FCH7XB ali.
   - **Carga.** Atribui a FCH7XC 3 aulas e 45h, que é a carga da FCH7XB. As Turmas Abertas e
     o histórico dão 2 aulas e 30h.
   - **Evidência.** A nota da curadoria diz que ED70U e FCH7XC foram observadas nas Turmas
     Abertas e nos históricos reais. Os oito históricos de 981 e 962 do acervo só mostram
     FCH7XC no quadro de eletivas. A entrada veio do commit da9999d de 26/07/2026, que
     separou a curadoria em camada própria, e provavelmente juntou as duas matérias pelo
     nome parecido e pela mesma professora.

   Há uma tensão menor nas Turmas Abertas. O PDF "Disciplinas da Matriz do Curso" da BSI
   lista FCH7XC em 2026/2 sem que ela esteja na 981. A explicação é a 806, onde FCH7XC é
   equivalente explícita de ES70J.

   Efeito para o aluno da 981. Em 2026/2 não há turma de FCH7XB. Quem cursar FCH7XC recebe
   eletiva, e o Oásis hoje mostra humanidade. Pela regra do dono, FCH7XC é de inclusão para a
   981, e um pedido de consignação para FCH7XB fica no nível possível da seção 8.1, porque
   nome e professora batem e a carga e a extensão não.
   **Existe ligação entre FCH7XB e FCH7XC?** Não foi achada em nenhuma fonte. A busca cobriu
   todas as matrizes em `data/`, a oferta do câmpus de 2026/1 e 2026/2 e os 138 PDFs do
   acervo que não são históricos. Nenhum documento lista uma como equivalente da outra.

   - **Matrizes novas listam as duas lado a lado.** A 962 traz FCH7XB (45h, extensionista) e
     FCH7XC (30h) no mesmo conjunto de humanidades [1080], como optativas separadas. A 978 faz
     o mesmo no [1136]. A 973 põe as duas em conjuntos diferentes ([1224] e [1135]).
   - **As matrizes antigas apontam para FCH7XC.** Na 806 e na 844, ES70J (A Presença
     Africana no Brasil: Tecnologia e Trabalho, 30h) tem FCH7XC como equivalente. Na 708 e na
     823, ES70T (História e Cultura Afro-Brasileira, 30h) também. FCH7XB não aparece como
     equivalente em matriz nenhuma.
   - **Leitura.** São duas disciplinas distintas, e nas matrizes que trazem as duas elas
     somam créditos separados. A FCH7XC é a sucessora das matérias antigas de 30h. A FCH7XB é
     uma versão nova, com extensão. O nome parecido e a mesma professora não bastam como
     evidência de equivalência.

   **Turmas abertas por semestre.** FCH7XB só teve turma em 2026/1 (S01 e S02). Em 2025/2 e
   em 2026/2 só abriu FCH7XC, com S01 e S02 em 2025/2 e S01 em 2026/2. Para 2025/2 a fonte
   são os backups do Grade na Hora de 04/08/2025 da 962, 978, 973, 844 e 823. As três
   primeiras têm FCH7XB na matriz e mesmo assim não a listam, o que indica que ela não abriu
   nesse semestre. Para 2026/1 e 2026/2 a fonte são as Turmas Abertas oficiais.

   **Presença Africana nos 20 históricos do acervo.** A busca cobriu FCH7XB, FCH7XC, ES70J,
   ES70T, ES60E, ES72E e os nomes com "africana" ou "afro". Só três históricos têm a matéria.

   | Matriz do aluno | Código cursado | Semestre | Situação | Quadro do histórico |
   |---|---|---|---|---|
   | 981 | FCH7XC, turma S02, 30h | 2025/2 | Cancelado | Detalhes das Disciplinas Eletivas |
   | 978 | ES70J, turma S01, 30h | 2020/1 | Sem Conclusão (Pandemia) | Enriquecimento Curricular |
   | 973 | FCH7XB, turma S02, 45h extensionistas | 2026/1 | Aprovado por nota | Optativas Cursadas, conjunto 1224 (Unidades Curriculares Extensionistas) |

   Nenhum histórico da BSI tem Presença Africana validada. O caso da 981 foi cancelado, então
   mostra só onde o Portal encaixou a matrícula, sem crédito. O único crédito de fato é o da
   973, com FCH7XB contada no conjunto em que a matriz 973 a lista. Nenhum dos 20 históricos
   mostra FCH7XC creditada como humanidade, o que deixa a curadoria da 981 sem evidência.

   **Resposta da coordenação da BSI (16/12/2026, por e-mail ao dono).**

   - **Presença Africana.** FCH7XC não é convalidada como FCH7XB, porque a versão da 981 é
     extensionista.
   - **Libras.** Se a equivalência não está no sistema, a disciplina não deve ser
     equivalente, principalmente por causa da carga horária. ED70U (30h) não vale como
     EDU70J (45h).

   As duas ficam fora da matriz 981. Para o aluno da 981 são eletivas, só de inclusão. A
   curadoria precisa tirar FCH7XC e ED70U do conjunto 1161. A pergunta sobre orientação geral
   para casos parecidos não teve resposta, e a de IF69D não entrou no e-mail.

   **Libras segue o mesmo padrão.** A humanidade da 981 é EDU70J, Libras, 45h, que está na
   matriz no [1161]. ED70U, Libras B, é outra disciplina de 30h, ligada a Libras 2.

   | Fonte | EDU70J, Libras | ED70U, Libras B |
   |---|---|---|
   | Matriz 981 | [1161] humanidades, 45h | não aparece |
   | Matrizes 806 e 823 | equivalente de Libras 1 (ED70G) | equivalente de Libras 2 (ED70H) |
   | Matriz 844 | equivalente de Libras A (ED70T) | disciplina própria, Libras B, 30h |
   | Turmas Abertas 2026/1 e 2026/2 | oito e nove turmas, todas com a coluna Optativa marcando 981 | S01 e S83 em 2026/1, S83 em 2026/2, nenhuma marca 981 |
   | Histórico de aluno da 981 | cursada pelo próprio código, turma S03 de 2026/1, aprovada por nota, no [1161] | não aparece |
   | Curadoria (`anotacoes-981.json`) | vem certa da matriz | posta em [1161] com 45h |

   **Família Libras completa.** Existem três gerações de código.

   | Código | Nome | Carga | Onde está na matriz | Equivale a | Turmas 2025/2 | Turmas 2026/1 | Turmas 2026/2 |
   |---|---|---|---|---|---|---|---|
   | ED70G | Libras 1 | 30h | 806, 823 | ED60F, ED70T, EDU70J | nenhuma | nenhuma | nenhuma |
   | ED70H | Libras 2 | 30h | 806, 823 | ED60G, ED70U | nenhuma | nenhuma | nenhuma |
   | ED70T | Libras A | 30h | 844 | ED60F, ED70G, ED70V, EDU70J | nenhuma | nenhuma | nenhuma |
   | ED70U | Libras B | 30h | 844 (e equivalente nas 806 e 823) | ED60G, ED70H | nenhuma | S01, S83 | S83 |
   | EDU70J | Libras | 45h | 981, 962, 968, 973, 976, 978 | nenhuma declarada | S01, S02 | 8 turmas | 9 turmas |

   - **Libras A não abre mais.** ED70T só existe na matriz 844. Não tem turma em nenhum dos
     três semestres, nem na oferta do câmpus de 2026. O sucessor dela é EDU70J, que a 844
     aceita como equivalente.
   - **Libras B continua aberta.** ED70U teve turma em 2026/1 e 2026/2. A coluna Optativa
     marca a 844 e matrizes antigas de licenciatura (547, 616, 678, 843, 867, 906, 919), e
     a prioridade vai para as licenciaturas. Ela é o segundo semestre de Libras do modelo
     antigo, ligada a Libras 2.
   - **Libras (EDU70J) é a versão única das matrizes novas.** Tem 45h, junta o conteúdo de
     Libras 1 e A num código só e é a humanidade da 981. A coluna Optativa marca 981 em
     todas as turmas.
   - **Nas matrizes novas não há Libras B.** Nenhuma matriz nova lista ED70U nem declara
     equivalência com ela. Para o aluno da 981, ED70U é matéria fora da matriz, só de
     inclusão e com crédito de eletiva.

   O aluno cursou a disciplina da própria matriz e não houve convalidação. A curadoria repete
   o erro de Presença Africana. Ela pôs ED70U nas humanidades com a carga de EDU70J, quando as
   fontes publicam 30h e não a marcam como optativa da 981.

   **Outros pares de nome igual sem equivalência na 981 (16/12/2026).** O cruzamento da
   matriz 981 com a oferta do câmpus de 2026/1 e 2026/2 achou o mesmo padrão de IF69D em
   duas trilhas. A 806 declarava a equivalência e a 981 deixou de declarar.

   | Código da 981 | Trilha | Abriu em 2026 | Versão que abriu | Na 806 |
   |---|---|---|---|---|
   | ICSW40 Sistemas Microcontrolados, 60h | 1171 | não | ELEW31, 60h, 2026/1 e 2026/2 | CSW40 aceita ELEW31 |
   | ICSW41 Sistemas Embarcados, 60h | 1171 | não | ELEW32, 60h, 2026/1 e 2026/2 | CSW41 aceita ELEW32 |
   | ICSW42 Lógica Reconfigurável, 60h | 1171 | não | ELEW33, 60h, 2026/1 e 2026/2 | CSW42 aceita ELEW33 |
   | ICSW4B Eletricidade, 45h | 1171 | não | ELEB20, 45h, 2026/1 e 2026/2 | não tem a disciplina |
   | ELEW41 Robótica, 75h | 1171 | não | MEC79B, 60h, 2026/1 e 2026/2 | não tem a disciplina |
   | ICSR31 Comunicação de Dados, 30h | 1170 | não | ELET30, 30h, 2026/1 e 2026/2 | CSR31 aceita ELET30 |

   Nenhuma das 11 disciplinas da trilha 1171 (Sistemas Embarcados e Robótica) teve turma
   própria em 2026. O único caminho declarado é ELEW40 por ELN7AB, com 45h, e a trilha pede
   90h. Sem convalidação das versões da Engenharia de Computação, a trilha fica impossível de
   completar pela matrícula. A trilha 1170 (Redes) tem três disciplinas próprias abertas,
   então o caso de ICSR31 é menos urgente.

   **Regra informada pelo dono (16/12/2026).** Essas disciplinas são convalidadas
   manualmente pela coordenação da BSI quando o aluno pede por e-mail. O histórico de um
   aluno da 981 confirma o caso de Eletricidade. A disciplina aparece com o código da 981,
   ICSW4B, situação "Crédito Consignado", 2024/2, contada na trilha 1171. A observação da
   linha é ">> Consignação Manual - Programa de Convalidação", sem turma e sem o código da
   disciplina cursada de fato, que foi a ELEB20 de Engenharia de Computação.

   Há portanto duas formas de consignação no histórico.

   | Forma | Como aparece | Código cursado | Exemplo |
   |---|---|---|---|
   | Automática | "[disciplina CÓDIGO - Fechamento de Turmas - Cursou Disciplina(s) Equivalente(s)]" | presente | IF69D como CSV30 na 844 |
   | Manual | ">> Consignação Manual - Programa de Convalidação" | ausente | ELEB20 como ICSW4B na 981 |

   Consequências para o sistema.

   - A automática só ocorre quando a matriz do aluno declara a equivalência. Sem ela, o
     caminho é o pedido manual à coordenação, e a turma é de inclusão.
   - Para o aluno da 981, os pares da tabela acima entram no nível provável, com a ressalva
     de que o crédito depende de pedido por e-mail. ICSW4B por ELEB20 sobe para confirmada.
   - O parser do histórico só lê a forma automática (`acharCodigoOriginal`). A forma manual
     não traz o código cursado, então a camada de avaliações não consegue ligar a
     experiência à turma real. Vale registrar a observação "Consignação Manual" como
     consignação, mesmo sem código de origem.

   Pares com carga diferente ficam no nível possível. São ICSM45 Computação em Nuvem (60h)
   com ELN8AB (2 aulas), ICSR44 Segurança de Redes e Sistemas (60h) com ELN83A Segurança de
   Redes (2 aulas) e ICSR47 Redes Sem Fio (45h) com ELN84A (2 aulas). As obrigatórias de
   mesmo nome em outros cursos (Álgebra Linear, Geometria Analítica, Arquitetura e
   Organização de Computadores) não pesam, porque a versão da 981 abre todo semestre.

4. **Matérias de mesmo nome.** Devem aparecer na inclusão, mesmo sem nenhuma promessa de
   crédito, ou só quando houver evidência de consignação?

   **Resposta do dono (16/12/2026).** Por ora fica a regra que o site já usa. O casamento por
   nome na oferta continua como está, sem remoção nem mudança de rótulo. A proposta de
   mostrar as turmas de mesmo nome na inclusão com nível de certeza (confirmada, provável,
   possível) e com o aviso de pedido à coordenação fica registrada para quando a inclusão
   for retomada.
5. **Turma EaD sem horário.** Deve entrar no planejamento como item sem horário, que soma
   carga e não ocupa a grade?

   **Resposta do dono (16/12/2026).** Sim. A turma EaD sem horário é uma matéria de verdade,
   não ocupa horário na semana e vale no histórico do mesmo jeito. Ela deve entrar no
   planejamento como item à parte, somando carga e sem ocupar a grade.

   **Conferência nos históricos da 981.** Estatística confirma a regra.

   | Aluno | Código cursado | Turma | Tipo de turma | Semestre | Como entrou |
   |---|---|---|---|---|---|
   | A | EST70A | S61 | S, sem horário | 2025/1 | EST70C, Crédito Consignado automático |
   | B | EST70A | S63 | S, sem horário | 2025/1 | EST70C, Crédito Consignado automático |
   | C | EST70A | S71 | S, sem horário | 2025/2 | EST70C, Crédito Consignado automático |
   | D | EST70A | S71 | em curso | 2026/2 | ainda em "Disciplinas Matriculadas" |

   O histórico marca a turma com o tipo "S - Sem horário" e lança a matéria como a
   obrigatória EST70C, no quadro de equivalentes cursadas. A consignação é automática porque a
   981 declara EST70A como equivalente de EST70C. As turmas S61, S63 e S71 continuam na oferta
   de 2026/2, todas EaD e sem horário, entre as dez turmas de EST70A.

   **Cenário completo das turmas sem horário (16/12/2026).** Base de 2026/2, com as seis
   ofertas por curso tiradas dos PDFs oficiais (904 turmas únicas). O texto cru do PDF foi
   conferido em EST70A e ME79B, e a coluna de horário está vazia de fato. As Turmas Abertas
   dão três sinais independentes por turma. O enquadramento (Presencial, EaD ou o texto longo
   de híbrida), o cabeçalho da disciplina com aulas semanais presenciais e assíncronas, e a
   presença de horário, com a sala.

   | Grupo | Sinais | Turmas em 2026/2 | Exemplos |
   |---|---|---|---|
   | Assíncrona | sem horário, EaD, 0 aulas presenciais e aulas assíncronas acima de 0 | 12 | EST70A (10 turmas), EST70B (2) |
   | Sem aula fixa | sem horário, Presencial, disciplina de TCC | 10 | ICSX41 S73, CSX41 S73, ET79I S01 |
   | Horário não informado | sem horário, Presencial, aulas presenciais acima de 0, sem ser TCC | 1 | ME79B S01 (4 aulas presenciais) |
   | Online síncrona | com horário, todos em sala D-PTO | 17 | ICSE20 S01, ICSI31 S71, DIN78A S01 |
   | Presencial com parte assíncrona | com horário em sala física, aulas assíncronas acima de 0 | 121 | ELT74E S21 |
   | Presencial | com horário em sala física, sem aula assíncrona | 742 | |
   | Anomalia | EaD com horário em sala física | 1 | INF71A S01 |

   Leitura dos grupos.

   - **Assíncrona tem confirmação dupla.** Nas 12 turmas o enquadramento EaD e o cabeçalho
     de 0 aulas presenciais concordam. O histórico ainda marca a turma como tipo "S, sem
     horário". Com os dois sinais juntos a classificação é segura.
   - **Enquadramento sozinho não basta.** Das 17 turmas online síncronas, 12 dizem
     "Presencial". A sala D-PTO decide, como já está na regra R10.
   - **Sem horário não quer dizer assíncrona.** Os TCCs são presenciais por orientação, sem
     aula fixa. ME79B tem 4 aulas presenciais e nenhum horário publicado, o que parece
     informação que falta na fonte.
   - **2026/1 repete o padrão,** com 11 turmas EaD assíncronas e as demais de TCC, mais três
     disciplinas sem horário que não são TCC (QB54B E01, QBI76K S01 e GEE7AA S63). Parte das
     ofertas de 2026/1 veio de backup do Grade na Hora, que não traz as aulas assíncronas.

   **Rótulo proposto.** O termo neutro para o grupo inteiro é "Sem horário na grade". O
   subtipo só aparece quando os sinais confirmam.

   | Subtipo | Regra | Como entra no planejamento |
   |---|---|---|
   | Assíncrona | EaD e 0 aulas presenciais e aulas assíncronas acima de 0 | item à parte, soma carga, sem aviso |
   | Sem aula fixa | Presencial, disciplina de TCC ou estágio | item à parte, soma carga, sem aviso |
   | Horário não informado | qualquer outro caso sem horário | item à parte, soma carga, com aviso de que o horário pode aparecer depois e chocar com a grade |

   **ME79B S01 no Mapa de Professores (17/12/2026).** A turma aparece sem horário no PDF
   oficial da Mecatrônica e no backup do Grade na Hora, com o professor Bruno Bellini
   Medeiros. O Mapa de Aulas e Permanências dele em 2026/2, no Portal do Aluno, não mostra a
   ME79B, nem na lista de disciplinas nem na grade da semana. As outras turmas dele aparecem
   com o horário igual ao das ofertas, como a MEC70G S01 (TCC 2 da Mecatrônica) no sábado de
   manhã em EK-101. A ME79B é da matriz 823, no 9º período, com 60h, e só aparece em 2026/2.
   O sistema não tem horário para ela, e as fontes não dizem se a turma vai acontecer em
   horário combinado ou se o horário falta. Ela fica como "Horário não informado".

   **TCC de Controle e Automação, pela fonte oficial (16/12/2026).** O DAELT mantém um site
   de TCC para Engenharia Elétrica e Engenharia de Controle e Automação, com uma página por
   etapa. A página de TCC 1 aponta para a Instrução Normativa COEAU-CT nº 1, de 26/06/2026,
   publicada no Boletim de Serviço em 10/07/2026 e assinada pelo coordenador do curso. As
   fontes estão no fim desta seção. Os pontos que importam para o Oásis são estes.

   - **O TCC não tem aula.** O Art. 12 diz que não há carga horária computada para a
     disciplina de TCC, "portanto também não há ensalamento", e que os alunos são dispensados
     de aulas presenciais. Isso explica a ET79I, a ET79L, a ET70I e a ELT79A sem horário nas
     três ofertas que temos. As 4 ou 5 aulas presenciais do cabeçalho do PDF não viram
     encontro semanal.
   - **A aula fica na Metodologia Aplicada ao TCC.** É disciplina própria do 8º período nas
     matrizes 708, 709, 978 e 979. Nela o aluno escolhe o orientador e entrega a proposta. Ela
     tem horário em todas as ofertas (ET78I, ET78L e ELT78A).
   - **Na 978 o TCC é uma disciplina só, de dois semestres.** O Art. 6 lista o TCC da 978 e
     da 979 no 9º e no 10º período. A apresentação do departamento diz "Duração: 2 semestres".
     Nas matrizes 708 e 709 são duas disciplinas, TCC 1 no 9º e TCC 2 no 10º. A matriz 978 em
     `data/` registra a ELT79A só no 9º período. Antes de mudar o simulador, falta confirmar se
     o aluno fica matriculado na ELT79A nos dois semestres ou se ela aparece uma vez.
   - **Avaliação parcial.** Na 708 e na 709, o TCC 1 recebe nota numérica. Na 978 e na 979, a
     avaliação parcial recebe conceito ("apto", "apto com mudanças" ou "não apto") pelo menos
     dois meses antes da defesa final.
   - **Sem convalidação.** O Art. 34 proíbe validar ou convalidar o TCC.
   - **Migração de matriz.** Quem migrou depois de aprovar o TCC 1 não refaz a avaliação
     parcial. O orientador registra em ata que a equipe está apta.

   Com isso, nos TCCs de Controle e Automação a falta de horário é a regra do curso, e não uma
   falha da fonte. O rótulo do subtipo era "Horário a combinar", uma inferência sem apoio na
   fonte. Em 17/12/2026 o dono decidiu trocar por "Sem aula fixa", que descreve o que a norma
   e o PDF mostram. Nos outros cursos, a regra equivalente ainda não foi lida em fonte oficial.

   Fontes, acessadas em 16/12/2026.

   - Site de TCC do DAELT, página de TCC 1.
     https://nupet.daelt.ct.utfpr.edu.br/tcc/engenharia/tcc1.html
   - Páginas irmãs, com prazos de 2026/2.
     https://nupet.daelt.ct.utfpr.edu.br/tcc/engenharia/metodologia.html e
     https://nupet.daelt.ct.utfpr.edu.br/tcc/engenharia/tcc2.html
   - Instrução Normativa COEAU-CT/UTFPR nº 1, de 26/06/2026, SEI nº 5797729, processo
     23064.015686/2026-31. Link no site, em "Regulamentação do Trabalho de Conclusão de Curso".
   - Apresentação "Trabalho de Conclusão de Curso, comparação de matrizes" (2026), dos
     professores responsáveis pelo TCC do DAELT. Link no site, em "Mudança de matriz".

   **O que muda no app.** `buscarOfertaParaPlanejamento` e `listarElegiveis` deixam de
   descartar turma sem horário. Ela aparece numa lista abaixo da grade, soma na carga do
   semestre e no limite de carga máxima, não entra na verificação de choque e leva o rótulo
   de assíncrona, de sem aula fixa (TCC e estágio) ou de horário não informado. A EST70A aparece como
   alternativa à EST70C, ao lado das turmas presenciais.
6. **Controle 978.** Vale pedir a alguém do curso que confirme se GEE7E2, GEE7F2, GEE7G2 e
   GEE7M2 estão de fato sem turma própria.

   **Conferência no acervo (16/12/2026).** O PDF da matriz 978 traz GEE7E2, GEE7F2, GEE7G2,
   GEE7M2, ELT7AK, ELT7BN, ELT7FA e ELT7FE e não cita nenhum dos códigos ofertados no lugar
   delas. O parser leu certo.

   | Disciplina da 978 | Trilha | Carga | Versão ofertada em 2026 | Carga da ofertada |
   |---|---|---|---|---|
   | GEE7E2 Fundamentos de Empreendedorismo | 1137 | 30h, 15h EaD | GEE7E1 | 2 aulas presenciais |
   | GEE7F2 Fundamentos de Finanças | 1137 | 60h, 15h EaD | GEE7F1 | 4 aulas presenciais |
   | GEE7G2 Fundamentos de Gestão de Pessoas | 1137 | 45h, 15h EaD | GEE7G1 | 3 aulas presenciais |
   | GEE7M2 Fundamentos de Marketing | 1137 | 45h, 15h EaD | GEE7M1 | 3 aulas presenciais |
   | ELT7AK Sensores Inteligentes | 1139 | 45h, 15h EaD | ET7GN, ELT8AB | 4 e 3 aulas |
   | ELT7BN Controle de Carga em Sistemas Elétricos | 1147 | 60h | ET7EB | 4 aulas |
   | ELT7FA Inversores e Retificadores PWM Trifásicos | 1149 | 60h, 15h EaD | ET7BM | 4 aulas, só 2026/2 |
   | ELT7FE Lógica Reconfigurável | 1149 | 60h, 15h EaD | ELEW33, ELTE3 | 4 aulas |

   - **Versões com parte EaD.** Os códigos da 978 têm parte da carga a distância. As versões
     ofertadas são presenciais, com a mesma carga total, exceto ET7GN, que tem 4 aulas
     contra 45h.
   - **Indício de equivalência institucional.** As matrizes 962, 968 e 973 declaram GEE7F1 e
     GEE7F2 como equivalentes. A 978 não declara.
   - **Trilha 1137 travada.** A trilha Empregabilidade e Empreendedorismo pede 135h. Das 11
     disciplinas dela, só GEE7G4 (45h) e QBI7CA (30h) abrem com código próprio. As outras três
     trilhas têm turmas próprias suficientes.
   - **Pela regra do dono.** Para o aluno da 978, as versões ofertadas são de inclusão e
     contam como eletiva. Como nome e carga total batem, levam o ícone de ajuda da seção 8.1.
     Hoje o site as casa pelo nome e mostra a categoria da trilha, comportamento que fica
     como está por ora (pergunta 4).
   - **Em aberto até 18/12/2026.** Só a coordenação da 978 confirmava se convalida GEE7E1,
     GEE7F1, GEE7G1 e GEE7M1 para a trilha 1137.

   **Resposta da coordenação de Controle e Automação (18/12/2026).** O Prof. Marcelo de
   Oliveira Rosa respondeu por e-mail, pela conta da coordenação.

   - **Vocabulário.** "Equivale" quer dizer que o processo é automático. "Convalida" quer
     dizer que o aluno pede por e-mail à coordenação. Com isso, os três níveis da seção 8.1
     ganham nome oficial nos cursos do DAELT. Equivalência é o nível confirmado. Convalidação
     é o nível que depende de pedido.
   - **GEE7E2, GEE7F2, GEE7G2 e GEE7M2.** São convalidadas pelas versões de final 1 (GEE7E1,
     GEE7F1, GEE7G1 e GEE7M1). O DAGEE planejou as duas versões como a mesma disciplina, com
     formato diferente (com ou sem horas EaD). O aluno pede a convalidação manual, e isso já
     acontece. As duas trilhas que têm essas disciplinas são a 1137, de Controle e Automação,
     e a 1142, de Elétrica.
   - **Por que não é automático.** A 962 declara GEE7F1 equivalente a GEE7F2. Se a 978
     declarasse o caminho inverso, o grafo de equivalências entre matrizes teria um ciclo, e
     a coordenação não sabe o efeito disso no sistema.
   - **Quando pedir.** As convalidações manuais são normais nas engenharias do DAELT. O aluno
     manda um e-mail simples à coordenação assim que a disciplina cursada aparece no
     histórico escolar. O boletim não serve, porque o documento oficial é o histórico.
   - **Pares de eletrônica.**

     | Relação informada | Tipo |
     |---|---|
     | ET7GN equivale a ELT7AK (Sensores Inteligentes) | automático |
     | ET7GN é convalidada por ELT7AM (Sensores Inteligentes) | por pedido, equivalência ainda a lançar no sistema |
     | ET7GN é convalidada por ELT8AB | por pedido |
     | ET7EB equivale a ELT7BN (Controle de Carga) | automático |
     | ELT7FE é convalidada por ELEW33 e ELTE3 | por pedido, a coordenação soube desses códigos do DAELN pelo e-mail |

   - **Fora da resposta.** ELT7FA (Inversores e Retificadores PWM Trifásicos), ofertada como
     ET7BM, não foi citada.
   - **Muitos outros casos.** O coordenador avisou que provavelmente há muitas outras
     disciplinas no mesmo padrão e se ofereceu para tirar dúvidas.

   **O que isso muda no Oásis.**

   - **Equivalência declarada na matriz antiga.** Conferido no PDF da Consulta da 978 em
     18/12/2026. ELT7AK e ELT7BN estão com a coluna Equivalentes vazia, e o parser leu certo.
     A declaração fica na Consulta da 708, a matriz antiga de Controle e Automação. Lá ET7GN
     tem ELT7AK como equivalente, e ET7EB e ET7EE têm ELT7BN. A 708 tem 149 disciplinas com
     equivalente declarado.
   - **Direção da equivalência.** Na Consulta, a linha "disciplina D, equivalente E" quer
     dizer que o aluno daquela matriz cumpre D quando cursa E. O caso segue a regra que o
     dono já usava. Código novo vale para matriz antiga, e código antigo não vale para
     matriz nova. A matriz antiga declara o código novo como equivalente, e a matriz nova
     não declara o código antigo. Para o aluno da 978, a ET7GN é inclusão, e a regra de
     matrícula está certa. Não é preciso perguntar à coordenação.

     | Antiga para nova | Antiga declara código novo | Nova declara código antigo |
     |---|---|---|
     | 806 para 981 | 117 | 0 |
     | 844 para 962 | 160 | 1 (ELF81←EEC46) |
     | 823 para 973 | 76 | 0 |
     | 708 para 978 (PDF) | 149 linhas com equivalente | ELT7AK e ELT7BN sem equivalente |

     A exceção da 962 é declaração explícita da matriz nova e vale pela regra da seção 1.
     Correção de 20/12/2026. Esta tabela contava três declarações da 981 (CSX41, ES70H e
     CSM43) que são da nossa curadoria. O PDF da 981 não as traz.
   - **Códigos fora dos nossos dados.** ELT7AM e ELT8AB não aparecem em nenhuma matriz de
     `data/`. Devem ser de Elétrica, curso que o Oásis não cobre.
   - **GEE7x1 e ELEW33/ELTE3 para a 978.** Saem do nível "possível" e vão para
     "convalidação confirmada pela coordenação, por pedido". Pela regra do dono da seção 8.1,
     a categoria continua eletiva até o pedido, com o ícone de ajuda. O texto do ícone pode
     ficar mais firme nesses casos, porque a coordenação confirmou que convalida.
   - **Camada de dados.** Guardar essas confirmações pede a marca de origem nas equivalências
     (TASK-77), com três valores. Matriz oficial, convalidação confirmada pela coordenação e
     possível por nome e carga. Nada foi gravado em `data/` ainda.

## 10. Equivalências em todos os cursos

Auditoria de 18/12/2026, feita a pedido do dono sobre as nove matrizes de `data/` e as ofertas
de 2025/2, 2026/1 e 2026/2. O objetivo foi achar o que as regras já firmadas não resolvem, para
levar às coordenações. As perguntas e os rascunhos de e-mail estão em
`docs/pesquisa/perguntas-coordenacoes.md`.

### 10.1 Regras usadas como base

1. **Matrícula.** Só vale código listado na matriz do aluno, como disciplina própria ou
   equivalente declarada.
2. **Sentido.** Código novo vale para matriz antiga. Código antigo não vale para matriz nova.
   Novo vale entre novas e antigo vale entre antigas, quando declarado.
3. **Sem declaração.** A matéria é eletiva. Com nome e carga iguais, continua eletiva e ganha
   o ícone de convalidação por pedido.
4. **Carga diferente.** Impede a convalidação por pedido (resposta da BSI, 16/12/2026).
5. **Vocabulário do DAELT.** "Equivale" é automático e "convalida" é por pedido (resposta da
   978, 18/12/2026).

### 10.2 O que as regras já resolvem

- **Matriz antiga que declara código novo.** São 353 declarações nas três antigas, e todas
  valem pela regra 2. Muitas têm carga diferente da disciplina da matriz, como CSD41 (45h)
  cumprida por ELTE2 (60h). Como estão declaradas, valem.
- **Código de 708 oferecido para a 978.** ET7GN, ET7EB e ET7BM são da matriz antiga. Para o
  aluno da 978 são inclusão, pela regra 2.
- **Trilha 1171 da 981.** As turmas de outros cursos com nome e carga iguais (ELEW31, ELF52,
  ELN76B, ELEW32, ELF74, ELEW33, ELTE3, ELEB20) seguem a regra 3. O caso ICSW4B ← ELEB20 já
  foi visto num histórico.
- **Pares com carga diferente.** Exemplos são ELEW41 (75h) contra MEC79B (60h) e MA72A (60h)
  contra MAT7C2 (90h). Pela regra 4 não convalidam por pedido.

### 10.3 Onde a fonte contraria a regra do sentido

Matrizes novas declaram códigos antigos 35 vezes. A 968 concentra 30 delas (EEX11, EEE31,
EL71E, CSW40 e outras), a 973 tem 3 e a 962 tem 2. Nenhuma tem turma aberta em 2026/2.

Correção de 20/12/2026. A versão anterior contava 38 e incluía três casos da 981. Eles são da
nossa curadoria (`data/anotacoes-981.json`) e não estão no PDF oficial, conferido na versão de
16/12/2026.

| Matriz | Disciplina | Código antigo da curadoria | Aberto em 2026/2 |
|---|---|---|---|
| 981 | ICSX41 Trabalho de Conclusão 2 | CSX41 | sim, em todos os semestres que temos |
| 981 | ICSM46 Programação para Dispositivos Móveis | CSM43 | não |
| 981 | FCH7FB Fundamentos da Ética | ES70H | não |

Leitura proposta. A declaração explícita da matriz nova vence a regra geral do sentido, porque
a regra 1 diz que código listado vale. Essas declarações parecem servir à migração de quem
cursou a versão antiga.

Os três casos da 981 seguem outra regra. Pela decisão do dono de 20/12/2026, a curadoria diz
como a matéria conta e não abre a matrícula. O CSX41 é exceção. Para o dono, em 20/12/2026, TCC é
sempre de matrícula, porque não tem aula nem vaga que sobre para a inclusão. O app trata a turma
de CSX41 como de matrícula para o aluno da 981. Se cursada, ela conta como ICSX41.

### 10.4 Achados que viram pergunta

| # | Curso | Achado |
|---|---|---|
| A1 | BSI 981 | EST70B Noções de Estatística abre com 2 aulas assíncronas (30h). A nossa curadoria a trata como equivalente de EST70C (60h), com 60h. O PDF da 981 só declara EST70A (corrigido em 20/12/2026) |
| A2 | BSI 981 e 962 | ICSL40 e ICSL41, as duas disciplinas da trilha de Linguagens de Programação, não abriram em nenhum dos três semestres |
| A3 | BSI 806 | MA70E Tópicos Matemáticos e GE72A Teorias Organizacionais são obrigatórias. Nem elas nem as equivalentes declaradas abriram em 2026/1 e 2026/2 (MAT7T1 e GEE73F só em 2025/2) |
| A4 | Eng Comp 844 e Mecatrônica 823 | MA72A Cálculo 2 (60h) não abriu. Das equivalentes, só MA72H abriu, e só em 2025/2. MAT7C2 e MECP72B (90h) abrem todo semestre sem declaração. MA73A e MA73B (Cálculo 3) estão iguais |
| A5 | Eng Comp 844 | A trilha de Sistemas Embarcados (CSW43 a CSW55, EES41) não abriu em nenhum dos três semestres |
| A6 | Mecatrônica 973 | O conjunto 1121 tem MEC7AF e MEC7AP (Programação de Robôs, 30h) e MEC7AJ e MEC7AQ (Manufatura Avançada, 60h). Só os códigos AF e AJ abrem. Parecem versões duplicadas, como GEE7x1 e GEE7x2 |
| A7 | Controle 978 | GEE7A2 ← GEE7A1 e GEE7E6 ← GEE7E5, da trilha 1137, ficaram fora da resposta de 18/12/2026 |
| A8 | Todos os cursos novos | Pares de mesmo nome e carga entre matrizes novas, sem declaração. Sem contar códigos antigos e casos já respondidos, são 9 na 981, 3 na 962, 8 na 968, 1 na 973 e 8 na 978. A regra 3 já os trata. A confirmação da coordenação deixaria o ícone de ajuda mais firme |

Prioridade do dono, 18/12/2026. O foco são as matrizes novas e os cursos de matriz única.
Os achados de matriz antiga (A3, A4, A5) saem da lista. A convalidação entre matérias novas
(A7, A8) fica em aberto, tratada pela regra 3. A6 se resolveu pelos dados (seção 10.5). Nenhum
e-mail sai agora. A1 e A2 ficam anotados em `perguntas-coordenacoes.md`.

### 10.5 Achados internos, sem pergunta

- **Nomes embaralhados.** Cerca de 50 códigos têm o nome com palavras fora de ordem em uma das
  matrizes, como "programacao e para dispositivos moveis sem fio" para ICSM46. É efeito da
  leitura de nome em duas linhas no parser. Prejudica o casamento por nome e a regra 3.
- **Matriz 708 fora de `data/`.** Sem ela, o app não sabe que os códigos ET7xx são antigos.
  Para aplicar a regra 2 na 978, vale gerar a 708 ou ao menos a lista dos seus códigos.
- **Carga que conta é a do destino.** Conferido em 18/12/2026 num histórico da 981 de aluno
  que veio da 844, cruzando nota e frequência com o histórico da 844. As 13 consignações
  de 2024/2 que vieram da 844 entram com o código e a carga da 981. O caso decisivo é
  MA71B (Geometria Analítica e Álgebra Linear, 90h), que virou MAT7GA (60h) e MAT7AL (60h),
  com a mesma nota e frequência, somando 120h. Nas outras 11 a carga era igual nos dois
  lados. Duas consignações (ICSG10 e GEE7A1) não vieram da 844. Já a matéria que entra como eletiva, sem disciplina de destino, fica com a carga de
  origem (EEX11 45h, FI71S 60h, FI72N 30h). Regra para o app. Matéria convalidada ou
  equivalente soma a carga da disciplina da matriz do aluno. Eletiva soma a carga cursada.
- **Versões EaD na 973.** MEC7AP e MEC7AQ têm a carga toda a distância e são as versões EaD de
  MEC7AF e MEC7AJ, no conjunto 1121. Só as presenciais abrem hoje. Convém o app tratar cada
  par como alternativa, para não somar as duas na trilha.
- **Design 976.** Não teve achado.

## 11. Reprodução

Os números deste relatório saíram de três scripts de auditoria rodados fora do repositório,
em pasta temporária, sobre os JSON de `data/`. Os critérios são os da seção 3. Se a
TASK-77 for adiante, vale transformar a auditoria da seção 4 em ferramenta de `tools/`, ao
lado do validador da coluna Optativa.
