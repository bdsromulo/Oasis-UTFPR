import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// TASK-104. O setup carrega só as matrizes. O teste que lê ofertas de curso com
// matriz importa "./comOfertas", senão as ofertas chegam vazias e a falha aparece
// longe da causa, como "Cannot read properties of undefined".
const LE_OFERTAS = /ofertaDoSemestre\(|\.ofertas\[|construirRoster\(CURSOS|construirIndiceGlobal\(/;
const CARREGA = /import "\.\/comOfertas";|carregarOfertasDoCurso\(|carregarTodasOfertas\(|carregarSoOferta\(|carregarOfertasHistoricasMecatronica\(/;

describe("testes que leem ofertas", () => {
  it("importam ./comOfertas ou carregam as ofertas que usam", () => {
    const pasta = new URL("./", import.meta.url);
    const faltando = readdirSync(pasta)
      .filter((f) => f.endsWith(".test.ts") && f !== "testes-com-ofertas.test.ts")
      .filter((f) => {
        const fonte = readFileSync(new URL(f, pasta), "utf8");
        return LE_OFERTAS.test(fonte) && !CARREGA.test(fonte);
      });
    expect(faltando, 'acrescente import "./comOfertas"; no topo destes arquivos').toEqual([]);
  });
});
