# Medição de telas e cursos no GoatCounter (TASK-92)

Design curto. Data 18/12/2026.

## Por que

O dono quer saber quantas pessoas abrem cada tela e de quais cursos elas são. Hoje o
GoatCounter só registra o carregamento do site em "/". A troca de tela muda apenas o
estado do React (`aba`, `abaSituacao`, `abaPlanejamento` e as telas cheias em
`src/ui/App.tsx`), e o endereço nunca muda. O curso nunca é enviado.

## Objetivos

- Contar cada tela aberta com um caminho próprio no painel do GoatCounter.
- Contar o curso em uso, uma vez por visita.
- Contar a forma de entrada (com histórico ou no Modo Livre).
- Atualizar o texto do Sobre, que hoje promete que o perfil fica fora da contagem.

## Fora do escopo

- Links por tela no endereço do navegador. Fica para uma etapa futura, se o dono quiser.
- Cruzar tela com curso. Daria cerca de 120 linhas no painel e ficaria difícil de ler.
- Qualquer outro provedor de métrica (`docs/GUIA-INTERFACE.md` exige decisão do dono).

## O que não pode acontecer

- Enviar matéria, nota, RA, nome, grade ou qualquer dado do histórico.
- Contar a mesma tela duas vezes seguidas por causa de re-render.
- Quebrar o site quando o GoatCounter não carrega (bloqueador de anúncio, beta, dev local).

## Abordagens consideradas

1. **Só medir, com caminhos virtuais (escolhida pelo dono).** O código chama
   `window.goatcounter.count()` a cada troca de tela. O endereço fica igual. Pequena e
   isolada da navegação.
2. **Links de verdade por tela.** Cada tela ganha endereço com `#/`. Dá links
   compartilháveis e a medição vem junto, mas precisa conviver com a pilha de camadas que
   já usa o botão voltar (`src/ui/hooks/pilhaCamadas.ts`). Adiada.

## Como funciona

**Caminhos de tela.** Uma função pura traduz o estado da interface num caminho.

| Tela | Caminho |
|------|---------|
| Check-in | `/checkin` |
| Situação, abas | `/situacao/painel`, `/situacao/catalogo`, `/situacao/trilhas` |
| Planejamento, abas | `/planejamento/cursar`, `/planejamento/grade` |
| Simulador | `/simulador` |
| Match | `/match` |
| Telas cheias | `/sobre`, `/como-usar`, `/gestao-informacao` |

As telas cheias têm prioridade sobre a aba que está por baixo, do mesmo jeito que o
`App.tsx` decide o que mostrar.

**Janelas como eventos.** Configurações, Novidades, Grade mágica e Grade projetada contam
como evento ao abrir (`janela/configuracoes` e assim por diante).

**Curso e entrada como eventos.** Uma vez por carregamento, quando o curso estiver
definido pelo histórico ou pela escolha do check-in, envia `curso/<id do curso>`
(por exemplo `curso/bsi-981`). Se o curso mudar na mesma visita, envia de novo. Junto vai
`entrada/historico` ou `entrada/modo-livre`. O padrão silencioso (`bsi-981` antes do
check-in) não conta.

**Módulo de envio.** `src/ui/telemetria.ts` concentra as chamadas. Se o script ainda não
carregou, guarda os envios numa fila curta e despacha quando ele chegar. Se nunca chegar,
nada acontece. Envio repetido do mesmo caminho em seguida é ignorado. O carregamento em
"/" continua como está, para o total de visitas seguir comparável com o histórico do
painel.

**Texto do Sobre.** O parágrafo em `src/ui/telas/TelaSobre.tsx` passa a dizer que o
GoatCounter conta as telas abertas e o curso em uso, sem identificar quem acessou, e que
histórico, notas e grades ficam fora.

## Limites que o dono precisa saber

- O GoatCounter não reconhece a mesma pessoa em dias diferentes, por desenho. O número de
  curso é de visitas com aquele curso, não de alunos distintos.
- O beta remove o GoatCounter do HTML. A medição só aparece depois da promoção para a
  produção. No dev local o GoatCounter também ignora os envios.
- Se esses números forem usados no TCC, vale a ressalva de ética e LGPD já registrada no
  `Tasks.md` para dados de uso.

## Testes

- Tabela de estados para caminhos na função pura.
- Fila e deduplicação do módulo de envio com um `window.goatcounter` falso.
- Nenhum envio quando o GoatCounter não existe.

## Deixado para quem implementar

- Nome exato das funções e onde o efeito fica no `App.tsx`.
- Tamanho e prazo da fila de espera do script.
