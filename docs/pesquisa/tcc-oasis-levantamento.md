# O Oásis como TCC: levantamento de trabalhos correlatos e proposta de enquadramento

Levantamento feito em 11/12/2026, como continuação da TASK-62 do `Tasks.md`. Lá ficaram
registradas as perguntas de pesquisa candidatas e os métodos possíveis. Faltava ver como
outros alunos da UTFPR e da UFPR transformaram um aplicativo em TCC. Este documento
reúne esse levantamento e propõe como o Oásis pode ser apresentado.

Todos os trabalhos listados foram conferidos na fonte, pelos metadados do Repositório
Institucional da UTFPR (RIUT) e do Acervo Digital da UFPR. Os resumos foram lidos, mas os
PDFs completos não. Antes de citar um trabalho no texto do TCC, abra o PDF e confira
método e resultados.

## 1. O que o curso de BSI Curitiba aceita como TCC

A página de TCC do Bacharelado em Sistemas de Informação de Curitiba aceita três formatos
de produto final.

1. **Monografia.** O formato tradicional, com introdução, fundamentação, metodologia e
   resultados.
2. **Artigo.** Texto no formato de publicação científica, com um texto introdutório e
   comprovação de disseminação pública (submissão, aceite ou depósito no arXiv).
3. **Produção Técnica e Tecnológica.** Relatório técnico ou memorial descritivo de uma
   solução concreta, como software, sistema, protótipo ou base de dados. O artefato precisa
   ser demonstrado na defesa.

O terceiro formato foi feito para casos como o Oásis. Ainda assim, vale ler as normas antes
de escolher.

- Regulamento de TCC dos cursos de graduação da UTFPR (SEI 3171226).
- Normas Complementares do BSI, citadas na página como Instrução Normativa (SEI 6474024).
  O Art. 13 trata de validação e convalidação, e o pedido só pode ser feito uma vez.
- Contato do PRATCC do BSI em pratcc-bsi-ct@utfpr.edu.br.

Fonte: https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/curitiba/ct-sistemas-de-informacao/area-academica/tcc

## 2. TCCs da UTFPR

A busca usou a API do RIUT com termos como aplicativo, estudantes, portal do aluno, grade
horária, recomendação de disciplinas, matrícula, atividades complementares e progressive
web app. Não encontrei nenhum TCC da UTFPR que faça o que o Oásis faz, isto é, cruzar
histórico, matriz e oferta do semestre para planejar a matrícula. Os mais próximos estão
abaixo, em três grupos.

### 2.1 Planejamento acadêmico e vida curricular (os mais próximos)

