# Formulário nativo de reporte e de review

**Data** 17/12/2026
**Tarefa** TASK-65 (escopo ampliado com o reporte)
**Branch** `task-65-formulario-nativo`, pasta `oasis-utfpr-formulario-nativo`, a partir da `main` do sandbox
**Situação** Desenho para aprovação do dono. Nada implementado.

## 1. Intenção

O dono quer receber direto, dentro do Oásis, dois tipos de informação dos alunos.

- **Reporte.** Qualquer pessoa avisa que algo no site está errado. Os casos que motivaram o pedido são matéria convalidada de outro jeito na prática e matéria marcada como eletiva quando é obrigatória. O reporte sai de uma matéria específica ou de qualquer tela, e chega com o contexto do que o aluno via.
- **Review de professor.** O aluno avalia o professor de uma matéria que concluiu. A review exige login com a conta Google da UTFPR.

Os dois formulários ficam dentro do site. O aluno não abre Google Forms nem escreve e-mail. O dono quer que seja prático para o aluno e que a informação chegue organizada para ele.

A review da comunidade saiu da interface na TASK-88 (13/12/2026). As lições registradas em `docs/arquivo/reviews-v1.md` guiam este desenho. Avaliar custava caro (histórico, conta UTFPR, escolha de professor e um formulário em outra aba) e a estrela aparecia em cinco telas sem lugar claro na jornada.

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**

1. Reporte sem login, aberto de uma matéria ou de qualquer tela, com o contexto preenchido e travado.
2. Review com login Google da UTFPR, aberta da ficha da matéria, com os campos da v1 e as etiquetas da versão nativa de agosto.
3. Tudo chega numa planilha privada do dono, por um Apps Script, e um resumo diário vai para oasisutfpr@gmail.com.
4. A ficha da matéria vira o único lugar do site onde a review aparece e onde o reporte de matéria começa.

**Não objetivos**

- O formulário de pedido de curso do tier 3 (`docs/superpowers/specs/2026-12-13-tiers-de-usuario-design.md` §7). Ele pode usar o mesmo Apps Script no futuro, mas envia histórico e precisa de desenho de privacidade próprio.
- Transformar reporte em anotação de forma automática. A correção continua manual, na camada de anotações, nunca sobrescrevendo a fonte oficial.
- Mostrar ao aluno o andamento do reporte dentro do site.
- Painel de moderação. A moderação continua na planilha.

**Antiobjetivos** (o que faria o trabalho falhar mesmo funcionando)

- Qualquer dado do histórico sair do navegador sem o aluno pedir. A única exceção é a cópia limpa do savefile no reporte, que o aluno liga (§6.5).
- O nome civil de quem tem nome social aparecer em qualquer lugar.
- O site quebrar ou ficar lento quando o Apps Script ou o Google estiverem fora do ar.
- Voltar a espalhar ícones de review pelas telas.
- Publicar no site algo que não passou pela moderação do dono.

## 3. Restrições

- **Site estático.** O site continua no GitHub Pages. O Apps Script é a única peça que roda fora do navegador, e só recebe envios. A leitura das reviews continua vindo de `data/reviews.json`, gerado no build.
- **Sem segredo no repositório**, que é público. O código do Apps Script fica versionado em `tools/apps-script/`, e os segredos ficam nas propriedades do script, configuradas pelo dono.
- **Guia de interface.** Toda tela nova segue `docs/GUIA-INTERFACE.md`, com o checklist do §13. Isso inclui tema claro e escuro, celular de 390px e computador de 1366px, alvo de toque de 44px, teclado, nenhum botão novo no cabeçalho e o teto de bundle.
- **Teto de bundle.** A ficha e os formulários carregam sob demanda, fora do JS inicial.
- **Autoria.** Commits sem crédito de assistente (`CLAUDE.md`).
- **Fluxo de ambientes.** A feature nasce nesta branch, vai para a `main` do sandbox para teste e só depois chega à produção (`REPOSITORIO.md` §7).

