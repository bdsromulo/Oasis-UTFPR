// Leitura de histórico em PDF sem texto (TASK-107). Tudo aqui é sintético.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ajustarCodigos, conferirLeitura, descartarQuadroIncompleto } from "../src/domain/historico/conferencia";
import { escalaDaImagem, prepararTabela, reconhecer, trechosDosContornos, type CodigosPdf, type Desenho, type TabelaBruta } from "../src/domain/historico/contornos";
import { agruparEmLinhas, extrairLinhas } from "../src/domain/historico/extrair-linhas";
import { semTextoIndexavel } from "../src/domain/historico/semTexto";
import { parseHistorico } from "../src/domain/historico/parser";
import type { DisciplinaMatriz } from "../src/domain/tipos";
import { criarReparo, repararLinha, repararQuadro } from "../src/domain/historico/ocr/reparo";

const tabela = prepararTabela(JSON.parse(readFileSync("data/formas-letras.json", "utf8")) as TabelaBruta);
const conhecidos = new Set((JSON.parse(readFileSync("data/codigos-conhecidos.json", "utf8")) as { codigos: string }).codigos.split(" "));

/** Desenha a frase com as medidas da fonte, como o Microsoft Print to PDF faz. */
function desenhar(frase: string, fonte: string, tamanho: number, x: number, y: number): Desenho[] {
  // A tabela é indexada pela sequência de traços.
  const formas = [...tabela].flatMap(([tracos, lista]) => lista.filter((f) => f.fonte === fonte).map((f) => ({ ...f, tracos })));
  const saida: Desenho[] = [];
  for (const letra of frase) {
    if (letra === " ") {
      x += tamanho * 0.35;
      continue;
    }
    const f = formas.find((q) => q.letra === letra);
    if (!f) throw new Error(`sem a letra ${letra}`);
    const px = (v: number) => x + v * tamanho;
    const py = (v: number) => y + v * tamanho;
    saida.push({
      tracos: f.tracos,
      x0: px(f.x0), x1: px(f.x1), y0: py(f.y0), y1: py(f.y1),
      contornos: f.contornos.map(([x0, y0, x1, y1, cx, cy, inclinacao], i) => ({
        tracos: `m${f.tracos.split("m")[i + 1]}`,
        x0: px(x0), x1: px(x1), y0: py(y0), y1: py(y1),
        cx: px(cx), cy: py(cy), inclinacao: inclinacao * tamanho * tamanho,
      })),
    });
    x += f.avanco * tamanho;
  }
  return saida;
}

describe("PDF com letras desenhadas", () => {
  it.each(["verdana", "verdana-negrito", "arial"])("reconhece a frase inteira em %s", (fonte) => {
    const frase = "1 ICSF13 Fundamentos De Programação 6 90 0 8,5 100,0 2 2024";
    const { letras, semLeitura } = reconhecer(desenhar(frase, fonte, 7.5, 40, 500), tabela);
    expect(semLeitura).toBe(0);
    expect(agruparEmLinhas(1, trechosDosContornos(letras)).map((l) => l.texto)).toEqual([frase]);
  });

  it("separa o que tem o mesmo desenho por espelho ou por tamanho", () => {
    const frase = "Média 9,0 (A/B) - Órgão, lógica e pôde: 0 O o";
    const { letras } = reconhecer(desenhar(frase, "verdana", 8, 40, 500), tabela);
    expect(agruparEmLinhas(1, trechosDosContornos(letras))[0].texto).toBe(frase);
  });
});

describe("resolução da imagem da página", () => {
  const OPS = { save: 1, restore: 2, transform: 3, paintFormXObjectBegin: 4, paintFormXObjectEnd: 5, paintImageXObject: 6 } as CodigosPdf;
  const ops = (...lista: [number, unknown[]][]) => ({ fnArray: lista.map((l) => l[0]), argsArray: lista.map((l) => l[1]) });

  it("vem da imagem que cobre a largura, mesmo girada, e ignora o logotipo", () => {
    const logo: [number, unknown[]][] = [[1, []], [3, [50, 0, 0, 50, 0, 0]], [6, ["logo", 4000, 4000]], [2, []]];
    expect(escalaDaImagem(ops(...logo, [3, [600, 0, 0, 800, 0, 0]], [6, ["pagina", 1200, 1600]]), OPS, 600)).toBe(2);
    expect(escalaDaImagem(ops([3, [0, 600, -800, 0, 0, 0]], [6, ["pagina", 900, 1200]]), OPS, 600)).toBe(1.5);
    expect(escalaDaImagem(ops(...logo), OPS, 600)).toBeNull();
  });
});

