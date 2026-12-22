// Pedido de curso com matriz e histórico coberto (TASK-106). Todo dado aqui é inventado.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  LIMITES_CURSO,
  consultarEnvioDeCurso,
  dadosDoHistorico,
  enviarCurso,
  recusaDaMatriz,
  validarEnvioCurso,
  type EnvioCurso,
} from "../src/domain/feedback/envioCurso";
import { parseHistorico } from "../src/domain/historico/parser";

const pdf = (nome: string, bytes = 1000) => ({ nome, tipo: "application/pdf", bytes, base64: "AAAA" });

const envio = (extra: Partial<EnvioCurso> = {}): EnvioCurso => ({
  tipo: "curso", id: "id-1", ambiente: "sandbox", versao: "t",
  curso: { id: "curitiba-39", nome: "Tecnologia em Radiologia", campus: "Curitiba", codigo: "39" },
  matriz: pdf("matriz.pdf"), historico: pdf("historico-coberto.pdf"), dados: "{}", revisou: true, comoEsta: false,
  nome: null, agradecer: false, email: "aluna@alunos.utfpr.edu.br", isca: "", abertoEm: 0, enviadoEm: 10_000, ...extra,
});

const CODIGOS = Array.from({ length: 30 }, (_, i) => `${i % 8} ICSA${10 + i} Matéria ${i} 60`);
const MATRIZ = ["Consulta Curso e Matriz Curricular", "Câmpus Curitiba", "Matriz Curricular - Versão 1", ...CODIGOS];

describe("arquivo da matriz", () => {
  it("aceita a página da matriz do Portal", () => expect(recusaDaMatriz(MATRIZ)).toBeNull());

  it("recusa histórico, que seguiria sem cobertura", () => {
    expect(recusaDaMatriz(["Histórico Escolar", "Aluno: 9999999 - Fulana", ...MATRIZ])).toMatch(/histórico/);
    expect(recusaDaMatriz([...MATRIZ, "https://exemplo/x?p_pesscodnr=123"])).toMatch(/histórico/);
  });

  it("recusa PDF sem texto, turmas abertas e documento qualquer, dizendo o que fazer", () => {
    expect(recusaDaMatriz([])).toMatch(/Salvar como PDF/);
    expect(recusaDaMatriz(["Turmas Abertas", "2º Semestre de 2026", "Matriz Curricular", ...CODIGOS])).toMatch(/Turmas Abertas/);
    expect(recusaDaMatriz(["Um texto qualquer"])).toMatch(/abra Matrizes Curriculares/);
    expect(recusaDaMatriz(MATRIZ.slice(0, 6))).toMatch(/abra Matrizes Curriculares/);
  });
});

describe("dados que vão junto do histórico", () => {
  const perfil = parseHistorico([
    "Aluno: 9999999 - Aluna Fictícia de Teste Identidade-UF: 1-PR",
    "Curso: 236 - Sistemas De Informação Período: 5",
    "Matriz: 981 - Matriz 3 De Sistemas De Informação",
    "Coeficiente absoluto: 0,7583",
    "Disciplinas Obrigatórias Cursadas",
    "Aprovado Por Nota/Frequência",
    "1 ICSF13 Fundamentos S71 R 6 90 0 8,4 92,0 1 2024",
    "Reprovado Por Nota",
    "2 MA70G Geometria S71 R 4 60 0 4,2 81,0 2 2024",
    "Dependências",
    "MA70G Geometria Analítica",
    "Disciplinas Matriculadas - 2025/2",
    "ICSS30 Sistemas Distribuídos S71 Reprovado Por Nota",
    "ICSX20 Oficina S71 Cursando",
    "Quadro Resumo disciplinas",
    "CHT Disciplinas Obrigatórias 2005 330 270 1735 270",
  ]);
  const json = dadosDoHistorico(perfil);

  it("levam matéria, carga e semestre", () => {
    expect(JSON.parse(json)).toMatchObject({
      matriz: 981,
      cursadas: [{ codigo: "ICSF13", cht: 90, ano: 2024, semestre: 1, situacao: "aprovado" }],
      matriculadas: [{ codigo: "ICSX20" }],
      resumoGeral: { obrigatorias: { total: 2005, aprovada: 270, faltante: 1735 } },
    });
  });

  it("não levam nome, RA, CR, nota, frequência nem reprovação", () => {
    for (const t of ["Fictícia", "9999999", "0.7583", "8.4", "92", "MA70G", "ICSS30", "330", "eprovado", "professor", "coef"]) {
      expect(json.replace("aprovado", "")).not.toContain(t);
    }
  });
});

