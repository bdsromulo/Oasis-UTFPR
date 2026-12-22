// Procura sinais de leitura errada no perfil lido de um PDF sem texto (TASK-107). Módulo puro.
import type { DisciplinaCursada, DisciplinaMatriz, PerfilAluno } from "../tipos";

export interface Conferencia {
  /** Frases prontas para a tela, da mais importante para a menos. */
  avisos: string[];
  /** Matérias que merecem um segundo olhar, com o motivo. A chave é a posição em `cursadas`. */
  suspeitas: Map<number, string>;
}

const conta = (c: DisciplinaCursada) => ["aprovado", "consignado", "dispensado"].includes(c.situacao);

/** Quantas letras é preciso trocar, pôr ou tirar para ir de um código ao outro. */
function letrasDeDiferenca(a: string, b: string): number {
  let anterior = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    for (let j = 1; j <= b.length; j++) {
      atual[j] = Math.min(anterior[j] + 1, atual[j - 1] + 1, anterior[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    anterior = atual;
  }
  return anterior[b.length];
}

/**
 * Código que não existe e se parece com um só da matriz do aluno, de mesma carga horária, passa a
 * ser esse. Devolve a posição de cada matéria ajustada e o código que tinha sido lido.
 */
export function ajustarCodigos(
  perfil: PerfilAluno,
  matriz: readonly DisciplinaMatriz[],
  conhecidos: ReadonlySet<string>,
): Map<number, string> {
  const cargas = new Map<string, number | null>();
  for (const d of matriz) {
    for (const e of d.equivalentes) cargas.set(e.codigo, e.cht);
  }
  for (const d of matriz) cargas.set(d.codigo, d.horas.total);
  const ajustes = new Map<number, string>();
  perfil.cursadas.forEach((c, i) => {
    if (conhecidos.has(c.codigo) || c.cht === null) return;
    let menor = 3;
    let candidatos: string[] = [];
    for (const [codigo, cht] of cargas) {
      if (cht !== c.cht) continue;
      const d = letrasDeDiferenca(c.codigo, codigo);
      if (d < menor) {
        menor = d;
        candidatos = [codigo];
      } else if (d === menor) candidatos.push(codigo);
    }
    if (menor > 2 || candidatos.length !== 1) return;
    ajustes.set(i, c.codigo);
    perfil.cursadas[i] = { ...c, codigo: candidatos[0] };
  });
  return ajustes;
}

export function conferirLeitura(
  perfil: PerfilAluno,
  conhecidos: ReadonlySet<string>,
  leitura: { porImagem: boolean; semLeitura: number },
  ajustes: ReadonlyMap<number, string> = new Map(),
): Conferencia {
  const avisos: string[] = [];
  const suspeitas = new Map<number, string>();
  perfil.cursadas.forEach((c, i) => {
    const lido = ajustes.get(i);
    if (lido !== undefined) suspeitas.set(i, `Código lido como ${lido} e ajustado pela sua matriz`);
    else if (!conhecidos.has(c.codigo)) suspeitas.set(i, "Código que o Oásis não conhece");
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
      if (quadro?.aprovadaTotal === undefined) {
        // Sem o total, uma matéria pulada passaria em silêncio.
        if (leitura.porImagem) {
          avisos.push(`O total de ${nome} do Quadro Resumo não foi lido. Veja com atenção se falta alguma matéria.`);
        }
        continue;
      }
      if (aprovadas === quadro.aprovadaTotal || soma(doGrupo) === quadro.cursada) continue;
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

/** Quadro Resumo lido pela metade traria total zerado para o painel. Sem ele, o app usa a matriz. */
export function descartarQuadroIncompleto(perfil: PerfilAluno): void {
  const q = perfil.resumoGeral;
  if (q && [q.obrigatorias, q.optativas, q.eletivas].some((g) => g.aprovadaTotal === undefined)) perfil.resumoGeral = null;
}