## 4. Caminhos considerados

| Caminho | Como funciona | Por que ficou de fora ou foi escolhido |
|---|---|---|
| FormSubmit.co | O site envia o formulário para o serviço, que repassa cada envio por e-mail | Não confere login, então não serve para a review. Cada reporte vira um e-mail solto, sem planilha. Os dados passam por uma empresa de fora e ficam lá 30 dias. Ficou de fora |
| Cloudflare Worker ou Supabase | Uma função ou banco recebe o envio, com controle de IP e anti-robô | Enxerga IP, mas acrescenta um provedor com conta e painel próprios, contra o pedido do dono de não depender de outro sistema. Ficou de fora |
| **Apps Script do Google** | Script ligado a uma planilha do dono, publicado como endereço na web | Roda na conta Google do dono, grava direto na planilha, confere o login do Google e aproveita o caminho de moderação e ingestão que já existe. Custo zero. **Escolhido pelo dono** |

Nenhum dos três exigiria cadastro do aluno. O Apps Script não enxerga IP. A defesa contra abuso fica com o login na review e com limites por tempo e volume no reporte (§8.4).

O Oásis já usou Apps Script como receptor em agosto (commit `68839f0`). Esse código serve de ponto de partida.

## 5. A ficha da matéria

### 5.1 Como abre

As telas que precisam abrir a ficha são Catálogo, Fluxograma, Matérias abertas (layouts Oásis e Grade na Hora), Grade, Situação e Simulador. A regra é uma só, e não acrescenta ícone em linha fechada (decisão minha).

- Onde o nome da matéria ainda não faz nada ao toque (Catálogo, Situação, Simulador), tocar no código ou no nome abre a ficha.
- Onde o toque já tem função (o bloco do Fluxograma seleciona a cadeia, o cartão de Matérias abertas expande as turmas, a célula da Grade mostra a turma), o gesto continua igual e o botão "Ver ficha" aparece dentro do que esse toque já abre. Nada de elemento clicável dentro de outro.
- O menu de comandos (Ctrl+K) ganha a busca de matéria que abre a ficha.

### 5.2 O que mostra

```
┌ ICSE40 · Engenharia de Software 2 ──────────────── × ┐
│ BSI, matriz 981                                      │
│ (classificação) · (período) · (carga horária)        │
│ Pré-requisitos   (códigos)                           │
│ Equivalências    (códigos)                           │
│                                                      │
│ Oferta 2027/1                                        │
│   Turma S71 · Prof. A   3,8 em 4 notas · 12 reviews  │
│   Turma S72 · Prof. B   ainda sem reviews            │
│                                                      │
│ Reviews por professor  ▸                             │
│                                                      │
│ [ Reportar um problema ]   [ Avaliar professor ]     │
└──────────────────────────────────────────────────────┘
```

- Dados da matriz do curso ativo, com o nome passando por `nomeLegivel()`.
- Oferta do semestre ativo, com as turmas e os professores. Ao lado de cada professor vai o resumo das reviews dele nesta matéria. O resumo é a contagem de reviews e as quatro médias separadas, como "Trato 4,2 · Didática 3,8 · Carga 3,1 · Dificuldade 4,0". As quatro nunca se juntam num número só, porque Carga e Dificuldade não têm lado bom (decisão minha). No celular essa linha quebra em duas. Abaixo de `LIMIAR_ESTATISTICA` (hoje 3) aparecem só a contagem e os comentários, sem média.
- "Reviews por professor" abre a lista completa dentro da ficha, com as réguas e as etiquetas mais marcadas.
- "Avaliar professor" só aparece quando o aluno importou o histórico e concluiu a matéria (aprovação ou consignação). Para os outros, a ficha mostra só a leitura.
- Sem oferta no semestre ativo, o bloco de oferta diz isso numa linha e mostra as reviews pelos professores que já deram a matéria.

### 5.3 Celular e computador

