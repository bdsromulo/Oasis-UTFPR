// Fixture sintética de histórico (aluno fictício) — roda em qualquer máquina/CI.
// Reproduz os padrões de layout observados nos históricos reais, sem dados pessoais.
import { describe, it, expect } from "vitest";
import { parseHistorico } from "../src/domain/historico/parser";

const LINHAS = [
  "Ministério da Educação",
  "Universidade Tecnológica Federal do Paraná",
  "Histórico Escolar",
  "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
  "Curso: 236 - Sist De Informação Período: 3",
  "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
  "Coeficiente absoluto: 0,8000",
  "Ingresso: 1/2025 Data da colação: --/--/----",
  "Coeficiente normalizado: 0,6000",
  "Disciplinas Obrigatórias",
  "Disciplinas Obrigatórias Cursadas",
  "Per.Disc/Matriz Tipo CHS CHT CHEXT Freq.",
  // linha do ENADE sem núcleo (vaza para o bloco da vizinha; não pode contaminar)
  "Enade - Estudante Dispensado De",
  "1 ENADE IEnade Ingressante R 0 0 0 0 1 2025Realização Do Enade, Em Razão Do",
  "Calendário Trienal",
  // aprovada simples
  "1 ICSD20 Introdução À Lógica S73 R 3 45 0 9,0 100,0 1 2025 Aprovado Por Nota/Frequência",
  "Para Computação Professora Exemplo - Doutorado",
  // situação na linha anterior à linha-núcleo (padrão real)
  "Fundamentos De Aprovado Por Nota/Frequência",
  "1 ICSF13 S74 R 6 90 0 7,5 95,0 1 2025",
  "Programação 1 Professor Exemplo - Doutorado",
  // reprovação seguida de aprovação
  "2 ICSE20 Técnicas De Programação S01 R 4 60 0 3,0 80,0 2 2025 Reprovado Por Nota",
  "2 ICSE20 Técnicas De Programação S01 R 4 60 0 7,0 85,0 1 2026 Aprovado Por Nota/Frequência",
  // consignação
  "Crédito Consignado",
  "1 MAT7GA Geometria Analítica 4 60 0 8,0 100,0 1 2025 Docente Consignacao - Doutorado [disciplina MA71B -",
  "Fechamento de Turmas - Cursou Disciplina(s) Equivalente(s)]",
  // atividades complementares com média/freq "*"
  "2 ICSX50 Atividades S73 E 0 90 0 * * 1 2026 Aprovado",
  "Complementares",
  "(0) Período da disciplina na matriz (1) Tipo Turma: R - Regular",
  "Disciplinas Optativas",
  "Disciplinas Optativas Cursadas",
  "3 FCH7HA História Da Técnica E Da S03 R 3 45 0 8,0 90,0 1 2026 Aprovado Por Nota/Frequência",
  "Tecnologia Docente Exemplo - Doutorado",
  "(0) Período da disciplina na matriz (1) Tipo Turma: R - Regular",
  "Resumo Optativas (Carga horária total)",
  "Optativa Nome do Conjunto Período inicial Período final CHSCH Obrigatória CH Cursada e Aprovada CH Faltante CH Validada",
  "1159 Segundo Estrato 3 6 24 360 45 315 0",
  "1161 Optativas Do Ciclo De Humanidades 3 6 9 135 0 135 0",
  "1160 (*) Terceiro Estrato - Trilhas Em Computação 4 8 23 345 0 Faltantes 0",
  "1165 Banco De Dados 4 8 6 90 0 90 0",
  // tabela de eletivas: as 3 variações de schema observadas nos históricos reais
  "Detalhes das Disciplinas Eletivas",
  "CHT CHEXT Freq. Per. NF x",
  "Período(0) Instituição País Disciplina Turma Observação Nota Ano Situação Validado",
  // (a) sem turma e sem CHEXT, com o código quebrado na linha de cima
  "XXA11 - Eletiva Fora Da",
  "Universidade",
  "Matriz Aprovado Por",
  "5 Tecnológica Federal BR Curitiba 45 8,9 93,8 1 2026 Sim",
  "do Paraná (UTFPR) Nota/Frequência",
  // (b) com turma, CHEXT e NF x CH — a turma S73 não pode ser lida como CH
  "Universidade Tecnológica YY72B - Eletiva Da",
  "5 BR Curitiba S73 60 0 10,0 94,1 1 2026 600 Aprovado Por Nota/Frequência Sim",
  "Federal do Paraná (UTFPR) Matriz",
  // (c) não validada: crédito convalidado numa obrigatória, não conta como eletiva
  "Universidade Tecnológica ZZ73C - Eletiva",
  "3 BR Curitiba S73 60 10,0 100,0 2 2024 600 Docente Exemplo Não",
  "Federal do Paraná (UTFPR) Convalidada",
  "(0) Período da disciplina na matriz (1) Carga Horária Total - (2) Frequência - % - (3) Período",
  "Resumo Eletiva (Carga horária total)",
  "Eletiva 105 4 8 4 0 105 0",
  "Atividade Extensionista",
  "Disciplinas Obrigatórias Faltantes",
  "Semestre na Matriz Código Disciplina",
  "3 ICSD21 Matemática Discreta",
  "6 ICSS30 Sistemas Distribuídos",
  "Dependências",
  "Código Disciplina",
  "*** Nenhuma ***",
  "Disciplinas Matriculadas - 2026/1",
  "ICSF20 Estruturas De Dados 1 S71 Aprovado Por Nota/Frequência",
  "Resumo Geral",
  "Quadro Resumo disciplinas",
  "CHT Disciplinas Obrigatórias 2.005 345 345 1.660 345",
  "CHT Disciplinas Optativas 840 45 0 840 45",
  "CHT Disciplinas Eletivas 105 0 0 105 0",
  "Quadro Resumo Atividades Extensionistas",
  "CHEXT geral do curso 330 0 330 Falta cumprir",
];