describe("validação", () => {
  it("aceita a matriz, o e-mail e o histórico revisado com os dados", () => expect(validarEnvioCurso(envio())).toEqual([]));

  it("exige o histórico, menos quando ele ainda vai ser montado das telas", () => {
    const sem = envio({ historico: null, dados: null, revisou: false });
    expect(validarEnvioCurso(sem)).toEqual(["Escolha o PDF do histórico completo."]);
    expect(validarEnvioCurso(sem, true)).toEqual([]);
  });

  it("nenhum texto do envio trata o histórico como opcional", () => {
    for (const c of [
      "src/domain/feedback/envioCurso.ts", "src/ui/feedback/FormularioCurso.tsx", "src/ui/feedback/RevisaoDoHistorico.tsx",
      "src/ui/telas/TelaCompletar.tsx", "src/ui/telas/TelaSobre.tsx", "public/privacidade/index.html",
    ]) {
      const texto = readFileSync(new URL(`../${c}`, import.meta.url), "utf8").replace(/\s+/g, " ");
      expect(texto, c).not.toMatch(/histórico (?:é )?\(?opcional|enviar? só a matriz|se quiser, o histórico|tire o histórico/i);
    }
  });

  it("pede a matriz e a revisão do histórico", () => {
    expect(validarEnvioCurso(envio({ matriz: null }))).toHaveLength(1);
    expect(validarEnvioCurso(envio({ revisou: false })).join()).toMatch(/Revise/);
  });

  it("barra arquivo grande e e-mail incompleto", () => {
    expect(validarEnvioCurso(envio({ matriz: pdf("m.pdf", LIMITES_CURSO.bytesPorArquivo + 1) })).join()).toMatch(/5 MB/);
    expect(validarEnvioCurso(envio({ email: "a@" })).join()).toMatch(/e-mail/);
  });

  it.each([null, "", "   "])("exige o e-mail e recusa %j", (email) => {
    expect(validarEnvioCurso(envio({ email }))).toEqual(["Informe o seu e-mail para resposta."]);
  });

  it("apresenta o e-mail como obrigatório no campo, na página e na política", () => {
    const ler = (c: string) => readFileSync(new URL(`../${c}`, import.meta.url), "utf8");
    const form = ler("src/ui/feedback/FormularioCurso.tsx");
    const campo = form.slice(form.indexOf("htmlFor={`${ids}-email`}"), form.indexOf("setEmail(e.target.value)"));
    expect(campo).toContain("E-mail para resposta<");
    expect(campo).toContain('aria-required="true"');
    expect(ler("src/ui/telas/TelaCompletar.tsx")).not.toMatch(/Se você quiser", descricao: "[^"]*e-mail/);
    expect(ler("public/privacidade/index.html")).not.toMatch(/e-mail também é opcional/);
  });

  it("pede o nome de quem quer aparecer nos agradecimentos", () => {
    expect(validarEnvioCurso(envio({ agradecer: true, nome: " " })).join()).toMatch(/nome/);
    expect(validarEnvioCurso(envio({ agradecer: true, nome: "Aluna Fictícia" }))).toEqual([]);
  });
});

describe("receptor", () => {
  const responde = (corpo: unknown) => vi.fn(async () => new Response(JSON.stringify(corpo)));

  it("pergunta se o envio está aberto sem mandar nada da pessoa", async () => {
    const f = responde({ ok: true, id: "consulta" });
    expect(await consultarEnvioDeCurso("https://x", f as never)).toBe("aberto");
    expect(JSON.parse((f.mock.calls[0] as never[])[1]["body"])).toEqual({ tipo: "curso", consulta: true });
  });

  it("entende o receptor antigo como fechado e a falta de rede como falha", async () => {
    expect(await consultarEnvioDeCurso("https://x", responde({ ok: false, motivo: "invalido", detalhe: "tipo desconhecido" }) as never)).toBe("fechado");
    expect(await consultarEnvioDeCurso("https://x", (async () => { throw new Error("x"); }) as never)).toBe("falha");
    expect(await consultarEnvioDeCurso("https://x", responde({ ok: false, motivo: "servidor" }) as never)).toBe("falha");
  });

  it("não transmite arquivo com o envio fechado", async () => {
    const f = responde({ ok: false, motivo: "invalido", detalhe: "tipo desconhecido" });
    expect(await enviarCurso(envio(), "https://x", f as never)).toEqual({ ok: false, motivo: "fechado" });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("envia depois da confirmação", async () => {
    const f = responde({ ok: true, id: "id-1" });
    expect(await enviarCurso(envio(), "https://x", f as never)).toEqual({ ok: true, id: "id-1" });
    expect(f).toHaveBeenCalledTimes(2);
  });
});
