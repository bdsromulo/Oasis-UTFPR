# Reviews da comunidade, versão 1 (arquivada)

Registro de 13/12/2026 (TASK-88). A primeira versão das avaliações de disciplinas e
professores saiu da interface do Oásis. A ideia pode voltar de outro jeito, e este
documento guarda como ela funcionava para que dê para resgatar.

## Por que saiu

Um usuário encontrou problemas ao usar a feature, e a avaliação do dono foi que a
primeira rodada ficou solta e com pouco sentido dentro do site. A barreira para avaliar
também era alta, com histórico importado, login institucional e um formulário externo.
A decisão foi tirar tudo da interface e repensar a feature antes de reimplementar. Até a
remoção, `data/reviews.json` tinha 30 avaliações publicadas.

## Como recuperar o código

A versão completa ficou marcada com a tag `arquivo/reviews-v1`, no commit `b068d6a`
(main do sandbox em 13/12/2026).

```bash
# ver o site como era, numa cópia à parte
git worktree add ../oasis-reviews-v1 arquivo/reviews-v1

# trazer um arquivo removido de volta para a branch atual
git checkout arquivo/reviews-v1 -- src/ui/telas/reviewsComuns.tsx

# ver tudo o que a remoção mudou
git diff arquivo/reviews-v1 task-88-remover-reviews -- src tests docs
```

## O que foi removido da interface

Arquivos apagados:

| Arquivo | Papel |
|---|---|
| `src/ui/telas/reviewsComuns.tsx` | Peças compartilhadas. As quatro verticais (personalidade, didática, dificuldade, carga de trabalho) com régua de 1 a 5, distribuição de notas, cartão de review, filtro por nota, `BotaoReviews` (a estrela com a contagem) e `useContagemPorTurma`. |
| `src/ui/telas/PainelDisciplina.tsx` | Painel lateral com as avaliações de uma disciplina, ou de uma turma dela. |
| `src/ui/telas/PainelProfessor.tsx` | Painel lateral com as avaliações de um docente, aberto pelo nome do professor na Grade. |
| `src/ui/telas/ModalMinhasAvaliacoes.tsx` | Seletor de qualquer disciplina concluída para avaliar, com a marca do que já foi avaliado. |
| `src/ui/telas/ModalEnvioForms.tsx` | Escolha do professor, aviso do que fica público e abertura do Google Forms com os campos pré-preenchidos. |
| `tests/reviews-ui.test.ts` | Régua qualitativa da carga de trabalho. |

Pontos de entrada retirados das telas:

- Cabeçalho (`App.tsx`). Botão com estrela "Avaliar uma disciplina", visível com histórico importado.
- Menu mobile (`MenuMobile.tsx`). A mesma ação, como linha do painel.
- Situação (`Situacao.tsx`). Seção "Avaliar o semestre", com as matérias do último semestre do histórico.
- Catálogo (`Catalogo.tsx`). Estrela com a contagem de avaliações em cada disciplina.
- Matérias abertas (`PossoCursar.tsx` e `LayoutGNH.tsx`). Estrela com a contagem em cada turma.
- Grade (`Grade.tsx`). Nome do professor clicável e botão "N avaliações" em cada card.
- Como usar e Sobre. O bloco "Avaliações da Comunidade" e o marco de 06/08/2026 no roadmap.
- Dois testes de `tests/sobriedade-ui.test.ts` que dependiam dos arquivos apagados.

## O que continua no repositório

A coleta não foi desligada. O formulário segue aberto e o pipeline continua guardando as
respostas, para que o acervo não se perca enquanto a feature é repensada.

- `src/domain/reviews/` inteiro (tipos, acervo, alvos, config, forms, professores). O roster
  de docentes em `professores.ts` também serve a prévia de grade e o Simulador.
- `data/reviews.json`, regenerado pela ingestão semanal na produção.
- `scripts/ingerir-reviews.ts`, `scripts/semear-reviews.ts`, `tools/publicar_reviews.py` e
  `.github/workflows/ingerir-reviews.yml`.
- Os testes de domínio (`reviews.test.ts`, `reviews-forms.test.ts`, `reviews-ingestao.test.ts`).
- A página Gestão da Informação, que espelha o `Estrategia.md` §2 e por isso não foi editada.

## Onde está o desenho

- `Estrategia.md` §6. Arquitetura, moderação e pipeline.
- `docs/superpowers/specs/2026-08-04-reviews-forms-design.md`. Desenho da troca para o Google Forms.
- `docs/superpowers/plans/2026-08-04-reviews-forms.md`. Plano de implementação.

## Lições para a próxima versão

- O custo de avaliar precisa ser baixo. Na v1 eram histórico importado, conta UTFPR,
  escolha do professor e um formulário em outra aba.
- A avaliação precisa de um lugar claro na jornada do aluno. Na v1 a estrela aparecia
  em cinco telas diferentes.
