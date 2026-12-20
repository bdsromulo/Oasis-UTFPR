// Rota `review` do receptor, com a avaliação de professor (TASK-65, desenho §7 e §8).
// Usa celulaDeTexto, invalido, ehObjeto, textoAte, paraMs e ouVazio de nucleo.js, e
// propriedades() de receptor.js. No Apps Script os três arquivos vivem no mesmo escopo.
// Os testes em tests/apps-script-avaliacao.test.ts rodam os três com o Google simulado.

var ABA_REVIEWS = "Reviews";
var ABA_HOMOLOGADO = "Homologado";

// Público. Repete src/domain/feedback/login.ts, e o teste falha se divergirem.
var ID_CLIENTE_GOOGLE = "828400947701-kbi3jndgffnovvqrrqpi8aoe1nsik44c.apps.googleusercontent.com";

var LIMITES_REVIEW = { comentario: 1000, quantidade: 20, nome: 120, porDia: 20, tempoMinimoMs: 3000 };
var SISTEMAS_AVALIATIVOS = { provas: "Provas", trabalhos: "Trabalhos", misto: "Provas e trabalhos" };
var NOTAS = ["personalidade", "didatica", "dificuldade", "cargaTrabalho"];

var ETIQUETAS = [
  "cobra-so-o-ensinado",
  "cobra-alem-do-ensinado",
  "prova-com-consulta",
  "da-revisao-antes-da-prova",
  "oferece-substitutiva",
  "trabalho-em-grupo-pesado",
  "slides-bastam",
  "aula-pratica",
  "resolve-exercicio-em-aula",
  "aula-gravada",
  "acessivel",
  "pouco-acessivel",
  "trata-com-respeito",
  "aberto-a-rever-nota",
  "chamada-rigorosa",
  "chamada-flexivel",
  "prazos-rigidos",
  "aceita-atraso",
  "corrige-rapido",
  "corrige-devagar",
];

var ETIQUETAS_OPOSTAS = [
  ["cobra-so-o-ensinado", "cobra-alem-do-ensinado"],
  ["acessivel", "pouco-acessivel"],
  ["chamada-rigorosa", "chamada-flexivel"],
  ["prazos-rigidos", "aceita-atraso"],
  ["corrige-rapido", "corrige-devagar"],
];

var COLUNAS_REVIEWS = [
  "id", "carimbo", "ambiente", "hash", "autor", "nomeConfere", "codigo", "disciplina", "semestre",
  "matriz", "professor", "professorNaLista", "personalidade", "didatica", "dificuldade",
  "cargaTrabalho", "avaliacao", "qtdProvas", "qtdTrabalhos", "tags", "comentario", "versao", "aprovado",
];

/** O que vai a público. Hash, id e as marcas de moderação ficam só na aba Reviews. */
var COLUNAS_HOMOLOGADO = [
  "carimbo", "autor", "codigo", "semestre", "professor", "personalidade", "didatica", "dificuldade",
  "cargaTrabalho", "avaliacao", "qtdProvas", "qtdTrabalhos", "tags", "comentario",
];

function temDadoPessoal(texto) {
  return /\b\d{7}\b/.test(texto) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(texto) || /\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/.test(texto);
}

function inteiroEntre(x, min, max) {
  return typeof x === "number" && Math.floor(x) === x && x >= min && x <= max;
}

function nomeEntre(x, min, max) {
  return typeof x === "string" && x.trim().length >= min && x.trim().length <= max;
}

