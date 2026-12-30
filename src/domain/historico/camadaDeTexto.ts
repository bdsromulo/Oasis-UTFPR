// Texto invisível sobre a imagem do histórico coberto (BUG-34), como num documento escaneado com OCR.
// Só entram letras que ficaram à mostra. O texto coberto não passa por aqui e não chega ao arquivo.
import type { Letra, LinhaPosicionada } from "./cobertura";

export interface TrechoDeTexto {
  texto: string;
  x: number;
  y: number;
  /** Do começo da primeira letra ao fim da última, sem contar o espaço final. */
  largura: number;
  altura: number;
}

/**
 * Palavras à mostra na página. `legivel` olha o desenho pronto e barra a letra que a máscara liberou
 * mas a pessoa não vê, como a que já estava sob uma caixa no PDF original. Uma letra barrada tira a
 * palavra toda, porque a borda da caixa pode parecer uma letra.
 */
export function trechosVisiveis(
  linhas: LinhaPosicionada[],
  mascaras: boolean[][],
  pagina: number,
  legivel: (letra: Letra) => boolean,
): TrechoDeTexto[] {
  const saida: TrechoDeTexto[] = [];
  linhas.forEach((linha, i) => {
    if (linha.pagina !== pagina || linha.girada) return;
    let texto = "";
    let letras: Letra[] = [];
    const fechar = (final = "") => {
      if (letras.length > 0 && letras.every(legivel)) {
        const fim = letras[letras.length - 1];
        const { x, y } = letras[0];
        saida.push({ texto: texto + final, x, y, largura: fim.x + fim.largura - x, altura: Math.max(...letras.map((l) => l.altura)) });
      }
      texto = "";
      letras = [];
    };
    linha.letras.forEach((letra, k) => {
      const c = linha.texto[k];
      if (mascaras[i]?.[k] !== false) fechar();
      else if (c.trim() === "") fechar(" ");
      else if (!letra) fechar();
      else {
        texto += c;
        letras.push(letra);
      }
    });
    fechar();
  });
  return saida;
}

/** O que o Windows-1252 tem fora do Latin-1 e aparece em documento em português. */
const FORA_DO_LATIN1: Record<string, number> = {
  "€": 0x80, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97,
};

function codificar(texto: string): number[] {
  const codigo = (c: string) => {
    const n = c.codePointAt(0)!;
    return (n >= 0x20 && n < 0x7f) || (n >= 0xa0 && n <= 0xff) ? n : FORA_DO_LATIN1[c];
  };
  return [...texto.normalize("NFC")].flatMap((c) => {
    const n = codigo(c);
    // Ligadura como "ﬁ" vira as duas letras. O que a fonte não tem vira interrogação.
    return n !== undefined ? [n] : [...c.normalize("NFKC")].map((d) => codigo(d) ?? 0x3f);
  });
}

/** Na Courier toda letra mede 600 milésimos do corpo, então a largura da palavra se ajusta sem tabela. */
const LARGURA_DA_LETRA = 0.6;

const numero = (n: number) => n.toFixed(3);

/** Operações do PDF que escrevem os trechos com a fonte `/T`, no modo que não desenha nada. */
export function operacoesDeTexto(trechos: TrechoDeTexto[]): string {
  const partes = trechos.flatMap(({ texto, x, y, largura, altura }) => {
    const letras = codificar(texto.trimEnd()).length;
    if (letras === 0 || !(largura > 0) || !(altura > 0)) return [];
    const escala = (100 * largura) / (letras * LARGURA_DA_LETRA * altura);
    const hex = codificar(texto).map((n) => n.toString(16).padStart(2, "0")).join("");
    return [`/T ${numero(altura)} Tf ${numero(escala)} Tz 1 0 0 1 ${numero(x)} ${numero(y)} Tm <${hex}> Tj`];
  });
  return partes.length === 0 ? "" : `BT 3 Tr\n${partes.join("\n")}\nET`;
}
