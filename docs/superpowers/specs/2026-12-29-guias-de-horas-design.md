# Guias de complementares, extensão, estágio e Enade

Desenho da TASK-23, ampliada com o Enade a pedido do dono em 29/12/2026. Aguarda aprovação.
Nasce em branch própria a partir de `sandbox/main`.

## Por que

A Minha Situação mostra quantas horas faltam, mas não diz como cumpri-las. O aluno precisa
descobrir sozinho o que conta, qual comprovante juntar e para quem mandar. Essa informação existe,
espalhada por páginas de curso, normas do SEI e PPCs, e muda de um curso para outro.

## Objetivos

1. Quatro guias dentro do app, um para cada exigência. São Atividades Complementares, Extensão,
   Estágio e Enade.
2. Cada guia abre no curso e na matriz do aluno, com as horas exigidas e as que faltam.
3. O link para o guia aparece onde a exigência aparece.
4. Regras, contatos e passos ficam em arquivos de dados por curso, com fonte e data de consulta.
5. A primeira versão cobre Sistemas de Informação (981 e 806) e Engenharia de Computação
   (962 e 844).

## Fora do escopo

- Guia de eletivas. A TASK-23 já o deixou para depois.
- Os outros cursos. A estrutura os aceita, o conteúdo fica para outra etapa.
- Enviar comprovante, guardar certificado ou somar horas de certificado dentro do app.
- Mudar a conta de progresso. Os guias só leem o que o motor já calcula.

## O que faria isto falhar

- Mandar o aluno para o contato errado ou afirmar uma regra que a fonte não diz.
- Mostrar a regra de um curso para aluno de outro.
- Envelhecer em silêncio. Professor responsável e prazo mudam, e a tela precisa mostrar a data da
  consulta.

## Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Tela dentro do app (escolhido pelo dono em 29/12/2026)** | Abre no curso certo e mostra as horas que faltam | Aparece menos no Google |
| Páginas públicas separadas | Aparecem no Google e abrem sem o app | O aluno escolhe o curso e não vê as próprias horas |
| Janela sobre a Minha Situação | Menor mudança | Texto longo demais para uma janela, difícil de compartilhar |

## Por onde se chega

1. **Minha Situação.** As linhas de Extensão e Estágio ganham o link "Como validar". A linha
   inteira já é um botão que abre o Catálogo, e botão dentro de botão é inválido. O link fica
   dentro do mesmo item da lista, fora do botão.
2. **Linhas novas na Minha Situação.** Complementares e Enade não aparecem hoje nessa lista. Entram
   duas linhas com o estado (concluído, aguardando registro ou a fazer) e o mesmo link. Não somam
   nada ao progresso geral. Só aparecem em matriz com guia.
3. **Painel de registros pendentes**, no Simulador, onde o aluno já marca o que fez e ainda não foi
   lançado.
4. **Menu de comandos (Ctrl+K)**, com termos como "horas", "certificado" e "PRAE".
5. **Endereço próprio**, no formato `?guia=extensao&matriz=962`, com botão "Copiar link". Abre sem
   histórico importado, como a tela Como usar. Guia ou matriz desconhecidos abrem o app normal.

Curso sem guia não mostra link nenhum. A 806 e a 844 não exigem extensão, então o guia de extensão
não existe para elas. O critério é `exigeExtensao`, que já está no código.

## O que cada guia mostra

```
< Voltar
Extensão                                      [Copiar link]
Engenharia de Computação, matriz 962

120 / 420h registradas          faltam 300h      (só com histórico)

O que é            duas ou três frases
O que conta        lista
O que não conta    lista
Como validar       passos numerados, com o que juntar
Para quem enviar   função, nome, e-mail
Matérias que dão extensão        (só no guia de extensão)
Erros comuns       lista curta
Fontes             nome do documento, link, consultado em 29/12/2026
```

- A ação principal da tela é escrever para o responsável. Ela abre o e-mail do aluno com o
  destinatário preenchido. O app não envia nada.
- As matérias extensionistas saem da matriz por `creditaExtensao`, separadas em obrigatórias e
  optativas. Nenhuma lista é escrita à mão.
- Matéria extensionista de fora da matriz vira texto de regra, com o aviso de consultar o
  responsável antes da matrícula.
- Regra sem confirmação aparece com a etiqueta "Falta confirmar com o curso".

