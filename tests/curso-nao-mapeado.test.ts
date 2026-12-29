// Histórico de curso que o Oásis não tem (TASK-113). Nenhum dado de aluno.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CAMPI, CURSOS_MAPEADOS, idDoCurso } from "../src/domain/catalogo";
import { identificarNaoMapeado, type CursoNaoMapeado } from "../src/domain/historico/cursoNaoMapeado";
import { dadosParaEntrar } from "../src/ui/telas/Checkin";
import { TelaCursoNaoMapeado } from "../src/ui/telas/TelaCursoNaoMapeado";
import { caminhoDaTela } from "../src/ui/telemetria";

const nada = () => undefined;
const historico = (nome: string, codigo: string) => [
  "Histórico Escolar", "Aluno: 9999999 - Fulana De Teste", `Curso: ${codigo} - ${nome} Período: 5`, "Matriz: 77 - Matriz 1",
];
const ler = (c: string) => readFileSync(new URL(`../${c}`, import.meta.url), "utf8").replace(/\s+/g, " ");
const tela = (caso: CursoNaoMapeado) =>
  renderToStaticMarkup(createElement(TelaCursoNaoMapeado, { caso, historico: null, onSoGrade: nada, onVoltar: nada }));

describe("identificação pelo histórico", () => {
  it("acha o curso e o câmpus de todo curso sem matriz cujo código e nome não se repetem", () => {
    const todos = CAMPI.flatMap((campus) => campus.cursos.map((curso) => ({ id: idDoCurso(campus.id, curso.codigo), curso })));
    let achados = 0;
    for (const { id, curso } of todos.filter((c) => !CURSOS_MAPEADOS[c.id])) {
      const { cursoId } = identificarNaoMapeado(historico(curso.nome, curso.codigo), 77);
      // Errar o câmpus é pior que perguntar.
      if (cursoId === null) continue;
      expect(cursoId).toBe(id);
      achados++;
    }
    expect(achados).toBeGreaterThan(140);
  });

  it("não chuta o câmpus quando o mesmo código e nome existem em mais de um", () => {
    expect(identificarNaoMapeado(historico("Tecnologia em Alimentos", "1"), 77)).toEqual({
      cursoId: null, lido: "Tecnologia em Alimentos", matriz: 77, falta: "curso",
    });
  });

  it("curso fora do catálogo ou sem cabeçalho legível deixa a escolha para a pessoa", () => {
    expect(identificarNaoMapeado(historico("Astronomia Aplicada", "999"), 77)).toMatchObject({ cursoId: null, falta: "curso" });
    expect(identificarNaoMapeado(["Matriz: 77"], 77)).toEqual({ cursoId: null, lido: null, matriz: 77, falta: "curso" });
  });

  it("matriz antiga de curso já mapeado é outro caso", () => {
    expect(identificarNaoMapeado(historico("Sistemas de Informação", "236"), 616)).toMatchObject({
      cursoId: "curitiba-236", falta: "matriz",
    });
  });
});

describe("tela", () => {
  const novo: CursoNaoMapeado = { cursoId: "curitiba-39", lido: "Tec Radiologia", matriz: 77, falta: "curso" };

  it("explica, convida e já traz o formulário na mesma tela", () => {
    const html = tela(novo);
    expect(html).toMatch(/<h2[^>]*text-3xl[^>]*>Seu curso ainda não está mapeado, mas tudo bem/);
    expect(html).toMatch(/para você e para seus colegas/);
    expect(html).toContain("Basta preencher o formulário abaixo");
    expect(html).toContain("Escolher a matriz");
    expect(html).toContain("Só montar minha grade");
    // Um passo por vez. O resto aparece depois da matriz.
    for (const depois of ["E-mail para resposta", "Quero enviar do meu jeito", ">Enviar<"]) expect(html).not.toContain(depois);
    expect(html.match(/bg-utfpr-500/g)).toHaveLength(1);
  });

  it("com PDF sem texto, pede outro histórico em vez de dizer que ele já está lá", () => {
    expect(tela(novo)).toContain("não tem texto");
    const comArquivo = renderToStaticMarkup(createElement(TelaCursoNaoMapeado, {
      caso: novo, historico: new File(["%PDF"], "h.pdf"), onSoGrade: nada, onVoltar: nada,
    }));
    expect(comArquivo).toContain("já está aqui e não saiu do seu aparelho");
    expect(comArquivo).not.toContain("não tem texto");
  });

  it("sem curso identificado, pede a escolha antes da grade", () => {
    const html = tela({ ...novo, cursoId: null });
    expect(html.match(/<select/g)).toHaveLength(2);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Só montar minha grade/);
  });

  it("matriz antiga não pede envio e destaca a grade", () => {
    const html = tela({ cursoId: "curitiba-236", lido: "Sistemas de Informação", matriz: 616, falta: "matriz" });
    expect(html).toContain("616");
    expect(html).not.toContain("Escolher a matriz");
    expect(html).toMatch(/<button[^>]*bg-utfpr-500[^>]*>(?:(?!<\/button>).)*Só montar minha grade/);
  });
});

describe("ligação com o site", () => {
  it("a grade abre no curso certo, com a matriz vigente quando ela existe", () => {
    expect(dadosParaEntrar("curitiba-39")).toEqual({ campus: "curitiba", curso: "curitiba-39", matriz: "" });
    expect(dadosParaEntrar("curitiba-236")).toEqual({ campus: "curitiba", curso: "bsi-981", matriz: "981" });
    expect(dadosParaEntrar("nada-1")).toBeNull();
  });

  it("a medição leva só o nome da tela", () => {
    const base = {
      checkinVisivel: true, comoUsarAberta: false, sobreAberta: false, giAberta: false, guia: null,
      aba: "planejamento", abaSituacao: "painel", abaPlanejamento: "cursar",
    } as const;
    expect(caminhoDaTela({ ...base, naoMapeadoAberto: true })).toBe("/curso-nao-mapeado");
    expect(caminhoDaTela({ ...base, naoMapeadoAberto: false })).toBe("/checkin");
  });

  it("a leitura sem texto entrega o caso à tela em vez de mostrar falha", () => {
    expect(ler("src/ui/historico/useLeituraSemTexto.tsx")).toContain("e instanceof HistoricoNaoMapeado");
  });
});
