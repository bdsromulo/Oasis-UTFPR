# Tela de curso não mapeado (TASK-113)

## Por quê

Quem sobe o histórico de um curso que o Oásis não conhece recebe hoje um erro vermelho e tende a largar o site. O dono pediu em 29/12/2026 que a pessoa seja levada a uma tela que explique isso, convide a mapear o curso e deixe usar a grade sem enviar nada.

## O que a tela tem

1. Título "Seu curso ainda não está mapeado" e o curso e a matriz lidos no histórico.
2. O convite, com o texto do dono. "Envie suas informações para que o curso passe a ficar mapeado para você e para seus colegas. Basta preencher o formulário abaixo."
3. O curso identificado, com troca à mão. O histórico não traz o câmpus. Código e nome bastam em quase todos os casos, e na dúvida a pessoa escolhe.
4. A opção de só montar a grade, sem enviar nada.
5. O formulário da TASK-106 na própria tela, com o histórico já aberto na conferência. Nada é transmitido antes do Enviar.
6. O passo a passo do Portal e as regras de envio, abaixo do formulário.

Matriz antiga de curso já mapeado não tem formulário. A tela explica, destaca a grade e oferece o e-mail.

## Ajuste do dono no mesmo dia

Depois de ver a tela no sandbox, ele pediu o título grande e centralizado, com "mas tudo bem", e menos informação. O formulário passou a abrir só com a matriz, e o histórico, o e-mail e o Enviar aparecem quando ela é aceita. O passo a passo ficou recolhido e a grade foi para o fim. O texto convida a enviar agora, sem prometer que o mapeamento sai na hora, porque ele depende de conferência.

## Caminhos considerados

- **Tela própria com o formulário nela (escolhida).** Guarda o arquivo lido e mostra as duas saídas juntas.
- **Botões no aviso vermelho.** Mais simples, mas continua com cara de falha.
- **Ir para `/enviar-curso/`.** Perde o arquivo lido e esconde a grade.

## Limites

- Vale para o PDF com texto, para o PDF sem texto e para as Configurações. Arquivo que não é histórico continua com o erro.
- Quem já tem sessão e escolhe a grade de outro curso troca de curso com "Desfazer", inclusive do histórico.
- A medição leva só o nome fixo da tela, `/curso-nao-mapeado`.
- O que é enviado não muda, então a política de privacidade continua valendo.

## Plano

- [x] `src/domain/historico/cursoNaoMapeado.ts` com `identificarNaoMapeado(linhas, matriz, incerto)` e a classe `HistoricoNaoMapeado`. Testes de curso achado, repetido entre câmpus, desconhecido e matriz antiga.
- [x] `useLeituraSemTexto` repassa `HistoricoNaoMapeado` a quem pediu, em vez de mostrar como falha de leitura.
- [x] `FormularioCurso` recebe `historicoInicial?: File` e o abre uma vez.
- [x] `TelaCompletar.tsx` exporta `ComoBaixar` e `DetalhesDoEnvio`, usados também por `TelaCursoNaoMapeado.tsx`.
- [x] `App.tsx` guarda o caso, mostra a tela e entra na grade.
- [x] `npm test`, `npm run build` e conferência em 390 e 1366 px, nos dois temas.
