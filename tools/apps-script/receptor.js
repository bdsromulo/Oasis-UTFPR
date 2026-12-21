// Receptor de reportes do Oásis UTFPR. Roda no Apps Script, preso à planilha do dono.
// Usa as funções de nucleo.js, avaliacao.js e curso.js, que vivem no mesmo escopo global do projeto.
// Não tem teste automático. A conferência é o passo D2 descrito no README.

var ABA_REPORTES = "Reportes";
var NOME_PASTA_ANEXOS = "Oásis UTFPR · Anexos de reportes";
var EMAIL_PADRAO = "oasisutfpr@gmail.com";
var FUSO = "America/Sao_Paulo";

function propriedades() {
  return PropertiesService.getScriptProperties();
}

function responder(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var corpo;
  try {
    corpo = JSON.parse(e.postData.contents);
  } catch (erro) {
    return responder({ ok: false, motivo: "invalido", detalhe: "corpo não é JSON" });
  }
  try {
    if (corpo && corpo.tipo === "reporte") return responder(receberReporte(corpo));
    if (corpo && corpo.tipo === "review") return responder(receberReview(corpo));
    if (corpo && corpo.tipo === "curso") return responder(receberCurso(corpo));
    if (corpo && corpo.tipo === "medicao") {
      if (propriedades().getProperty("MEDICAO_ATIVA") !== "sim") {
        return responder({ ok: false, motivo: "invalido", detalhe: "medição desligada" });
      }
      return responder({ ok: true, tamanho: e.postData.contents.length });
    }
    return responder({ ok: false, motivo: "invalido", detalhe: "tipo desconhecido" });
  } catch (erro) {
    console.error(erro);
    return responder({ ok: false, motivo: "servidor", detalhe: String(erro && erro.message ? erro.message : erro) });
  }
}

function abaReportes() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_REPORTES);
}

function chaveDoTeto(agora) {
  return "reportes_" + Utilities.formatDate(agora, FUSO, "yyyyMMddHH");
}

function receberReporte(corpo) {
  var agora = new Date();
  var validacao = validarEnvioReporte(corpo, agora.getTime());
  if (!validacao.ok) return validacao;

  var trava = LockService.getScriptLock();
  if (!trava.tryLock(30000)) {
    return { ok: false, motivo: "servidor", detalhe: "script ocupado, tente de novo" };
  }
  try {
    var aba = abaReportes();
    if (!aba) return { ok: false, motivo: "servidor", detalhe: "rode configurar() antes" };

    // Reenvio do mesmo id. Confirma sem gravar de novo. Fica antes do teto para o reenvio
    // de um reporte já aceito nunca ser tratado como excesso.
    var ultima = aba.getLastRow();
    var ids = ultima > 1 ? aba.getRange(2, 1, ultima - 1, 1).getValues().map(function (l) { return String(l[0]); }) : [];
    if (jaRecebido(ids, corpo.id)) return { ok: true, id: corpo.id, duplicado: true };

    var cache = CacheService.getScriptCache();
    var chave = chaveDoTeto(agora);
    var contagem = Number(cache.get(chave) || "0");
    if (contagem >= TETO_REPORTES_HORA) return { ok: false, motivo: "teto" };

    // Conta a tentativa antes de gravar no Drive, para falhas no meio não escaparem do teto.
    cache.put(chave, String(contagem + 1), 7200);

    var pasta = DriveApp.getFolderById(propriedades().getProperty("PASTA_ID"));
    var links = (corpo.anexos || []).map(function (a, i) {
      var nome = nomeDoArquivo(corpo, agora, "anexo " + (i + 1) + " · " + String(a.nome).slice(0, 80));
      var blob = Utilities.newBlob(Utilities.base64Decode(a.base64), a.tipo, nome);
      return pasta.createFile(blob).getUrl();
    });
    var linkSavefile = "";
    if (corpo.savefile) {
      var arquivo = Utilities.newBlob(corpo.savefile, "application/json", nomeDoArquivo(corpo, agora, "cópia do Oásis.json"));
      linkSavefile = pasta.createFile(arquivo).getUrl();
    }

    var linha = linhaDoReporte(corpo, links, linkSavefile, agora);
    if (ultima + 1 > aba.getMaxRows()) aba.insertRowsAfter(aba.getMaxRows(), 500);
    var destino = aba.getRange(ultima + 1, 1, 1, COLUNAS_REPORTES.length);
    // O formato texto sozinho não impede fórmula. Quem impede é o apóstrofo de celulaDeTexto.
    destino.setNumberFormat("@");
    destino.setValues([linha.map(celulaDeTexto)]);

    return { ok: true, id: corpo.id };
  } finally {
    trava.releaseLock();
  }
}

/** Marca a data da situação sozinha quando o dono muda a coluna situacao. */
function onEdit(e) {
  var aba = e && e.range ? e.range.getSheet() : null;
  if (!aba || aba.getName() !== ABA_REPORTES) return;
  // Colar ou arrastar a situação em várias linhas chega como um intervalo só.
  // Cada linha editada ganha a própria data, e não só a de cima.
  var intervalo = {
    linha: e.range.getRow(),
    coluna: e.range.getColumn(),
    linhas: e.range.getNumRows(),
    colunas: e.range.getNumColumns(),
  };
  var marcas = marcasDeSituacao(intervalo, e.range.getValues(), new Date());
  marcas.forEach(function (m) {
    aba.getRange(m.linha, m.coluna).setValue(m.valor);
  });
}

function pastaDaPlanilha() {
  var arquivo = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId());
  var pais = arquivo.getParents();
  return pais.hasNext() ? pais.next() : DriveApp.getRootFolder();
}

