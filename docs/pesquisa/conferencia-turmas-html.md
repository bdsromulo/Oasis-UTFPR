# Conferência do leitor de HTML com o PDF de Turmas Abertas (TASK-80)

Feita em 19/12/2026, na primeira coleta dos cursos de Curitiba. O desenho da TASK-80 (§6.3)
pede esta prova uma vez só, antes da primeira publicação.

## Fontes

| Curso | Código | HTML gerado em | PDF gerado em |
|---|---|---|---|
| Sistemas de Informação | 236 | 19/12/2026 13:03:30 | 19/12/2026 13:11:45 |
| Controle e Automação | 252 | 19/12/2026 13:03:46 | 19/12/2026 13:09:43 |

Os PDFs foram baixados pelo dono no Portal e convertidos por `tools/parse_turmas_pdf.py`. O HTML
passou por `tools/parse_turmas_html.py`. A comparação é a de `comparar_com_pdf`, em
`tools/validate_turmas_html.py`.

## Resultado

| Curso | Disciplinas | Turmas | Erros de cobertura | Diferenças com o PDF |
|---|---|---|---|---|
| Sistemas de Informação | 84 | 173 | 0 | 10 |
| Controle e Automação | 147 | 398 | 0 | 0 |

As 9 disciplinas de Controle e Automação com aulas presenciais negativas (regra R8) saíram iguais
nas duas fontes.

## As 10 diferenças da BSI

Todas têm a mesma causa, um defeito de `parse_turmas_pdf.py`. O texto cru das duas fontes é igual,
e o JSON do HTML está certo.

O perfil de colunas `COLS_ENG_COMP` encerra a coluna Prioridade em x=360. Neste PDF a coluna vai
até perto de x=393, onde começa o horário. A palavra que começa depois de 360 cai na coluna de
horário e some do nome do curso.

| Texto na fonte | Posição da palavra perdida | Saída do leitor de PDF |
|---|---|---|
| Lic Letras Inglês | `Inglês` em x=366 | Lic Letras |
| Lic Fisica 9 | `9` em x=363 | Lic Fisica |
| Educação Física | `Física` em x=365 | Educação |

- **Nove diferenças em `prioridade_cursos`.** ED70U S83, EDU70J S01, S81, S83 e S85, EDU70K S91,
  FCH7FA S93, MAT7C1 S81 e MAT7GA S81.
- **Uma diferença em `horarios`.** Em MAT7GA S81 o horário 6T2 quebra de linha no meio da sala. O `9`
  de "Lic Fisica 9" entra entre os pedaços `6T2(CE-` e `208)`, e a sala CE-208 vira CE-9208.

## Efeito nos dados já publicados

O mesmo defeito está nas ofertas de 2026/2 vindas do PDF. Esta tarefa não mexeu nelas.

| Arquivo | Turmas com nome de curso cortado | Sala errada |
|---|---|---|
| `data/turmas/2026-2.json` | 10 | MAT7GA S81, CE-9208 no lugar de CE-208 |
| `data/eng-comp/turmas/2026-2.json` | 10 | nenhuma |
| `data/eng-eletronica/turmas/2026-2.json` | 10 | nenhuma |
| `data/eng-mecatronica/turmas/2026-2.json` | 15 | nenhuma |
