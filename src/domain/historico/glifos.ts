// Posição exata das letras, lida do que o PDF manda desenhar (TASK-106). Módulo puro.
//
// O pdf.js entrega o texto em trechos e às vezes junta duas colunas num só. Aqui cada letra do
// trecho recebe a posição do desenho dela, para a tarja começar e acabar no lugar certo.

/** Um desenho de letra na página. Ligadura traz mais de um caractere. */
export interface Glifo {
  texto: string;
  x0: number;
  x1: number;
  y: number;
}

const TOLERANCIA = 0.6;

/**
 * Onde começa cada caractere do trecho, como fração da largura. Nulo quando os desenhos não
 * contam a mesma história do texto, e aí quem chama usa a medida estimada.
 */
export function avancosExatos(str: string, x: number, y: number, largura: number, glifos: Glifo[]): number[] | null {
  if (!(largura > 0)) return null;
  const daqui = glifos
    .filter((g) => Math.abs(g.y - y) < TOLERANCIA && g.x0 > x - TOLERANCIA && g.x1 < x + largura + TOLERANCIA && g.texto.trim() !== "")
    .sort((a, b) => a.x0 - b.x0);
  const posicoes: [number, number][] = [];
  let lido = "";
  for (const g of daqui) {
    const texto = g.texto.normalize("NFKC").replace(/\s/g, "");
    for (let i = 0; i < texto.length; i++) {
      const passo = (g.x1 - g.x0) / texto.length;
      posicoes.push([g.x0 + i * passo, g.x0 + (i + 1) * passo]);
    }
    lido += texto;
  }
  // Compara caractere a caractere no texto original, para os índices continuarem valendo.
  if (str.normalize("NFKC").length !== str.length || lido !== str.normalize("NFKC").replace(/\s/g, "")) return null;

  const fracao = (v: number) => Math.min(1, Math.max(0, (v - x) / largura));
  const saida: number[] = [];
  let k = 0;
  let fim = x;
  for (const c of str) {
    for (let u = 0; u < c.length; u++) {
      // O espaço começa onde a letra anterior acaba e vai até a próxima.
      if (c.trim() === "") saida.push(fracao(fim));
      else {
        saida.push(fracao(posicoes[k][0]));
        fim = posicoes[k][1];
        k++;
      }
    }
  }
  return [...saida, fracao(fim)];
}
