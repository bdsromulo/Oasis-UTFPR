# Leitura de histórico em PDF sem texto (TASK-107)

Desenho aprovado pelo dono em 22/12/2026. Continua a pesquisa da branch `pesquisa/ocr-historico`.

## Intenção

Quem gera o histórico pelo Microsoft Print to PDF recebe hoje uma recusa e precisa refazer o
arquivo. O pedido é ler esse PDF. O aluno é avisado de que a leitura pode ter erros, concorda
antes de seguir e tem ao lado a opção de aprender a gerar o PDF certo. O mais importante é a
leitura funcionar muito bem.

## O que muda

O arquivo passa por uma cascata.

1. **Com texto.** Segue como hoje, sem aviso.
2. **Sem texto, com letras desenhadas.** É o Microsoft Print to PDF. Cada letra é um desenho com
   contorno exato. O Oásis compara o contorno com uma tabela de medidas das fontes do Windows e
   descobre a letra. Não usa OCR nem baixa motor.
3. **Sem texto, só com imagem.** É o arquivo escaneado, fotografado ou impresso como imagem. Usa
   OCR com o `tesseract.js`, lendo a tabela célula por célula.

Nos casos 2 e 3 aparece o aviso antes da leitura, com dois botões. "Ler mesmo assim" segue.
"Me mostre como gerar o PDF certo" abre o passo a passo que já existe. Depois da leitura o aluno
confere a lista de disciplinas antes de salvar.

## Metas

- Contorno. Perfil igual ao da versão com texto do mesmo histórico.
- Imagem. Bem acima dos 83,7% de disciplinas exatas da pesquisa. Abaixo disso não é ligada.
- Erro percebido. Letra não reconhecida ou soma de horas que não fecha com o Quadro Resumo vira
  aviso na conferência.

## Fora do escopo

- Ler foto torta ou de baixa qualidade com garantia. O OCR tenta e a conferência mostra.
- Envio de curso sem matriz (TASK-106). A tarja depende do texto do PDF, então segue recusando.

## Limites

- O PDF não sai do navegador. Motor e modelo de OCR são servidos pelo próprio site, sem CDN.
- `wasm-unsafe-eval` entra na CSP. Permite compilar WebAssembly e não permite `eval` de texto.
- O carregamento inicial não cresce. Tabela, leitor e motor chegam sob demanda.
- A tabela guarda medidas das letras (caixa, centro e inclinação de cada contorno). O desenho da
  fonte não entra no repositório, porque Verdana, Arial e Times são da Microsoft e da Monotype.

## Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| OCR para tudo | um motor só | 83,7% de exatas, 1 minuto e 3 MB até para o caso comum |
| Só contorno | exato, rápido e leve | deixa de fora o PDF escaneado |
| **Contorno e OCR (escolhido)** | exato no caso comum e cobre o resto | dois leitores para manter |
