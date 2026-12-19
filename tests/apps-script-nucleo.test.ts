import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { CATEGORIAS_GERAL, CATEGORIAS_MATERIA, LIMITES } from "../src/domain/feedback/envio";

const nucleo = createRequire(import.meta.url)("../tools/apps-script/nucleo.js");

const AGORA = Date.parse("2026-12-16T15:00:00Z");

function envioValido(extra: Record<string, unknown> = {}) {
  return {
    tipo: "reporte",
    id: "11111111-2222-3333-4444-555555555555",
    ambiente: "producao",
    contexto: {
      origem: "catalogo",
      cursoId: "si981",
      matriz: 981,
      materia: {
        codigo: "BCC31A",
        nome: "Algoritmos",
        naMatriz: true,
        categoria: "Obrigatória",
        periodo: 1,
        cargaHoraria: 60,
        prerequisitos: ["BCC10A"],
        equivalentes: ["BCC31B"],
      },
      selecao: { semestre: "2026-2" },
      versao: "abc1234",
      geradoEm: "2026-12-16T14:59:00.000Z",
    },
    categoria: "prerequisito",
    comentario: "  O pré-requisito está errado.  ",
    email: null,
    anexos: [],
    savefile: null,
    isca: "",
    abertoEm: AGORA - 20000,
    enviadoEm: AGORA - 5000,
    ...extra,
  };
}

function base64DeBytes(n: number): string {
  return Buffer.alloc(n, 1).toString("base64");
}

describe("sincronia com envio.ts", () => {
  it("LIMITES_REPORTE bate com LIMITES", () => {
    expect(JSON.parse(JSON.stringify(nucleo.LIMITES_REPORTE))).toEqual(
      JSON.parse(JSON.stringify(LIMITES)),
    );
  });
  it("categorias batem com as do site", () => {
    expect(nucleo.CATEGORIAS_MATERIA).toEqual(CATEGORIAS_MATERIA);
    expect(nucleo.CATEGORIAS_GERAL).toEqual(CATEGORIAS_GERAL);
  });
  it("tetos", () => {
    expect(nucleo.TETO_REPORTES_HORA).toBe(30);
    expect(nucleo.PRAZO_LIMPEZA_DIAS).toBe(30);
  });
});

