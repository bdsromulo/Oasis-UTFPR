// Rota `curso` do receptor, com a matriz e o histórico de um curso novo (TASK-106). O histórico vem
// coberto pelo site ou, com `comoEsta`, como a pessoa quis enviar.
// Usa funções de nucleo.js e de receptor.js, que vivem no mesmo escopo no Apps Script.
// Os testes em tests/apps-script-curso.test.ts rodam os quatro arquivos com o Google simulado.

var ABA_CURSOS = "Cursos";
var NOME_PASTA_CURSOS = "Oásis UTFPR · Matrizes e históricos";
var TETO_CURSOS_HORA = 10;

// Repete src/domain/feedback/envioCurso.ts, e o teste falha se divergirem.
var LIMITES_CURSO = { bytesPorArquivo: 5 * 1024 * 1024, bytesDados: 200 * 1024, nome: 120, tempoMinimoMs: 3000 };

var COLUNAS_CURSOS = [
  "id", "recebidoEm", "ambiente", "campus", "codigo", "curso", "matriz", "historico", "dados",
  "nome", "agradecer", "email", "versao", "situacao",
];

function colunaCurso(nome) {
  return COLUNAS_CURSOS.indexOf(nome);
}

/** Motivo da recusa do arquivo, ou texto vazio. */
function recusaDoPdf(a) {
  if (!ehObjeto(a) || typeof a.base64 !== "string" || typeof a.bytes !== "number") return "arquivo malformado";
  if (a.tipo !== "application/pdf" || a.base64.indexOf("JVBERi") !== 0) return "arquivo não é PDF";
  if (!/^[A-Za-z0-9+\/]*={0,2}$/.test(a.base64)) return "arquivo com base64 inválido";
  if (a.bytes > LIMITES_CURSO.bytesPorArquivo || bytesDoBase64(a.base64) > LIMITES_CURSO.bytesPorArquivo) {
    return "arquivo acima do limite";
  }
  return "";
}

function validarEnvioCurso(corpo) {
  if (typeof corpo.id !== "string" || corpo.id.trim() === "" || corpo.id.length > 100) return invalido("id ausente");
  if (corpo.ambiente !== "sandbox" && corpo.ambiente !== "producao") return invalido("ambiente desconhecido");
  if (!textoAte(corpo.versao, 200)) return invalido("versão inválida");
  var c = corpo.curso;
  if (!ehObjeto(c)) return invalido("curso ausente");
  var campos = [c.id, c.nome, c.campus, c.codigo];
  for (var i = 0; i < campos.length; i++) {
    if (!textoAte(campos[i], 200) || campos[i].trim() === "") return invalido("curso inválido");
  }
  var recusa = recusaDoPdf(corpo.matriz);
  if (recusa) return invalido("matriz: " + recusa);
  if (corpo.historico) {
    recusa = recusaDoPdf(corpo.historico);
    if (recusa) return invalido("histórico: " + recusa);
    if (corpo.revisou !== true) return invalido("histórico sem revisão");
    if (!textoAte(corpo.dados, LIMITES_CURSO.bytesDados)) return invalido("dados inválidos");
    try {
      JSON.parse(corpo.dados);
    } catch (erro) {
      return invalido("dados inválidos");
    }
  }
  if (corpo.nome !== null && !textoAte(corpo.nome, LIMITES_CURSO.nome)) return invalido("nome inválido");
  if (corpo.agradecer === true && (!corpo.nome || corpo.nome.trim() === "")) return invalido("agradecimento sem nome");
  if (corpo.email !== null && (!textoAte(corpo.email, 200) || !emailValido(corpo.email))) return invalido("e-mail inválido");
  if (corpo.isca !== "") return invalido("campo isca preenchido");
  if (typeof corpo.abertoEm !== "number" || typeof corpo.enviadoEm !== "number") return invalido("horários ausentes");
  if (corpo.enviadoEm - corpo.abertoEm < LIMITES_CURSO.tempoMinimoMs) return invalido("envio rápido demais");
  return { ok: true };
}

