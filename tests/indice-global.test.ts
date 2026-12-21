import "./comOfertas";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { CURSOS } from "../src/domain/dadosCurso";
import { nomeDaDisciplinaParaAvaliacao } from "../src/domain/reviews/alvos";
import {
  construirIndiceGlobal,
  consultaDoIndice,
  rosterDoIndice,
  type IndiceGlobal,
} from "../src/domain/reviews/indiceGlobal";
import { construirRoster } from "../src/domain/reviews/professores";
import { CAMINHO_INDICE, serializarIndice } from "../scripts/gerar-indice-global";

// TASK-103. O setup global carregou todas as ofertas e matrizes, então aqui os
// cursos têm tudo, como na ingestão.
const versionado = readFileSync(CAMINHO_INDICE, "utf8");
const indice = JSON.parse(versionado) as IndiceGlobal;
const gerado = construirIndiceGlobal(CURSOS);

describe("índice global das avaliações", () => {
  it("o arquivo versionado é igual ao que as ofertas e matrizes geram", () => {
    // Falhou? Rode `npm run indice-global` e versione data/indice-global.json.
    expect(versionado.replace(/\r\n/g, "\n")).toBe(serializarIndice(gerado));
  });

  it("o roster do índice é o mesmo das ofertas", () => {
    const antigo = construirRoster(CURSOS);
    const novo = rosterDoIndice(indice);
    expect(novo.unidades).toEqual(antigo.unidades);
    const codigos = new Set(antigo.unidades.flatMap((u) => u.disciplinas));
    for (const codigo of codigos) {
      expect(novo.elencoDaDisciplina(codigo).map((u) => u.id), codigo).toEqual(
        antigo.elencoDaDisciplina(codigo).map((u) => u.id),
      );
    }
    const algum = antigo.unidades[0];
    expect(novo.porId(algum.id)).toEqual(algum);
  });

  it("dá o mesmo nome de matéria que a busca nos cursos", () => {
    const consulta = consultaDoIndice(indice);
    const matrizVazia = { ...CURSOS[0].matriz, disciplinas: [] };
    const codigos = [
      ...Object.keys(indice.nomes),
      ...CURSOS.flatMap((c) => c.matriz.disciplinas.map((d) => d.codigo)),
      "XYZ999",
    ];
    for (const codigo of new Set(codigos)) {
      expect(nomeDaDisciplinaParaAvaliacao(codigo, matrizVazia, consulta), codigo).toBe(
        nomeDaDisciplinaParaAvaliacao(codigo, matrizVazia, CURSOS),
      );
    }
  });

  it("sabe quais códigos têm professor numa turma versionada", () => {
    const consulta = consultaDoIndice(indice);
    const comProfessor = indice.comDocente[0];
    expect(consulta.temDocente([comProfessor])).toBe(true);
    expect(consulta.temDocente(["XYZ999"])).toBe(false);
    expect(indice.comDocente.length).toBeGreaterThan(400);
  });

  it("fica pequeno perto das ofertas que substitui", () => {
    // Hoje ~28 KiB comprimido. Se passar do teto, é hora de partir por câmpus.
    expect(gzipSync(versionado).byteLength).toBeLessThan(80 * 1024);
  });

  it("nenhuma tela baixa mais as ofertas ou as matrizes de todos os cursos", () => {
    for (const arquivo of ["App.tsx", "feedback/FichaMateria.tsx", "feedback/FormularioReview.tsx"]) {
      const fonte = readFileSync(new URL(`../src/ui/${arquivo}`, import.meta.url), "utf8");
      expect(fonte, arquivo).not.toMatch(/carregarTodasOfertas|carregarTodasMatrizes|construirRoster\(/);
    }
  });
});
