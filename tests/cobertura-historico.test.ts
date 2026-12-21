// Cobertura do histórico antes do envio (TASK-106). Todo dado aqui é inventado.
import { describe, expect, it } from "vitest";
import {
  cobrirLinhas,
  conferirCobertura,
  montarLinhas,
  palavraEm,
  retangulosDaPagina,
  textoVisivel,
  type ItemDeTexto,
  type OpcoesDeCobertura,
} from "../src/domain/historico/cobertura";
import { parseHistorico } from "../src/domain/historico/parser";

const NOME = "Aluna Fictícia de Teste";
const RA = "9999999";

/** Uma linha por texto, de cima para baixo, com toda letra medindo 5 pontos. */
function pagina(textos: string[], numero = 1, passo = 10) {
  const itens: ItemDeTexto[] = textos.map((str, i) => ({ str, x: 40, y: 780 - i * passo, largura: str.length * 5, altura: 8 }));
  return montarLinhas(numero, itens);
}

const CABECALHO = [
  "Histórico Escolar",
  `Aluno: ${RA} - ${NOME} Identidade-UF: 123456789-PR`,
  "Nome Civil: Nome Antigo Inventado",
  "Data Nascimento: 01/02/2003 Naturalidade: Cidade Exemplo - PR Nacionalidade: Brasileira",
  "Curso: 236 - Sistemas De Informação Período: 5",
  "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
  "Coeficiente absoluto: 0,7583 Ingresso: 1/2024",
  "Campo Novo: segredo do portal",
];

const CORPO = [
  "Disciplinas Obrigatórias Cursadas",
  "Aprovado Por Nota/Frequência",
  "1 ICSF13 Fundamentos De Programação 1 S71 R 6 90 0 8,4 92,0 1 2024",
  "Fulana Docente - Doutorado",
  "Reprovado Por Nota",
  "2 MA70G Geometria Analítica S71 R 4 60 0 4,2 81,0 2 2024",
  "Beltrano Docente - Doutorado",
  "Aprovado Por Nota/Frequência",
  "2 MA70G Geometria Analítica S71 R 4 60 0 6,7 88,5 1 2025",
  "Beltrano Docente - Doutorado",
  "Disciplinas Obrigatórias Faltantes",
  "3 ICSB30 Introdução A Banco De Dados",
  "Dependências",
  "Código Disciplina",
  "FIS7G Física Que Reprovou",
  "Disciplinas Matriculadas - 2025/2",
  "ICSS30 Sistemas Distribuídos S71 Cursando",
  "Quadro Resumo disciplinas",
  "CHT Disciplinas Obrigatórias 2.005 330 270 1735 270",
  `Emitido para ${NOME.toUpperCase()} em 21/12/2026 10:30`,
  "Código de validação: AB12-CD34-EF56",
  "https://exemplo.edu.br/declaracao?p_pesscodnr=123456 1/5",
];

const NADA: OpcoesDeCobertura = { identificar: false, termos: [], marcas: [] };

function ver(textos: string[], opcoes: Partial<OpcoesDeCobertura> = {}) {
  const linhas = pagina(textos);
  const mascaras = cobrirLinhas(linhas, { ...NADA, ...opcoes });
  return linhas.map((l, i) => textoVisivel(l, mascaras[i]));
}

describe("cabeçalho", () => {
  const visivel = ver([...CABECALHO, ...CORPO]).join("\n");

  it("deixa só os rótulos conhecidos, o curso, o período, o turno e a matriz", () => {
    for (const t of ["Curso: 236 - Sistemas De Informação", "Período: 5", "Turno: Integral (T/N)", "Matriz: 981 - Matriz 3 De Sistemas De Informação"]) {
      expect(visivel).toContain(t);
    }
    for (const t of [RA, "Fictícia", "123456789", "Nome Antigo", "Cidade Exemplo", "Brasileira", "Regular", "0,7583", "1/2024"]) {
      expect(visivel).not.toContain(t);
    }
  });

  it("cobre de novo quando o cabeçalho se repete na página seguinte, sem cobrir a tabela que continua", () => {
    const linhas = [
      ...pagina([...CABECALHO, ...CORPO.slice(0, 4)], 1),
      ...pagina(["Ministério da Educação", ...CABECALHO, "Cód. Disciplina Turma", "2 MA70G Geometria Analítica S71 R 4 60 0 6,7 88,5 1 2025"], 2),
    ];
    const m = cobrirLinhas(linhas, NADA);
    const segunda = linhas.map((l, i) => textoVisivel(l, m[i])).slice(-10).join("\n");
    for (const t of ["Cidade Exemplo", "Brasileira", "1/2024", "Regular", "segredo", RA]) expect(segunda).not.toContain(t);
    expect(segunda).toContain("MA70G Geometria Analítica");
  });

  it("cobre campo que o Oásis não conhece", () => {
    expect(visivel).not.toContain("segredo");
  });

  it("cobre o documento inteiro quando não acha onde o cabeçalho acaba", () => {
    expect(ver(["Um texto qualquer", "outra linha"]).join("").replace(/[█\s]/g, "")).toBe("");
  });
});

