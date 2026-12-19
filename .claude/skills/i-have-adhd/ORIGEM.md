# Origem da skill i-have-adhd

Cópia sem alteração de `skills/i-have-adhd/SKILL.md` do repositório
https://github.com/ayghri/i-have-adhd, no commit
`658a9d0ff51e087300d864d8fa3569426337f997`, trazida em 18/12/2026.

A licença é MIT, de Ayoub Ghriss. O texto dela está em `LICENSE`, nesta pasta, e precisa
acompanhar a skill em qualquer cópia.

## O que ela faz

Muda o formato das respostas do agente para quem tem TDAH. A resposta começa pela próxima
ação, os passos vêm numerados, o estado é repetido a cada turno e as estimativas de tempo
são concretas. Ela só liga quando alguém digita `/i-have-adhd` e desliga com
"stop adhd mode" ou "normal mode". O agente não a carrega sozinho, por causa de
`disable-model-invocation: true`.

As regras de escrita do dono e as instruções do projeto valem acima dela.

## Como atualizar

Baixar de novo o `SKILL.md` do repositório de origem, trocar o arquivo desta pasta sem
editar o conteúdo e atualizar o commit citado acima. Ajuste próprio do Oásis, se um dia
for preciso, vai em arquivo separado, para a cópia continuar fiel à fonte.