- **Computador.** Gaveta lateral à direita.
- **Celular.** Folha que sobe do rodapé e ocupa quase toda a tela, cobrindo a barra de abas. Os botões de ação ficam presos no fim da folha. As informações ficam numa coluna, e cada turma ocupa duas linhas.
- Fecha com o × e com o voltar do Android (`useCamadaHistorico`). Arrastar para fechar fica de fora, porque o guia deixa essa decisão com o dono.
- Abrir o reporte ou a review troca o conteúdo da folha pelo formulário, com "Voltar" para a ficha. O voltar do Android faz o mesmo caminho.

## 6. Reporte

### 6.1 Entradas

- **Reporte de matéria.** Botão "Reportar um problema" na ficha.
- **Reporte geral.** O botão flutuante "Fale conosco" (`PilulaFaleConosco`, `src/ui/telas/Contato.tsx`) passa a se chamar "Reportar ou sugerir" e abre o mesmo formulário com o contexto da tela. O e-mail de contato continua visível dentro do formulário para quem preferir escrever direto. Nenhum botão novo entra no cabeçalho.

### 6.2 Contexto preenchido e travado

O site preenche e o aluno não edita.

| Campo | Reporte de matéria | Reporte geral |
|---|---|---|
| Matéria (código e nome) | Sim | Não |
| Curso e matriz | Sim | Sim, quando houver |
| Tela de origem | Sim | Sim |
| Como o Oásis mostra a matéria hoje (classificação, período, carga, pré-requisitos, equivalências) | Sim | Não |
| O que está selecionado na tela (semestre ativo, filtro, turma) | Não | Sim |
| Data, hora e versão do site (hash curto do commit do build) | Sim | Sim |

O contexto leva só dado público. Nada do histórico do aluno vai no contexto, nem quando o reporte sai da tela Minha Situação. A versão do site vem de uma constante gerada no build (decisão minha).

### 6.3 Campos do aluno

1. **Tipo do problema**, escolha única e obrigatória no reporte de matéria. Opções "Obrigatória, optativa ou eletiva", "Equivalência ou convalidação", "Pré-requisito", "Turma, horário ou professor" e "Outra coisa". No reporte geral as opções são "Algo está errado", "Sugestão" e "Outra coisa" (decisão minha).
2. **Comentário**, obrigatório, até 2000 caracteres (decisão minha).
3. **Anexos**, opcionais (§6.4).
4. **Cópia do Oásis**, opcional e desligada por padrão (§6.5).
5. **E-mail para resposta**, opcional, com o aviso de que serve só para o dono responder e nunca é publicado.

### 6.4 Anexos

- Até 3 arquivos por reporte, imagens (PNG, JPG ou WebP) e PDF, até 5 MB cada.
- Imagens grandes são reduzidas no navegador antes do envio.
- No celular, o botão abre o seletor do sistema, com câmera, galeria e arquivos.
- O formulário pede para apagar nome e RA do print ou do documento antes de anexar.
- O Apps Script grava cada arquivo numa pasta privada do Drive do dono. A planilha e o resumo recebem só o link.
- Os números finais dependem do limite de tamanho por envio que o Apps Script aceita, a medir no teste (§11).

### 6.5 Cópia do Oásis (savefile limpo)

O formulário tem a opção "Incluir uma cópia do meu Oásis para reproduzir o erro", desligada por padrão. Ligada, o site gera um savefile no formato de `src/domain/savefile.ts` com estas trocas.

| Campo | Na cópia |
|---|---|
| `perfil.nome` | "Aluno do reporte" |
| `perfil.matricula` (RA) | `null`. Só o parser lê o RA, e nenhuma regra usa |
| `perfil.coefAbsoluto` e `perfil.coefNormalizado` | `null` |
| `media` e `frequencia` de cada cursada | `null`, com uma exceção abaixo |
| `avisos` | Mantidos, com todo número decimal e todo percentual trocado por `#`. O parser grava ali trechos crus do PDF que podem trazer média e frequência (decisão minha) |
| Cursadas (código, situação, ano, semestre, professores), curso, matriz, período, ingresso, matriculadas, grades, exclusões, Simulador, presumidas | Mantidos |