describe("validarEnvioReporte", () => {
  const ok = (c: unknown) => nucleo.validarEnvioReporte(c, AGORA);

  it("aceita um envio válido", () => {
    expect(ok(envioValido())).toEqual({ ok: true });
  });
  it("aceita reporte geral com categoria geral e sem matéria", () => {
    const c = envioValido({ categoria: "sugestao" });
    c.contexto.materia = null as never;
    expect(ok(c)).toEqual({ ok: true });
  });
  it("recusa corpo que não é objeto ou tipo errado", () => {
    expect(ok(null).ok).toBe(false);
    expect(ok("x").ok).toBe(false);
    expect(ok(envioValido({ tipo: "review" })).ok).toBe(false);
  });
  it("devolve motivo invalido com detalhe", () => {
    const r = ok(envioValido({ comentario: "   " }));
    expect(r).toMatchObject({ ok: false, motivo: "invalido" });
    expect(typeof r.detalhe).toBe("string");
  });
  it("recusa id vazio ou ambiente desconhecido", () => {
    expect(ok(envioValido({ id: "" })).ok).toBe(false);
    expect(ok(envioValido({ ambiente: "teste" })).ok).toBe(false);
  });
  it("mede o comentário depois do trim", () => {
    expect(ok(envioValido({ comentario: "a".repeat(2000) + "   " })).ok).toBe(true);
    expect(ok(envioValido({ comentario: "a".repeat(2001) })).ok).toBe(false);
    expect(ok(envioValido({ comentario: "" })).ok).toBe(false);
  });
  it("categoria depende de haver matéria", () => {
    expect(ok(envioValido({ categoria: "erro" })).ok).toBe(false);
    expect(ok(envioValido({ categoria: "inexistente" })).ok).toBe(false);
    const geral = envioValido({ categoria: "prerequisito" });
    geral.contexto.materia = null as never;
    expect(ok(geral).ok).toBe(false);
  });
  it("recusa código de matéria com formato inválido", () => {
    const c = envioValido();
    c.contexto.materia.codigo = "<script>";
    expect(ok(c).ok).toBe(false);
  });
  it("valida o e-mail opcional", () => {
    expect(ok(envioValido({ email: "aluno@alunos.utfpr.edu.br" })).ok).toBe(true);
    expect(ok(envioValido({ email: "aluno@" })).ok).toBe(false);
    expect(ok(envioValido({ email: "semarroba" })).ok).toBe(false);
  });
  it("recusa o quarto anexo", () => {
    const a = { nome: "a.png", tipo: "image/png", bytes: 3, base64: "AQID" };
    expect(ok(envioValido({ anexos: [a, a, a] })).ok).toBe(true);
    expect(ok(envioValido({ anexos: [a, a, a, a] })).ok).toBe(false);
  });
  it("recusa tipo de anexo fora da lista, inclusive HEIC", () => {
    const a = { nome: "foto.heic", tipo: "image/heic", bytes: 3, base64: "AQID" };
    expect(ok(envioValido({ anexos: [a] })).ok).toBe(false);
    expect(ok(envioValido({ anexos: [{ ...a, nome: "x.pdf", tipo: "application/pdf" }] })).ok).toBe(true);
  });
  it("confere o tamanho declarado e o decodificado do anexo", () => {
    const limite = LIMITES.bytesPorAnexo;
    const dentro = { nome: "a.png", tipo: "image/png", bytes: limite, base64: base64DeBytes(limite) };
    expect(ok(envioValido({ anexos: [dentro] })).ok).toBe(true);
    const declaradoGrande = { ...dentro, bytes: limite + 1 };
    expect(ok(envioValido({ anexos: [declaradoGrande] })).ok).toBe(false);
    const mentiroso = { nome: "a.png", tipo: "image/png", bytes: 10, base64: base64DeBytes(limite + 1) };
    expect(ok(envioValido({ anexos: [mentiroso] })).ok).toBe(false);
  });
  it("recusa isca preenchida", () => {
    expect(ok(envioValido({ isca: "http://spam" }))).toMatchObject({ ok: false, motivo: "invalido" });
  });
  it("recusa envio com menos de 3 segundos entre abrir e enviar", () => {
    expect(ok(envioValido({ abertoEm: AGORA - 2999, enviadoEm: AGORA })).ok).toBe(false);
    expect(ok(envioValido({ abertoEm: AGORA - 3000, enviadoEm: AGORA })).ok).toBe(true);
    expect(ok(envioValido({ abertoEm: "x" })).ok).toBe(false);
  });
});

