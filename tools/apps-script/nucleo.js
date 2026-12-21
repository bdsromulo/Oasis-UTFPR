// Funções puras do receptor de reportes. Rodam no Apps Script (V8) e no Node, nos testes.
// O Apps Script não importa módulos, então os limites abaixo repetem os de
// src/domain/feedback/envio.ts. O teste tests/apps-script-nucleo.test.ts falha se divergirem.

var LIMITES_REPORTE = {
  comentario: 2000,
  anexos: 3,
  bytesPorAnexo: 5 * 1024 * 1024,
  bytesSavefile: 2 * 1024 * 1024,
  tipos: ["image/png", "image/jpeg", "image/webp", "application/pdf"],
  tempoMinimoMs: 3000,
  nomeAnexo: 200,
};

var CATEGORIAS_MATERIA = [
  { id: "classificacao", rotulo: "Obrigatória, optativa ou eletiva" },
  { id: "equivalencia", rotulo: "Equivalência ou convalidação" },
  { id: "prerequisito", rotulo: "Pré-requisito" },
  { id: "turma", rotulo: "Turma, horário ou professor" },
  { id: "outra", rotulo: "Outra coisa" },
];

var CATEGORIAS_GERAL = [
  { id: "erro", rotulo: "Algo está errado" },
  { id: "sugestao", rotulo: "Sugestão" },
  { id: "outra", rotulo: "Outra coisa" },
];

var TETO_REPORTES_HORA = 30;
var PRAZO_LIMPEZA_DIAS = 30;
var DIA_MS = 24 * 60 * 60 * 1000;

var COLUNAS_REPORTES = [
  "id",
  "recebidoEm",
  "ambiente",
  "origem",
  "cursoId",
  "matriz",
  "codigo",
  "materia",
  "comoOasisMostrava",
  "selecao",
  "categoria",
  "comentario",
  "email",
  "anexos",
  "savefile",
  "versao",
  "situacao",
  "situacaoEm",
];

function invalido(detalhe) {
  return { ok: false, motivo: "invalido", detalhe: detalhe };
}