describe("resto do documento", () => {
  const linhas = ver([...CABECALHO, ...CORPO]);
  const visivel = linhas.join("\n");

  it("cobre nome repetido, data, código de validação e endereço", () => {
    for (const t of [NOME.toUpperCase(), "21/12/2026", "10:30", "AB12", "EF56", "exemplo.edu.br", "123456"]) expect(visivel).not.toContain(t);
  });

  it("cobre média e frequência, e mantém carga horária com ponto de milhar", () => {
    expect(visivel).not.toMatch(/\d,\d/);
    expect(visivel).toContain("ICSF13 Fundamentos De Programação 1 S71 R 6 90 0");
    expect(visivel).toContain("2.005");
  });

  it("cobre a conta do coeficiente e o horário da emissão, mesmo com números inteiros", () => {
    const visivel = ver([...CORPO, "CR = 1950 / ( 10 x 325 ) = 0,6", "Este documento foi gerado em 21/12/2026 às 09:41"]).join("\n");
    for (const t of ["1950", "325", "09:41"]) expect(visivel).not.toContain(t);
  });

  it("cobre a linha inteira da reprovação, sem tocar na aprovação da mesma matéria", () => {
    expect(visivel).not.toMatch(/Reprovado/);
    expect(visivel).not.toMatch(/MA70G.*2 2024/);
    expect(visivel).toMatch(/MA70G Geometria Analítica S71.*1 2025/);
  });

  it("cobre também a matéria sem conclusão, com a situação na linha de cima", () => {
    const visivel = ver(["Disciplinas Obrigatórias Cursadas", "Sem Conclusão (Pandemia)", "4 ICSI40 Sistemas Inteligentes S71 R 4 60 4 0 * * 1 2021"]).join("\n");
    expect(visivel).not.toContain("ICSI40");
  });

  it("cobre as dependências e as horas cursadas que revelariam a reprovação", () => {
    expect(visivel).not.toContain("FIS7G");
    expect(visivel).toContain("Disciplinas Matriculadas - 2025/2");
    expect(visivel).toMatch(/CHT Disciplinas Obrigatórias 2\.005 █+ 270 1735/);
  });

  it("cobre a reprovação cuja linha principal caiu na página seguinte", () => {
    const paginas = [
      ...pagina(["Disciplinas Obrigatórias Cursadas", "1 ICSF13 Fundamentos S71 R 6 90 0 8,4 92,0 1 2024", "Reprovado Por Nota"], 1),
      ...pagina(["2 MA70G Geometria Analítica S71 R 4 60 0 4,2 81,0 2 2024", "Beltrano Docente"], 2),
    ];
    const m = cobrirLinhas(paginas, NADA);
    expect(paginas.map((l, i) => textoVisivel(l, m[i])).join("\n")).not.toContain("MA70G");
  });

  it("cobre texto girado, que o leitor não sabe interpretar", () => {
    const linhas = montarLinhas(1, [
      { str: "Disciplinas Obrigatórias Cursadas", x: 0, y: 100, largura: 100, altura: 8 },
      { str: "Lateral", x: 0, y: 50, largura: 40, altura: 8, girado: true },
    ]);
    expect(textoVisivel(linhas[1], cobrirLinhas(linhas, NADA)[1])).toBe("███████");
  });
});