**Exceção da TASK-45.** Reprovação por nota com média de pelo menos 4,0 e frequência de pelo menos 75% libera a matéria seguinte (`src/domain/motor/prerequisitos.ts`). Nas reprovadas, a cópia guarda `media` como `MEDIA_MINIMA_LIBERACAO` quando a média chegou lá, e `0` quando não chegou. A frequência vira `FREQUENCIA_MINIMA` ou `0` pelo mesmo critério, e `null` continua `null`. Assim a regra dá o mesmo resultado sem o número real.

**Guarda.** Depois de gerar, o site procura no JSON o nome e o RA originais do aluno e qualquer média real que tenha sobrado. Se achar algum, a cópia não vai e o aluno vê o motivo.

**Limites declarados.** Erro que dependa do número exato da nota ou do CR não se reproduz. A lista de matérias com semestres ainda pode identificar o aluno para quem o conhece. Por isso a cópia só vai com a opção ligada, fica na pasta privada e é apagada com os anexos.

A cópia fica fora do limite de 3 anexos e vai num campo próprio. O dono a abre pela importação de savefile das Configurações. Essa importação substitui o Oásis que está no navegador, então o dono abre a cópia numa janela anônima ou num perfil separado do navegador, e o `README` de `tools/apps-script/` diz isso (decisão minha). Um modo de reprodução que não grava nada no navegador fica para depois, se esse caminho incomodar.

## 7. Review

### 7.1 Quem pode avaliar

- Quem importou o histórico, concluiu a matéria e está num curso de `MATRIZES_COM_REVIEWS`.
- O aluno entra com a conta Google antes do formulário abrir. O site aceita só conta de domínio da UTFPR.
- Uma review por conta, matéria e semestre. Enviar de novo substitui a anterior (decisão minha, para servir de correção e de retratação parcial).

### 7.2 Login

- Google Identity Services, com o identificador de cliente criado pelo dono no Google Cloud e os dois endereços autorizados (produção e sandbox). O identificador não é segredo e fica no código.
- A credencial do Google fica só na memória da aba e some quando a aba fecha. O Oásis não grava conta, senha nem cookie.
- No celular, a tela de escolha de conta abre numa aba do Google e volta para o Oásis.

### 7.3 Campos

Preenchidos e travados, como matéria, semestre cursado (do histórico), curso e matriz.

O professor vem escolhido quando o histórico imprime o docente (`DisciplinaCursada.professores`). Quando não imprime, o aluno escolhe numa lista montada pelo roster (`src/domain/reviews/professores.ts`), com a opção "Não está na lista", que captura o nome em texto livre e retém a review até a moderação, como na v1.

**Obrigatórios.** As quatro notas de 1 a 5, com as réguas da v1 (`docs/superpowers/specs/2026-08-04-reviews-forms-design.md` §3.3). A régua da nota escolhida aparece embaixo da linha.

1. Personalidade (trato)
2. Didática
3. Carga de trabalho
4. Dificuldade

**Mais detalhes, opcional e fechado por padrão.**

- Como era avaliada (Provas, Trabalhos ou Os dois).
- Quantas provas e quantos trabalhos.
- Etiquetas em quatro grupos, com o vocabulário e as descrições do commit anterior a `aa2f37e` (`src/domain/reviews/tipos.ts` naquela versão). Pares opostos não podem ser marcados juntos.
  - Conteúdo e avaliação. Cobra só o ensinado, cobra além do ensinado, prova com consulta, dá revisão antes da prova, oferece substitutiva, trabalho em grupo pesado.
  - Didática e material. Slides bastam, aula prática, resolve exercício em aula, aula gravada.
  - Comunicação e trato. Acessível, pouco acessível, trata a turma com respeito, aberto a rever nota.
  - Rotina e prazos. Chamada rigorosa, chamada flexível, prazos rígidos, aceita atraso, corrige rápido, corrige devagar.

