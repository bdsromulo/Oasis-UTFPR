# Envio de matriz e histórico coberto pelo próprio site (TASK-106)

Aprovado pelo dono em 21/12/2026, na conversa, depois de um protótipo descartável.

## Por que

Curso sem matriz fica só com as turmas (Tier 3). A matriz só aparece para quem é do curso, então precisa vir de um aluno. Hoje isso depende de e-mail com anexo, e o aluno tem que cobrir os próprios dados por conta própria. O dono quer que o site cubra os dados, mostre o resultado e receba o arquivo, sem que a pessoa se preocupe.

## O que faz

1. A página "Deixe seu Oásis mais completo" ganha o formulário no lugar do botão de e-mail. O e-mail continua como alternativa.
2. A matriz em PDF é obrigatória. O site confere se é mesmo a matriz do Portal e se tem texto. Histórico no lugar da matriz é recusado, porque seguiria sem cobertura.
3. O histórico é opcional. O navegador desenha cada página, pinta os trechos sensíveis e monta um PDF novo, só de imagens. O PDF original não sai do aparelho.
4. A pessoa revê o documento numa rolagem só, censura mais trechos se quiser, menos os dados do curso, e marca que revisou. O PDF enviado sai das mesmas telas que ela viu.
5. O nome começa coberto. "Quero me identificar" descobre só o nome e o envia. Aparecer nos agradecimentos é outra escolha.
6. Junto vai um JSON com matérias, horas e semestres, sem notas e sem reprovações, porque o leitor do Oásis não lê imagem.

## O que é coberto

- **Cabeçalho.** Um bloco da largura da tabela cobre tudo, menos o curso e a matriz. Campo novo que o Portal criar nasce coberto.
- **No documento inteiro.** Nome, nome civil, RA, identidade, números com vírgula, percentuais, datas, endereços, códigos de validação e imagens.
- **Reprovações.** A linha inteira da matéria reprovada, cancelada ou trancada, a seção Dependências e as horas cursadas do quadro resumo, que revelariam a diferença para as aprovadas.
- Depois da cobertura, uma segunda conferência compara o que ficou visível com o que o leitor do Oásis extraiu do original. Se algo sobrar, o envio do histórico é barrado.

## Caminhos considerados

- **Tarja sobre o PDF original.** Descartado. O texto continua embaixo e pode ser copiado.
- **Blur.** Descartado. Pode ser revertido em número curto, e o guia de interface proíbe.
- **Só os dados, sem PDF.** Mais simples, mas tira a conferência a olho. O dono preferiu receber o PDF.
- **Página virada imagem e coberta, com os dados ao lado.** Escolhido.

## Receptor

Rota `curso` no Apps Script, em `curso.js`, com aba `Cursos`, pasta e teto próprios. Antes de mandar qualquer arquivo o site pergunta se a rota existe. Enquanto o dono não colar o arquivo novo, nada é transmitido e a pessoa recebe a saída por e-mail, com o histórico coberto para baixar. Histórico e dados vão para a lixeira na madrugada seguinte à marcação "concluído" ou "descartado".

## Fora do escopo

Formulário no Google Forms, leitura automática da matriz recebida, envio para cursos que já têm matriz e publicação na produção.

## Depende do dono

Aprovar o texto novo da privacidade, colar `curso.js` e as versões novas de `nucleo.js` e `receptor.js`, rodar `configurar()`, publicar nova versão e testar um envio.
