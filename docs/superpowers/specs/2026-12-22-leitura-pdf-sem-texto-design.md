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

## Envio de curso (TASK-108)

Pedido do dono em 22/12/2026. No envio de curso o leitor só confere o cabeçalho. Ele diz se o
arquivo é a lista de matérias ou o histórico e se o curso bate com o escolhido. Transformar a
matriz em dados continua fora do navegador, com o PDF de texto.

A matriz é a **lista de matérias do curso gerada no Portal da própria pessoa** ("Consulta Curso e
Matriz Curricular"). O diagrama da matriz não serve.

- **Leitura.** PDF com texto usa o texto. Sem texto, `lerSemTexto` lê só a primeira página, pelo
  contorno ou por OCR (`src/ui/feedback/lerParaConferir.ts`).
- **Tipo.** `lerCabecalho` separa matriz, histórico, diagrama e Turmas Abertas. Arquivo de outro
  tipo é recusado com explicação. Histórico no campo da matriz nunca passa, porque seguiria com
  os dados à mostra.
- **Curso.** `duvidaDeCurso` compara câmpus, número e nome com o catálogo. O nome entra porque o
  número do curso se repete entre câmpus. Quando não bate, a tela pergunta "Quis dizer tal
  curso?", com um botão para trocar e outro para manter. A pessoa pode ignorar e enviar. Trocar
  muda a escolha de curso da página. Quem ainda não escolheu recebe o curso lido como sugestão, e
  curso que já tem a visão completa ganha uma frase própria, porque não pode ser escolhido.
- **Leitura incerta.** O que veio de OCR só vira pergunta quando o catálogo confirma o curso lido.
- **Número da matriz.** Matriz e histórico de números diferentes geram um aviso, sem travar.
- **Matriz sem texto** é aceita, com o pedido de gerar de novo se der.
- **Histórico sem texto** é recusado no caminho em que o Oásis cobre os dados, porque a cobertura
  precisa do texto para achar cada um deles. No caminho "Quero enviar do meu jeito" ele segue como
  está, e a leitura do cabeçalho só gera aviso.

Medido nos 34 arquivos do acervo, com texto, por contorno e como imagem de 150 e 300 DPI. O tipo
saiu certo em todos. Nos 32 que trazem curso, a sugestão foi a correta e não houve pergunta quando
o curso escolhido já era o do arquivo. Todos são de Curitiba. Outros câmpus só têm teste sintético.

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