describe("histórico sintético", () => {
  const perfil = parseHistorico(LINHAS);

  it("cabeçalho", () => {
    expect(perfil.nome).toBe("ALUNO FICTICIO DA SILVA");
    expect(perfil.matriz).toBe(981);
    expect(perfil.periodo).toBe(3);
    expect(perfil.coefAbsoluto).toBeCloseTo(0.8);
  });

  it("eletivas: só as validadas entram, com a CH da coluna certa", () => {
    const eletivas = perfil.cursadas.filter((c) => c.origem === "eletiva");
    expect(eletivas.map((c) => c.codigo)).toEqual(["XXA11", "YY72B"]);
    // ZZ73C tem Validado="Não" (crédito convalidado numa obrigatória) e fica de fora
    expect(perfil.aprovadas.has("ZZ73C")).toBe(false);
    // código quebrado na linha acima do núcleo é recuperado
    expect(perfil.aprovadas.has("XXA11")).toBe(true);
    expect(eletivas[0]).toMatchObject({ cht: 45, media: 8.9, ano: 2026, semestre: 1 });
    // a turma "S73" não pode virar CH: o CHT correto é 60, não 73
    expect(eletivas[1]).toMatchObject({ cht: 60, media: 10, frequencia: 94.1 });
  });

  it("eletivas não alteram a carga: a CH continua vindo do Resumo", () => {
    // as duas eletivas validadas somam 105h, mas o Resumo do fixture diz 0 cursada
    expect(perfil.eletivas).toMatchObject({ chCursadaAprovada: 0, chFaltante: 105 });
    expect(perfil.resumoGeral?.eletivas).toMatchObject({ aprovada: 0 });
  });

  it("cursadas: situações e recuperação de reprovação", () => {
    expect(perfil.cursadas.filter((c) => c.origem !== "eletiva").length).toBe(7);
    // o "Dispensado" do ENADE vizinho não pode contaminar a situação da ICSD20
    expect(perfil.cursadas.find((c) => c.codigo === "ICSD20")?.situacao).toBe("aprovado");
    expect(perfil.aprovadas.has("ICSD20")).toBe(true);
    expect(perfil.aprovadas.has("ICSF13")).toBe(true); // situação na linha anterior
    expect(perfil.aprovadas.has("ICSE20")).toBe(true); // reprovado depois aprovado
    expect(perfil.aprovadas.has("MAT7GA")).toBe(true); // consignada
    expect(perfil.cursadas.find((c) => c.codigo === "MAT7GA")).toMatchObject({
      codigoOriginal: "MA71B",
      professores: ["Docente Consignacao"],
    });
    expect(perfil.aprovadas.has("ICSX50")).toBe(true); // média/freq "*"
    expect(perfil.aprovadas.has("ICSF20")).toBe(true); // via matriculadas
    expect(perfil.aprovadas.has("FCH7HA")).toBe(true); // optativa
  });

  it("resumos consolidados", () => {
    expect(perfil.resumoConjuntos.length).toBe(4);
    expect(perfil.resumoConjuntos[0]).toMatchObject({ conjunto: "1159", chCursadaAprovada: 45 });
    expect(perfil.resumoConjuntos[2]).toMatchObject({ conjunto: "1160", chFaltante: "faltantes" });
    expect(perfil.eletivas).toMatchObject({ chTotal: 105, chFaltante: 105 });
    expect(perfil.extensao).toMatchObject({ chTotal: 330, chCursada: 0, chFaltante: 330 });
    expect(perfil.resumoGeral?.obrigatorias).toMatchObject({ total: 2005, aprovada: 345 });
  });

  it("faltantes, dependências e matriculadas", () => {
    expect(perfil.obrigatoriasFaltantes.map((f) => f.codigo)).toEqual(["ICSD21", "ICSS30"]);
    expect(perfil.dependencias).toEqual([]);
    expect(perfil.matriculadas.length).toBe(1);
  });

  it("guarda o semestre da matrícula, lido do cabeçalho da tabela", () => {
    // "Disciplinas Matriculadas - 2026/1" — sem isso não há como distinguir
    // matéria em curso agora de um PDF emitido em outro período
    expect(perfil.matriculadas[0].semestre).toBe("2026-1");
  });

  it("sem anomalias silenciosas", () => {
    expect(perfil.avisos).toEqual([]);
  });
});