**Comentário**, opcional, até `LIMITE_COMENTARIO` (1000).

**Consentimento**, caixa obrigatória com texto novo. Ele diz que a review é pública e assinada com o nome do campo "Assinar como", que o e-mail institucional serve só para conferir o vínculo e é guardado embaralhado, e que o aluno pode pedir a remoção.

### 7.4 Nome que assina

O formulário tem um campo de nome obrigatório que começa vazio, com o botão "Usar nome do histórico" ao lado (decidido pelo dono). O botão preenche o campo com o nome do campo "Aluno:" do histórico, que traz o nome social de quem tem um. O aluno pode editar o campo depois.

```
Assinar como
[                              ]  [ Usar nome do histórico ]
```

O nome da conta Google nunca é usado nem oferecido como opção (decidido pelo dono). Ele pode ser o nome civil.

O envio diz se o texto final é igual ao nome do histórico. O script grava essa marca numa coluna da aba `Reviews`, para a moderação olhar com mais cuidado os nomes digitados à mão (decisão minha). A marca vem do navegador e serve só de pista. O login garante o vínculo com a UTFPR, e a moderação confere o resto.

### 7.5 Celular

As quatro notas viram quatro linhas com os números de 1 a 5, cada um com 44px de toque. "Mais detalhes" vem fechado. O botão "Enviar" fica preso no fim da folha.

## 8. Apps Script

### 8.1 Onde mora

Numa planilha nova da conta oasisutfpr@gmail.com (decisão minha). Contas institucionais podem impedir publicar o script com acesso para qualquer pessoa, e a conta de aluno do dono acaba quando ele se formar. O Forms atual continua onde está até a transição (§10).

### 8.2 Planilha

| Aba | Conteúdo | Publicada |
|---|---|---|
| `Reportes` | Um reporte por linha, com contexto, tipo, comentário, links dos anexos e da cópia, e-mail opcional, situação ("novo", "corrigido", "descartado") e data da situação | Nunca |
| `Reviews` | Uma review por linha, com o hash do e-mail, o nome que assina, os campos da review e a coluna `aprovado` | Nunca |
| `Homologado` | Projeção por fórmula das reviews aprovadas, só com as colunas públicas | Sim, como CSV, para a ingestão |

É uma planilha só para os dois formulários, com o nome sugerido "Oásis UTFPR · Reportes e reviews". O nome não afeta o script, que fica preso à planilha. Envios do sandbox e da produção caem na mesma planilha, com uma coluna `ambiente` em cada aba e a marca no resumo diário. A `Homologado` só projeta reviews da produção (decisão minha). O formulário de pedido de curso do tier 3, quando existir, ganha uma planilha própria, porque vai receber histórico.

### 8.3 Rotas

O site envia `POST` com `Content-Type: text/plain` e corpo JSON. `application/json` dispara uma pré-verificação que o Apps Script não responde (registro do commit `68839f0`). O corpo traz `tipo`, que vale `reporte` ou `review`, e o script responde em JSON com sucesso ou com o motivo do erro.

**Rota `reporte`**

- Não pede login.
- Confere o campo isca (vazio), o tempo de preenchimento (pelo menos 3 segundos entre abrir e enviar), o tamanho do texto, os tipos e tamanhos dos anexos e o formato do e-mail opcional.
- Confere o contexto contra dado público quando dá. O código da matéria precisa ter formato válido. A conferência contra a matriz fica para a ingestão, porque o script não carrega as matrizes.
- Grava na aba `Reportes` e os arquivos na pasta do Drive.

**Rota `review`**