function ehObjeto(x) {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function emailValido(email) {
  var partes = email.split("@");
  return partes.length === 2 && partes[0].trim() !== "" && partes[1].trim() !== "";
}

/** Tamanho em bytes de um texto base64, sem decodificar. */
function bytesDoBase64(base64) {
  var limpo = String(base64).replace(/\s/g, "");
  var preenchimento = 0;
  if (limpo.slice(-2) === "==") preenchimento = 2;
  else if (limpo.slice(-1) === "=") preenchimento = 1;
  return Math.floor((limpo.length * 3) / 4) - preenchimento;
}

function textoAte(x, max) {
  return typeof x === "string" && x.length <= max;
}

function listaDeTextos(x) {
  if (!Array.isArray(x) || x.length > 50) return false;
  for (var i = 0; i < x.length; i++) {
    if (!textoAte(x[i], 20)) return false;
  }
  return true;
}

function categoriasDoContexto(contexto) {
  return contexto && contexto.materia ? CATEGORIAS_MATERIA : CATEGORIAS_GERAL;
}

/**
 * Confere o corpo do reporte. Devolve { ok: true } ou { ok: false, motivo: "invalido", detalhe }.
 * Recusa também a isca preenchida e o envio com menos de 3 segundos entre abrir e enviar.
 * O parâmetro agoraMs fica na assinatura por compatibilidade e não entra nas regras,
 * porque o relógio do aluno pode estar errado.
 */
function validarEnvioReporte(corpo, agoraMs) {
  if (!ehObjeto(corpo)) return invalido("corpo não é um objeto");
  if (corpo.tipo !== "reporte") return invalido("tipo desconhecido");
  if (typeof corpo.id !== "string" || corpo.id.trim() === "" || corpo.id.length > 100) {
    return invalido("id ausente ou longo demais");
  }
  if (corpo.ambiente !== "sandbox" && corpo.ambiente !== "producao") {
    return invalido("ambiente desconhecido");
  }
  if (!ehObjeto(corpo.contexto)) return invalido("contexto ausente");
  var materia = corpo.contexto.materia;
  if (materia !== null && materia !== undefined) {
    if (!ehObjeto(materia) || typeof materia.codigo !== "string" || !/^[A-Za-z0-9]{2,12}$/.test(materia.codigo)) {
      return invalido("código da matéria com formato inválido");
    }
    if (!textoAte(materia.nome, 300)) return invalido("nome da matéria inválido");
    if (!listaDeTextos(materia.prerequisitos) || !listaDeTextos(materia.equivalentes)) {
      return invalido("pré-requisitos ou equivalências inválidos");
    }
    if (materia.categoria !== null && materia.categoria !== undefined && !textoAte(materia.categoria, 200)) {
      return invalido("categoria da matéria inválida");
    }
  }
  var ctxc = corpo.contexto;
  var curtos = [ctxc.origem, ctxc.versao];
  if (ctxc.cursoId !== null && ctxc.cursoId !== undefined) curtos.push(ctxc.cursoId);
  for (var c = 0; c < curtos.length; c++) {
    if (!textoAte(curtos[c], 200)) return invalido("campo do contexto inválido");
  }
  if (ctxc.selecao !== undefined && ctxc.selecao !== null) {
    if (!ehObjeto(ctxc.selecao) || JSON.stringify(ctxc.selecao).length > 2000) {
      return invalido("seleção inválida");
    }
  }

  if (typeof corpo.comentario !== "string") return invalido("comentário ausente");
  var comentario = corpo.comentario.trim();
  if (comentario.length === 0) return invalido("comentário vazio");
  if (comentario.length > LIMITES_REPORTE.comentario) return invalido("comentário longo demais");

  var categorias = categoriasDoContexto(corpo.contexto);
  var achou = false;
  for (var i = 0; i < categorias.length; i++) {
    if (categorias[i].id === corpo.categoria) achou = true;
  }
  if (!achou) return invalido("categoria inválida");

  if (corpo.email !== null && corpo.email !== undefined) {
    if (typeof corpo.email !== "string") return invalido("e-mail inválido");
    var email = corpo.email.trim();
    if (email !== "" && !emailValido(email)) return invalido("e-mail inválido");
  }

  var anexos = corpo.anexos === undefined ? [] : corpo.anexos;
  if (!Array.isArray(anexos)) return invalido("anexos inválidos");
  if (anexos.length > LIMITES_REPORTE.anexos) return invalido("anexos demais");
  for (var j = 0; j < anexos.length; j++) {
    var a = anexos[j];
    if (!ehObjeto(a) || typeof a.nome !== "string" || typeof a.base64 !== "string") {
      return invalido("anexo malformado");
    }
    if (LIMITES_REPORTE.tipos.indexOf(a.tipo) < 0) return invalido("tipo de anexo não aceito");
    if (typeof a.bytes !== "number" || a.bytes > LIMITES_REPORTE.bytesPorAnexo) {
      return invalido("anexo acima do limite");
    }
    if (!/^[A-Za-z0-9+\/]*={0,2}$/.test(a.base64.replace(/\s/g, ""))) return invalido("anexo com base64 inválido");
    if (bytesDoBase64(a.base64) > LIMITES_REPORTE.bytesPorAnexo) return invalido("anexo acima do limite");
    if (!textoAte(a.nome, LIMITES_REPORTE.nomeAnexo)) return invalido("nome do anexo longo demais");
  }

  if (corpo.savefile !== null && corpo.savefile !== undefined && typeof corpo.savefile !== "string") {
    return invalido("savefile inválido");
  }
  if (typeof corpo.savefile === "string" && corpo.savefile.length > LIMITES_REPORTE.bytesSavefile) {
    return invalido("savefile acima do limite");
  }

  if (corpo.isca !== undefined && corpo.isca !== null && String(corpo.isca) !== "") {
    return invalido("campo isca preenchido");
  }

  if (typeof corpo.abertoEm !== "number" || typeof corpo.enviadoEm !== "number") {
    return invalido("horários ausentes");
  }
  if (corpo.enviadoEm - corpo.abertoEm < LIMITES_REPORTE.tempoMinimoMs) {
    return invalido("envio rápido demais");
  }

  return { ok: true };
}

function rotuloDaCategoria(contexto, id) {
  var categorias = categoriasDoContexto(contexto);
  for (var i = 0; i < categorias.length; i++) {
    if (categorias[i].id === id) return categorias[i].rotulo;
  }
  return id;
}

/** Resumo curto do que o Oásis mostrava sobre a matéria. */
function resumoDaMateria(materia) {
  if (!materia) return "";
  var partes = [];
  partes.push(materia.naMatriz ? "Na matriz" : "Fora da matriz");
  if (materia.categoria) partes.push("categoria " + materia.categoria);
  if (materia.periodo !== null && materia.periodo !== undefined) partes.push("período " + materia.periodo);
  if (materia.cargaHoraria !== null && materia.cargaHoraria !== undefined) {
    partes.push("carga " + materia.cargaHoraria + " h");
  }
  var pre = materia.prerequisitos && materia.prerequisitos.length ? materia.prerequisitos.join(", ") : "nenhum";
  partes.push("pré-requisitos " + pre);
  var eq = materia.equivalentes && materia.equivalentes.length ? materia.equivalentes.join(", ") : "nenhuma";
  partes.push("equivalências " + eq);
  return partes.join(" · ");
}

function paraMs(valor) {
  if (valor instanceof Date) return valor.getTime();
  if (typeof valor === "number") return valor;
  if (typeof valor === "string" && valor.trim() !== "") {
    var ms = Date.parse(valor);
    return isNaN(ms) ? null : ms;
  }
  return null;
}

/** Monta a linha da aba Reportes, na ordem de COLUNAS_REPORTES. `agora` é Date ou milissegundos. */
function linhaDoReporte(corpo, linksAnexos, linkSavefile, agora) {
  var ctx = corpo.contexto;
  var materia = ctx.materia || null;
  var email = typeof corpo.email === "string" ? corpo.email.trim() : "";
  var valores = {
    id: corpo.id,
    recebidoEm: new Date(paraMs(agora)).toISOString(),
    ambiente: corpo.ambiente,
    origem: ctx.origem || "",
    cursoId: ctx.cursoId || "",
    matriz: ctx.matriz === null || ctx.matriz === undefined ? "" : ctx.matriz,
    codigo: materia ? materia.codigo : "",
    materia: materia ? materia.nome : "",
    comoOasisMostrava: resumoDaMateria(materia),
    selecao: JSON.stringify(ctx.selecao || {}),
    categoria: rotuloDaCategoria(ctx, corpo.categoria),
    comentario: corpo.comentario.trim(),
    email: email,
    anexos: (linksAnexos || []).join("\n"),
    savefile: linkSavefile || "",
    versao: ctx.versao || "",
    situacao: "novo",
    situacaoEm: "",
  };
  return COLUNAS_REPORTES.map(function (c) {
    return valores[c];
  });
}

/**
 * Marca a célula como texto com o apóstrofo, que a planilha não mostra nem devolve em getValues().
 * Sem ele, setValues() calcula "=1+1" e lê "1E+16" como número, mesmo com o formato texto (BUG-13).
 * Vale para todo campo, porque o envio pode ser forjado fora do site.
 */
function celulaDeTexto(valor) {
  if (typeof valor === "number" || valor === "" || valor === null || valor === undefined) return valor;
  return "'" + String(valor);
}

function dois(n) {
  return n < 10 ? "0" + n : String(n);
}

/** "2026-12-16" ou ISO completo vira "16/12/2026". */
function dataBr(texto) {
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(texto));
  return m ? m[3] + "/" + m[2] + "/" + m[1] : String(texto);
}