// Quem tem nome social registrado recebe um cabeçalho de três linhas: o portal
// acrescenta a linha "Nome Civil:" e a "Identidade-UF:" sai centralizada entre
// as duas (y intermediário), caindo numa linha própria no agrupamento por Y.
// Exigir "Identidade" na mesma linha do "Aluno:" derrubava o nome e a matrícula,
// e sem nome a importação inteira era recusada na tela de check-in.
const LINHAS_NOME_SOCIAL = [
  "Ministério da Educação",
  "Universidade Tecnológica Federal do Paraná",
  "Histórico Escolar",
  "Aluno: 9999999 - NOME SOCIAL DA SILVA",
  "Identidade-UF: 000000000-PR",
  "Nome Civil: NOME CIVIL DA SILVA",
  "Data Nascimento: 01/01/2005 Naturalidade: Curitiba - PR Nacionalidade: Brasileira",
  "Curso: 236 - Sist De Informação Período: 5",
  "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
  "Coeficiente absoluto: 0,7000",
  "Ingresso: 1/2024 Data da colação: --/--/----",
  "Coeficiente normalizado: 0,5000",
  "Disciplinas Obrigatórias",
  "Disciplinas Obrigatórias Cursadas",
  "Per.Disc/Matriz Tipo CHS CHT CHEXT Freq.",
  // código de 5 letras + 1 dígito: forma real da matriz 981 (ICSHX0/ICSHX1/ICSIX0)
  // e de toda a família ELT** da Eng. Eletrônica
  "4 ICSHX0 Acessibilidade E Inclusão Digital S73 R 3 45 45 8,1 81,3 2 2025 Aprovado Por Nota/Frequência",
  "(0) Período da disciplina na matriz (1) Tipo Turma: R - Regular",
];

