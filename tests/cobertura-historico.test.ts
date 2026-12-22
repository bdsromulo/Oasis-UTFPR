// Cobertura do histórico antes do envio (TASK-106). Todo dado aqui é inventado.
import { describe, expect, it } from "vitest";
import {
  cobrirLinhas,
  conferirCobertura,
  montarLinhas,
  palavraEm,
  resolverToque,
  resultadoDoTermo,
  retangulosDaPagina,
  gruposDeTarja,
  textoVisivel,
  type ItemDeTexto,
  type OpcoesDeCobertura,
  type Regua,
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

  it("deixa só o curso e a matriz, sem nem os rótulos do resto", () => {
    for (const t of ["Curso: 236 - Sistemas De Informação", "Matriz: 981 - Matriz 3 De Sistemas De Informação"]) {
      expect(visivel).toContain(t);
    }
    for (const t of ["Aluno:", "Identidade", "Nascimento", "Naturalidade", "Período: 5", "Integral", "Coeficiente absoluto", "Ingresso", RA, "Fictícia", "123456789", "Nome Antigo", "Cidade Exemplo", "Brasileira", "Regular", "0,7583", "1/2024"]) {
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
    // A explicação da fórmula não traz número da pessoa.
    expect(ver([...CORPO, "CR = média das notas ponderada pela carga"]).join("\n")).toContain("média das notas ponderada");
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

/** Tabela com células de várias linhas, centralizadas na vertical como o Portal faz. */
const COLUNAS = { cod: 40, nome: 90, resto: 200, situacao: 330 };
function tabela() {
  const itens: ItemDeTexto[] = [];
  const por = (str: string, x: number, y: number) => itens.push({ str, x, y, largura: str.length * 4, altura: 8 });
  por("Disciplinas Obrigatórias Cursadas", 40, 700);
  const linha = (y: number, cod: string, nome: string[], resto: string, situacao: string[]) => {
    por(cod, COLUNAS.cod, y);
    por(resto, COLUNAS.resto, y);
    nome.forEach((s, i) => por(s, COLUNAS.nome, y + (nome.length - 1) * 5 - i * 10));
    situacao.forEach((s, i) => por(s, COLUNAS.situacao, y + (situacao.length - 1) * 5 - i * 10));
  };
  linha(660, "1 RADA10", ["Anatomia", "Humana", "Aplicada Ao", "Diagnóstico"], "S71 R 4 60 0 8,4 92,0 1 2025", ["Aprovado Por", "Nota/Frequência", "Docente Um"]);
  linha(620, "1 RADB20", ["Matéria", "Que Reprovou"], "S71 R 4 60 0 4,2 81,0 1 2025", ["Reprovado Por", "Nota", "Docente Dois", "Doutorado"]);
  linha(580, "2 RADX20", ["Projeto De", "Integração 1"], "S71 R 4 60 0 7,1 88,0 2 2025", ["Aprovado Por", "Nota/Frequência", "Docente Três", "Mestrado"]);
  const reguas: Regua[] = [682, 640, 600, 560].map((y) => ({ pagina: 1, y, x0: 35, x1: 480 }));
  return { linhas: montarLinhas(1, itens), reguas };
}

describe("tabela com nome de matéria em várias linhas", () => {
  const { linhas, reguas } = tabela();
  const visivel = (r: Regua[]) => {
    const m = cobrirLinhas(linhas, NADA, r);
    return linhas.map((l, i) => textoVisivel(l, m[i])).join("\n");
  };

  it("cobre a reprovação inteira e deixa inteiras as matérias vizinhas", () => {
    const texto = visivel(reguas);
    for (const t of ["RADB20", "Matéria", "Que Reprovou", "Reprovado", "Docente Dois"]) expect(texto).not.toContain(t);
    for (const t of ["Anatomia", "Humana", "Aplicada Ao", "Diagnóstico", "Docente Um", "Projeto De", "Integração 1", "Docente Três"]) {
      expect(texto).toContain(t);
    }
  });

  it("sem as linhas da tabela, ou com elas incompletas, prefere cobrir a mais", () => {
    for (const r of [[], [reguas[0], reguas[3]]]) {
      const texto = visivel(r);
      for (const t of ["RADB20", "Que Reprovou", "Docente Dois"]) expect(texto).not.toContain(t);
    }
  });

  it("não toma sublinhado curto por linha da tabela", () => {
    const sublinhado: Regua = { pagina: 1, y: 623, x0: 90, x1: 120 };
    expect(visivel([...reguas, sublinhado])).toBe(visivel(reguas));
  });

  it("legenda que cita reprovação não cobre a matéria mais próxima", () => {
    const itens: ItemDeTexto[] = [
      { str: "Disciplinas Obrigatórias Cursadas", x: 40, y: 700, largura: 100, altura: 8 },
      { str: "1 RADA10 Anatomia S71 R 4 60 0 8,4 92,0 1 2025", x: 40, y: 670, largura: 300, altura: 8 },
      { str: "Não conta matéria com Reprovado Por Falta", x: 40, y: 640, largura: 300, altura: 8 },
      { str: "1 RADA11 Física S71 R 4 60 0 8,4 92,0 1 2025", x: 40, y: 610, largura: 300, altura: 8 },
    ];
    const l = montarLinhas(1, itens);
    const r = [685, 655, 625, 595].map((y) => ({ pagina: 1, y, x0: 35, x1: 480 }));
    const m = cobrirLinhas(l, NADA, r);
    const texto = l.map((x, i) => textoVisivel(x, m[i])).join("\n");
    expect(texto).toContain("RADA10");
    expect(texto).toContain("RADA11");
    expect(texto).not.toContain("Reprovado");
  });

  it("legenda depois da última matéria não cobre a primeira matéria da página seguinte", () => {
    const item = (str: string, y: number): ItemDeTexto => ({ str, x: 40, y, largura: 300, altura: 8 });
    const l = [
      ...montarLinhas(1, [
        item("Disciplinas Obrigatórias Cursadas", 700),
        item("1 RADA10 Anatomia S71 R 4 60 0 8,4 92,0 1 2025", 670),
        item("(3) Horas de disciplinas Canceladas, Sem Conclusão", 640),
        item("Observações", 610),
      ]),
      ...montarLinhas(2, [item("1 RADA11 Física S71 R 4 60 0 8,4 92,0 1 2025", 670)]),
    ];
    const r = [685, 655, 625, 595].flatMap((y) => [1, 2].map((pagina) => ({ pagina, y, x0: 35, x1: 480 })));
    const m = cobrirLinhas(l, NADA, r);
    const texto = l.map((x, i) => textoVisivel(x, m[i])).join("\n");
    expect(texto).toContain("RADA10");
    expect(texto).toContain("RADA11");
  });

  it("legenda sem traço em volta cobre só a própria linha", () => {
    const visivel = ver(["Disciplinas Obrigatórias Cursadas", "1 RADA10 Anatomia S71 R 4 60 0 8,4 92,0 1 2025", "(3) Horas de disciplinas Canceladas, Sem Conclusão ou Reprovadas"]).join("\n");
    expect(visivel).toContain("RADA10 Anatomia");
    expect(visivel).not.toContain("Reprovadas");
  });

  it("cobre a matéria partida entre duas páginas, e só ela", () => {
    const item = (str: string, y: number, x = 40, largura = 300): ItemDeTexto => ({ str, x, y, largura, altura: 8 });
    const l = [
      ...montarLinhas(1, [
        item("Disciplinas Obrigatórias Cursadas", 700),
        item("1 RADA10 Anatomia S71 R 4 60 0 8,4 92,0 1 2025", 670),
        item("Reprovado Por Nota", 640, 330, 80),
      ]),
      ...montarLinhas(2, [
        item("1 RADB20 Física S71 R 4 60 0 4,1 92,0 1 2025", 670),
        item("Aplicada", 640, 90, 40),
        item("1 RADC30 Química S71 R 4 60 0 8,1 92,0 1 2025", 630),
      ]),
    ];
    const r = [685, 655, 625].flatMap((y) => [1, 2].map((pagina) => ({ pagina, y, x0: 35, x1: 480 })));
    const m = cobrirLinhas(l, NADA, r);
    const texto = l.map((x, i) => textoVisivel(x, m[i])).join("\n");
    expect(texto).not.toContain("RADB20");
    for (const t of ["RADA10", "Aplicada", "RADC30"]) expect(texto).toContain(t);
  });

  it("desenha a reprovação como uma tarja só", () => {
    const m = cobrirLinhas(linhas, NADA, reguas);
    const r = retangulosDaPagina(linhas, m, 1, gruposDeTarja(linhas, reguas));
    const daReprovada = r.filter((t) => t.y > 600 && t.y + t.altura < 645);
    expect(daReprovada).toHaveLength(1);
    expect(daReprovada[0].x).toBeLessThan(41);
    expect(daReprovada[0].x + daReprovada[0].largura).toBeGreaterThan(330 + 9 * 4);
  });
});

describe("bloco da identificação", () => {
  const itens: ItemDeTexto[] = [
    ["Histórico Escolar", 200, 780], [`Aluno: ${RA} - ${NOME}`, 40, 760], ["Identidade-UF: 123456789-PR", 300, 760],
    ["Data Nascimento: 01/02/2003", 40, 748], ["Naturalidade: Cidade Exemplo", 300, 748],
    ["Curso: 236 - Sistemas De Informação", 40, 736], ["Período: 5", 300, 736],
    ["Coeficiente absoluto: 0,7583", 40, 724], ["Ingresso: 1/2024", 300, 724],
    ["Disciplinas Obrigatórias Cursadas", 40, 700],
  ].map(([str, x, y]) => ({ str: str as string, x: x as number, y: y as number, largura: (str as string).length * 5, altura: 8 }));
  const linhas = montarLinhas(1, itens);
  const tarjas = (identificar: boolean) => {
    const m = cobrirLinhas(linhas, { ...NADA, identificar });
    return { m, r: retangulosDaPagina(linhas, m, 1, gruposDeTarja(linhas, [])) };
  };

  it("vira uma tarja grande, da largura toda, por cima dos campos pessoais", () => {
    const { r } = tarjas(false);
    const grande = r.find((t) => t.y < 750 && t.y + t.altura > 785)!;
    expect(grande.x).toBeLessThan(41);
    expect(grande.x + grande.largura).toBeGreaterThan(434);
    // Bloco de cima, período ao lado do curso e bloco do coeficiente.
    expect(r).toHaveLength(3);
  });

  it("estica até a borda da tabela", () => {
    const reguas: Regua[] = [770, 745, 733, 720].map((y) => ({ pagina: 1, y, x0: 30, x1: 560 }));
    const m = cobrirLinhas(linhas, NADA, reguas);
    const r = retangulosDaPagina(linhas, m, 1, gruposDeTarja(linhas, reguas));
    expect(Math.min(...r.map((t) => t.x))).toBeLessThanOrEqual(30);
    expect(Math.max(...r.map((t) => t.x + t.largura))).toBeGreaterThanOrEqual(560);
  });

  it("nunca passa por cima do que ficou à mostra", () => {
    for (const identificar of [false, true]) {
      const { m, r } = tarjas(identificar);
      linhas.forEach((l, i) =>
        l.letras.forEach((c, k) => {
          if (!c || m[i][k] || l.texto[k].trim() === "") return;
          const cx = c.x + c.largura / 2;
          const cy = c.y + c.altura / 2;
          expect(r.some((t) => cx > t.x && cx < t.x + t.largura && cy > t.y && cy < t.y + t.altura)).toBe(false);
        }),
      );
    }
  });
});

describe("escolhas da pessoa", () => {
  const tudo = [...CABECALHO, ...CORPO];

  it("com a identificação, mostra só o nome do campo Aluno", () => {
    const visivel = ver(tudo, { identificar: true }).join("\n");
    expect(visivel).toContain(NOME);
    for (const t of [RA, "Nome Antigo", NOME.toUpperCase(), "123456789"]) expect(visivel).not.toContain(t);
  });

  it("cobre toda ocorrência de um termo digitado, sem ligar para acento e caixa", () => {
    expect(ver(tudo).join("\n")).toContain("Beltrano Docente");
    expect(ver(tudo, { termos: ["BELTRANO docente"] }).join("\n")).not.toContain("Beltrano");
  });

  it("termo vazio não cobre nada a mais", () => {
    expect(ver(tudo, { termos: ["  "] })).toEqual(ver(tudo));
  });

  it("um toque cobre a palavra e fora do texto não faz nada", () => {
    const linhas = pagina(tudo);
    const i = linhas.map((l) => l.texto.startsWith("Beltrano")).lastIndexOf(true);
    const marca = palavraEm(linhas, 1, 42, linhas[i].letras[0]!.y + 2)!;
    expect(linhas[marca.linha].texto.slice(marca.inicio, marca.fim)).toBe("Beltrano");
    const m = cobrirLinhas(linhas, { ...NADA, marcas: [marca] });
    expect(textoVisivel(linhas[i], m[i])).toBe("████████ Docente - Doutorado");
    expect(palavraEm(linhas, 1, 590, 5)).toBeNull();
  });
});

describe("dados que a pessoa não consegue cobrir", () => {
  const tudo = [
    ...CABECALHO,
    ...CORPO,
    "Resumo Optativas",
    "1136 Trilha Em Computação 3 6 24 360 225 135 0",
    "Detalhamento do Conjunto 1139 - Humanidades",
    "Resumo Eletiva",
    "Eletiva 105 4 8 4 60 45 60",
    "CHEXT geral do curso 330 120 210",
    "Optativa Nome do Conjunto Período inicial Período final CH Obrigatória",
    "Observação: conversei com Fulano Colega",
  ];
  // Matéria convalidada, com o código cursado na observação, e matéria em curso de código curto.
  tudo.splice(tudo.indexOf("Disciplinas Obrigatórias Faltantes"), 0,
    "Crédito Consignado", "4 ICSD30 Estrutura De Dados S71 R 4 60 0 7,0 90,0 2 2025", "[disciplina ICSD21 - Fechamento de Turmas");
  tudo.splice(tudo.findIndex((t) => t.startsWith("ICSS30")), 0, "ICSHX1 Humanidades S71 Aprovado Por Nota/Frequência");
  const linhas = pagina(tudo);
  /** Tenta cobrir o documento inteiro, com um toque em cada linha. */
  const tentarTudo = (identificar = false) => {
    const marcas = linhas.map((l, linha) => ({ linha, inicio: 0, fim: l.texto.length }));
    const m = cobrirLinhas(linhas, { identificar, termos: [], marcas });
    return linhas.map((l, i) => textoVisivel(l, m[i]));
  };
  /** O que o Oásis usa do histórico, sem o professor. */
  const dados = (textos: string[]) => {
    const p = parseHistorico(textos);
    return {
      matriz: p.matriz,
      cursadas: p.cursadas.map(({ professores: _, ...c }) => c),
      faltantes: p.obrigatoriasFaltantes,
      matriculadas: p.matriculadas,
      conjuntos: p.resumoConjuntos,
      eletivas: p.eletivas,
      extensao: p.extensao,
    };
  };

  it("mesmo tentando cobrir tudo, o Oásis lê os mesmos dados do curso", () => {
    const automatico = ver(tudo);
    // Só a censura da pessoa. O que o Oásis cobre sozinho volta ao original, senão o leitor não acha matéria nenhuma.
    const daPessoa = tentarTudo().map((l, i) =>
      l.split("").map((c, k) => (c === "█" && automatico[i][k] === "█" ? linhas[i].texto[k] : c)).join(""),
    );
    expect(daPessoa.join("")).toContain("█");
    const original = dados(tudo);
    expect(original.cursadas).toHaveLength(4);
    expect(original.cursadas.at(-1)?.codigoOriginal).toBe("ICSD21");
    expect(original.matriculadas).toHaveLength(2);
    expect(original.conjuntos).toHaveLength(1);
    expect(original.faltantes).toHaveLength(1);
    expect(dados(daPessoa)).toEqual(original);
  });

  it("curso, matriz, trilhas, códigos, nomes, carga e situação continuam à mostra", () => {
    const visivel = tentarTudo().join("\n");
    for (const t of [
      "Curso: 236 - Sistemas De Informação", "Matriz: 981 - Matriz 3", "Disciplinas Obrigatórias Cursadas",
      "Aprovado Por Nota/Frequência", "ICSF13 Fundamentos De Programação 1 S71 R 6 90 0", "3 ICSB30 Introdução A Banco De Dados",
      "ICSS30 Sistemas Distribuídos S71 Cursando", "1136 Trilha Em Computação", "Conjunto 1139 - Humanidades",
      "Optativa Nome do Conjunto Período inicial Período final CH Obrigatória", "Eletiva 105 4 8 4 60 45 60", "CHEXT geral do curso 330 120 210",
    ]) expect(visivel).toContain(t);
  });

  it("um texto digitado também não cobre esses dados", () => {
    for (const termo of ["1136", "1139", "ICSF13", "Sistemas De Informação", "Banco De Dados", "90"]) {
      expect(ver(tudo, { termos: [termo] }), termo).toEqual(ver(tudo));
    }
  });

  it("professor, texto solto e o próprio nome continuam podendo ser cobertos", () => {
    const visivel = tentarTudo(true).join("\n");
    for (const t of ["Fulana", "Beltrano", "Fulano Colega", NOME]) expect(visivel).not.toContain(t);
  });

  it("o que o Oásis cobre sozinho continua coberto", () => {
    expect(conferirCobertura(tentarTudo(), parseHistorico(tudo), false)).toEqual([]);
  });

  it("diz por que um texto digitado não foi coberto", () => {
    expect(resultadoDoTermo(linhas, NADA, "Beltrano")).toBe("cobriu");
    expect(resultadoDoTermo(linhas, NADA, "1136")).toBe("essencial");
    expect(resultadoDoTermo(linhas, NADA, "palavra que não existe")).toBe("ausente");
    // Já coberto pelo Oásis.
    expect(resultadoDoTermo(linhas, NADA, "Cidade Exemplo")).toBe("ausente");
  });

  describe("toque", () => {
    const palavra = (texto: string) => {
      const linha = linhas.findIndex((l) => l.texto.includes(texto));
      const inicio = linhas[linha].texto.indexOf(texto);
      return { linha, inicio, fim: inicio + texto.length };
    };
    const tocar = (texto: string, modo: "censurar" | "remover", opcoes = NADA) => resolverToque(linhas, opcoes, palavra(texto), modo);

    it("censura a palavra livre e avisa quando o dado é essencial", () => {
      expect(tocar("Colega", "censurar")).toEqual({ opcoes: { ...NADA, marcas: [palavra("Colega")] } });
      expect(tocar("ICSF13", "censurar")).toEqual({ aviso: "essencial" });
      expect(tocar("Sistemas", "censurar")).toEqual({ aviso: "essencial" });
    });

    it("remove a censura da palavra tocada e a do texto digitado que a cobriu", () => {
      const marcada = { ...NADA, marcas: [palavra("Colega"), palavra("conversei")] };
      expect(tocar("Colega", "remover", marcada)).toEqual({ opcoes: { ...NADA, marcas: [palavra("conversei")] } });
      expect(tocar("conversei", "remover", { ...NADA, termos: ["conversei com", "colega"] })).toEqual({ opcoes: { ...NADA, termos: ["colega"] } });
    });

    it("não remove a tarja que o Oásis pôs, e diz isso", () => {
      expect(tocar(RA, "remover")).toEqual({ aviso: "automatica" });
      expect(tocar("Colega", "remover")).toEqual({ aviso: "descoberta" });
    });
  });

  it("nome de matéria em várias linhas fica, e o professor ao lado pode ser coberto", () => {
    const t = tabela();
    const marcas = t.linhas.map((l, linha) => ({ linha, inicio: 0, fim: l.texto.length }));
    const m = cobrirLinhas(t.linhas, { ...NADA, marcas }, t.reguas);
    const visivel = t.linhas.map((l, i) => textoVisivel(l, m[i])).join("\n");
    for (const x of ["Anatomia", "Humana", "Aplicada Ao", "Diagnóstico", "Projeto De", "Integração 1", "Aprovado Por"]) expect(visivel).toContain(x);
    for (const x of ["Docente Um", "Docente Três", "RADB20"]) expect(visivel).not.toContain(x);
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
