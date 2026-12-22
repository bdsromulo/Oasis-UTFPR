# Tier 3 do Oásis, o modo Grade na Hora para todos os cursos

**Data** 20/12/2026
**Tarefa** TASK-96
**Situação** Implementado na branch `task-96-tier-3`. O dono pediu o plano e a execução na mesma mensagem, então as escolhas abaixo que não vieram dele estão marcadas como decisão do assistente e podem ser revistas.

## 1. O que o dono pediu

- Todos os cursos de todos os câmpus na Tier 3, escolhidos já na página inicial.
- A Tier 3 é só a tela de planejamento, com um segundo botão, "Deixe seu Oásis mais completo".
- Sem Oásis Match e sem Sugestão de Grade.
- Filtros sem "Liberadas (pré-requisitos cumpridos)" e sem "Mostrar já cursadas ou convalidadas".
- Simulação de 2027.1 a partir de 2026.1, e uma avaliação de quanto 2025.1 ajuda.
- O segundo botão mostra o que o Oásis oferece e leva ao envio da matriz e do histórico, com as regras e o caminho do curso até entrar.

## 2. Cobertura real da base

A base tem os quatro semestres (2025.1 a 2026.2) de Curitiba. Os outros 12 câmpus nunca foram coletados, e as Turmas Abertas deles ficam atrás do login do Portal.

| | Cursos | Situação |
|---|---|---|
| Curitiba | 39 com turma | Entram agora |
| Outros 12 câmpus | 141 | Aparecem na lista, sem turmas, até a coleta |

Quatro códigos de Curitiba não têm turma em nenhum semestre e não são cursos de graduação abertos (Espanhol e três técnicos integrados). Comunicação Institucional também está vazio. Os cinco ficam fora da lista.

O câmpus novo entra sem mexer em código. Publicada a pasta `data/ofertas/<câmpus>/<semestre>/`, basta rodar `tools/gerar_catalogo_cursos.py`.

## 3. Quanto 2025.1 ajuda a prever 2027.1

Medição com `tools/medir_previsao_oferta.py`, que usa semestres já ocorridos. Cada linha conta pares de curso e matéria em Curitiba e mostra quantos abriram em 2026.2.

| Abriu em 2025.2 (mesma paridade) | Abriu em 2026.1 (anterior) | Voltou em 2026.2 |
|---|---|---|
| sim | sim | 95% |
| não | sim | 53% |
| sim | não | 29% |
| não | não, só em 2025.1 | 12% |

Três conclusões.

1. Espelhar só o semestre de mesma paridade acerta 85% das matérias e cobre 87% do que abriu. Somar o semestre anterior sobe a cobertura para 93%. O semestre que mais falta hoje na projeção é 2026.2, e não 2025.1.
2. Matéria que só abriu em 2025.1 quase não volta. Misturar 2025.1 na lista pioraria a previsão.
3. 2025.1 ajuda em duas coisas. Ele mostra a matéria que só abre em semestre ímpar, que sem ele parece descontinuada. E confirma horário. O horário que se repetiu em dois semestres seguidos volta em 74% dos casos, e o que apareceu num só voltou em 15% a 36%.

## 4. Desenho da simulação

A lista de 2027.1 continua sendo a de 2026.1. Cada matéria ganha uma etiqueta pelo que aconteceu nos quatro semestres.

| Etiqueta | Regra para 2027.1 |
|---|---|
| Muito provável | abriu em 2026.1 e em 2026.2 |
| Provável | abriu em 2025.1 e 2026.1 e em nenhum par |
| Possível | abriu em 2026.1 e não em 2026.2, fora do caso acima |
| Possível | não abriu em 2026.1 e abriu em 2026.2 |
| Improvável | só abriu em 2025 |

Cada etiqueta mostra essa regra com os semestres da própria matéria (`explicarPrevisao`), desde 22/12/2026. Os nomes são os que o dono escolheu nesse dia. Antes eram "Só em semestre ímpar", "Incerta", "Pode abrir" e "Pouco provável".