describe("validarEnvioReporte, limites de tamanho e tipos", () => {
  const ok = (c: unknown) => nucleo.validarEnvioReporte(c, AGORA);
  const comMateria = (campos: Record<string, unknown>) => {
    const c = envioValido();
    Object.assign(c.contexto.materia, campos);
    return c;
  };
  const comContexto = (campos: Record<string, unknown>) => {
    const c = envioValido();
    Object.assign(c.contexto, campos);
    return c;
  };

  it("savefile acima do limite é recusado e no limite passa", () => {
    expect(ok(envioValido({ savefile: "a".repeat(LIMITES.bytesSavefile) })).ok).toBe(true);
    expect(ok(envioValido({ savefile: "a".repeat(LIMITES.bytesSavefile + 1) })).ok).toBe(false);
    expect(ok(envioValido({ savefile: 5 })).ok).toBe(false);
  });
  it("recusa strings longas do contexto", () => {
    expect(ok(comContexto({ versao: "v".repeat(201) })).ok).toBe(false);
    expect(ok(comContexto({ origem: "o".repeat(201) })).ok).toBe(false);
    expect(ok(comContexto({ cursoId: "c".repeat(201) })).ok).toBe(false);
    expect(ok(comContexto({ versao: "v".repeat(200) })).ok).toBe(true);
  });
  it("recusa selecao grande demais", () => {
    expect(ok(comContexto({ selecao: { x: "a".repeat(2001) } })).ok).toBe(false);
    expect(ok(comContexto({ selecao: [] })).ok).toBe(false);
  });
  it("recusa nome de matéria longo", () => {
    expect(ok(comMateria({ nome: "n".repeat(301) })).ok).toBe(false);
    expect(ok(comMateria({ nome: 7 })).ok).toBe(false);
  });
  it("prerequisitos e equivalentes precisam ser listas de textos curtos", () => {
    expect(ok(comMateria({ prerequisitos: "BCC10A" })).ok).toBe(false);
    expect(ok(comMateria({ prerequisitos: [1] })).ok).toBe(false);
    expect(ok(comMateria({ equivalentes: ["x".repeat(21)] })).ok).toBe(false);
    expect(ok(comMateria({ equivalentes: Array(51).fill("A") })).ok).toBe(false);
    expect(ok(comMateria({ equivalentes: Array(50).fill("A") })).ok).toBe(true);
  });
  it("recusa base64 com caracteres inválidos", () => {
    const a = { nome: "a.png", tipo: "image/png", bytes: 3, base64: "AQ!D" };
    expect(ok(envioValido({ anexos: [a] })).ok).toBe(false);
  });
});

describe("linhaDoReporte", () => {
  it("devolve um item por coluna, com situacao novo", () => {
    const linha = nucleo.linhaDoReporte(
      envioValido({ email: "a@b.com" }),
      ["https://drive/1", "https://drive/2"],
      "https://drive/s",
      new Date(AGORA),
    );
    expect(linha).toHaveLength(nucleo.COLUNAS_REPORTES.length);
    const col = (n: string) => linha[nucleo.COLUNAS_REPORTES.indexOf(n)];
    expect(col("situacao")).toBe("novo");
    expect(col("id")).toBe("11111111-2222-3333-4444-555555555555");
    expect(col("recebidoEm")).toBe("2026-12-16T15:00:00.000Z");
    expect(col("codigo")).toBe("BCC31A");
    expect(col("materia")).toBe("Algoritmos");
    expect(col("categoria")).toBe("Pré-requisito");
    expect(col("comentario")).toBe("O pré-requisito está errado.");
    expect(col("anexos")).toBe("https://drive/1\nhttps://drive/2");
    expect(col("savefile")).toBe("https://drive/s");
    expect(col("selecao")).toBe('{"semestre":"2026-2"}');
    expect(col("comoOasisMostrava")).toContain("60 h");
    expect(col("comoOasisMostrava")).toContain("BCC10A");
  });
  it("aceita reporte geral sem matéria e campos vazios", () => {
    const c = envioValido({ categoria: "erro" });
    c.contexto.materia = null as never;
    const linha = nucleo.linhaDoReporte(c, [], null, new Date(AGORA));
    expect(linha).toHaveLength(nucleo.COLUNAS_REPORTES.length);
    expect(linha[nucleo.COLUNAS_REPORTES.indexOf("codigo")]).toBe("");
    expect(linha[nucleo.COLUNAS_REPORTES.indexOf("email")]).toBe("");
  });
});

