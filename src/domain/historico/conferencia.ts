// Procura sinais de leitura errada no perfil lido de um PDF sem texto (TASK-107). Módulo puro.
import type { DisciplinaCursada, PerfilAluno } from "../tipos";

export interface Conferencia {
  /** Frases prontas para a tela, da mais importante para a menos. */
  avisos: string[];
  /** Matérias que merecem um segundo olhar, com o motivo. A chave é a posição em `cursadas`. */
  suspeitas: Map<number, string>;
}

const conta = (c: DisciplinaCursada) => ["aprovado", "consignado", "dispensado"].includes(c.situacao);

export function conferirLeitura(
  perfil: PerfilAluno,
  conhecidos: ReadonlySet<string>,
  leitura: { porImagem: boolean; semLeitura: number },
): Conferencia {
  const avisos: string[] = [];
  const suspeitas = new Map<number, string>();
  perfil.cursadas.forEach((c, i) => {
    if (!conhecidos.has(c.codigo)) suspeitas.set(i, "Código que o Oásis não conhece");
    else if (c.media !== null && c.media > 10) suspeitas.set(i, "Média acima de 10");
    else if (c.frequencia !== null && c.frequencia > 100) suspeitas.set(i, "Frequência acima de 100%");
    else if (c.media === 0 && conta(c)) suspeitas.set(i, "Aprovada com média zero");
  });

  if (perfil.avisos.length > 0) {
    avisos.push("Uma ou mais linhas do histórico não puderam ser entendidas. Veja se falta alguma matéria na lista.");
  }
  const resumo = perfil.resumoGeral;
  if (resumo) {
    const grupos = [
      ["obrigatoria", "obrigatórias", resumo.obrigatorias],
      ["optativa", "optativas", resumo.optativas],
    ] as const;
    for (const [origem, nome, quadro] of grupos) {
      const doGrupo = perfil.cursadas.filter((c) => c.origem === origem);
      const soma = (l: DisciplinaCursada[]) => l.reduce((s, c) => s + (c.cht ?? 0), 0);
      const aprovadas = soma(doGrupo.filter(conta));
      // O Portal às vezes deixa uma equivalência fora de um dos totais. Basta um deles fechar.
      if (!quadro || aprovadas === quadro.aprovadaTotal || soma(doGrupo) === quadro.cursada) continue;
      if (quadro.aprovadaTotal === undefined) continue;
      avisos.push(
        `As horas de ${nome} lidas somam ${aprovadas} e o Quadro Resumo do histórico mostra ${quadro.aprovadaTotal}. ` +
          "Pode ser uma regra do Portal ou uma matéria lida errado.",
      );
    }
  } else if (leitura.porImagem) {
    avisos.push("O Quadro Resumo do histórico não foi lido, então o Oásis não conseguiu conferir a soma das horas.");
  }
  if (leitura.semLeitura > 0 && !leitura.porImagem && leitura.semLeitura > 5) {
    avisos.push(`${leitura.semLeitura} letras do arquivo não foram reconhecidas.`);
  }
  return { avisos, suspeitas };
}