## Dados

- `data/guias/geral.json` guarda o que vale para a UTFPR inteira.
- `data/guias/sistemas-de-informacao.json` e `data/guias/engenharia-de-computacao.json` guardam o que
  é do curso. Cada um declara as matrizes que cobre e pode ter trechos que valem só para uma delas.
- O curso complementa a regra geral. Quando os dois falam do mesmo ponto, vale o do curso.
- Toda regra aponta para uma fonte com nome, link e data de consulta.
- Todo contato tem função, e-mail institucional e data. O nome do professor é opcional.
- Prazo tem data de fim. Depois dela, a tela troca o prazo por "consulte o cronograma" com o link.
- Horas exigidas nunca são digitadas nesses arquivos. Saem da matriz.
- Os arquivos carregam sob demanda, por causa do teto do pacote inicial.

## Conteúdo confirmado nas fontes

### Complementares

- Só vale atividade feita depois do ingresso no curso.
- Não valem as horas usadas no TCC, no estágio obrigatório ou na extensão.
- São 90h na 981, 180h na 806, 30h na 962 e 180h na 844.
- Os dois cursos aceitam a mesma lista de 17 atividades. Entram esporte, arte e idiomas, cursos da
  área, competições, centro acadêmico, mesário, ação beneficente, eventos, publicação, visita
  técnica, monitoria, estágio não obrigatório, projetos e trabalho na área.
- Valem as horas do comprovante. Quando ele não traz horas, usa-se a conversão abaixo.

| Atividade | Horas |
|---|---|
| Competição | 10 por dia ou fase |
| Centro acadêmico ou colegiado | 90 por ano |
| Mesário | 30 por dia |
| Evento | 2 por sessão ou 10 por dia |
| Palestra ou artigo apresentado | 10 |
| Artigo publicado | 30 |
| Visita técnica | 10 |
| Estágio não obrigatório, projeto ou trabalho na área | 80 por mês |

- O aluno junta tudo e manda os comprovantes digitalizados por e-mail quando completa as horas. O
  professor faz a matrícula no componente e lança o resultado.
- Contatos são complementares-bsi-ct@utfpr.edu.br em SI e prac-coenc-ct@utfpr.edu.br em EC.

### Extensão

- Precisa envolver a comunidade externa e ter participação ativa do aluno.
- Há dois caminhos. Matéria extensionista credita sozinha com a aprovação. Projeto, curso, oficina
  ou evento de extensão credita com certificado ou declaração, uma hora para cada hora comprovada.
- **EC, matriz 962.** São 420h. O certificado do DEPEX vai para praext-coenc-ct@utfpr.edu.br, com a
  quantidade de comprovantes, as horas e o tipo de cada um. Estágio não obrigatório, TCC, prestação
  de serviço, pesquisa, código livre e PET passam por uma comissão, por formulário aberto a cada
  semestre.
- **SI, matriz 981.** São 330h, das quais 60h vêm de Trabalho de Integração 1. O PPC cita projetos
  como PETECO, PET-CoCE, Emili@s e TIChers. O procedimento e o contato **faltam confirmar**.

### Estágio

- O pedido vai antes do início, com 5 dias úteis de antecedência. A UTFPR não assina documento com
  data retroativa.
- O horário não pode conflitar com as aulas.
- Relatórios parciais saem a cada 6 meses, do aluno e do supervisor.
- No obrigatório, há visita ou reunião com o orientador depois das primeiras 100h.
- **SI.** São dois estágios de 200h, a partir do 4º e do 5º período. Trabalho na área pode ser
  validado do 5º período em diante, com um ano ininterrupto e ao menos 400h depois de chegar ao 5º.
  O contato é estagio-bsi-ct@utfpr.edu.br.
- **EC.** São 360h na 962 e 400h na 844, a partir do 6º período. O responsável depende da inicial do
  nome do aluno. A tela mostra os dois e não tenta adivinhar.
- **EC, validação de trabalho.** A norma de 23/03/2026 pede o 8º período e a página do curso diz 9º.
  O guia segue a norma, por ser o ato publicado, e avisa da divergência até a coordenação responder.

### Enade

- Não soma horas. É obrigatório para quem está habilitado, e a pendência impede a colação de grau.
- A coordenação faz a inscrição. O aluno preenche o cadastro e o questionário.
- Em 2026 os dois cursos foram avaliados. O ingressante habilitado respondia só ao questionário. O
  concluinte habilitado fazia a prova, em 29/11/2026.