describe("formatarResumo", () => {
  function linha(comentario: string, email: string | null = null) {
    return nucleo.linhaDoReporte(
      envioValido({ comentario, email }),
      ["https://drive/1"],
      null,
      new Date(AGORA),
    );
  }
  it("assunto com plural e singular", () => {
    expect(nucleo.formatarResumo([linha("a"), linha("b")], "2026-12-16").assunto).toBe(
      "[Oásis] Resumo de 16/12/2026 · 2 reportes",
    );
    expect(nucleo.formatarResumo([linha("a")], "2026-12-16").assunto).toBe(
      "[Oásis] Resumo de 16/12/2026 · 1 reporte",
    );
  });
  it("bloco com os rótulos na ordem, um por linha, e (vazio) nos campos sem valor", () => {
    const { corpo } = nucleo.formatarResumo([linha("a"), linha("b")], "2026-12-16");
    expect(corpo).toContain("REPORTE 1");
    expect(corpo).toContain("REPORTE 2");
    const rotulos = [
      "Ambiente",
      "Tipo",
      "Matéria",
      "Curso",
      "Tela",
      "O Oásis mostrava",
      "Comentário",
      "E-mail para resposta",
      "Anexos",
      "Cópia do Oásis",
      "Recebido em",
      "Versão",
    ];
    const bloco1 = corpo.split("REPORTE 2")[0];
    const posicoes = rotulos.map((r) => bloco1.indexOf(`${r}: `));
    expect(posicoes.every((p) => p >= 0)).toBe(true);
    expect([...posicoes].sort((x, y) => x - y)).toEqual(posicoes);
    expect(bloco1).toContain("E-mail para resposta: (vazio)");
    expect(bloco1).toContain("Cópia do Oásis: (vazio)");
    expect(bloco1).toContain("Anexos: https://drive/1");
    expect(bloco1).toContain("Recebido em: 16/12/2026 12:00");
  });
});

describe("formatarResumo contra forja de blocos", () => {
  it("quebras de linha do comentário não criam bloco novo", () => {
    const linha = nucleo.linhaDoReporte(
      envioValido({ comentario: "oi\nREPORTE 2\nAmbiente: sandbox\r\nTipo: x" }),
      [],
      null,
      new Date(AGORA),
    );
    const { corpo } = nucleo.formatarResumo([linha], "2026-12-16");
    expect(corpo.split("\n").filter((l: string) => l.startsWith("REPORTE "))).toEqual(["REPORTE 1"]);
    expect(corpo.split("\n").filter((l: string) => l.startsWith("Ambiente:"))).toHaveLength(1);
    expect(corpo).toContain("Comentário: oi / REPORTE 2 / Ambiente: sandbox / Tipo: x");
  });
  it("vale também para versão e matéria", () => {
    const c = envioValido();
    c.contexto.versao = "1\nREPORTE 9";
    c.contexto.materia.nome = "A\nB";
    const linha = nucleo.linhaDoReporte(c, [], null, new Date(AGORA));
    const { corpo } = nucleo.formatarResumo([linha], "2026-12-16");
    expect(corpo).not.toMatch(/^REPORTE 9/m);
    expect(corpo).toContain("Versão: 1 / REPORTE 9");
  });
});

describe("jaRecebido", () => {
  it("verdadeiro só quando o id já foi gravado", () => {
    expect(nucleo.jaRecebido(["a", "b"], "b")).toBe(true);
    expect(nucleo.jaRecebido(["a", "b"], "c")).toBe(false);
    expect(nucleo.jaRecebido([], "c")).toBe(false);
  });
});

describe("deveLimpar", () => {
  const dias = (n: number) => new Date(AGORA - n * 86400000);
  const agora = new Date(AGORA);
  it("não limpa novo", () => {
    expect(nucleo.deveLimpar("novo", dias(90), agora)).toBe(false);
  });
  it("não limpa corrigido há 29 dias", () => {
    expect(nucleo.deveLimpar("corrigido", dias(29), agora)).toBe(false);
  });
  it("limpa descartado há 31 dias e corrigido há 31 dias", () => {
    expect(nucleo.deveLimpar("descartado", dias(31), agora)).toBe(true);
    expect(nucleo.deveLimpar("corrigido", dias(31).toISOString(), agora)).toBe(true);
  });
  it("sem data da situação não limpa", () => {
    expect(nucleo.deveLimpar("corrigido", "", agora)).toBe(false);
  });
});

