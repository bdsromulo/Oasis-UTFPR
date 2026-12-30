# Receptor de reportes e avaliações (Apps Script)

Este diretório guarda o script que recebe os reportes do site, grava numa planilha do Google e manda um resumo por e-mail todo dia às 7h. Você faz os passos abaixo uma vez, com a conta oasisutfpr@gmail.com.

## Arquivos

- `nucleo.js` tem as regras puras, como validação, montagem da linha e texto do resumo. Os testes cobrem este arquivo.
- `receptor.js` tem o que fala com o Google, como `doPost`, `configurar` e os gatilhos.
- `avaliacao.js` tem a avaliação de professor, com a conferência do login Google e as abas `Reviews` e `Homologado`.
- `curso.js` tem o pedido de curso novo, com a matriz, o histórico coberto e a aba `Cursos`.
- `appsscript.json` é o manifesto do projeto, com fuso de São Paulo e a publicação aberta a qualquer pessoa.
- `package.json` existe só para os testes lerem o `nucleo.js`. Não cole esse arquivo no Apps Script.

## Passo 1. Criar a planilha

1. Entre no Google Drive com a conta oasisutfpr@gmail.com.
2. Abra a pasta "Oásis UTFPR" em Meu Drive. Se ela não existir, crie.
3. Dentro da pasta, clique em Novo, escolha Planilhas Google e depois Planilha em branco.
4. Clique no título "Planilha sem título" no alto da tela e escreva `Oásis UTFPR · Reportes e reviews`.

## Passo 2. Abrir o editor do script

1. Na planilha, abra o menu Extensões e clique em Apps Script. Abre uma aba nova com o editor, que mostra um arquivo chamado `Código.gs` com uma função vazia.
2. Clique no título "Projeto sem título" no alto e escreva `Oásis UTFPR Receptor`.

## Passo 3. Colar o código

1. No `Código.gs`, apague tudo e cole o conteúdo de `receptor.js`. Renomeie o arquivo para `receptor`, passando o mouse sobre ele, abrindo o menu de três pontos e escolhendo Renomear.
2. Ao lado de "Arquivos", clique no sinal de mais e escolha Script. Dê o nome `nucleo` e cole o conteúdo de `nucleo.js`. Repita para criar o arquivo `avaliacao` com o conteúdo de `avaliacao.js` e o arquivo `curso` com o conteúdo de `curso.js`. Os quatro funcionam juntos, então nunca atualize um só.
3. Clique na engrenagem Configurações do projeto, na barra da esquerda. Marque a caixa "Mostrar o arquivo de manifesto appsscript.json no editor".
4. Volte para Editor, abra o `appsscript.json` na lista de arquivos, apague o conteúdo e cole o de `appsscript.json` deste diretório.
5. Clique no disquete para salvar.

## Passo 4. Rodar `configurar()`

1. No editor, abra o arquivo `receptor`. Na barra de cima, escolha a função `configurar` no seletor ao lado do botão Executar e clique em Executar.
2. O Google abre uma janela "Autorização necessária". Clique em Revisar permissões e escolha a conta oasisutfpr@gmail.com.
3. Aparece o aviso "O Google não verificou este app". Clique em Avançado e depois em "Acessar Oásis UTFPR Receptor (não seguro)". O script é seu, por isso o aviso é esperado.
4. Clique em Permitir. O script pede acesso à planilha, ao Drive, ao envio de e-mail e aos gatilhos.
5. Na parte de baixo do editor, o registro de execução mostra "Configuração pronta" e o endereço da pasta de anexos.
6. Confira o resultado. A planilha ganhou a aba `Reportes` com os cabeçalhos em negrito. No Drive, a pasta "Oásis UTFPR · Anexos de reportes" apareceu ao lado da planilha. No menu Gatilhos, o ícone de relógio na barra da esquerda, aparecem `enviarResumoDiario` e `limparAnexosAntigos`.

Se rodar `configurar()` outra vez, nada se duplica.

## Passo 5. Publicar como app da web

1. No editor, clique em Implantar, no alto à direita, e escolha Nova implantação.
2. Clique na engrenagem ao lado de "Selecionar tipo" e escolha App da Web.
3. Em Descrição, escreva `Receptor de reportes`.
4. Em "Executar como", deixe "Eu (oasisutfpr@gmail.com)".
5. Em "Quem pode acessar", escolha "Qualquer pessoa".
6. Clique em Implantar. Se o Google pedir autorização de novo, repita o Passo 4 itens 2 a 4.
7. A tela seguinte mostra o "URL do app da Web", que começa com `https://script.google.com/macros/s/` e termina com `/exec`. Copie esse endereço e passe para quem mantém o site, que o coloca em `URL_RECEPTOR`.

