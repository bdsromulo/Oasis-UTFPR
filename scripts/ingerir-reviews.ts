// Ingestão semanal das avaliações da comunidade (Estrategia.md §6.6).
//
// Lê o CSV da aba `Homologado` — que já contém SÓ linhas aprovadas e SÓ colunas
// públicas —, valida cada linha contra a matriz, a oferta e o vocabulário, e
// REGENERA `data/reviews.json` por inteiro.
//
// Regeneração total, nunca append: com `id` estável por linha, o JSON é função
// pura das linhas aprovadas. Rodar duas vezes dá o mesmo resultado, e desaprovar
// uma linha na planilha a remove da publicação seguinte. Mesma disciplina dos
// parsers de `tools/`.
//
// Escrito em TypeScript, e não em Python como o resto de `tools/`, por um motivo
// de correção: o vocabulário de tags, os limites e o tipo `Review` moram no
// domínio TS. Reimplementá-los em Python criaria duas fontes da verdade que
// divergiriam em silêncio — exatamente o que o validador existe para impedir.
//
// Uso:
//   npx tsx scripts/ingerir-reviews.ts <url-do-csv>
//   URL_CSV_REVIEWS=<url> npx tsx scripts/ingerir-reviews.ts
//
// A variável aceita mais de um endereço, separados por espaço ou quebra de linha. São duas
// planilhas, a do Google Forms e a do formulário nativo (TASK-65), e as duas precisam estar
// nela. Como o arquivo é refeito por inteiro, tirar uma tira as avaliações dela do site.
import { createHash } from "node:crypto";
import { writeFileSync, readFileSync } from "node:fs";
import {
  LIMITE_COMENTARIO,
  MAX_AVALIACOES_NO_SEMESTRE,
  type Review,
  type SistemaAvaliativo,
} from "../src/domain/reviews/tipos";
import { PADROES_PESSOAIS } from "../src/domain/reviews/dadosPessoais";
import { etiquetasCoerentes } from "../src/domain/reviews/etiquetas";
import {
  construirRoster,
  idDaUnidade,
  type Roster,
} from "../src/domain/reviews/professores";
import { CURSOS, carregarTodasOfertas } from "../src/domain/dadosCurso";

const CAMINHO_SAIDA = "data/reviews.json";

/**
 * Parser de CSV conforme RFC 4180.
 *
 * Escrito à mão de propósito: o campo de comentário é texto livre e pode conter
 * vírgula, aspas e quebra de linha. Um `split(",")` corromperia essas linhas em
 * silêncio, que é justamente a classe de erro que este pipeline não pode ter.
 */
export function parseCsv(texto: string): string[][] {
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let dentroDeAspas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (dentroDeAspas) {
      if (c === '"') {
        if (texto[i + 1] === '"') { campo += '"'; i++; }
        else dentroDeAspas = false;
      } else campo += c;
      continue;
    }
    if (c === '"') { dentroDeAspas = true; continue; }
    if (c === ",") { linha.push(campo); campo = ""; continue; }
    if (c === "\r") continue;
    if (c === "\n") { linha.push(campo); linhas.push(linha); linha = []; campo = ""; continue; }
    campo += c;
  }
  if (campo.length || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter((l) => l.some((v) => v.trim() !== ""));
}

/**
 * Converte o carimbo para milissegundos desde a época — única forma segura de
 * comparar recência (abaixo). `null` quando o formato não é reconhecido.
 *
 * Aceita dois formatos porque o Google Forms grava `DD/MM/AAAA HH:MM:SS` (locale
 * pt-BR da planilha, confirmado contra o CSV publicado em produção) e não
 * ISO-8601 como o desenho original presumia. Comparar as duas strings direto
 * ordena errado: "05/01/2026" vem antes de "04/08/2026" por comparação lexical,
 * e o desempate de recência (linha 244 e arredores) escolheria a linha errada
 * em silêncio.
 */