/** Confere os campos. Não olha a credencial, que é conferida no Google depois. */
function validarEnvioReview(c) {
  if (!ehObjeto(c)) return invalido("corpo não é um objeto");
  if (!nomeEntre(c.id, 1, 100)) return invalido("id ausente ou longo demais");
  if (c.ambiente !== "sandbox" && c.ambiente !== "producao") return invalido("ambiente desconhecido");
  if (!nomeEntre(c.credencial, 1, 5000)) return invalido("credencial ausente");
  if (c.consentimento !== true) return invalido("falta a confirmação");
  if (c.isca !== "") return invalido("isca preenchida");
  if (typeof c.abertoEm !== "number" || typeof c.enviadoEm !== "number" || !(c.enviadoEm - c.abertoEm >= LIMITES_REVIEW.tempoMinimoMs)) {
    return invalido("envio rápido demais");
  }
  if (typeof c.codigo !== "string" || !/^[A-Za-z0-9]{2,12}$/.test(c.codigo)) return invalido("código inválido");
  if (!textoAte(c.disciplina, 300)) return invalido("nome da matéria inválido");
  if (typeof c.semestre !== "string" || !/^20\d{2}\/[12]$/.test(c.semestre)) return invalido("semestre inválido");
  if (!inteiroEntre(c.matriz, 1, 99999)) return invalido("matriz inválida");
  if (!nomeEntre(c.professor, 3, 300)) return invalido("professor inválido");
  if (!nomeEntre(c.autor, 3, LIMITES_REVIEW.nome)) return invalido("nome inválido");
  if (!textoAte(c.versao, 200)) return invalido("versão inválida");

  for (var i = 0; i < NOTAS.length; i++) {
    if (!inteiroEntre(c[NOTAS[i]], 1, 5)) return invalido("nota inválida em " + NOTAS[i]);
  }
  if (c.avaliacao !== null && !Object.prototype.hasOwnProperty.call(SISTEMAS_AVALIATIVOS, c.avaliacao)) {
    return invalido("forma de avaliação inválida");
  }
  if (c.qtdProvas !== null && !inteiroEntre(c.qtdProvas, 0, LIMITES_REVIEW.quantidade)) return invalido("provas inválidas");
  if (c.qtdTrabalhos !== null && !inteiroEntre(c.qtdTrabalhos, 0, LIMITES_REVIEW.quantidade)) return invalido("trabalhos inválidos");

  if (!Array.isArray(c.tags)) return invalido("etiquetas inválidas");
  for (var t = 0; t < c.tags.length; t++) {
    if (ETIQUETAS.indexOf(c.tags[t]) < 0 || c.tags.indexOf(c.tags[t]) !== t) return invalido("etiqueta desconhecida ou repetida");
  }
  for (var o = 0; o < ETIQUETAS_OPOSTAS.length; o++) {
    if (c.tags.indexOf(ETIQUETAS_OPOSTAS[o][0]) >= 0 && c.tags.indexOf(ETIQUETAS_OPOSTAS[o][1]) >= 0) {
      return invalido("etiquetas opostas");
    }
  }
  if (!textoAte(c.comentario, LIMITES_REVIEW.comentario)) return invalido("comentário inválido ou longo demais");
  if (temDadoPessoal(c.comentario) || temDadoPessoal(c.autor) || temDadoPessoal(c.professor)) {
    return invalido("dado pessoal no texto");
  }
  return { ok: true };
}

function dominioDaUtfpr(dominio) {
  return /(^|\.)utfpr\.edu\.br$/i.test(String(dominio || ""));
}

/** `info` é a resposta do serviço de verificação do Google, que já conferiu a assinatura. */
function credencialAceita(info, agoraMs) {
  return (
    ehObjeto(info) &&
    info.aud === ID_CLIENTE_GOOGLE &&
    (info.iss === "https://accounts.google.com" || info.iss === "accounts.google.com") &&
    Number(info.exp) * 1000 > agoraMs &&
    String(info.email_verified) === "true" &&
    dominioDaUtfpr(info.hd) &&
    dominioDaUtfpr(String(info.email || "").split("@")[1])
  );
}

/** Devolve { ok: true, email } ou a recusa. Falha do Google vira "servidor", para o aluno tentar de novo. */
function conferirCredencial(credencial, agoraMs) {
  var resposta;
  try {
    resposta = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credencial), {
      muteHttpExceptions: true,
    });
  } catch (erro) {
    // A mensagem do erro pode trazer o endereço com a credencial, por isso fica de fora do registro.
    console.error("serviço de verificação do Google indisponível");
    return { ok: false, motivo: "servidor", detalhe: "verificação indisponível" };
  }
  var codigo = resposta.getResponseCode();
  if (codigo === 429 || codigo >= 500) return { ok: false, motivo: "servidor", detalhe: "verificação indisponível" };
  if (codigo !== 200) return { ok: false, motivo: "login", detalhe: "credencial recusada" };
  var info = JSON.parse(resposta.getContentText());
  if (!credencialAceita(info, agoraMs)) return { ok: false, motivo: "login", detalhe: "conta não aceita" };
  return { ok: true, email: String(info.email).trim().toLowerCase() };
}

function hashDoEmail(email) {
  var segredo = propriedades().getProperty("SEGREDO_HASH");
  if (!segredo) throw new Error("rode configurar() antes");
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(email, segredo));
}

function linhaDaReview(c, hash, agora) {
  var valores = {
    id: c.id,
    carimbo: new Date(paraMs(agora)).toISOString(),
    ambiente: c.ambiente,
    hash: hash,
    autor: c.autor.trim(),
    nomeConfere: c.nomeConfere === true ? "sim" : "não",
    codigo: c.codigo.toUpperCase(),
    disciplina: c.disciplina,
    semestre: c.semestre,
    matriz: c.matriz,
    professor: c.professor.trim(),
    professorNaLista: c.professorNaLista === true ? "sim" : "não",
    personalidade: c.personalidade,
    didatica: c.didatica,
    dificuldade: c.dificuldade,
    cargaTrabalho: c.cargaTrabalho,
    avaliacao: c.avaliacao === null ? "" : SISTEMAS_AVALIATIVOS[c.avaliacao],
    qtdProvas: c.qtdProvas === null ? "" : c.qtdProvas,
    qtdTrabalhos: c.qtdTrabalhos === null ? "" : c.qtdTrabalhos,
    tags: c.tags.join(","),
    comentario: c.comentario.trim(),
    versao: c.versao,
    aprovado: "",
  };
  return COLUNAS_REVIEWS.map(function (nome) {
    return valores[nome];
  });
}

function colunaReview(nome) {
  return COLUNAS_REVIEWS.indexOf(nome);
}