- Quem faltou pede dispensa de 13/01 a 05/02/2027, com justificativa. O recurso do pedido negado vai
  de 17/02 a 03/03/2027.
- A tela não promete quando o curso será avaliado de novo.

## Perguntas em aberto para as coordenações

Nenhuma trava a construção.

**SI**
1. Quem responde pela extensão e qual é o e-mail?
2. Como o aluno da 981 pede o registro das horas e quais comprovantes envia?
3. Matéria extensionista de fora da matriz conta?
4. Quem responde hoje pelo estágio obrigatório? A página do curso traz nomes diferentes. Até a
   resposta, o guia mostra só o e-mail institucional.

**EC**
1. A validação de trabalho como estágio começa no 8º ou no 9º período?

## Como saber que ficou certo

- Um validador falha se alguma regra estiver sem fonte, se faltar data, se um e-mail não for da
  UTFPR ou se um guia citar matriz que não existe.
- Testes cobrem a escolha do guia por matriz, a ausência de extensão na 806 e na 844, o prazo
  vencido, o endereço inválido e o curso sem guia.
- Conferência no navegador em 390px e 1366px, nos dois temas, e só com teclado.
- `npm test -- --run` e `npm run build` passam, com o teto do pacote mantido.
- O dono lê os textos no sandbox antes de qualquer promoção para a produção.

## Decisões minhas, abertas a correção

- Complementares e Enade ganham linha na Minha Situação, porque hoje não têm onde pendurar o link.
- O nome do professor aparece ao lado do e-mail quando a página oficial é coerente. É informação já
  pública, e a data mostra quando foi vista.
- O Enade entra primeiro na ordem de construção, por causa do prazo de janeiro.

## Fica com quem constrói

Nomes de arquivos e componentes, formato exato do JSON, ícones e redação final, dentro de
`docs/GUIA-INTERFACE.md`.

## Fontes

Consultadas em 29/12/2026.

- [Complementares de SI](https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/curitiba/ct-sistemas-de-informacao/area-academica/atividades-complementares), com a Instrução Normativa COSIS-CT nº 2/2025
- [Complementares de EC](https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/curitiba/ct-engenharia-de-computacao/area-academica/atividades-complementares) e [Instrução Normativa COENC-CT nº 2/2024](https://sei.utfpr.edu.br/sei/publicacoes/controlador_publicacoes.php?acao=publicacao_visualizar&id_documento=4646034&id_orgao_publicacao=0)
- [Resolução COGEP nº 179/2022](https://sei.utfpr.edu.br/sei/publicacoes/controlador_publicacoes.php?acao=publicacao_visualizar&id_documento=3167866&id_orgao_publicacao=0), regulamento de complementares
- [Extensão de EC](https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/curitiba/ct-engenharia-de-computacao/area-academica/atividades-de-extensao) e [Resolução Conjunta COGEP/COEMP nº 2/2025](https://sei.utfpr.edu.br/sei/publicacoes/controlador_publicacoes.php?acao=publicacao_visualizar&id_documento=5578341&id_orgao_publicacao=0)
- [PPC da matriz 981](https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/curitiba/ct-sistemas-de-informacao/banco-de-ppcs-bacharelado-em-sistemas-de-informacao-curitiba/ppc-matriz-981-2024.pdf), seção 6.7
- [Extensão de SI](https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/curitiba/ct-sistemas-de-informacao/area-academica/extensao), publicada sem conteúdo
- [Estágio de SI](https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/curitiba/ct-sistemas-de-informacao/area-academica/estagio-curricular)
- [Estágio de EC](https://www.utfpr.edu.br/cursos/coordenacoes/graduacao/curitiba/ct-engenharia-de-computacao/area-academica/estagio) e [norma de 23/03/2026](https://sei.utfpr.edu.br/sei/publicacoes/controlador_publicacoes.php?acao=publicacao_visualizar&id_documento=6102739&id_orgao_publicacao=0)
- [Manual do Enade 2026 da UTFPR](https://www.utfpr.edu.br/enade/enade-manuais-do-estudante-utfpr/manual-do-estudante-utfpr-enade-2026-bacharelados-e-tecnologias-04.pdf/@@display-file/file)
