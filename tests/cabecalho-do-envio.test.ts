// Conferência do cabeçalho no envio de curso (TASK-108). Nenhum dado de aluno.
import { describe, expect, it } from "vitest";
import { cursoDoCatalogo } from "../src/domain/catalogo";
import { duvidaDeCurso, lerCabecalho } from "../src/domain/feedback/cabecalho";
import { recusaDaMatriz, recusaDoHistoricoNoEnvio } from "../src/domain/feedback/envioCurso";

const curso = (id: string) => cursoDoCatalogo(id)!;
const matriz = (nome: string, codigo: string, campus = "Curitiba") => [
  "Consulta Curso e Matriz Curricular", `Câmpus ${campus}`, "Matriz Curricular - Versão 1", `Câmpus: ${campus}`,
  `Curso(s): ${nome} (${codigo})`, "Matriz: 978 - Matriz 3",
];
const historico = (nome: string, codigo: string) => [
  "Histórico Escolar", "Aluno: 9999999 - Fulana De Teste", `Curso: ${codigo} - ${nome} Período: 5`, "Matriz: 978 - Matriz 3",
];
const DIAGRAMA = ["MINISTÉRIO DA EDUCAÇÃO Curso de Sistemas", "1º Período 2º Período 3º Período 4º Período 5º Período", "ICSX10 ICSX20"];

describe("tipo do documento", () => {
  it("separa lista de matérias, histórico e diagrama", () => {
    expect(lerCabecalho(matriz("Design", "213"))).toEqual({ tipo: "matriz", campus: "Curitiba", codigo: "213", curso: "Design", matriz: 978 });
    expect(lerCabecalho(historico("Eng Mecatrônica", "341"))).toMatchObject({ tipo: "historico", codigo: "341", curso: "Eng Mecatrônica", campus: null });
    expect(lerCabecalho(DIAGRAMA).tipo).toBe("diagrama");
    expect(lerCabecalho(["Um texto qualquer"]).tipo).toBeNull();
  });

  it("recusa o diagrama e aceita a primeira página da lista sem texto", () => {
    expect(recusaDaMatriz(DIAGRAMA)).toMatch(/diagrama[\s\S]*lista de matérias/);
    const pagina = [...matriz("Design", "213"), "1 DIN71A 1 DIN71B 1 DIN71C 1 DIN71D 2 DIN72A"];
    expect(recusaDaMatriz(pagina, true)).toBeNull();
    expect(recusaDaMatriz(pagina)).not.toBeNull();
  });

  it("histórico em papel ou sem texto nunca passa por matriz", () => {
    expect(recusaDaMatriz([...historico("Design", "213"), ...matriz("Design", "213")], true)).toMatch(/histórico/);
  });

  it("no campo do histórico, aponta a matriz e explica o PDF sem texto", () => {
    expect(recusaDoHistoricoNoEnvio(matriz("Design", "213"), false)).toMatch(/matriz do curso/);
    expect(recusaDoHistoricoNoEnvio(historico("Design", "213"), true)).toMatch(/Este é um histórico[\s\S]*Salvar como PDF/);
    expect(recusaDoHistoricoNoEnvio([], true)).toMatch(/^Este PDF não tem texto/);
    expect(recusaDoHistoricoNoEnvio(historico("Design", "213"), false)).toBeNull();
  });
});

describe("curso do arquivo diferente do escolhido", () => {
  it("fica em silêncio quando bate, mesmo com o nome abreviado", () => {
    expect(duvidaDeCurso(lerCabecalho(matriz("Eng Contr/Automação", "252")), curso("curitiba-252"))).toBeNull();
    expect(duvidaDeCurso(lerCabecalho(historico("Eng Contr/Automação", "252")), curso("curitiba-252"))).toBeNull();
  });

  it("sugere o curso do arquivo", () => {
    const d = duvidaDeCurso(lerCabecalho(matriz("Sist De Informação", "236")), curso("curitiba-274"));
    expect(d?.sugerido?.curso.nome).toBe("Bacharelado em Sistemas de Informação");
    expect(duvidaDeCurso(lerCabecalho(historico("Eng Mecatrônica", "341")), curso("curitiba-274"))?.sugerido?.curso.codigo).toBe("341");
  });

  it("não confunde o mesmo número em câmpus diferentes", () => {
    const d = duvidaDeCurso(lerCabecalho(matriz("Eng Civil", "5", "Guarapuava")), curso("curitiba-5"));
    expect(d?.sugerido?.campus.id).toBe("guarapuava");
    const h = duvidaDeCurso(lerCabecalho(historico("Eng Eletrônica", "7")), curso("apucarana-7"));
    expect(h?.sugerido).toMatchObject({ campus: { id: "toledo" }, curso: { codigo: "7" } });
  });

  it("sem curso escolhido, sugere o do arquivo e só com o número confirmado pelo nome", () => {
    expect(duvidaDeCurso(lerCabecalho(matriz("Eng Civil", "5", "Guarapuava")), null)?.sugerido?.curso.codigo).toBe("5");
    expect(duvidaDeCurso(lerCabecalho(historico("Eng Eletrônica", "7")), null)?.sugerido?.campus.id).toBe("toledo");
    expect(duvidaDeCurso(lerCabecalho(historico("Curso Que Não Existe", "7")), null)).toBeNull();
  });

  it("marca o curso que o Oásis já tem completo", () => {
    expect(duvidaDeCurso(lerCabecalho(matriz("Design", "213")), curso("curitiba-274"))?.completo).toBe(true);
    expect(duvidaDeCurso(lerCabecalho(matriz("Adm", "274")), curso("curitiba-39"))?.completo).toBe(false);
  });

  it("curso fora do catálogo vira aviso sem sugestão, e leitura incerta fica calada", () => {
    const cab = lerCabecalho(matriz("Curso Que Não Existe", "999"));
    expect(duvidaDeCurso(cab, curso("curitiba-274"))).toEqual({ sugerido: null, completo: false, lido: "Curso Que Não Existe" });
    expect(duvidaDeCurso(cab, curso("curitiba-274"), true)).toBeNull();
    expect(duvidaDeCurso(lerCabecalho(["ilegível"]), curso("curitiba-274"))).toBeNull();
  });
});