| Trabalho | Curso e câmpus | Ano | O que faz | Relação com o Oásis |
|---|---|---|---|---|
| ÁVILA JÚNIOR, VIAL e HABEGGER. *Recomendação de percurso formativo em um curso de graduação usando ciência das redes*. Orient. Ricardo Lüders, coorient. Thiago H. Silva. [1/38336](https://repositorio.utfpr.edu.br/handle/1/38336) | Eng. de Computação, Curitiba | 2024 | Monta redes de disciplinas e de alunos a partir de históricos, detecta comunidades e recomenda disciplinas. Também aponta disciplinas gargalo. | O correlato mais forte. Mesmo problema de fundo, abordagem oposta. Ele usa dados agregados de muitos alunos, e o Oásis usa só o histórico de um aluno, no navegador. |
| CAMARGO. *Olho na hora UTFPR: aplicação web para gerenciamento de dados de atividades complementares*. Orient. Rogério S. Pozza. [1/41737](https://repositorio.utfpr.edu.br/handle/1/41737) | Eng. de Computação, Cornélio Procópio | 2025 | Site em React e Firebase para o aluno acompanhar o progresso em atividades complementares. | Mesmo tipo de dor (o aluno não enxerga o próprio progresso). Escopo menor e com backend. |
| FROZZA. *Sistema web para controle de atividades complementares da UTFPR*. Orient. Andreia S. Beulke. [1/24605](https://repositorio.utfpr.edu.br/handle/1/24605) | TADS, Pato Branco | 2019 | Sistema em Java e Spring para registrar e pontuar atividades complementares. | Exemplo de TCC de desenvolvimento clássico, com requisitos, modelagem e telas. |
| VERGARA. *Proposta de atualização da interface do portal do aluno da UTFPR a partir de conceitos de UX*. Orient. Geraldo Ranthum. [1/31837](https://repositorio.utfpr.edu.br/handle/1/31837) | Ciência da Computação, Ponta Grossa | 2022 | Pesquisa de usabilidade com usuários do Portal do Aluno e protótipos guiados pelas heurísticas de Nielsen. | Serve de evidência de que o Portal tem problemas de usabilidade, e de modelo para a avaliação de IHC. |
| PINTO. *Implementação de medidas de segurança para o aplicativo UTFPR Mobile Alunos*. Orient. Rogério Ranthum. [1/37324](https://repositorio.utfpr.edu.br/handle/1/37324) | Ciência da Computação, Ponta Grossa | 2025 | Análise estática, refatoração e testes no app oficial, com medição antes e depois. | Modelo de avaliação técnica por métricas. Mostra que o app oficial existe e o que ele cobre. |
| FUNES. *Chatbot para a comunidade acadêmica da UTFPR*. Orient. Ana Cristina B. K. Vendramin. [1/36587](https://repositorio.utfpr.edu.br/handle/1/36587) | **BSI, Curitiba** | 2023 | Chatbot em Rasa que responde dúvidas sobre matrícula de veteranos, estágio e auxílio estudantil. | Do próprio BSI Curitiba e sobre matrícula. Bom para ver o formato que a banca do curso já aceitou. |
| KAMIDA. *Aplicação web para auxiliar alunos da UTFPR na escolha de orientador para TCC*. Orient. Vinícius C. Andrade. [1/15920](https://repositorio.utfpr.edu.br/handle/1/15920) | Ciência da Computação, Ponta Grossa | 2017 | Reúne áreas dos professores e TCCs já defendidos. Usa Kanban e XP. | Mesmo argumento do Oásis. A informação existe, mas está espalhada e o aluno não a encontra. |

### 2.2 Aplicativos para a comunidade universitária

| Trabalho | Curso e câmpus | Ano | O que faz |
|---|---|---|---|
| BATISTA e ANTUNES. *Mapa interno interativo do campus UTFPR-Ct*. Orient. Robson R. Linhares. [1/26526](https://repositorio.utfpr.edu.br/handle/1/26526) | **BSI, Curitiba** | 2021 | Protótipo de mapa interno do câmpus Centro, feito só com software livre. |
| LARA e MARTINS. *Protótipo de sistema de caronas aplicado na UTFPR*. Orient. Nádia P. Kozievitch. [1/9214](https://repositorio.utfpr.edu.br/handle/1/9214) | **BSI, Curitiba** | 2016 | Questionário com a comunidade, modelagem e protótipo de agendamento de caronas. |
| HENRIQUES e BATOCHI. *Dário: aplicativo solidário*. Orient. Ana Cristina B. K. Vendramin. [1/36593](https://repositorio.utfpr.edu.br/handle/1/36593) | **BSI, Curitiba** | 2023 | App iOS e painel web que ligam alunos a ações voluntárias que contam como atividade complementar, com recomendação personalizada. |
| BORGES. *Análise dos processos e gestão do conhecimento do programa de estágio do DAINF*. Orient. Luiz A. Pelisson. [1/32684](https://repositorio.utfpr.edu.br/handle/1/32684) | **BSI, Curitiba** | 2023 | Pesquisa-ação com BPM sobre o estágio do BSI, que conclui pela necessidade de um sistema próprio. |
| VIEIRA. *GuiaUTF: melhorando a experiência de locomoção no campus Ponta Grossa*. [1/37293](https://repositorio.utfpr.edu.br/handle/1/37293) | Ciência da Computação, Ponta Grossa | 2024 | App de navegação no câmpus com comandos de voz. Entrega uma versão inicial. |
| CIUNEK. *Campus alerta: plataforma para gestão de problemas na infraestrutura da UTFPR*. [1/41311](https://repositorio.utfpr.edu.br/handle/1/41311) | TSI, Guarapuava | 2025 | PWA em OutSystems para chamados de manutenção, com Scrum e MoSCoW. O resumo diz que não houve avaliação com usuários. |
| DOTTI. *Aplicativo mobile para divulgação de eventos*. [1/31891](https://repositorio.utfpr.edu.br/handle/1/31891) | TADS, Pato Branco | 2023 | App Android com Firebase para eventos do DCE. |
| PEGORARO. *Sistema web para divulgação de moradia, atividades complementares e vagas de estágios*. [1/31896](https://repositorio.utfpr.edu.br/handle/1/31896) | TADS, Pato Branco | 2023 | Rede social acadêmica para estágio, moradia e atividades. |
| KLEIN. *UniConnection: plataforma inteligente para conexão entre alunos e oportunidades*. [1/41501](https://repositorio.utfpr.edu.br/handle/1/41501) | Eng. Eletrônica, Curitiba | 2025 | Cruza competências dos alunos com requisitos de vagas e notifica os compatíveis. |
| SANTOS. *Desenvolvimento de um sistema web gestor de trabalhos de conclusão de curso*. [1/37286](https://repositorio.utfpr.edu.br/handle/1/37286) | Ciência da Computação, Campo Mourão | 2025 | Gestão das etapas do TCC, com requisitos por entrevista. Código publicado no GitHub. |
| FERREIRA. *Sistema para o gerenciamento do processo de TCC do curso de TSI*. [1/11877](https://repositorio.utfpr.edu.br/handle/1/11877) | TSI, Guarapuava | 2015 | Centraliza documentos, normas e orientadores do TCC. |
| OLIVEIRA. *Controle do TCC para o DAINF da UTFPR*. [1/16824](https://repositorio.utfpr.edu.br/handle/1/16824) | TADS, Ponta Grossa | 2018 | Sistema web responsivo para o professor responsável pelo TCC. |
| VANJURA. *Prototipação de interface para o portal de egressos da UTFPR*. [1/32835](https://repositorio.utfpr.edu.br/handle/1/32835) | TADS, Ponta Grossa | 2022 | Comparação com portais de outras universidades e protótipo no Figma. |

### 2.3 Outros trabalhos da UTFPR que ajudam na fundamentação

- CARDOSO. *Engenharia de dados no apoio à análise dos egressos de um curso de bacharelado em
  sistemas de informação*. Dissertação, PPGCA Curitiba, 2023. Orient. Alexandre R. Graeml.
  [1/33000](https://repositorio.utfpr.edu.br/handle/1/33000). Trata do próprio BSI e da
  fragmentação de dados acadêmicos.
- FUCCI e COELHO. *Experiências profissionais com usabilidade no desenvolvimento de aplicações
  para dispositivos móveis*. BSI Curitiba, 2021. Orient. Sílvia A. Bim.
  [1/34909](https://repositorio.utfpr.edu.br/handle/1/34909). Útil para o capítulo de IHC.
- FILGUEIRA. *Uso de metaheurísticas para a automatização de horários educacionais*. Tese,
  Ponta Grossa, 2026. [1/41952](https://repositorio.utfpr.edu.br/handle/1/41952). Pode
  servir de apoio à parte de montagem de grade, se ela entrar no recorte.
- **Uniapp.** Segundo notícia da UTFPR, o app nasceu como TCC de dois alunos de Engenharia
  de Computação de Curitiba. Não achei o trabalho no RIUT. Se for citar, procure o texto
  original antes. Notícia em https://www.utfpr.edu.br/noticias/ponta-grossa/uniapp-reformulado

## 3. TCCs da UFPR

| Trabalho | Curso | Ano | O que faz | Relação com o Oásis |
|---|---|---|---|---|
| KARLING. *Desenvolvimento de sistema de apoio acadêmico: uma aplicação da lógica fuzzy na recomendação de disciplinas*. Orient. Helio H. L. C. Monte-Alto. [1884/85209](https://acervodigital.ufpr.br/handle/1884/85209) | Computação, Palotina | 2018 | Sistema Athena, que sugere a matrícula com base em desempenho, pré-requisitos e choques de horário. Usa lógica fuzzy e programação lógica. | **O correlato mais parecido de todos.** Questionário mostrou a dificuldade dos alunos na rematrícula. Usou Design-Based Research e validou com especialistas de Computação, Pedagogia e coordenação, além de teste com alunos. É o melhor modelo de método para o TCC do Oásis. |
| PETRIS (com MARQUES). *Sigapp: aplicativo para discentes de graduação da UFPR*. Orient. Rafaela M. Fontana. [1884/71085](https://acervodigital.ufpr.br/handle/1884/71085) | TADS | 2021 | App em React Native que dá acesso móvel ao SIGA da UFPR. UML e Scrum. | Mostra o argumento de "o sistema oficial existe, mas a interface não serve ao aluno". |
| SAQUE. *Organiza UFPR: aplicativo para controle das informações acadêmicas*. [PDF no site do BCC](https://www.inf.ufpr.br/bcc/tcc/2021/2021%20ORGANIZA%20UFPR_Aplicativo%20para%20Controle%20das%20Informa%C3%A7%C3%B5es%20Acad%C3%AAmicas.pdf) | Ciência da Computação | 2021 | Importa o comprovante de matrícula, monta a grade horária e guarda anotações por disciplina. Feito em Flutter. | Próximo do Oásis na ideia de ler um documento oficial do aluno e transformar em ferramenta. O PDF é digitalizado sem camada de texto, então só confirmei título e tema. |
| CUETO *et al.* *UniHub: um aplicativo de gerenciamento universitário*. Orient. Rafaela M. Fontana. [1884/107072](https://acervodigital.ufpr.br/handle/1884/107072) | TADS | 2025 | App Kotlin com backend Spring e PostgreSQL para disciplinas, frequência, notas e trabalhos em grupo. | Liga a desorganização acadêmica à evasão, argumento que o Oásis também pode usar. |
| RIBAS e FARIAS. *Dédalo: sistema de estudo gamificado*. Orient. Alexander R. Kutzke. [1884/85623](https://acervodigital.ufpr.br/handle/1884/85623) | TADS | 2023 | App em Flutter e Firebase para estudo gamificado. | Correlato fraco. Serve só como exemplo de estrutura de TCC de TADS. |

Fora do recorte pedido, mas no mesmo tema, a UFSC tem um TCC sobre aplicativo móvel de
consulta de informações acadêmicas para alunos de graduação
(https://repositorio.ufsc.br/handle/123456789/248374).

## 4. O que esses TCCs têm em comum

Lendo os resumos em conjunto, aparece um roteiro que se repete.

1. **Um problema local e concreto.** Quase todos partem de uma dor do próprio câmpus. O
   aluno não acha a sala, não sabe quem orienta o quê, não vê o progresso nas atividades
   complementares.
2. **Requisitos levantados com o público.** Questionário (caronas, De Grão em Grão, Athena),
   entrevista com o responsável (gestor de TCC de Campo Mourão) ou pesquisa de usabilidade
   (Portal do Aluno).
3. **Descrição da tecnologia e da modelagem.** UML, casos de uso, protótipos de tela,
   escolha de framework e de processo (Scrum, XP, Kanban, MoSCoW).
4. **Um protótipo ou MVP como resultado.**
5. **Avaliação fraca ou ausente.** Este é o ponto mais importante. Vários trabalhos
   entregam "uma versão inicial" e deixam a avaliação para depois. O Campus Alerta declara
   isso no resumo. Os que avaliam de verdade se destacam. O Athena validou com especialistas
   e alunos, o trabalho do UTFPR Mobile mediu antes e depois, e o de percurso formativo
   testou a recomendação contra percursos já concluídos.

Há também lacunas que nenhum dos trabalhos encontrados cobre, e que o Oásis cobre.

- Nenhum cruza histórico, matriz curricular e oferta do semestre ao mesmo tempo.
- Nenhum trata a qualidade dos dados curriculares como problema. Todos supõem que o dado
  da instituição está certo. O Oásis tem validadores com regras documentadas (R1 a R8, M1 a
  M7) porque a fonte oficial tem anomalias.
- Nenhum funciona sem backend e sem guardar dado pessoal. Todos usam Firebase, Spring,
  PostgreSQL ou o banco da universidade. O Oásis processa o histórico só no navegador.
- Nenhum cobre vários cursos com matrizes antigas e novas e equivalências entre elas.

Essas quatro lacunas são o argumento de originalidade do TCC.

## 5. Como o Oásis pode virar TCC

### 5.1 O cuidado principal é o recorte

O Oásis já tem nove matrizes, simulador de formatura, sugestão de grade, avaliações da
comunidade e um épico de expansão em andamento. Um TCC que tente descrever tudo vira
manual de sistema. A banca vai querer uma pergunta, um método e uma avaliação. O resto
entra como contexto.

### 5.2 Três enquadramentos possíveis

**Opção A. Monografia com Design Science Research (recomendada).**
O Oásis é o artefato, e o TCC avalia se ele resolve o problema. É o caminho mais seguro
diante de uma banca de Sistemas de Informação, porque DSR foi criada justamente para
pesquisa com artefatos em SI. O Athena da UFPR fez algo parecido com Design-Based Research
e é o modelo mais próximo.

- Pergunta candidata. *Um sistema que cruza histórico, matriz e oferta reduz o tempo e os
  erros do aluno ao planejar a matrícula, em comparação com o Portal do Aluno e o Grade na
  Hora?*
- Avaliação. Estudo com alunos do BSI em que cada um faz uma tarefa de planejamento das
  duas formas. Mede tempo, erros (matéria sem pré-requisito, choque de horário, matéria que
  não conta para a formatura) e usabilidade pelo questionário SUS. Completa com uma
  validação por especialistas, por exemplo coordenação e professores orientadores de
  matrícula, como fez o Athena.

**Opção B. Produção Técnica e Tecnológica.**
O formato do BSI que mais se parece com o projeto real. O texto vira relatório técnico do
artefato, e a defesa exige demonstração. É o caminho de menor esforço de escrita. O risco é
ficar só descritivo. Para não cair nisso, inclua pelo menos as medições que o projeto já
tem (cobertura de matrizes, validação com 0 erros, auditoria de integralização por curso,
tempo de processamento do histórico) e uma avaliação curta com usuários.

**Opção C. Recorte técnico em qualidade da informação.**
A pergunta deixa de ser sobre o aluno e passa a ser sobre o dado. *Como garantir a
qualidade de dados curriculares extraídos de PDFs oficiais, numa arquitetura sem backend?*
A contribuição é o pipeline de parse e validação, as regras de anomalia aprendidas e a
auditoria entre matrizes. Esse recorte dispensa estudo com pessoas e, portanto, dispensa
Comitê de Ética. Ele aproveita direto o §4 do `Estrategia.md` (dimensões de Qualidade da
Informação) e os docstrings dos validadores.

As opções A e C combinam bem. A pode ser o corpo do trabalho, e C entra como capítulo de
desenvolvimento, já que a confiabilidade do dado sustenta tudo o que o aluno vê.

### 5.3 Esqueleto de capítulos e de onde sai o material

| Capítulo | Conteúdo | Material que já existe |
|---|---|---|
| 1. Introdução | Problema de planejar a matrícula na UTFPR, objetivo, pergunta, justificativa. | Origem do projeto no `Tasks.md` e `Estrategia.md` §2.1 (análise do cenário). |
| 2. Fundamentação | Sistemas de informação acadêmica, qualidade da informação, IHC e usabilidade, local-first e privacidade (LGPD). | `Estrategia.md` §2 a §4, regras de privacidade do `REPOSITORIO.md`. |
| 3. Trabalhos correlatos | As tabelas das seções 2 e 3 deste documento, com uma tabela comparativa de funcionalidades. | Este documento. |
| 4. Método | DSR (Hevner *et al.*, 2004, e Peffers *et al.*, 2007), com as etapas mapeadas para o projeto. Plano de avaliação. | A definir com o orientador. |
| 5. Desenvolvimento do artefato | Requisitos, arquitetura em três camadas, pipeline de dados e validadores, motor de regras, interface. | `Estrategia.md` §1 (RF e RNF), `REPOSITORIO.md` §3, docstrings de `tools/validate_*.py`, `docs/GUIA-INTERFACE.md`. |
| 6. Avaliação | Resultados técnicos e resultados com usuários. | Medições do `Tasks.md` §6 e o estudo novo. |
| 7. Conclusão | Contribuições, limitações, trabalhos futuros. | Épico TASK-69 como trabalho futuro. |

### 5.4 Pontos de atenção

- **Trabalho anterior ao TCC.** O Oásis existe desde julho de 2026, antes do TCC 1. Converse
  com o orientador e o PRATCC sobre como apresentar isso. Uma saída comum é definir que a
  contribuição do TCC é a avaliação e uma parte nova, e tratar o que já existe como ponto
  de partida declarado.
- **Uso de IA no desenvolvimento.** O repositório foi construído com apoio de agentes de IA,
  como o próprio `REPOSITORIO.md` mostra. A regra do projeto de não creditar IA em commits
  vale para o Git. No TCC a situação muda, porque o texto acadêmico costuma exigir
  declarar ferramentas usadas. Verifique a orientação vigente da UTFPR e do curso e combine
  com o orientador como declarar. Isso também pode virar parte do método, se o orientador
  achar interessante.
- **Pesquisa com pessoas.** As opções A e B com estudo de usuários podem exigir submissão ao
  Comitê de Ética via Plataforma Brasil e Termo de Consentimento. Isso leva tempo e precisa
  estar no cronograma do TCC 1. Nenhum histórico real de participante entra no repositório,
  como já diz a regra 2 do projeto.
- **Possíveis orientadores.** Pelo histórico de orientações no RIUT, professores do BSI
  Curitiba com temas próximos incluem Ana Cristina B. K. Vendramin (apps para a comunidade
  acadêmica), Sílvia Amélia Bim (IHC e usabilidade), Nádia P. Kozievitch e Rita C. G.
  Berardi (dados), Alexandre R. Graeml (dados acadêmicos do BSI) e Robson R. Linhares (mapa
  do câmpus). Isso é só um ponto de partida para conversar.

## 6. Próximos passos sugeridos

1. Ler o PDF completo do Athena (UFPR) e do trabalho de percurso formativo (UTFPR). São os
   dois modelos mais próximos de problema e de método.
2. Escolher entre as opções A, B e C e escrever a pergunta de pesquisa em uma página.
3. Levar essa página a um possível orientador junto com o link do site.
4. Ler o regulamento de TCC (SEI 3171226) e as Normas Complementares do BSI (SEI 6474024).
5. Se houver estudo com usuários, preparar a submissão ao CEP ainda no TCC 1.

## 7. Referências de método (a conferir antes de citar)

Estas referências são clássicas da área, mas não foram conferidas na fonte neste
levantamento.

- BROOKE, J. SUS: a "quick and dirty" usability scale. *In*: JORDAN, P. W. *et al.* (ed.).
  *Usability Evaluation in Industry*. London: Taylor & Francis, 1996.
- DRESCH, A.; LACERDA, D. P.; ANTUNES JÚNIOR, J. A. V. *Design Science Research: método de
  pesquisa para avanço da ciência e tecnologia*. Porto Alegre: Bookman, 2015.
- HEVNER, A. R.; MARCH, S. T.; PARK, J.; RAM, S. Design science in information systems
  research. *MIS Quarterly*, v. 28, n. 1, p. 75-105, 2004.
- NIELSEN, J. *Usability Engineering*. San Francisco: Morgan Kaufmann, 1994.
- PEFFERS, K.; TUUNANEN, T.; ROTHENBERGER, M. A.; CHATTERJEE, S. A design science research
  methodology for information systems research. *Journal of Management Information
  Systems*, v. 24, n. 3, p. 45-77, 2007.
- ROMERO, C.; VENTURA, S. Educational data mining: a review of the state of the art. *IEEE
  Transactions on Systems, Man, and Cybernetics, Part C*, v. 40, n. 6, p. 601-618, 2010.
- WAZLAWICK, R. S. *Metodologia de pesquisa para ciência da computação*. 2. ed. Rio de
  Janeiro: Elsevier, 2014.

## Como este levantamento foi feito

- RIUT consultado pela API pública do DSpace (`repositorio.utfpr.edu.br/srv-riut-s01/api`),
  com buscas por aplicativo, estudantes, portal do aluno, grade horária, matriz curricular,
  recomendação de disciplinas, percurso formativo, matrícula, histórico escolar,
  integralização, progressive web app e React. Os TCCs do BSI Curitiba foram filtrados à
  parte.
- Acervo Digital da UFPR consultado pelas páginas de registro. A busca interna do acervo não
  respondeu a acesso automatizado, então os trabalhos da UFPR vieram de busca na web e
  podem não ser todos os que existem.
- Faltou consultar a BDTD e o Google Acadêmico para artigos fora dessas duas universidades.
