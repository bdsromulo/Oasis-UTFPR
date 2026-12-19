# Formulário nativo, pendências menores da fase 1

Lista dos achados menores das revisões da fase 1 (TASK-65) que ficaram para depois. Nenhum impede a integração na `main` do sandbox. A validação do reporte real é a TASK-94 e vem antes de tudo aqui.

Branch `task-65-formulario-nativo`. Plano em `docs/superpowers/plans/2026-12-17-formulario-nativo-fase-1.md`. Desenho em `docs/superpowers/specs/2026-12-17-formulario-nativo-design.md`. Leia `docs/GUIA-INTERFACE.md` antes de mexer em tela.

## Antes da produção

- Textos. A seção 6.1 do `Estrategia.md` diz que o site nunca fala com o Google em runtime, o que deixou de valer para o reporte. O `TelaSobre.tsx` fala em "única exceção", e isso muda na fase 2.
- `Tasks.md`. Na TASK-65, os trechos "Objetivo" e "O que esta decisão reabre" ainda tratam a RNF02 como em reabertura. Na TASK-25, os trechos antigos descrevem a review sem dizer que ela ainda não existe.
- `VERSAO_NOVIDADES` em `src/ui/novidades.ts` precisa subir quando o reporte for para a produção, para o aviso de novidade aparecer.
- Teste manual no celular do voltar do Android na ficha, no formulário e no menu de comandos.

## Interface

- `FormularioReporte.tsx`. O "Desfazer" do anexo removido fica fora do `fieldset` e funciona durante o envio. O anexo volta para a lista mas não vai no envio em andamento.
- `FormularioReporte.tsx`. No reporte geral, o e-mail aparece duas vezes na mensagem de erro.
- `FormularioReporte.tsx`. O contexto travado não mostra curso nem data, mas os dois vão no envio.
- `FormularioReporte.tsx`. A lista de erros com `role=alert` é lida de novo a cada tecla.
- `FormularioReporte.tsx`. O `setAnexos` pode passar de 3 com o Desfazer. A validação mostra o erro.
- `ModalGradeProjetada.tsx`, `MenuMobile.tsx`, `ModalNovidades.tsx` e `ModalComoGerarHistorico.tsx` tratam o Esc sem conferir se a camada está no topo. Se a ficha abrir por cima deles pelo Ctrl+K, o Esc fecha as duas. Usar `escDaCamada` de `useCamadaHistorico.ts`.
- Com a ficha aberta pelo Ctrl+K, o foco volta para o campo do menu, que já saiu da tela, e cai no body ao fechar.
- Ctrl+K com o formulário da ficha aberto troca a matéria e perde o texto digitado sem aviso.
- `min-h-11` sem prefixo em `LayoutGNH`, `PossoCursar` e `Grade` aumenta a altura também no computador.
- `-my-3 py-3` no nome que virou botão no Catálogo pode sobrepor as linhas vizinhas.
- O formulário recebe `gerarSavefile` com identidade nova a cada render do App.
- Em `App.tsx` há imports depois de `const`.
- Comentário de StrictMode desatualizado em `TelaSimuladorFormatura.tsx`, perto da linha 1448.

## Domínio e script

- `contexto.ts`. `ofertaDoSemestre` cai na oferta mais recente quando o semestre não existe.
- `savefileLimpo.ts`. O spread mantém referências compartilhadas com o original (usar `structuredClone`). Nota inteira sem vírgula passaria pela máscara, mas hoje o parser sempre traz decimal.
- `arquivos.ts` e `envio.ts`. HEIC acima de 5 MB gera duas mensagens.
- `receptor.js`. O `agora` é lido antes da trava. O `erro.message` volta ao cliente, embora o site não mostre. HEIC não é recusado pelo nome no script, só no site.
- `receptor.js`. Na colagem em várias linhas, o `onEdit` data todas as linhas, mesmo as que não mudaram de situação. Isso pode adiar a limpeza de 30 dias.
- `nucleo.js`. Fuso UTC-3 fixo. O limite do savefile conta caracteres e não bytes.
- `receptor.js`. Se `setValues` falhar depois de gravar os anexos, eles ficam órfãos no Drive.

## Testes

- Faltam testes de `ambienteAtual`, de reprovada com frequência nula e média a partir de 4, do `stopPropagation` da Grade e da guarda de duplicação em `turmasDaMateria`.
- Testes presos à oferta 2026-2 (EST70A, EST70B e as contagens da 8b) vão quebrar quando a oferta mudar.
- O helper `diretiva()` de `tests/feedback-build.test.ts` depende do formato do texto.
- O teste "popstate sem camada" em `tests/pilha-camadas.test.ts` não usa await.

## Decisões do dono, sem mudança

- Fechar o reporte geral descarta o texto.
- Resolvido em 19/12/2026. "Recebido" continuava na tela ao reabrir o formulário. Agora o painel fecha e a confirmação vem num toast.