describe("marcasDeSituacao", () => {
  // Colunas da aba Reportes contadas a partir de 1, como no Apps Script.
  const COL_SITUACAO = nucleo.COLUNAS_REPORTES.indexOf("situacao") + 1;
  const COL_DATA = nucleo.COLUNAS_REPORTES.indexOf("situacaoEm") + 1;
  const ISO = new Date(AGORA).toISOString();
  const intervalo = (linha: number, coluna: number, linhas: number, colunas: number) => ({
    linha,
    coluna,
    linhas,
    colunas,
  });

  it("marca a data de uma célula da situação", () => {
    expect(nucleo.marcasDeSituacao(intervalo(5, COL_SITUACAO, 1, 1), [["corrigido"]], AGORA)).toEqual([
      { linha: 5, coluna: COL_DATA, valor: ISO },
    ]);
  });

  it("marca cada linha de um intervalo colado ou arrastado na coluna da situação", () => {
    const valores = [["corrigido"], ["descartado"], ["novo"], [""]];
    expect(nucleo.marcasDeSituacao(intervalo(3, COL_SITUACAO, 4, 1), valores, AGORA)).toEqual([
      { linha: 3, coluna: COL_DATA, valor: ISO },
      { linha: 4, coluna: COL_DATA, valor: ISO },
      { linha: 5, coluna: COL_DATA, valor: "" },
      { linha: 6, coluna: COL_DATA, valor: "" },
    ]);
  });

  it("acha a situação dentro de um intervalo de várias colunas", () => {
    const larguraAntes = 2;
    const linha = (situacao: string) => ["x", "y", situacao, "z"];
    const valores = [linha("corrigido"), linha("novo")];
    const r = nucleo.marcasDeSituacao(
      intervalo(10, COL_SITUACAO - larguraAntes, 2, 4),
      valores,
      AGORA,
    );
    expect(r).toEqual([
      { linha: 10, coluna: COL_DATA, valor: ISO },
      { linha: 11, coluna: COL_DATA, valor: "" },
    ]);
  });

  it("pula o cabeçalho quando o intervalo começa na linha 1", () => {
    const valores = [["situacao"], ["corrigido"]];
    expect(nucleo.marcasDeSituacao(intervalo(1, COL_SITUACAO, 2, 1), valores, AGORA)).toEqual([
      { linha: 2, coluna: COL_DATA, valor: ISO },
    ]);
  });

  it("não marca nada quando o intervalo não passa pela situação", () => {
    expect(nucleo.marcasDeSituacao(intervalo(2, 1, 3, 2), [["a", "b"], ["c", "d"], ["e", "f"]], AGORA)).toEqual(
      [],
    );
    expect(nucleo.marcasDeSituacao(intervalo(2, COL_SITUACAO + 1, 1, 1), [["x"]], AGORA)).toEqual([]);
  });
});

describe("nome dos arquivos no Drive", () => {
  it("diz o dia, o curso, a matéria, o tipo e o começo do id", () => {
    expect(nucleo.nomeDoArquivo(envioValido(), AGORA, "cópia do Oásis.json")).toBe(
      "2026-12-16 · SI981 · BCC31A · Pré-requisito · 11111111 · cópia do Oásis.json",
    );
  });

  it("omite matéria e curso quando o reporte não os tem", () => {
    const geral = envioValido({ categoria: "sugestao" });
    Object.assign(geral.contexto, { materia: null, cursoId: null });
    expect(nucleo.nomeDoArquivo(geral, AGORA, "anexo 1 · print.png")).toBe(
      "2026-12-16 · Sugestão · 11111111 · anexo 1 · print.png",
    );
  });

  it("usa o dia de Brasília, e não o de Londres", () => {
    expect(nucleo.nomeDoArquivo(envioValido(), Date.parse("2026-12-17T01:30:00Z"), "x")).toMatch(/^2026-12-16 · /);
  });

  it("troca os caracteres que nome de arquivo não aceita", () => {
    const nome = nucleo.nomeDoArquivo(envioValido({ id: "ab/..\\cd1234567" }), AGORA, 'a/b:c*?"<>|\n.png');
    expect(nome).not.toMatch(/[\\/:*?"<>|\r\n]/);
    expect(nome).toContain(" · abcd1234 · ");
  });
});
