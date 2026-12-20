/**
 * Worker do pdf.js com tolerância maior a letras espaçadas.
 *
 * O pdf.js fabrica um espaço quando a sobra entre duas letras passa de 10,2% do
 * corpo da fonte. Parte dos PDFs salvos no Windows posiciona cada letra em pixel
 * inteiro, e o arredondamento passa desse limite. "ICSD20" virava "IC SD20" e a
 * tabela inteira do histórico se perdia (BUG-02).
 *
 * O pdf.js não expõe essa tolerância como opção, então o valor é trocado no
 * código do worker. O build e os testes usam esta mesma função. Com 15% o
 * espécime ainda sai quebrado e com 20% sai inteiro. O espaço de verdade na
 * Verdana mede 35% do corpo, longe do novo limite.
 */
const TOLERANCIA = ".2";
const RE_TOLERANCIA = /\b(trackingSpaceMin|spaceInFlowMin)=\.102\*/g;

export function ajustarToleranciaDeEspaco(codigo: string): string {
  const achados = codigo.match(RE_TOLERANCIA)?.length ?? 0;
  if (achados !== 2) {
    throw new Error(
      `O worker do pdf.js mudou: esperava 2 limites de espaço e achei ${achados}. Reveja scripts/worker-pdf.ts.`,
    );
  }
  return codigo.replace(RE_TOLERANCIA, `$1=${TOLERANCIA}*`);
}