- Exige a credencial do Google. O script confere a credencial no serviço de verificação do Google, exige que o destinatário seja o identificador de cliente do Oásis, que a credencial esteja no prazo, que o e-mail esteja verificado e que o domínio termine em `utfpr.edu.br`.
- Calcula o HMAC do e-mail com um segredo guardado nas propriedades do script e descarta o e-mail.
- Aplica uma review por (hash, matéria, semestre), substituindo a anterior.
- Valida notas, etiquetas, opostas, sistema avaliativo, quantidades e tamanho do comentário, e aplica a guarda de dado pessoal por expressão regular (RA, e-mail e telefone) no comentário.
- Grava na aba `Reviews` com `aprovado` vazio.

Envio sem credencial válida nunca chega à aba `Reviews`. Só a aba `Homologado` vai para o site, e ela só tem linhas aprovadas.

### 8.4 Limites de volume

O Apps Script não vê IP. Os limites ficam assim (decisão minha, ajustável).

- Reportes. Teto geral de 30 por hora, contado no cache do script. Passou do teto, o site mostra que o envio está temporariamente fechado e oferece o e-mail.
- Reviews. Teto de 20 por conta por dia, pelo hash.
- Os dois tetos são separados. Uma onda de spam nos reportes não trava as reviews.
- Gravações passam por trava (`LockService`) para dois envios simultâneos não se sobreporem.

### 8.5 Resumo diário

Um gatilho de horário do script roda uma vez por dia, de manhã, e só envia quando chegou algo desde o último resumo.

- Assunto fixo, como `[Oásis] Resumo de 16/12/2026 · 2 reportes, 1 review`, para o bot do dono reconhecer.
- Um bloco por item, com rótulos fixos sempre na mesma ordem.
- Reportes trazem tipo, matéria, curso e matriz, tela, como o Oásis mostrava, comentário, e-mail opcional, links dos anexos e da cópia, data e versão.
- Reviews novas trazem matéria, professor, semestre e o link da planilha, e indicam que aguardam moderação.

### 8.6 Limpeza

Outro gatilho diário apaga os anexos e a cópia do Oásis de reportes marcados como "corrigido" ou "descartado" há mais de 30 dias, e limpa os links na planilha.

### 8.7 Configuração que só o dono faz

O script tem uma função `configurar()` que cria sozinha as abas, os cabeçalhos, a fórmula da `Homologado`, a pasta do Drive, o segredo do HMAC e os dois gatilhos diários (decisão minha, para o dono não montar nada à mão). Sobram para o dono estes passos, todos feitos uma vez.

1. Criar uma planilha em branco na conta oasisutfpr@gmail.com.
2. Abrir Extensões, Apps Script, colar o código de `tools/apps-script/` e rodar `configurar()` uma vez, autorizando o acesso que o Google pedir.
3. Publicar como app da web, executando como o dono, com acesso para qualquer pessoa, e passar o endereço gerado para o código do site.
4. Na fase 0, criar o identificador de cliente do Google no Google Cloud, com os endereços da produção e do sandbox, e colar o identificador nas propriedades do script.
5. Na fase 2, publicar a aba `Homologado` como CSV e trocar `vars.URL_CSV_REVIEWS` no repositório de produção.

O `README` do diretório `tools/apps-script/` descreve esses passos com capturas de tela.

## 9. Publicação das reviews

- A ingestão semanal (`scripts/ingerir-reviews.ts`, `.github/workflows/ingerir-reviews.yml`) continua igual no caminho e passa a ler o cabeçalho da nova `Homologado`.
- `Review` ganha `tags` (opcional) e `avaliacao` passa a ser opcional, lido como "não informado". As 30 reviews já publicadas continuam válidas.
- Os validadores da ingestão voltam a conferir o vocabulário de etiquetas e as opostas.
- A leitura no site sai da ficha (§5.2) e usa `criarConsulta` e `agregar` de `src/domain/reviews/acervo.ts`.

## 10. Transição do Forms