export function epocaDoCarimbo(carimbo: string): number | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(carimbo);
  if (iso) {
    const [, ano, mes, dia, h, m, s] = iso;
    return Date.UTC(+ano, +mes - 1, +dia, +h, +m, +s);
  }
  const brasileiro = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(carimbo);
  if (brasileiro) {
    const [, dia, mes, ano, h, m, s] = brasileiro;
    return Date.UTC(+ano, +mes - 1, +dia, +h, +m, +s);
  }
  return null;
}

/** Identidade estável da avaliação: mesma linha, mesmo id, em qualquer execução. */
function idDaLinha(campos: Record<string, string>): string {
  const semente = [
    campos.carimbo, campos.autor, campos.codigo, campos.semestre, campos.professor,
  ].join("|");
  return createHash("sha256").update(semente).digest("hex").slice(0, 12);
}

/** Rótulos da pergunta de sistema avaliativo → o valor do domínio. */
const SISTEMAS: Record<string, SistemaAvaliativo> = {
  "provas": "provas",
  "trabalhos": "trabalhos",
  "provas e trabalhos": "misto",
};

export function resolverSistemaAvaliativo(rotulo: string): SistemaAvaliativo | null {
  return SISTEMAS[rotulo.trim().toLowerCase()] ?? null;
}

/**
 * Nome digitado ou pré-preenchido → id da unidade docente.
 *
 * O formulário carrega NOME, não slug: o campo é lido por gente, e um id opaco no
 * meio dele seria ruído para quem responde e convite a erro para quem edita. A
 * tradução mora aqui, contra o mesmo roster que a validação usa.
 *
 * `null` não é erro — é a rota "Professor Não Ofertado", e a linha fica pendente
 * até que o nome seja promovido ao roster.
 */
export function resolverProfessor(nome: string, roster: Roster): string | null {
  const partes = nome.split("/").map((p) => p.trim()).filter(Boolean);
  if (!partes.length) return null;
  const id = idDaUnidade(partes);
  return id && roster.porId(id) ? id : null;
}

/** Avaliação com os campos que só a ingestão usa, retirados antes de publicar. */
type ReviewEmTriagem = Review & { chavePessoa: string; carimbo: string };

export interface ResultadoIngestao {
  reviews: Review[];
  erros: string[];
  /** Linhas descartadas por serem versão antiga de uma avaliação já contada. */
  ignoradas: number;
  /**
   * Linhas retidas na rota "Professor Não Ofertado", como `"MEC77A | Fulano"`.
   *
   * É lista, não contador: reter é comportamento previsto, mas retenção
   * silenciosa não é. Um roster incompleto descarta avaliação homologada sem
   * deixar rastro, e foi exatamente assim que uma leva inteira de Mecatrônica
   * se perdeu — o número no fim da execução não dizia QUEM ficou de fora.
   */
  pendentes: string[];
}

/**
 * Cabeçalho que a aba `Homologado` precisa expor, na ordem citada pelo desenho da
 * coleta (`docs/superpowers/specs/2026-08-04-reviews-forms-design.md` §4.2).
 *
 * Exportada para não haver duas fontes da verdade: a documentação cita este mesmo
 * array por nome, e um teste de regressão (`tests/reviews-ingestao.test.ts`) trava
 * o valor — reconstruir a planilha a partir de um desenho desatualizado quebra a
 * ingestão com "coluna obrigatória ausente" em vez de publicar dado incompleto.
 */
export const COLUNAS_OBRIGATORIAS = [
  "carimbo", "autor", "codigo", "semestre", "professor",
  "personalidade", "didatica", "dificuldade", "cargaTrabalho", "avaliacao", "comentario",
] as const;

function errosDoCabecalho(tabela: string[][]): string[] {
  if (!tabela.length) return ["CSV vazio ou inacessível."];
  const erros: string[] = [];
  const cabecalho = tabela[0].map((c) => c.trim());
  for (const col of COLUNAS_OBRIGATORIAS) {
    if (!cabecalho.includes(col)) erros.push(`Coluna obrigatória ausente no CSV: "${col}".`);
  }
  // colunas que JAMAIS podem aparecer: a projeção da aba Homologado não as inclui,
  // e se aparecerem é porque a fórmula foi alterada e está vazando dado privado
  for (const proibida of ["ra", "identidade", "hash", "email"]) {
    if (cabecalho.includes(proibida)) {
      erros.push(`Coluna privada "${proibida}" presente no CSV público — corrija a projeção da aba Homologado.`);
    }
  }
  return erros;
}