describe("histórico com nome social", () => {
  const perfil = parseHistorico(LINHAS_NOME_SOCIAL);

  it("lê nome e matrícula com a Identidade-UF em linha separada", () => {
    expect(perfil.nome).toBe("NOME SOCIAL DA SILVA");
    expect(perfil.matricula).toBe("9999999");
    expect(perfil.periodo).toBe(5);
  });

  it("o nome civil não entra no perfil em lugar nenhum", () => {
    // o perfil é persistido em localStorage e alimenta a tela: o nome civil de
    // quem usa nome social não pode vazar por nenhum campo
    const serializado = JSON.stringify({ ...perfil, aprovadas: [...perfil.aprovadas] });
    expect(serializado).not.toContain("NOME CIVIL");
    expect(perfil.nome).not.toContain("Nome Civil");
  });

  it("código de 5 letras + 1 dígito é reconhecido", () => {
    const d = perfil.cursadas.find((c) => c.codigo === "ICSHX0");
    expect(d, `cursadas: ${perfil.cursadas.map((c) => c.codigo).join(",")}`).toBeDefined();
    expect(d).toMatchObject({ situacao: "aprovado", cht: 45, media: 8.1, ano: 2025 });
    expect(perfil.aprovadas.has("ICSHX0")).toBe(true);
  });

  it("nenhuma anomalia de cabeçalho ou de código", () => {
    const relevantes = perfil.avisos.filter((a) => !/Resumo Optativas/.test(a));
    expect(relevantes, relevantes.join("; ")).toEqual([]);
  });
});

// Na camada de texto do Portal, a observação ">> Consignação Manual" de uma
// disciplina consignada cai logo acima da situação da disciplina seguinte. As duas
// linhas entram no bloco da seguinte, que não pode herdar a consignação da vizinha.
const LINHAS_OBSERVACAO_VIZINHA = [
  "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
  "Curso: 236 - Sist De Informação Período: 4",
  "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
  "Disciplinas Obrigatórias",
  "Disciplinas Obrigatórias Cursadas",
  "Per.Disc/Matriz Tipo CHS CHT CHEXT Freq.",
  "Crédito Consignado",
  "2 ICSF20 Estruturas De Dados 1 3 45 0 6,7 100,0 2 2024",
  ">> Consignação Manual - Programa de Convalidação",
  // situação sozinha na linha
  "Aprovado",
  "2 ICSX50 Atividades Complementares S73 E 0 90 0 * * 1 2026",
  "Docente Exemplo - Doutorado",
  "Crédito Consignado",
  "3 ICSF30 Estruturas De Dados 2 3 45 0 8,4 100,0 2 2024",
  ">> Consignação Manual - Programa de Convalidação",
  // situação colada a um pedaço do nome da disciplina
  "Arquitetura Em Organização De Aprovado Por Nota",
  "3 ICSW20 S73 R 4 60 0 8,0 66,7 1 2025",
  "Computadores Docente Exemplo - Mestrado",
  "Crédito Consignado",
  "4 ICSG20 Análise E Projeto De Sistemas 3 45 0 9,6 100,0 2 2024",
  ">> Consignação Manual - Programa de Convalidação",
  "Aprovado Por Nota/Frequência",
  "4 ICSO30 Sistemas Operacionais S73 R 4 60 0 7,4 88,9 2 2025",
  "Docente Exemplo - Doutorado",
  // consignada cuja única marca no bloco é a observação continua consignada
  ">> Consignação Manual - Programa de Convalidação",
  "4 ICSB30 Introdução A Banco De Dados 4 60 0 6,2 81,4 2 2024",
  "(0) Período da disciplina na matriz (1) Tipo Turma: R - Regular",
];

describe("observação de consignação da disciplina vizinha", () => {
  const perfil = parseHistorico(LINHAS_OBSERVACAO_VIZINHA);
  const situacao = (codigo: string) => perfil.cursadas.find((c) => c.codigo === codigo)?.situacao;

  it("a disciplina seguinte fica com a própria situação", () => {
    expect(situacao("ICSX50")).toBe("aprovado");
    expect(situacao("ICSW20")).toBe("aprovado");
    expect(situacao("ICSO30")).toBe("aprovado");
  });

  it("as consignadas continuam consignadas", () => {
    expect(situacao("ICSF20")).toBe("consignado");
    expect(situacao("ICSF30")).toBe("consignado");
    expect(situacao("ICSG20")).toBe("consignado");
    expect(situacao("ICSB30")).toBe("consignado");
  });
});