describe("reconhecer que falta texto", () => {
  it("aceita o histórico com texto e aponta o vazio e o que só tem cabeçalho", async () => {
    const dados = readFileSync("tests/fixtures/historico-sintetico.pdf");
    const linhas = await extrairLinhas(new Uint8Array(dados).buffer as ArrayBuffer);
    expect(semTextoIndexavel(linhas)).toBe(false);
    expect(semTextoIndexavel([])).toBe(true);
    expect(semTextoIndexavel([1, 2, 3].map((pagina) => ({ pagina, texto: "22/12/2026, 10:00 Histórico Escolar" })))).toBe(true);
  });
});

describe("conserto da linha lida por OCR", () => {
  const reparar = criarReparo(conhecidos);
  it.each([
    ["1 ICSF13 Fundamentos S73 R 6 90 o 8,5 1000 2 2025", "1 ICSF13 Fundamentos S73 R 6 90 0 8,5 100,0 2 2025"],
    ["2 ICSX50 S73 E 0 90 0 * 1 2026 Aprovado", "2 ICSX50 S73 E 0 90 0 * * 1 2026 Aprovado"],
    ["3 COE70A, Comunicação S23 R - 2 30 0 9,5 87,5 1 .2026", "3 COE70A Comunicação S23 R 2 30 0 9,5 87,5 1 2026"],
    ["1 ICSF 1 3 S73 R 6 90 0 8,5 100,0 2 2025", "1 ICSF13 S73 R 6 90 0 8,5 100,0 2 2025"],
    ["3 ICSH31 S73 R 3 5 0 9,4 88,2 1 2026", "3 ICSH31 S73 R 3 45 0 9,4 88,2 1 2026"],
    ["11ICSF13 Fundamentos SO01 R 6 90 0 7,5 95,0 12025", "1 ICSF13 Fundamentos S01 R 6 90 0 7,5 95,0 1 2025"],
    ["A provado Por Nota/Frequência", "Aprovado Por Nota/Frequência"],
  ])("%s", (lida, certa) => expect(reparar(lida)).toBe(certa));

  it("não troca código de curso novo pelo de uma matéria conhecida e parecida", () => {
    const deCursoNovo = criarReparo(new Set(["CSF30", "MA7AL"]));
    const linha = "1 ICSF30 Estruturas S73 R 3 45 0 6,0 100,0 1 2026";
    expect(deCursoNovo(linha)).toBe(linha);
    expect(deCursoNovo("2 MAT7AL Álgebra S73 R 4 60 0 8,9 82,1 1 2025")).toContain("MAT7AL");
  });

  it("tira a sujeira do Quadro Resumo pela conta que ele fecha", () => {
    expect(repararQuadro("CHT Disciplinas Obrigatórias - 2.005 645 1 645 1 1.360 645")).toBe("CHT Disciplinas Obrigatórias 2.005 645 645 1.360 645");
    expect(repararQuadro("| CHT Disciplinas Optativas 840 o 0 840 0 1")).toBe("CHT Disciplinas Optativas 840 0 0 840 0");
    const semConta = "CHT Disciplinas Eletivas 105 45 44 60 45 7";
    expect(repararQuadro(semConta)).toBe(semConta);
  });

  it("não inventa par para a aprovação por suficiência", () => {
    const linha = "1 CSF13 Fundamentos S71 R 6 90 0 6 10.0 * 1 2020";
    expect(repararLinha(linha)).toBe(linha);
  });

  it("deixa como está a linha certa, o código desconhecido e o texto corrido", () => {
    for (const linha of [
      "2 MAT7C1 Cálculo Diferencial E Integral 1 S71 R 6 90 0 6,0 85,3 1 2026",
      "Maria Da Silva - Doutorado",
      "Resumo Optativas (Carga horária total)",
    ]) expect(reparar(linha)).toBe(linha);
  });
});

