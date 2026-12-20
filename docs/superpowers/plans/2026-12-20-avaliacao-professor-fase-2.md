# Avaliação de professor com login Google, plano da fase 2 (TASK-65)

**Objetivo.** O aluno avalia, dentro do Oásis e com a conta Google da UTFPR, o professor de uma matéria que concluiu. A avaliação passa pela moderação do dono e aparece na ficha da matéria.

**Desenho.** `docs/superpowers/specs/2026-12-17-formulario-nativo-design.md`, §5.2, §7, §8, §9, §10 e §12, com as decisões do dono no §14.

**Resultado da fase 0.** Em 20/12/2026 o dono entrou com a conta institucional no beta. O domínio chegou como `alunos.utfpr.edu.br`, com e-mail verificado. A UTFPR não bloqueia o login.

## Regras que valem para todas as tarefas

- O site confere os campos para ajudar o aluno. Quem decide é o script, porque o envio pode ser forjado.
- O e-mail nunca é gravado. O script guarda só o HMAC dele, com segredo nas propriedades do script.
- A credencial do Google fica só na memória da aba e vai apenas para o receptor.
- Todo texto entra na planilha por `celulaDeTexto` (BUG-13).
- `data/reviews.json` nunca é editado à mão.
- Interface segue `docs/GUIA-INTERFACE.md`. Nada é integrado nem promovido sem ordem do dono.

## Tarefas

- [x] **1. Modelo e regras no site.** `src/domain/reviews/etiquetas.ts`, `src/domain/reviews/reguas.ts`, `src/domain/feedback/envioReview.ts`. Etiquetas e opostas de agosto, quatro réguas da v1, validação e envio. `Review` ganha `tags`, e `avaliacao` passa a ser opcional. A ingestão aceita as duas mudanças sem invalidar as avaliações antigas.
- [x] **2. Rota `review` no receptor.** `tools/apps-script/avaliacao.js`, com abas `Reviews` e `Homologado`, conferência da credencial, HMAC, uma avaliação por conta, matéria e semestre, teto diário e resumo por e-mail.
- [x] **3. Login reaproveitável.** Componente do botão do Google a partir de `TesteLogin.tsx`, sem a moldura branca do tema escuro. A tela de teste sai do código.
- [x] **4. Formulário da avaliação.** `src/ui/feedback/FormularioReview.tsx`, com professor do histórico ou do roster, "Não está na lista", quatro notas, "Mais detalhes" fechado, "Assinar como" vazio com "Usar nome do histórico" e consentimento. Rascunho pelo mesmo mecanismo do reporte, com chave própria.
- [x] **5. Ficha da matéria.** Botão "Avaliar professor" só para quem concluiu a matéria, resumo por turma e lista por professor.
- [ ] **6. Política de privacidade (rascunho em `docs/politica-de-privacidade-rascunho.md`).** Página pública do site, exigida pelo Google para abrir o login a todos. O texto precisa da aprovação do dono.
- [ ] **7. Publicação.** Passos do dono, na ordem.
  1. Colar `nucleo.js`, `receptor.js` e `avaliacao.js` no Apps Script, rodar `configurar()` de novo, autorizar o acesso novo e publicar "Nova versão".
  2. Enviar uma avaliação de teste no beta e conferir a planilha.
  3. Publicar o app do Google, com a página inicial e a política de privacidade.
  4. Depois que o código estiver na produção, fechar o Forms, publicar a aba `Homologado` da planilha nova como CSV e trocar o valor de `vars.URL_CSV_REVIEWS` por esse endereço. Antes da troca, congelar de novo `data/reviews-forms.json` se o Forms tiver recebido avaliação desde 20/12/2026. Trocar também o endereço no `.env.local` do computador do dono, que o `publicar_reviews.py` lê antes da variável. Feita a troca, a planilha antiga pode ser desativada. Decisão do dono em 20/12/2026, no lugar da leitura dupla do §10.

As tarefas 1 e 2 não aparecem para o aluno. A 4 depende da 1 e da 3. A 5 depende da 4.