/** Instante para "DD/MM/AAAA HH:MM" no horário de Brasília (UTC-3, sem horário de verão desde 2019). */
function dataHoraBr(valor) {
  var ms = paraMs(valor);
  if (ms === null) return "";
  var d = new Date(ms - 3 * 60 * 60 * 1000);
  return (
    dois(d.getUTCDate()) + "/" + dois(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear() +
    " " + dois(d.getUTCHours()) + ":" + dois(d.getUTCMinutes())
  );
}

/**
 * Nome de um arquivo do reporte no Drive. Os arquivos do mesmo reporte começam
 * igual e ficam juntos na lista. O trecho do id leva à linha da planilha.
 */
function nomeDoArquivo(corpo, agora, final) {
  var ctx = corpo.contexto;
  var dia = new Date(paraMs(agora) - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  var partes = [
    dia,
    ctx.cursoId ? String(ctx.cursoId).toUpperCase() : "",
    ctx.materia ? ctx.materia.codigo : "",
    rotuloDaCategoria(ctx, corpo.categoria),
    corpo.id.replace(/[^A-Za-z0-9-]/g, "").slice(0, 8),
    final,
  ];
  return partes
    .filter(function (p) {
      return p !== "";
    })
    .join(" · ")
    .replace(/[\\/:*?"<>|\r\n]/g, "_");
}

function ouVazio(valor) {
  // Quebras de linha do texto do aluno não podem forjar blocos no e-mail.
  var t = valor === null || valor === undefined ? "" : String(valor).replace(/\s*[\r\n]+\s*/g, " / ").trim();
  return t === "" ? "(vazio)" : t;
}

/**
 * Resumo diário. `reportes` são linhas na ordem de COLUNAS_REPORTES.
 * `data` é o dia do resumo como texto "AAAA-MM-DD", que o receptor formata no fuso do script.
 * `reviews` são linhas na ordem de COLUNAS_REVIEWS (avaliacao.js), e `urlPlanilha` leva à moderação.
 * `cursos` são linhas na ordem de COLUNAS_CURSOS (curso.js).
 */
function formatarResumo(reportes, data, reviews, urlPlanilha, cursos) {
  var n = reportes.length;
  var assunto = "[Oásis] Resumo de " + dataBr(data) + " · " + n + (n === 1 ? " reporte" : " reportes");
  var blocos = reportes.map(function (linha, i) {
    var v = {};
    COLUNAS_REPORTES.forEach(function (c, k) {
      v[c] = linha[k];
    });
    var materia = [v.codigo, v.materia].join(" ").trim();
    var curso = [v.cursoId, v.matriz === "" ? "" : "matriz " + v.matriz].join(" ").trim();
    var linhas = [
      "REPORTE " + (i + 1),
      "Ambiente: " + ouVazio(v.ambiente),
      "Tipo: " + ouVazio(v.categoria),
      "Matéria: " + ouVazio(materia),
      "Curso: " + ouVazio(curso),
      "Tela: " + ouVazio(v.origem),
      "O Oásis mostrava: " + ouVazio(v.comoOasisMostrava),
      "Comentário: " + ouVazio(v.comentario),
      "E-mail para resposta: " + ouVazio(v.email),
      "Anexos: " + ouVazio(String(v.anexos || "").split("\n").join(", ")),
      "Cópia do Oásis: " + ouVazio(v.savefile),
      "Recebido em: " + ouVazio(dataHoraBr(v.recebidoEm)),
      "Versão: " + ouVazio(v.versao),
    ];
    return linhas.join("\n");
  });
  if (reviews && reviews.length > 0) {
    assunto += ", " + reviews.length + (reviews.length === 1 ? " avaliação" : " avaliações");
    blocos = blocos.concat(reviews.map(blocoDaReview));
  }
  if (cursos && cursos.length > 0) {
    assunto += ", " + cursos.length + (cursos.length === 1 ? " pedido de curso" : " pedidos de curso");
    blocos = blocos.concat(cursos.map(blocoDoCurso));
  }
  if (urlPlanilha && blocos.length > n) blocos.push("Planilha: " + urlPlanilha);
  return { assunto: assunto, corpo: blocos.join("\n\n") };
}

/** Anexos e cópia de reportes "corrigido" ou "descartado" saem 30 dias depois da data da situação. */
function deveLimpar(situacao, situacaoEm, agora) {
  if (situacao !== "corrigido" && situacao !== "descartado") return false;
  var desde = paraMs(situacaoEm);
  var ate = paraMs(agora);
  if (desde === null || ate === null) return false;
  return ate - desde > PRAZO_LIMPEZA_DIAS * DIA_MS;
}

function jaRecebido(idsGravados, id) {
  return idsGravados.indexOf(id) >= 0;
}

/**
 * Datas da situação depois de uma edição na aba Reportes. Vale para uma célula
 * e para um intervalo colado ou arrastado, com uma ou várias colunas.
 * `intervalo` traz linha, coluna, linhas e colunas, contadas a partir de 1 como
 * no Apps Script. `valores` são os valores do intervalo depois da edição.
 * Devolve uma marca por linha editada abaixo do cabeçalho, com a célula de
 * situacaoEm e a data. "novo" ou situação vazia apagam a data.
 */
function marcasDeSituacao(intervalo, valores, agora) {
  var colSituacao = COLUNAS_REPORTES.indexOf("situacao") + 1;
  var colData = COLUNAS_REPORTES.indexOf("situacaoEm") + 1;
  var deslocamento = colSituacao - intervalo.coluna;
  if (deslocamento < 0 || deslocamento >= intervalo.colunas) return [];
  var iso = new Date(paraMs(agora)).toISOString();
  var marcas = [];
  for (var i = 0; i < intervalo.linhas; i++) {
    var linha = intervalo.linha + i;
    if (linha < 2) continue;
    var valor = valores[i] ? valores[i][deslocamento] : "";
    var situacao = valor === null || valor === undefined ? "" : String(valor).trim();
    marcas.push({ linha: linha, coluna: colData, valor: situacao === "novo" || situacao === "" ? "" : iso });
  }
  return marcas;
}

if (typeof module !== "undefined") {
  module.exports = {
    LIMITES_REPORTE: LIMITES_REPORTE,
    CATEGORIAS_MATERIA: CATEGORIAS_MATERIA,
    CATEGORIAS_GERAL: CATEGORIAS_GERAL,
    TETO_REPORTES_HORA: TETO_REPORTES_HORA,
    PRAZO_LIMPEZA_DIAS: PRAZO_LIMPEZA_DIAS,
    COLUNAS_REPORTES: COLUNAS_REPORTES,
    validarEnvioReporte: validarEnvioReporte,
    linhaDoReporte: linhaDoReporte,
    celulaDeTexto: celulaDeTexto,
    nomeDoArquivo: nomeDoArquivo,
    formatarResumo: formatarResumo,
    deveLimpar: deveLimpar,
    jaRecebido: jaRecebido,
    marcasDeSituacao: marcasDeSituacao,
    paraMs: paraMs,
  };
}
