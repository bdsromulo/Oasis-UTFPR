import type { SavefileOasis } from "../savefile";
import { FREQUENCIA_MINIMA, MEDIA_MINIMA_LIBERACAO } from "../motor/prerequisitos";

/** Nome que vai na cópia no lugar do nome do aluno. */
export const NOME_SUBSTITUTO = "Aluno do reporte";

/**
 * Troca o valor real pelo limiar da regra de liberação (TASK-45), para que a
 * regra dê o mesmo resultado sem expor o número. `null` continua `null`.
 */
function reduzirAoLimiar(valor: number | null, limiar: number): number | null {
  if (valor === null) return null;
  return valor >= limiar ? limiar : 0;
}

/** Troca todo decimal e todo percentual de um trecho cru do PDF por `#`. */
function ocultarNumeros(texto: string): string {
  return texto.replace(/\d+\s*%/g, "#").replace(/\d+[.,]\d+/g, "#");
}

/**
 * Cópia do savefile que pode sair do navegador junto com um reporte (desenho §6.5).
 * Não altera o savefile recebido.
 */
export function limparSavefile(s: SavefileOasis): SavefileOasis {
  const perfil = s.dados.perfil;
  if (!perfil) return { ...s, dados: { ...s.dados } };

  return {
    ...s,
    dados: {
      ...s.dados,
      perfil: {
        ...perfil,
        nome: NOME_SUBSTITUTO,
        matricula: null,
        coefAbsoluto: null,
        coefNormalizado: null,
        aprovadas: [...perfil.aprovadas],
        cursadas: perfil.cursadas.map((c) =>
          c.situacao === "reprovado"
            ? {
                ...c,
                media: reduzirAoLimiar(c.media, MEDIA_MINIMA_LIBERACAO),
                frequencia: reduzirAoLimiar(c.frequencia, FREQUENCIA_MINIMA),
              }
            : { ...c, media: null, frequencia: null },
        ),
        avisos: perfil.avisos.map(ocultarNumeros),
      },
    },
  };
}

/** Motivos para recusar a cópia. Lista vazia libera o envio. */
export function conferirLimpeza(
  original: { nome: string; matricula: string | null } | null,
  limpo: SavefileOasis,
): string[] {
  const motivos: string[] = [];
  const json = JSON.stringify(limpo).toLowerCase();

  const nome = original?.nome.trim() ?? "";
  if (nome.length >= 2 && json.includes(nome.toLowerCase())) {
    motivos.push("O nome do aluno apareceu na cópia.");
  }
  const ra = original?.matricula?.trim() ?? "";
  if (ra && json.includes(ra.toLowerCase())) {
    motivos.push("O RA do aluno apareceu na cópia.");
  }

  const cursadas = limpo.dados.perfil?.cursadas ?? [];
  if (cursadas.some((c) => ![null, 0, MEDIA_MINIMA_LIBERACAO].includes(c.media))) {
    motivos.push("Sobrou uma média real numa matéria cursada.");
  }
  if (cursadas.some((c) => ![null, 0, FREQUENCIA_MINIMA].includes(c.frequencia))) {
    motivos.push("Sobrou uma frequência real numa matéria cursada.");
  }

  return motivos;
}