describe("Quadro Resumo", () => {
  it("lê cada linha por conta própria, mesmo sem o título e sem as obrigatórias", () => {
    const { resumoGeral } = parseHistorico(["CHT Disciplinas Optativas 840 315 0 840 315"]);
    expect(resumoGeral?.optativas).toEqual({ total: 840, cursada: 315, aprovada: 0, faltante: 840, aprovadaTotal: 315 });
    expect(resumoGeral?.obrigatorias.aprovadaTotal).toBeUndefined();
  });
});

describe("conferência da leitura", () => {
  async function perfil() {
    const linhas = await extrairLinhas(new Uint8Array(readFileSync("tests/fixtures/historico-sintetico.pdf")).buffer as ArrayBuffer);
    return parseHistorico(linhas.map((l) => l.texto));
  }
  const leitura = { porImagem: true, semLeitura: 0 };

  it("aponta código desconhecido e média impossível na própria matéria", async () => {
    const p = await perfil();
    p.cursadas[0] = { ...p.cursadas[0], codigo: "ZZZ9Z9" };
    p.cursadas[1] = { ...p.cursadas[1], codigo: "ICSF13", media: 85 };
    const { suspeitas } = conferirLeitura(p, conhecidos, leitura);
    expect(suspeitas.get(0)).toMatch(/Código/);
    expect(suspeitas.get(1)).toMatch(/Média/);
  });

  it("ajusta o código que não existe pela matriz do aluno e conta que ajustou", async () => {
    const { disciplinas } = JSON.parse(readFileSync("data/matriz-981.json", "utf8")) as { disciplinas: DisciplinaMatriz[] };
    const p = await perfil();
    // "ICF220" fica à mesma distância de três matérias de 45 horas, então ninguém adivinha.
    const lidos = ["ICXF20", "ICS13", "ICSF13", "ICF220"];
    p.cursadas = lidos.map((codigo, i) => ({ ...p.cursadas[0], codigo, cht: [45, 90, 90, 45][i] }));
    const ajustes = ajustarCodigos(p, disciplinas, conhecidos);
    expect(p.cursadas.map((c) => c.codigo)).toEqual(["ICSF20", "ICSF13", "ICSF13", "ICF220"]);
    expect([...ajustes]).toEqual([[0, "ICXF20"], [1, "ICS13"]]);
    const { suspeitas } = conferirLeitura(p, conhecidos, leitura, ajustes);
    expect(suspeitas.get(0)).toBe("Código lido como ICXF20 e ajustado pela sua matriz");
    expect(suspeitas.has(2)).toBe(false);
    expect(suspeitas.get(3)).toMatch(/não conhece/);
  });

  it("avisa quando a soma das horas não fecha com o Quadro Resumo", async () => {
    const p = await perfil();
    p.avisos = [];
    const soma = p.cursadas.filter((c) => c.origem === "obrigatoria" && ["aprovado", "consignado", "dispensado"].includes(c.situacao)).reduce((s, c) => s + (c.cht ?? 0), 0);
    const quadro = (aprovadaTotal: number) => ({ total: 1000, aprovada: aprovadaTotal, faltante: 0, cursada: -1, aprovadaTotal });
    const optativas = p.cursadas.filter((c) => c.origem === "optativa" && ["aprovado", "consignado", "dispensado"].includes(c.situacao)).reduce((s, c) => s + (c.cht ?? 0), 0);
    p.resumoGeral = { obrigatorias: quadro(soma), optativas: quadro(optativas), eletivas: quadro(0) };
    expect(conferirLeitura(p, conhecidos, leitura).avisos).toEqual([]);
    p.resumoGeral.obrigatorias = quadro(soma + 45);
    expect(conferirLeitura(p, conhecidos, leitura).avisos).toEqual([expect.stringContaining("obrigatórias")]);
    p.resumoGeral.obrigatorias = quadro(soma);
    p.resumoGeral.optativas = { total: 0, aprovada: 0, faltante: 0 };
    expect(conferirLeitura(p, conhecidos, leitura).avisos).toEqual([expect.stringContaining("total de optativas")]);
    descartarQuadroIncompleto(p);
    expect(p.resumoGeral).toBeNull();
  });
});