function pastaDoProjeto(propriedade, nome) {
  var id = propriedades().getProperty(propriedade);
  if (id) {
    try {
      var existente = DriveApp.getFolderById(id);
      if (!existente.isTrashed()) return existente;
    } catch (erro) {
      // pasta apagada, segue para procurar ou criar
    }
  }
  var pai = pastaDaPlanilha();
  var achadas = pai.getFoldersByName(nome);
  return achadas.hasNext() ? achadas.next() : pai.createFolder(nome);
}

function garantirGatilho(funcao, hora) {
  var existe = ScriptApp.getProjectTriggers().some(function (t) {
    return t.getHandlerFunction() === funcao;
  });
  if (!existe) {
    ScriptApp.newTrigger(funcao).timeBased().everyDays(1).atHour(hora).inTimezone(FUSO).create();
  }
}

/** Prepara planilha, pasta, propriedades e gatilhos. Pode rodar quantas vezes precisar. */
function configurar() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var aba = planilha.getSheetByName(ABA_REPORTES);
  if (!aba) {
    var folhas = planilha.getSheets();
    var vazia = folhas.length === 1 && folhas[0].getLastRow() === 0 && folhas[0].getLastColumn() === 0;
    if (vazia) {
      aba = folhas[0];
      aba.setName(ABA_REPORTES);
    } else {
      aba = planilha.insertSheet(ABA_REPORTES);
    }
  }
  aba.getRange(1, 1, 1, COLUNAS_REPORTES.length).setValues([COLUNAS_REPORTES]).setFontWeight("bold");
  aba.setFrozenRows(1);
  var colSituacao = COLUNAS_REPORTES.indexOf("situacao") + 1;
  var regra = SpreadsheetApp.newDataValidation().requireValueInList(["novo", "corrigido", "descartado"], true).build();
  aba.getRange(2, colSituacao, aba.getMaxRows() - 1, 1).setDataValidation(regra);

  var pasta = pastaDoProjeto("PASTA_ID", NOME_PASTA_ANEXOS);
  var props = propriedades();
  props.setProperty("PASTA_ID", pasta.getId());
  if (!props.getProperty("EMAIL_DESTINO")) props.setProperty("EMAIL_DESTINO", EMAIL_PADRAO);

  configurarAvaliacoes(planilha);
  configurarCursos(planilha);

  garantirGatilho("enviarResumoDiario", 7);
  garantirGatilho("limparAnexosAntigos", 3);

  Logger.log("Configuração pronta. Pasta de anexos: " + pasta.getUrl());
}

function linhasDaAba() {
  var aba = abaReportes();
  if (!aba || aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, COLUNAS_REPORTES.length).getValues();
}

function enviarResumoDiario() {
  var props = propriedades();
  var ultimo = paraMs(props.getProperty("ULTIMO_RESUMO"));
  var colRecebido = COLUNAS_REPORTES.indexOf("recebidoEm");
  function novasDe(linhas, coluna) {
    return linhas.filter(function (l) {
      var ms = paraMs(l[coluna]);
      return ms !== null && (ultimo === null || ms > ultimo);
    });
  }
  var novas = novasDe(linhasDaAba(), colRecebido);
  var colCarimbo = COLUNAS_REVIEWS.indexOf("carimbo");
  var reviews = novasDe(linhasDeReviews(), colCarimbo);
  var colCurso = COLUNAS_CURSOS.indexOf("recebidoEm");
  var cursos = novasDe(linhasDeCursos(), colCurso);
  if (novas.length + reviews.length + cursos.length === 0) return;

  var hoje = Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd");
  var resumo = formatarResumo(novas, hoje, reviews, SpreadsheetApp.getActiveSpreadsheet().getUrl(), cursos);
  MailApp.sendEmail(props.getProperty("EMAIL_DESTINO") || EMAIL_PADRAO, resumo.assunto, resumo.corpo);

  var instantes = novas.map(function (l) { return paraMs(l[colRecebido]); })
    .concat(reviews.map(function (l) { return paraMs(l[colCarimbo]); }))
    .concat(cursos.map(function (l) { return paraMs(l[colCurso]); }));
  var maior = Math.max.apply(null, instantes);
  props.setProperty("ULTIMO_RESUMO", new Date(maior).toISOString());
}

function idDoArquivo(url) {
  var m = /\/d\/([\w-]+)/.exec(url) || /[?&]id=([\w-]+)/.exec(url);
  return m ? m[1] : null;
}

function limparAnexosAntigos() {
  limparHistoricosDeCurso();
  var aba = abaReportes();
  if (!aba) return;
  var agora = new Date();
  var colSituacao = COLUNAS_REPORTES.indexOf("situacao");
  var colData = COLUNAS_REPORTES.indexOf("situacaoEm");
  var colAnexos = COLUNAS_REPORTES.indexOf("anexos");
  var colSave = COLUNAS_REPORTES.indexOf("savefile");
  linhasDaAba().forEach(function (l, i) {
    if (!deveLimpar(l[colSituacao], l[colData], agora)) return;
    var links = String(l[colAnexos] || "").split("\n").concat([String(l[colSave] || "")]);
    var restou = false;
    links.forEach(function (url) {
      var id = url.trim() === "" ? null : idDoArquivo(url);
      if (!id) return;
      try {
        DriveApp.getFileById(id).setTrashed(true);
      } catch (erro) {
        console.warn("Não foi possível apagar " + id + ": " + erro);
        restou = true;
      }
    });
    if (!restou) {
      aba.getRange(i + 2, colAnexos + 1).setValue("");
      aba.getRange(i + 2, colSave + 1).setValue("");
    }
  });
}