// BUG-16: a linha de TCC pode vir sem média nem frequência. Ela não é reconhecida como
// linha principal, e a situação dela cai no bloco da disciplina seguinte.
const LINHAS_TCC_SEM_MEDIA = [
  "Aluno: 9999999 - ALUNO FICTICIO DA SILVA Identidade-UF: 000000000-PR",
  "Curso: 236 - Sist De Informação Período: 8",
  "Turno: Integral (T/N) Matriz: 981 - Matriz 3 De Sistemas De Informação Situação: Regular",
  "Disciplinas Obrigatórias",
  "Disciplinas Obrigatórias Cursadas",
  "Per.Disc/Matriz Tipo CHS CHT CHEXT Freq.",
  "8 ICSW20 Arquitetura S73 R 4 60 0 8,0 90,0 1 2025 Aprovado Por Nota/Frequência",
  "Docente Exemplo - Doutorado",
  "9 ICSX90 Tcc 2 S99 2 30 0 2 2025 Reprovado Por Nota",
  "Docente Orientador - Doutorado",
  "Crédito Consignado",
  "2 ICSF20 Estruturas De Dados 1 3 45 0 6,7 100,0 2 2024",
  "9 ICSX90 Tcc 2 S99 2 30 0 1 2026 Reprovado Por Nota",
  "Docente Orientador - Doutorado",
  "Aprovado Por Nota/Frequência",
  "3 ICSF30 Estruturas De Dados 2 S73 R 3 45 0 8,4 100,0 1 2025",
  "Crédito Consignado",
  "9 ICSX90 Tcc 2 S99 2 30 0 2 2026",
  "Reprovado Por Nota",
  "4 ICSG20 Análise E Projeto De Sistemas S73 R 3 45 0 3,1 100,0 2 2025",
  "(0) Período da disciplina na matriz (1) Tipo Turma: R - Regular",
];

describe("TCC sem média nem frequência acima de outra disciplina", () => {
  const perfil = parseHistorico(LINHAS_TCC_SEM_MEDIA);
  const situacao = (codigo: string) => perfil.cursadas.find((c) => c.codigo === codigo)?.situacao;

  it("a consignada logo abaixo não herda a reprovação do TCC", () => {
    expect(situacao("ICSF20")).toBe("consignado");
    expect(perfil.aprovadas.has("ICSF20")).toBe(true);
  });

  it("a aprovada logo abaixo não herda a reprovação do TCC", () => {
    expect(situacao("ICSF30")).toBe("aprovado");
    expect(perfil.aprovadas.has("ICSF30")).toBe(true);
  });

  it("a reprovada continua reprovada com um crédito consignado mais acima", () => {
    expect(situacao("ICSG20")).toBe("reprovado");
    expect(perfil.aprovadas.has("ICSG20")).toBe(false);
  });
});

describe("conjunto optativo sem nome na linha", () => {
  // Na 973 o nome da subárea ("Ciências Humanas") sai na linha de cima.
  it("lê as horas nas colunas certas", () => {
    const perfil = parseHistorico([
      "Resumo Optativas (Carga horária total)",
      "1222 Ciclo De Humanidades 4 5 2 30 0 30 0",
      "Ciências Humanas",
      "1135 4 5 2 30 0 30 0",
      "1136 (*) 4 5 2 60 15 Faltantes",
    ]);
    expect(perfil.resumoConjuntos).toEqual([
      { conjunto: "1222", nome: "Ciclo De Humanidades", chObrigatoria: 30, chCursadaAprovada: 0, chFaltante: 30, chValidada: 0 },
      { conjunto: "1135", nome: "", chObrigatoria: 30, chCursadaAprovada: 0, chFaltante: 30, chValidada: 0 },
      { conjunto: "1136", nome: "", chObrigatoria: 60, chCursadaAprovada: 15, chFaltante: "faltantes", chValidada: 0 },
    ]);
  });
});