O Forms continua aberto até o formulário novo chegar ao site oficial. No mesmo dia, o dono fecha o Forms para novas respostas. A ingestão lê as duas planilhas durante uma semana e depois só a nova (decisão minha). As reviews já publicadas continuam em `data/reviews.json`.

## 11. Fases

**Fase 0. Teste de login, descartável.** Um botão no sandbox faz o login com Google e mostra o domínio recebido. Serve para saber se a UTFPR deixa o aluno entrar com a conta institucional num site de fora. O mesmo teste mede o tamanho máximo de envio que o Apps Script aceita. Depende do dono criar o identificador de cliente. Se a UTFPR bloquear, a fase 2 volta para desenho e a fase 1 segue igual.

**Fase 1. Ficha, reporte e Apps Script.** Ficha da matéria em todas as telas listadas, reporte de matéria e reporte geral, Apps Script com a rota `reporte`, resumo diário e limpeza.

**Fase 2. Review.** Login, rota `review`, formulário da review, leitura na ficha, ajustes de ingestão e transição do Forms.

As fases 0 e 1 podem andar juntas.

## 12. Privacidade e documentos que mudam

- `docs/GUIA-INTERFACE.md` §12 passa a dizer que nenhum dado de aluno sai do navegador, com duas exceções pedidas pelo aluno, que são a review (código, semestre, nome do histórico e respostas) e a cópia limpa do Oásis no reporte.
- `Estrategia.md` §5 e §6 registram a decisão de 17/12/2026, com o Apps Script como receptor, o login Google na review e a RNF02 mantida no site.
- A TASK-65 em `Tasks.md` recebe o escopo do reporte e o link deste desenho. A descrição da TASK-25 é atualizada, como a própria TASK-65 pede.
- O texto do Sobre e do Como usar ganha a explicação do reporte e da review, e Novidades anuncia a volta.
- `data/reviews.json` continua sendo gerado só pela ingestão, nunca à mão.

## 13. O que fica com quem constrói

- Nomes de arquivos e componentes, desde que sigam o guia de interface e as convenções do repositório.
- Ícones, textos de botão e mensagens de erro, dentro do §11 do guia.
- A estrutura interna do script e os testes, com testes para a cópia limpa do savefile, a montagem do contexto e a conversão de campos na ingestão.
- O formato exato do JSON enviado, desde que o resumo diário mantenha rótulos fixos.

## 14. Decisões tomadas

**Pelo dono**

- Apps Script como receptor, sem FormSubmit.
- Formulários dentro do site.
- Login Google só na review. Reporte sem login.
- Contexto da matéria preenchido nos dois formulários.
- Campos da review da v1 e etiquetas de agosto, com "Como era avaliada" em "Mais detalhes".
- Resumo diário por e-mail para oasisutfpr@gmail.com.
- E-mail opcional no reporte.
- Anexos no reporte e cópia do Oásis sem nota e sem dado pessoal, fora do limite de anexos.
- Ficha da matéria como lugar do reporte e da review.
- Trabalho em branch e pasta separadas.
- Campo de nome vazio, com o botão "Usar nome do histórico", e sem a opção do nome da conta Google (§7.4).

**Minhas, para o dono conferir**

- Marca na planilha quando o nome não é igual ao do histórico (§7.4).
- Planilha nova na conta oasisutfpr@gmail.com (§8.1).
- Limites de anexos, de texto e de volume (§6.3, §6.4, §8.4).
- Uma review por conta, matéria e semestre, com substituição (§7.1).
- Prazo de 30 dias para apagar anexos (§8.6).
- Como cada tela abre a ficha, com "Ver ficha" dentro do que o toque já abre (§5.1).
- Resumo da turma com contagem e quatro médias separadas (§5.2).
- Números mascarados nos avisos da cópia do Oásis (§6.5).
- Cópia do Oásis aberta em janela anônima, sem modo de reprodução por enquanto (§6.5).
- Tipos do reporte geral (§6.3).
- Transição do Forms com uma semana de leitura dupla (§10).