/** O nome da pessoa nunca entra no nome do arquivo. */
function nomeDoArquivoDeCurso(corpo, agora, final) {
  var dia = new Date(agora.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  var trecho = corpo.id.replace(/[^A-Za-z0-9-]/g, "").slice(0, 8);
  return [dia, corpo.curso.campus + " " + corpo.curso.codigo, corpo.curso.nome, trecho, final]
    .join(" · ")
    .replace(/[\\/:*?"<>|\r\n]/g, "_");
}

function linhasDeCursos() {
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_CURSOS);
  if (!aba || aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, COLUNAS_CURSOS.length).getValues();
}

function receberCurso(corpo) {
  // O site pergunta se a rota existe antes de mandar qualquer arquivo.
  if (corpo.consulta === true) {
    var pronto = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_CURSOS) && propriedades().getProperty("PASTA_CURSOS_ID");
    return pronto ? { ok: true, id: "consulta" } : invalido("rode configurar() antes");
  }
  var agora = new Date();
  var validacao = validarEnvioCurso(corpo);
  if (!validacao.ok) return validacao;

  var trava = LockService.getScriptLock();
  if (!trava.tryLock(30000)) return { ok: false, motivo: "servidor", detalhe: "script ocupado, tente de novo" };
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_CURSOS);
    if (!aba) return { ok: false, motivo: "servidor", detalhe: "rode configurar() antes" };
    var ids = linhasDeCursos().map(function (l) { return String(l[0]); });
    if (jaRecebido(ids, corpo.id)) return { ok: true, id: corpo.id, duplicado: true };

    var cache = CacheService.getScriptCache();
    var chave = "cursos_" + Utilities.formatDate(agora, FUSO, "yyyyMMddHH");
    var contagem = Number(cache.get(chave) || "0");
    if (contagem >= TETO_CURSOS_HORA) return { ok: false, motivo: "teto" };
    cache.put(chave, String(contagem + 1), 7200);

    var pasta = DriveApp.getFolderById(propriedades().getProperty("PASTA_CURSOS_ID"));
    var guardar = function (conteudo, tipo, final) {
      return pasta.createFile(Utilities.newBlob(conteudo, tipo, nomeDoArquivoDeCurso(corpo, agora, final))).getUrl();
    };
    var valores = {
      id: corpo.id,
      recebidoEm: agora.toISOString(),
      ambiente: corpo.ambiente,
      campus: corpo.curso.campus,
      codigo: corpo.curso.codigo,
      curso: corpo.curso.nome,
      matriz: guardar(Utilities.base64Decode(corpo.matriz.base64), "application/pdf", "matriz.pdf"),
      historico: corpo.historico
        ? guardar(Utilities.base64Decode(corpo.historico.base64), "application/pdf", corpo.comoEsta === true ? "histórico sem cobertura do Oásis.pdf" : "histórico coberto.pdf")
        : "",
      dados: corpo.historico && corpo.comoEsta !== true ? guardar(corpo.dados, "application/json", "dados.json") : "",
      nome: corpo.nome ? corpo.nome.trim() : "",
      agradecer: corpo.agradecer === true ? "sim" : "não",
      email: corpo.email ? corpo.email.trim() : "",
      versao: corpo.versao,
      situacao: "novo",
    };
    var destino = aba.getLastRow() + 1;
    if (destino > aba.getMaxRows()) aba.insertRowsAfter(aba.getMaxRows(), 100);
    aba.getRange(destino, 1, 1, COLUNAS_CURSOS.length).setValues([
      COLUNAS_CURSOS.map(function (c) { return celulaDeTexto(valores[c]); }),
    ]);
    return { ok: true, id: corpo.id };
  } finally {
    trava.releaseLock();
  }
}

/** Parte de configurar() que cuida dos cursos. Pode rodar quantas vezes precisar. */
function configurarCursos(planilha) {
  var aba = planilha.getSheetByName(ABA_CURSOS) || planilha.insertSheet(ABA_CURSOS);
  aba.getRange(1, 1, 1, COLUNAS_CURSOS.length).setValues([COLUNAS_CURSOS]).setFontWeight("bold");
  aba.setFrozenRows(1);
  var regra = SpreadsheetApp.newDataValidation().requireValueInList(["novo", "concluído", "descartado"], true).build();
  aba.getRange(2, colunaCurso("situacao") + 1, aba.getMaxRows() - 1, 1).setDataValidation(regra);
  propriedades().setProperty("PASTA_CURSOS_ID", pastaDoProjeto("PASTA_CURSOS_ID", NOME_PASTA_CURSOS).getId());
}

/** Histórico e dados vão para a lixeira assim que o pedido fecha. A matriz é pública e fica. */
function limparHistoricosDeCurso() {
  linhasDeCursos().forEach(function (l, i) {
    var situacao = String(l[colunaCurso("situacao")]);
    if (situacao !== "concluído" && situacao !== "descartado") return;
    ["historico", "dados"].forEach(function (coluna) {
      var id = idDoArquivo(String(l[colunaCurso(coluna)] || ""));
      if (!id) return;
      try {
        DriveApp.getFileById(id).setTrashed(true);
      } catch (erro) {
        console.warn("Não foi possível apagar " + id + ": " + erro);
        return;
      }
      SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_CURSOS).getRange(i + 2, colunaCurso(coluna) + 1).setValue("");
    });
  });
}

function blocoDoCurso(linha, i) {
  function v(nome) {
    return ouVazio(linha[colunaCurso(nome)]);
  }
  return [
    "PEDIDO DE CURSO " + (i + 1),
    "Ambiente: " + v("ambiente"),
    "Curso: " + v("curso") + ", " + v("campus") + " (" + v("codigo") + ")",
    "Matriz: " + v("matriz"),
    "Histórico: " + v("historico"),
    "Dados do histórico: " + v("dados"),
    "Nome: " + v("nome"),
    "Aparecer nos agradecimentos: " + v("agradecer"),
    "E-mail para resposta: " + v("email"),
  ].join("\n");
}
