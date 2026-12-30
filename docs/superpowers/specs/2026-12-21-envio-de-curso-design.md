# Envio de matriz e histórico coberto pelo próprio site (TASK-106)

Aprovado pelo dono em 21/12/2026, na conversa, depois de um protótipo descartável.

## Por que

Curso sem matriz fica só com as turmas (Tier 3). A matriz só aparece para quem é do curso, então precisa vir de um aluno. Hoje isso depende de e-mail com anexo, e o aluno tem que cobrir os próprios dados por conta própria. O dono quer que o site cubra os dados, mostre o resultado e receba o arquivo, sem que a pessoa se preocupe.

## O que faz

1. A página "Deixe seu Oásis mais completo" ganha o formulário no lugar do botão de e-mail. O e-mail continua como alternativa.
2. A matriz em PDF é obrigatória. O site confere se é mesmo a matriz do Portal e se tem texto. Histórico no lugar da matriz é recusado, porque seguiria sem cobertura.
3. O histórico é obrigatório desde 22/12/2026. O navegador desenha cada página, pinta os trechos sensíveis e monta um PDF novo, só de imagens. O PDF original não sai do aparelho.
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

## Mudanças de 22/12/2026, a pedido do dono

- **Endereço próprio.** `/enviar-curso/`, com `?curso=<id>` para já vir preenchido. A página inicial e o rodapé levam a ele. O build copia o `index.html` para essa pasta e `src/main.tsx` escolhe a tela.
- **Escolha do curso.** Quem vem de um curso o encontra preenchido e pode dizer que está enviando outro. Quem chega pelo link escolhe o câmpus e o curso. Se o código do histórico for de outro curso, a tela avisa e deixa enviar.
- **Histórico do jeito da pessoa.** O PDF vai sem mudança, com autorização própria. O cabeçalho é lido só no aparelho, para avisar se o curso ou o documento parecem trocados (TASK-108), e nada do que foi lido segue. O campo `comoEsta` marca o pedido e `dados` diz que não houve leitura. O arquivo chega ao Drive como "histórico sem cobertura do Oásis".
- **Espera.** Um aviso fixo mostra a etapa e os segundos. A consulta ao receptor é feita quando a matriz é escolhida.
- **Histórico obrigatório.** O PDF da matriz não diz quantas trilhas validar nem que extensão conta. Nas 9 matrizes atendidas, a regra das trilhas está no histórico de 6 e em nenhum PDF de matriz. Basta um histórico por matriz, e pode ser de alguém no começo do curso. Quem só tem a matriz manda por e-mail, e o curso espera um histórico.

## Mudança de 30/12/2026, a pedido do dono (BUG-34)

- **Texto selecionável.** O PDF coberto continua feito das imagens e ganha uma camada de texto invisível só com as letras à mostra. A letra entra quando a máscara a libera e quando ela aparece no desenho pronto. Assim o texto que a pessoa já tinha tapado com uma caixa no PDF dela também fica de fora.

## Depende do dono

Promover à produção. A versão nova de `curso.js` foi publicada por ele em 22/12/2026. O envio real foi testado por ele em 22/12/2026. O dono publicou o Apps Script e aprovou a página de privacidade, com os textos novos, em 22/12/2026.