/** Uma avaliação por conta, matéria, semestre e ambiente. O teste no beta não troca a da produção. */
function indiceDaMesma(linhas, nova) {
  var chaves = ["hash", "codigo", "semestre", "ambiente"].map(colunaReview);
  for (var i = 0; i < linhas.length; i++) {
    var igual = chaves.every(function (k) {
      return String(linhas[i][k]) === String(nova[k]);
    });
    if (igual) return i;
  }
  return -1;
}

function linhasDeReviews() {
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_REVIEWS);
  if (!aba || aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, COLUNAS_REVIEWS.length).getValues();
}

function receberReview(corpo) {
  var agora = new Date();
  var validacao = validarEnvioReview(corpo);
  if (!validacao.ok) return validacao;
  var conta = conferirCredencial(corpo.credencial, agora.getTime());
  if (!conta.ok) return conta;
  var nova = linhaDaReview(corpo, hashDoEmail(conta.email), agora);

  var trava = LockService.getScriptLock();
  if (!trava.tryLock(30000)) return { ok: false, motivo: "servidor", detalhe: "script ocupado, tente de novo" };
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_REVIEWS);
    if (!aba) return { ok: false, motivo: "servidor", detalhe: "rode configurar() antes" };
    var linhas = linhasDeReviews();
    var anterior = indiceDaMesma(linhas, nova);
    if (anterior >= 0 && String(linhas[anterior][colunaReview("id")]) === corpo.id) {
      return { ok: true, id: corpo.id, duplicado: true };
    }
    if (anterior < 0) {
      var ontem = agora.getTime() - 24 * 60 * 60 * 1000;
      var recentes = linhas.filter(function (l) {
        return l[colunaReview("hash")] === nova[colunaReview("hash")] && paraMs(l[colunaReview("carimbo")]) > ontem;
      });
      if (recentes.length >= LIMITES_REVIEW.porDia) return { ok: false, motivo: "teto" };
    }
    // Trocar uma avaliação aprovada a tira do site até a moderação ler o texto novo.
    var destino = anterior >= 0 ? anterior + 2 : aba.getLastRow() + 1;
    if (destino > aba.getMaxRows()) aba.insertRowsAfter(aba.getMaxRows(), 500);
    aba.getRange(destino, 1, 1, COLUNAS_REVIEWS.length).setValues([nova.map(celulaDeTexto)]);
    return { ok: true, id: corpo.id };
  } finally {
    trava.releaseLock();
  }
}

function letraDaColuna(nome) {
  return String.fromCharCode(65 + colunaReview(nome));
}

/** Uma fórmula por coluna pública. Só passa avaliação aprovada e enviada pelo site oficial. */
function formulaHomologado(nome) {
  function faixa(coluna) {
    var l = letraDaColuna(coluna);
    return ABA_REVIEWS + "!" + l + "2:" + l;
  }
  // O separador é ponto e vírgula porque a planilha em português não aceita vírgula.
  return "=IFERROR(FILTER(" + faixa(nome) + ";" + faixa("aprovado") + '="sim";' + faixa("ambiente") + '="producao");"")';
}

/** Parte de configurar() que cuida das avaliações. Pode rodar quantas vezes precisar. */
function configurarAvaliacoes(planilha) {
  var reviews = planilha.getSheetByName(ABA_REVIEWS) || planilha.insertSheet(ABA_REVIEWS);
  reviews.getRange(1, 1, 1, COLUNAS_REVIEWS.length).setValues([COLUNAS_REVIEWS]).setFontWeight("bold");
  reviews.setFrozenRows(1);
  var regra = SpreadsheetApp.newDataValidation().requireValueInList(["sim", "não"], true).build();
  reviews.getRange(2, colunaReview("aprovado") + 1, reviews.getMaxRows() - 1, 1).setDataValidation(regra);

  var publica = planilha.getSheetByName(ABA_HOMOLOGADO) || planilha.insertSheet(ABA_HOMOLOGADO);
  publica.getRange(1, 1, 1, COLUNAS_HOMOLOGADO.length).setValues([COLUNAS_HOMOLOGADO]).setFontWeight("bold");
  publica.setFrozenRows(1);
  COLUNAS_HOMOLOGADO.forEach(function (nome, i) {
    publica.getRange(2, i + 1).setFormula(formulaHomologado(nome));
  });

  // Trocar o segredo faria a mesma conta parecer outra, por isso ele nasce uma vez só.
  var props = propriedades();
  if (!props.getProperty("SEGREDO_HASH")) props.setProperty("SEGREDO_HASH", Utilities.getUuid() + Utilities.getUuid());
}

function blocoDaReview(linha, i) {
  function v(nome) {
    return ouVazio(linha[colunaReview(nome)]);
  }
  return [
    "AVALIAÇÃO " + (i + 1),
    "Ambiente: " + v("ambiente"),
    "Matéria: " + v("codigo") + " " + v("disciplina"),
    "Professor: " + v("professor"),
    "Professor na lista: " + v("professorNaLista"),
    "Semestre: " + v("semestre"),
    "Nome igual ao do histórico: " + v("nomeConfere"),
    "Comentário: " + v("comentario"),
    "Situação: aguarda moderação",
  ].join("\n");
}