/** Valida e junta as planilhas. Um problema de cabeçalho em qualquer uma derruba a rodada inteira. */
export function validarEConverter(...tabelas: string[][][]): ResultadoIngestao {
  const erros: string[] = [];
  const linhas: { onde: string; campos: Record<string, string> }[] = [];
  tabelas.forEach((tabela, k) => {
    const planilha = tabelas.length > 1 ? `planilha ${k + 1}, ` : "";
    erros.push(...errosDoCabecalho(tabela).map((e) => planilha + e));
    const cabecalho = (tabela[0] ?? []).map((c) => c.trim());
    tabela.slice(1).forEach((celulas, i) => {
      const campos: Record<string, string> = {};
      cabecalho.forEach((col, j) => (campos[col] = (celulas[j] ?? "").trim()));
      linhas.push({ onde: `${planilha}linha ${i + 2}`, campos });
    });
  });
  if (!tabelas.length) erros.push("Nenhuma planilha informada.");
  if (erros.length) return { reviews: [], erros, ignoradas: 0, pendentes: [] };

  const roster = construirRoster(CURSOS);
  const codigosConhecidos = new Set<string>();
  for (const curso of CURSOS) {
    for (const d of curso.matriz.disciplinas) codigosConhecidos.add(d.codigo);
    for (const oferta of Object.values(curso.ofertas)) {
      for (const d of oferta.disciplinas) codigosConhecidos.add(d.codigo);
    }
  }

  const reviews: ReviewEmTriagem[] = [];
  let ignoradas = 0;
  const pendentes: string[] = [];

  for (const { onde, campos } of linhas) {
    const problemas: string[] = [];

    // ---- coerência com o dado oficial (o que o Forms não consegue checar)
    if (!codigosConhecidos.has(campos.codigo)) {
      problemas.push(`código "${campos.codigo}" não existe em nenhuma matriz ou oferta`);
    }
    const professorId = resolverProfessor(campos.professor ?? "", roster);
    if (!professorId) {
      // rota "Professor Não Ofertado": não é erro, é linha que ainda não publica
      pendentes.push(`${campos.codigo} | ${campos.professor}`);
      continue;
    }

    // ---- forma
    if (epocaDoCarimbo(campos.carimbo) === null) {
      problemas.push(
        `carimbo "${campos.carimbo}" em formato não reconhecido — aceita ISO-8601 ou DD/MM/AAAA HH:MM:SS`,
      );
    }
    if (!/^20\d{2}\/[12]$/.test(campos.semestre)) problemas.push(`semestre "${campos.semestre}" fora de AAAA/S`);
    if (!campos.autor) problemas.push("autor vazio");
    const avaliacao = resolverSistemaAvaliativo(campos.avaliacao ?? "");
    // em branco é "não informado", porque o formulário nativo não obriga a responder
    if (!avaliacao && campos.avaliacao) problemas.push(`sistema avaliativo "${campos.avaliacao}" inválido`);

    const tags = (campos.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    if (!etiquetasCoerentes(tags)) problemas.push(`etiquetas "${campos.tags}" desconhecidas, repetidas ou opostas`);

    const notas: Record<string, number> = {};
    for (const campo of ["personalidade", "didatica", "dificuldade", "cargaTrabalho"]) {
      const v = Number(campos[campo]);
      if (!Number.isInteger(v) || v < 1 || v > 5) problemas.push(`${campo} "${campos[campo]}" fora de 1–5`);
      else notas[campo] = v;
    }

    // detalhamento opcional: célula vazia é "não informado", e não zero
    const quantidades: Record<string, number | undefined> = {};
    for (const campo of ["qtdProvas", "qtdTrabalhos"]) {
      const bruto = campos[campo] ?? "";
      if (bruto === "") continue;
      const v = Number(bruto);
      if (!Number.isInteger(v) || v < 0 || v > MAX_AVALIACOES_NO_SEMESTRE) {
        problemas.push(`${campo} "${bruto}" fora de 0–${MAX_AVALIACOES_NO_SEMESTRE}`);
      } else {
        quantidades[campo] = v;
      }
    }

    if (campos.comentario.length > LIMITE_COMENTARIO) {
      problemas.push(`comentário com ${campos.comentario.length} caracteres (máximo ${LIMITE_COMENTARIO})`);
    }
    for (const { re, rotulo } of PADROES_PESSOAIS) {
      if (re.test(campos.comentario)) problemas.push(`comentário contém ${rotulo}`);
    }

    if (problemas.length) {
      erros.push(`${onde}: ${problemas.join("; ")}`);
      continue;
    }

    const id = idDaLinha(campos);

    /**
     * Uma avaliação por pessoa e por disciplina — a mais recente vence.
     *
     * O carimbo entra no `id`, então reenviar em vez de editar a resposta produz
     * duas linhas distintas, e as duas contariam na média: a pessoa pesaria em
     * dobro. A chave do desempate é (autor, disciplina), e não o `id`.
     *
     * Deliberadamente NÃO inclui o professor nem o semestre: quem cursou a mesma
     * disciplina duas vezes, com docentes diferentes, mantém só a leitura mais
     * recente. É perda real de informação, aceita para que a regra continue
     * simples de explicar a quem responde — uma pessoa, uma opinião por matéria.
     *
     * A comparação é por carimbo, e não por posição na planilha: o CSV vem na
     * ordem de chegada, mas depender disso deixaria o resultado à mercê de
     * qualquer reordenação da aba.
     */
    const chavePessoa = `${campos.autor.trim().toLowerCase()}|${campos.codigo}`;
    const anterior = reviews.findIndex((r) => r.chavePessoa === chavePessoa);
    if (anterior >= 0) {
      // epocaDoCarimbo() nunca é null aqui: a validação de forma, acima, já
      // recusou a linha antes de chegar neste ponto se o formato não bateu.
      if (epocaDoCarimbo(reviews[anterior].carimbo)! > epocaDoCarimbo(campos.carimbo)!) {
        ignoradas++;
        continue;
      }
      reviews.splice(anterior, 1);
      ignoradas++;
    }

    reviews.push({
      chavePessoa,
      carimbo: campos.carimbo,
      id,
      professorId,
      codigo: campos.codigo,
      semestre: campos.semestre,
      autor: campos.autor,
      personalidade: notas.personalidade as Review["personalidade"],
      didatica: notas.didatica as Review["didatica"],
      dificuldade: notas.dificuldade as Review["dificuldade"],
      cargaTrabalho: notas.cargaTrabalho as Review["cargaTrabalho"],
      ...(avaliacao ? { avaliacao } : {}),
      ...(quantidades.qtdProvas !== undefined ? { qtdProvas: quantidades.qtdProvas } : {}),
      ...(quantidades.qtdTrabalhos !== undefined ? { qtdTrabalhos: quantidades.qtdTrabalhos } : {}),
      ...(tags.length && etiquetasCoerentes(tags) ? { tags } : {}),
      comentario: campos.comentario,
    });
  }

  // ordem determinística: sem isso o JSON muda de ordem a cada execução e o Action
  // commita ruído mesmo quando nada mudou de fato
  reviews.sort((a, b) => a.id.localeCompare(b.id));
  // os campos de triagem não pertencem ao acervo publicado
  const publicaveis = reviews.map(({ chavePessoa: _c, carimbo: _t, ...r }) => r);
  return { reviews: publicaveis, erros, ignoradas, pendentes };
}

/**
 * Encerra sinalizando falha, sem `process.exit()`.
 *
 * Chamar `process.exit()` com o socket do `fetch` ainda aberto derruba o libuv no
 * Windows ("Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)"), e o código
 * de saída vira 0xC0000409 em vez de 1 — quem chama este script de fora lê um
 * crash onde havia uma recusa de validação. Marcar `exitCode` deixa o Node fechar
 * o que está pendente e sair sozinho com o código certo.
 */
function falhar(mensagem: string): void {
  console.error(mensagem);
  process.exitCode = 1;
}

export function enderecosDosCsvs(valor: string | undefined): string[] {
  return (valor ?? "").split(/\s+/).filter(Boolean);
}

async function principal() {
  const urls = enderecosDosCsvs(process.argv.slice(2).join(" ") || process.env.URL_CSV_REVIEWS);
  if (!urls.length) {
    return falhar("uso: npx tsx scripts/ingerir-reviews.ts <url-do-csv-publicado>");
  }

  // Nenhuma oferta de turma vem no bundle inicial: `dadosCurso` as deixa em
  // placeholders vazios e só as busca sob demanda, para não pesar o primeiro
  // carregamento do site. Quando só Mecatrônica era assim, a ingestão não
  // chamava o carregador e montava o roster com 365 unidades docentes em vez de
  // 452 — o elenco de Mecatrônica ficava de fora, e as avaliações do curso
  // caíam na rota "Professor Não Ofertado" mesmo com o docente visível na UI.
  await carregarTodasOfertas();

  // Qualquer planilha fora do ar para tudo. Seguir com uma só apagaria as avaliações da outra.
  const tabelas: string[][][] = [];
  for (const [i, url] of urls.entries()) {
    const resposta = await fetch(url, { redirect: "follow" });
    if (!resposta.ok) {
      return falhar(`falha ao baixar o CSV da planilha ${i + 1}: HTTP ${resposta.status}`);
    }
    const csv = await resposta.text();
    if (/<html/i.test(csv.slice(0, 200))) {
      return falhar(
        `a URL da planilha ${i + 1} devolveu HTML, não CSV — a aba provavelmente não está publicada na web.`,
      );
    }
    tabelas.push(parseCsv(csv));
  }

  const { reviews, erros, ignoradas, pendentes } = validarEConverter(...tabelas);

  if (erros.length) {
    console.error(`\n${erros.length} erro(s) na ingestão — nada foi publicado:\n`);
    erros.forEach((e) => console.error("  - " + e));
    process.exitCode = 1;
    return;
  }

  // preserva `geradoEm` quando o conteúdo não mudou, para o Action não commitar
  // um arquivo idêntico só porque a data avançou
  const anterior = (() => {
    try { return JSON.parse(readFileSync(CAMINHO_SAIDA, "utf-8")); } catch { return null; }
  })();
  const mudou = JSON.stringify(anterior?.reviews ?? null) !== JSON.stringify(reviews);

  const acervo = {
    fonte: "Avaliações da Comunidade — Oásis UTFPR (ver Estrategia.md §6)",
    geradoEm: mudou ? new Date().toISOString() : (anterior?.geradoEm ?? new Date().toISOString()),
    reviews,
  };
  writeFileSync(CAMINHO_SAIDA, JSON.stringify(acervo, null, 2) + "\n", "utf-8");
  console.log(
    `${reviews.length} avaliação(ões) publicada(s); ${ignoradas} substituída(s) por versão mais recente. ` +
      (mudou ? "Acervo alterado." : "Sem mudanças."),
  );
  // no Action isto vira anotação visível no resumo da execução: uma avaliação
  // homologada que não publica é sempre algo para alguém olhar, ainda que a
  // retenção em si seja o comportamento correto
  if (pendentes.length) {
    console.warn(
      `\n::warning::${pendentes.length} avaliação(ões) homologada(s) retida(s) na rota ` +
        `"Professor Não Ofertado" — o docente não está no roster das ofertas versionadas:`,
    );
    pendentes.forEach((p) => console.warn("  - " + p));
  }
}

// só executa quando chamado direto; importar para teste não dispara a rede
if (process.argv[1]?.includes("ingerir-reviews")) await principal();
