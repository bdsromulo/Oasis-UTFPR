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
   OCR com o `tesseract.js`. A página é remontada em linhas limpas, sem a grade da tabela, e
   depois as letras de mesmo desenho votam entre si para conferir número e código.

Nos casos 2 e 3 aparece o aviso antes da leitura, com dois botões. "Concordo, ler mesmo assim" segue.
"Me mostre como gerar o PDF certo" abre o passo a passo que já existe. Depois da leitura o aluno
confere a lista de disciplinas antes de salvar.

## Metas

- Contorno. Perfil igual ao da versão com texto do mesmo histórico.
- Imagem. Bem acima dos 83,7% de disciplinas exatas da pesquisa. Abaixo disso não é ligada.
- Erro percebido. Letra não reconhecida ou soma de horas que não fecha com o Quadro Resumo vira
  aviso na conferência.

## Resultado medido em 22/12/2026

| Caso | Disciplinas exatas |
|---|---|
| Microsoft Print to PDF em retrato, 4 arquivos do mesmo histórico | 44 de 44, com perfil idêntico ao da versão com texto |
| Microsoft Print to PDF em paisagem | 43 de 44 |
| Acervo de 19 históricos transformado em imagem | 801 de 801 |
| O mesmo, com todo código do curso desconhecido | 782 de 801 |
| Imagem reta de 150 a 300 DPI, 2 históricos | 170 de 171 |
| Scanner simulado, torto e com ruído, 4 históricos | 82 de 90 |

O leitor de imagem foi ajustado olhando esse acervo, então o 801 mostra o que ele já resolveu e
não serve de promessa para um histórico novo. O histórico real sem texto da 978, que abriu o
BUG-01, foi lido com 43 registros e as somas bateram com o Quadro Resumo. No Chrome, o contorno
leva cerca de 1 segundo e a imagem leva de 5 a 7 segundos por página.

## Cursos novos e matrizes enviadas

Pedido do dono em 22/12/2026. Este leitor também vai servir para incorporar histórico de curso
novo e a matriz que a pessoa envia. A matriz é a **lista de matérias do curso gerada no Portal da
própria pessoa** ("Consulta Curso e Matriz Curricular"). O diagrama da matriz não serve.

O que já vale para isso.

- `lerSemTexto` não depende de curso. Devolve as linhas do documento.
- Código lido com confiança e confirmado pela votação passa a valer mesmo fora da lista de códigos
  conhecidos. Antes o conserto trocava `ICSF30` por `CSF30`, de outro curso.

O que falta fica na TASK-108.

- O envio de curso (`useRevisaoHistorico.ts`) ainda recusa PDF sem texto. A cobertura de dados
  pessoais precisa da posição de cada palavra, e hoje ela vem da camada de texto.
- A lista de matérias tem 17 colunas estreitas, e `tools/parse_matriz.py` separa cada uma pela
  coordenada. O leitor precisa devolver a posição das palavras, além das linhas.
- Numa primeira medida como imagem, a lista da 976 teve 170 de 171 códigos lidos e a da 981 teve
  116 de 148. Ainda não serve para gerar matriz.
- Quando a lista de matérias vier com texto, os códigos dela devem alimentar a leitura do
  histórico do mesmo curso.

## Fora do escopo

- Ler foto torta ou de baixa qualidade com garantia. O OCR tenta e a conferência mostra.
- Envio de curso sem matriz (TASK-106). A tarja depende do texto do PDF, então segue recusando.

## Limites

- O PDF não sai do navegador. Motor e modelo de OCR são servidos pelo próprio site, sem CDN.
- A CSP não mudou. O desenho previa `wasm-unsafe-eval`, mas o motor roda em um worker carregado
  por endereço, que não herda a política escrita na página. Conferido no Chrome com o build final.
- O carregamento inicial não cresce. Tabela, leitor e motor chegam sob demanda.
- A tabela guarda medidas das letras (caixa, centro e inclinação de cada contorno). O desenho da
  fonte não entra no repositório, porque Verdana, Arial e Times são da Microsoft e da Monotype.

## Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| OCR para tudo | um motor só | 83,7% de exatas, 1 minuto e 3 MB até para o caso comum |
| Só contorno | exato, rápido e leve | deixa de fora o PDF escaneado |
| **Contorno e OCR (escolhido)** | exato no caso comum e cobre o resto | dois leitores para manter |