As duas últimas não estão em 2026.1. Elas entram por um filtro desligado por padrão, com as turmas do semestre mais recente em que abriram. Cada turma diz em quais outros semestres o mesmo horário apareceu.

Vale só para a Tier 3. Simulador de Formatura e Sugestão de Grade não mudam.

## 5. O que a Tier 3 mostra

| Fica | Sai |
|---|---|
| Busca por matéria, código e professor | Minha Situação, Simulador, Match |
| Filtro de turno, de horário e de choque com a grade | Categoria, liberadas, já cursadas, com turma aberta |
| Vagas, vagas de calouros e reserva por turma | Sugestão de Grade |
| Prévia da grade, choque, grades A, B e C | Impacto da grade no curso |
| Copiar relatório, baixar imagem, importar de outro semestre | Selo de eletiva ou obrigatória |
| Ficha da matéria com turmas e histórico de abertura | Layout GNH, aviso do tutorial |
| Consulta a 2025.1, 2025.2, 2026.1 e 2026.2 | Importar histórico nas Configurações |

Nada aparece bloqueado. O que depende de matriz não é desenhado.

## 6. Página inicial

Segue a ideia do dono no desenho de 13/12 (§4). Começa pela escolha de câmpus e curso, e o histórico fica ao lado. Curso mapeado leva a etiqueta "Visão completa" e abre a escolha da matriz. Nenhum curso vem marcado.

Histórico de matriz não mapeada caía em Sistemas de Informação. Agora o arquivo é recusado com a explicação e a orientação de entrar pela lista de cursos.

## 7. Identidade do curso

O código do Portal só é único dentro do câmpus, então o id é `<câmpus>-<código>`, como `curitiba-39`. `DadosCurso` ganha `soOferta` e `campus`, e a matriz desses cursos vem vazia. As preferências e o savefile guardam o id no campo que já existia, sem migração.

## 8. Deixe seu Oásis mais completo

A página traz quatro partes. O que o curso ganha, o que enviar, as regras do envio e as etapas até o curso entrar. O envio usa o e-mail do projeto, que já existe, com assunto e corpo prontos. O site não ganhou formulário novo nem passa a transmitir histórico.

**Pontos que pedem o aval do dono antes de ir ao ar**

1. O texto das regras, que repete o acordo de 13/12 (não vazar, não dar outro uso, descartar assim que possível).
2. A política de privacidade não menciona histórico recebido por e-mail. Falta um parágrafo.
3. O histórico está como opcional. A matriz sozinha já leva o curso à Tier 2.

## 9. Coleta dos outros câmpus

`tools/coletar_turmas_campus.py` aceita `--campus`, com sigla ou `todos`. O dono faz o login e o script percorre os câmpus com a mesma pausa de antes. `tools/publicar_campus.py` converte, valida com 0 erros e publica o que foi coletado.

As sedes Ecoville e Neoville só existem em Curitiba. Nos outros câmpus a sede não é mostrada nem entra na conta de deslocamento.

## 10. Fora do escopo

Histórico lido na Tier 3 para esconder matérias já cursadas (§6 do desenho de 13/12), etiquetas de previsão nas Tiers 1 e 2 e filtro por sede.

## Página inicial, decisão de 21/12/2026

O dono pediu que o histórico volte a ter o destaque da página antiga, com o botão amarelo, sem esconder a entrada dos cursos que só têm turmas.

- **Opção A, adotada agora.** Duas colunas. À esquerda, o cartão do histórico, com o único amarelo da tela, o link de como gerar o PDF, a lista de cursos e matrizes que o histórico lê e o savefile. À direita, o cartão "Sem histórico", com câmpus, busca, lista de cursos e o botão escuro "Entrar sem histórico". No celular o histórico vem primeiro.
- **Opção B, para depois.** O histórico ocupa a largura toda no topo e a escolha de curso vira uma faixa compacta, com a lista aberta só pela busca. Vale quando todos ou quase todos os cursos da UTFPR tiverem matriz no Oásis, porque aí o uso com histórico passa a ser o principal e o histórico é a primeira coisa pedida.