Quando mudar o código, use Implantar e Gerenciar implantações, clique no lápis, escolha "Nova versão" e salve. O endereço continua o mesmo.

## Passo 6. Testar com a cópia do Oásis

A cópia do Oásis é o arquivo que o aluno pode anexar ao reporte. Ela fica na pasta de anexos do Drive, e o link vai na planilha e no e-mail.

1. Abra o link da cópia logado como dono e baixe o arquivo.
2. Abra o Oásis numa janela anônima ou num perfil separado do navegador.
3. Nessa janela, importe o arquivo em Configurações. A importação substitui o Oásis salvo no navegador, por isso nunca faça isso na janela onde você usa o seu Oásis de verdade.

## O que o script faz no dia a dia

- Cada reporte entra como uma linha na aba `Reportes` com a situação "novo".
- Todo dia às 7h, se chegou reporte novo, vai um e-mail para oasisutfpr@gmail.com com o assunto `[Oásis] Resumo de DD/MM/AAAA · N reportes`. Sem novidade, não vai e-mail.
- Os anexos e a cópia ficam todos na pasta "Oásis UTFPR · Anexos de reportes". O nome diz o dia, o curso, a matéria, o tipo e o começo do `id`, como `2026-12-19 · BSI-981 · Sugestão · 411993ac · cópia do Oásis.json`. Para achar a linha na planilha, procure pelo trecho do `id` com Ctrl+F.
- Quando você muda a coluna `situacao` para "corrigido" ou "descartado", o script anota a data em `situacaoEm` sozinho. Vale também para várias linhas de uma vez, coladas ou arrastadas.
- Todo dia às 3h, o script manda para a lixeira os anexos e a cópia dos reportes "corrigido" ou "descartado" há mais de 30 dias e apaga esses links da planilha.
- O teto é de 30 reportes por hora. Passou disso, o site mostra que o envio está fechado e oferece o e-mail.
- O mesmo reporte enviado duas vezes grava uma linha só.

## Avaliações de professor

- Cada avaliação entra na aba `Reviews` com `aprovado` em branco. Nada vai ao site antes de você escolher "sim".
- O e-mail não é gravado. A coluna `hash` é um código embaralhado que só serve para reconhecer a mesma conta.
- Quem avalia de novo a mesma matéria no mesmo semestre troca a avaliação anterior, que sai do site até você aprovar a nova.
- A aba `Homologado` junta sozinha as aprovadas que vieram do site oficial. Não escreva nela. Se ela mostrar erro depois do `configurar()`, avise quem mantém o site.
- Só a aba `Homologado` pode ser publicada na web. A `Reviews` e a `Reportes` nunca.

## Pedidos de curso

- Cada pedido entra na aba `Cursos` com a situação "novo". Os arquivos ficam na pasta "Oásis UTFPR · Matrizes e históricos".
- Pedido sem matriz ou sem histórico é recusado.
- O histórico chega coberto ou como a pessoa quis enviar. O coberto traz as páginas como imagem, com o texto à mostra selecionável. No outro caso o nome do arquivo diz "sem cobertura do Oásis", e não há `dados.json`. O arquivo `dados.json` traz matérias, horas e semestres, sem notas, para a conferência automática.
- Quando terminar a conferência, mude `situacao` para "concluído" ou "descartado". Na madrugada seguinte o histórico e os dados vão para a lixeira do Drive. A matriz fica.
- A coluna `agradecer` diz se a pessoa aceita ter o nome nos agradecimentos do site. Com "não", o nome serve só para você.
- O teto é de 10 pedidos por hora.
- Para abrir o envio no site, atualize os quatro arquivos, rode `configurar()` e publique nova versão. O site percebe sozinho.

## Propriedades do script

Ficam em Configurações do projeto, na seção Propriedades do script. Não há segredo no repositório.

- `PASTA_ID` guarda a pasta dos anexos e é criada pelo `configurar()`.
- `PASTA_CURSOS_ID` guarda a pasta das matrizes e dos históricos e é criada pelo `configurar()`.
- `EMAIL_DESTINO` guarda o e-mail do resumo e começa em oasisutfpr@gmail.com. Mude aqui se precisar.
- `SEGREDO_HASH` embaralha o e-mail de quem avalia. Nasce no `configurar()`. Não mude nem apague, porque a mesma conta passaria a contar como outra.
- `ULTIMO_RESUMO` marca o último reporte já enviado no resumo e o script atualiza sozinho.
- `MEDICAO_ATIVA` vale `sim` só durante o teste de tamanho máximo de envio. Fora disso, não crie esta propriedade.