describe("escolhas da pessoa", () => {
  const tudo = [...CABECALHO, ...CORPO];

  it("com a identificação, mostra só o nome do campo Aluno", () => {
    const visivel = ver(tudo, { identificar: true }).join("\n");
    expect(visivel).toMatch(new RegExp(`Aluno:.*${NOME}`));
    for (const t of [RA, "Nome Antigo", NOME.toUpperCase(), "123456789"]) expect(visivel).not.toContain(t);
  });

  it("cobre toda ocorrência de um termo digitado, sem ligar para acento e caixa", () => {
    const visivel = ver(tudo, { termos: ["geometria analitica"] }).join("\n");
    expect(visivel).not.toContain("Geometria");
  });

  it("termo vazio não cobre nada a mais", () => {
    expect(ver(tudo, { termos: ["  "] })).toEqual(ver(tudo));
  });

  it("um toque cobre a palavra e fora do texto não faz nada", () => {
    const linhas = pagina(tudo);
    const i = linhas.findIndex((l) => l.texto.startsWith("ICSS30"));
    const marca = palavraEm(linhas, 1, 42, linhas[i].letras[0]!.y + 2)!;
    expect(linhas[marca.linha].texto.slice(marca.inicio, marca.fim)).toBe("ICSS30");
    const m = cobrirLinhas(linhas, { ...NADA, marcas: [marca] });
    expect(textoVisivel(linhas[i], m[i])).toBe("██████ Sistemas Distribuídos S71 Cursando");
    expect(palavraEm(linhas, 1, 590, 5)).toBeNull();
  });
});

describe("retângulos", () => {
  it("cobrem as letras inteiras e não avançam sobre a palavra vizinha", () => {
    const linhas = pagina(["Curso: abc"]);
    const mascara = [...linhas[0].texto].map((_, i) => i >= 7);
    const [r, ...resto] = retangulosDaPagina(linhas, [mascara], 1);
    expect(resto).toEqual([]);
    expect(r.x).toBeLessThan(40 + 7 * 5);
    expect(r.x).toBeGreaterThan(40 + 6 * 5);
    expect(r.x + r.largura).toBeGreaterThan(40 + 10 * 5);
    expect(r.y).toBeLessThan(780);
    expect(r.y + r.altura).toBeGreaterThanOrEqual(788);
  });

  it("ganham folga no meio do trecho quando a medida das letras é só aproximada", () => {
    const item = { str: "Emitido em: 21 de maio", x: 0, y: 10, largura: 110, altura: 8 };
    const mascara = [...item.str].map((_, i) => i >= 12 && i < 14);
    const [certa] = retangulosDaPagina(montarLinhas(1, [item]), [mascara], 1);
    const [incerta] = retangulosDaPagina(montarLinhas(1, [{ ...item, impreciso: true }]), [mascara], 1);
    expect(incerta.x).toBeLessThan(certa.x - 5);
    expect(incerta.x + incerta.largura).toBeGreaterThan(certa.x + certa.largura + 5);
    // Nas pontas do trecho a posição vem do PDF e é exata.
    const [toda] = retangulosDaPagina(montarLinhas(1, [{ ...item, impreciso: true }]), [mascara.map(() => true)], 1);
    expect(toda.x).toBeGreaterThan(-2);
  });

  it("não atravessam o vão entre duas colunas", () => {
    const linhas = montarLinhas(1, [
      { str: "Oficina", x: 40, y: 10, largura: 35, altura: 8 },
      { str: "Nota", x: 300, y: 10, largura: 20, altura: 8 },
    ]);
    expect(retangulosDaPagina(linhas, [new Array(12).fill(true)], 1)).toHaveLength(2);
  });

  it("usa a medida real das letras quando ela existe", () => {
    const linhas = montarLinhas(1, [{ str: "ab", x: 0, y: 10, largura: 10, altura: 8, avancos: [0, 0.2, 1] }]);
    expect(linhas[0].letras[1]).toMatchObject({ x: 2, largura: 8 });
  });
});

describe("segunda conferência", () => {
  const tudo = [...CABECALHO, ...CORPO];
  const perfil = parseHistorico(tudo);

  it("libera o que foi coberto", () => {
    expect(perfil.nome).toBe(NOME);
    expect(conferirCobertura(ver(tudo), perfil, false)).toEqual([]);
    expect(conferirCobertura(ver(tudo, { identificar: true }), perfil, true)).toEqual([]);
  });

  it("barra o original e diz o que sobrou", () => {
    const motivos = conferirCobertura(tudo, perfil, false).join(" ");
    for (const t of ["nome", "RA", "nota", "data", "endereço", "reprov", "cabeçalho"]) expect(motivos).toContain(t);
  });

  it("barra o nome quando a pessoa não quis se identificar", () => {
    expect(conferirCobertura(ver(tudo, { identificar: true }), perfil, false)).toHaveLength(1);
  });
});
