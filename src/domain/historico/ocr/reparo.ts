// Conserto dos erros previsíveis do OCR no texto do histórico (TASK-107). Módulo puro.
//
// Só mexe no que tem forma conhecida: número de coluna, código de disciplina e resto de borda.
// Texto corrido passa intacto.

/** Resto de borda de tabela. O hífen fica, porque separa o número do nome do aluno. */
export const RE_RUIDO = /^[|[\]{}_;.,'"`´~^\\]+$/;
const RE_NUMERO = /^\d+(?:[,.]\d+)?$/;
/** Zero lido como letra. */
const RE_ZERO = /^(?:[oOQD]{1,2}|\(\)|0[oO]|[oO]0)$/;
const RE_ANO = /^20\d{2}$/;
const RE_COLUNA = /^(?:\d+(?:[,.]\d+)?|\*)$/;

const SITUACOES = ["Aprovado", "Reprovado", "Cancelado", "Consignado", "Dispensado", "Matriculado", "Cursando", "Conclusão"];
const RE_SITUACAO = new RegExp(`\\b(?:${SITUACOES.map((s) => [...s].join("\\s?")).join("|")})(?![a-zà-ú])`, "g");
/** "A provado" perderia a situação da matéria. */
const juntarSituacao = (t: string) => t.replace(RE_SITUACAO, (s) => s.replace(/\s/g, ""));

/** Sujeira do papel vira ponto ou vírgula colada em número e código. */
function limparBordas(t: string): string {
  const miolo = t.replace(/^[;:,.!'"|/_~-]+(?=[A-Z0-9])|(?<=[A-Z0-9])[;:,.!'"|/_~]+$/g, "");
  return miolo !== t && (/^\d+(?:,\d)?$/.test(miolo) || /^[A-Z]{1,5}\d[A-Z0-9]{0,3}$/.test(miolo)) ? miolo : t;
}

/**
 * Completa CHS, CHT e CHEXT. Uma hora semanal vale 15 no semestre, então a coluna que se perdeu
 * ou ganhou um algarismo volta quando as outras a determinam. O que não fecha fica como veio.
 */
function repararCargas(v: string[]): string[] {
  const chs = Number(v[0]);
  if (!(chs >= 1 && chs <= 12)) return v;
  const cht = String(chs * 15);
  if (v.length === 2 && v[1] === cht) return [v[0], cht, "0"];
  if (v.length === 2 && v[1] === "0") return [v[0], cht, "0"];
  if (v.length >= 3 && v[1] !== cht && v[2] !== cht && (cht.endsWith(v[1]) || v[1].endsWith(cht))) return [v[0], cht, ...v.slice(2)];
  return v;
}

/**
 * Conserta a linha de uma disciplina, ancorada no ano: CHS CHT CHEXT [Créd.] Média Freq Sem Ano.
 * Média e frequência sempre têm uma casa decimal no Portal, então a vírgula perdida volta sem
 * adivinhação ("85" vira "8,5" e "1000" vira "100,0").
 */
export function repararLinha(texto: string): string {
  const toks = juntarSituacao(texto)
    .split(/\s+/)
    .flatMap((t) =>
      t
        // Borda da célula lida como letra na frente da palavra.
        .replace(/^\|+|\|+$/g, "")
        .replace(/^[l|!]+(?=[A-ZÀ-Ú])/, "")
        // "Identidade" com "l" no começo. Nenhuma palavra começa com "l" e consoante.
        .replace(/^[l1|](?=[b-df-gj-km-np-tv-z][a-zà-ú]{2})/, "I")
        .replace(/^-(?=[A-ZÀ-Ú][a-zà-ú])/, "- ")
        .split(" "),
    )
    .filter(Boolean)
    .map(limparBordas)
    .flatMap((t, i, todos) => {
      // "SO01" é a turma S01 com o zero lido duas vezes.
      if (/^[A-Z]O\d{2}$/.test(t)) return [t[0] + t.slice(2)];
      // Semestre colado no ano. Se o semestre já saiu antes, o algarismo a mais é sujeira.
      if (/^\d20[12]\d$/.test(t)) return /^[12]$/.test(todos[i - 1] ?? "") || !/^[12]/.test(t) ? [t.slice(1)] : [t[0], t.slice(1)];
      return [t];
    });
  let mudou = true;
  while (mudou) {
    mudou = false;
    toks.forEach((t, i) => {
      if (RE_ZERO.test(t) && (RE_NUMERO.test(toks[i - 1] ?? "") || RE_NUMERO.test(toks[i + 1] ?? ""))) {
        toks[i] = "0";
        mudou = true;
      }
    });
  }
  let ano = toks.length - 1;
  while (ano >= 0 && !RE_ANO.test(toks[ano])) ano--;
  if (ano < 3) return toks.join(" ");
  // Entre os números da matéria não existe sinal solto.
  for (let i = ano - 1; i >= Math.max(0, ano - 10); i--) {
    if (/^[-–—/.,;:'"!]+$/.test(toks[i]) && RE_COLUNA.test(toks[i + 1]) && (RE_COLUNA.test(toks[i - 1] ?? "") || /^[RFEDSI]$/.test(toks[i - 1] ?? ""))) {
      toks.splice(i, 1);
      ano--;
    }
  }
  const colada = /^(\d{1,3},\d)([12])$/.exec(toks[ano - 1]);
  if (colada) toks.splice(ano - 1, 1, colada[1], colada[2]);
  let j = colada ? ano + 1 : ano;
  if (/^\d[12]$/.test(toks[j - 1]) && RE_COLUNA.test(toks[j - 2])) toks[j - 1] = toks[j - 1][1];
  if (!/^[12]$/.test(toks[j - 1])) return toks.join(" ");
  // Sem nota, o Portal põe asterisco na média e na frequência. Um depois de número inteiro perdeu
  // o par. Depois de número com casa decimal está certo, é a aprovação por suficiência.
  if (toks[j - 2] === "*") {
    if (/^\d+$/.test(toks[j - 3])) toks.splice(j++ - 2, 0, "*");
    else if (!RE_NUMERO.test(toks[j - 3])) toks[j - 3] = "*";
  } else {
    const freq = toks[j - 2];
    if (/^100[.,]?0$/.test(freq)) toks[j - 2] = "100,0";
    else if (/^\d{3}$/.test(freq)) toks[j - 2] = `${freq.slice(0, 2)},${freq[2]}`;
    else if (freq === "00") toks[j - 2] = "0,0";
    const media = toks[j - 3];
    if (j >= 6 && /^\d{2,3}$/.test(media) && Number(media) <= 100) toks[j - 3] = `${media.slice(0, -1)},${media.slice(-1)}`;
    // Média passa de dez só com um algarismo a mais na frente.
    else if (/^[1-9]\d,\d$/.test(media) && media !== "10,0") toks[j - 3] = media.slice(1);
  }
  // Os inteiros logo depois do tipo de turma são as cargas.
  let de = j - 3;
  while (de > 0 && /^\d{1,3}$/.test(toks[de - 1])) de--;
  if (de > 0 && /^[RFEDSI]$/.test(toks[de - 1])) toks.splice(de, j - 3 - de, ...repararCargas(toks.slice(de, j - 3)));
  return toks.join(" ");
}

/** Pares que o OCR confunde em código de disciplina. */
const CONFUSOES: Record<string, string> = {
  "0": "ODQ", O: "0Q", D: "0", Q: "0O", "1": "IL", I: "1L", L: "1I", "7": "ZT", Z: "72", T: "7",
  "5": "S", S: "5", "8": "B", B: "8", "6": "G", G: "6C", "2": "Z", C: "G", "/": "7", ")": "J", "]": "J", "4": "A", A: "4",
};

/**
 * Troca o código mal lido pelo único código conhecido parecido com ele. Com nenhum ou com mais
 * de um candidato, o texto passa como veio.
 */
export function corretorDeCodigos(conhecidos: Iterable<string>): (token: string) => string {
  const conjunto = new Set(conhecidos);
  const parece = (t: string) => /^[A-Za-z0-9?=/)\]]{5,8}$/.test(t) && /[A-Za-z]{2}/.test(t) && /[\dOIlSZBG?=/]/.test(t.slice(2));
  const trocas = (t: string, restam: number, desde: number, saida: Set<string>) => {
    if (conjunto.has(t)) saida.add(t);
    if (restam === 0) return;
    for (let i = desde; i < t.length; i++) {
      for (const alt of CONFUSOES[t[i]] ?? "") trocas(t.slice(0, i) + alt + t.slice(i + 1), restam - 1, i + 1, saida);
    }
  };
  return (inteiro) => {
    // Na tabela de eletivas o hífen que separa o nome pode vir colado no código.
    const [, token, resto] = /^(.*?)(-?)$/.exec(inteiro)!;
    if (conjunto.has(token) || !parece(token)) return inteiro;
    const t = token.toUpperCase();
    // Palavra comum em maiúsculas e minúsculas ("Banco") não é código.
    if (/^[A-Z]?[a-z]+$/.test(token)) return inteiro;
    const achados = new Set<string>();
    // Código do tamanho e da forma certos não tem letra sobrando. Tirar uma levaria o código de
    // um curso novo ao de outra matéria ("ICSF30" viraria "CSF30").
    const inteiroNaForma = /^[A-Z]{2,5}\d[A-Z0-9]{1,3}$/.test(token) && token.length <= 6;
    const semUma = (n: number) => {
      if (inteiroNaForma) return;
      for (let i = 0; i < t.length; i++) trocas(t.slice(0, i) + t.slice(i + 1), n, 0, achados);
    };
    // Do conserto menor para o maior, e para no primeiro que achar alguma coisa.
    const etapas = [() => trocas(t, 0, 0, achados), () => trocas(t, 1, 0, achados), () => semUma(0), () => trocas(t, 2, 0, achados), () => semUma(1)];
    for (const etapa of etapas) {
      etapa();
      if (achados.size > 0) break;
    }
    return achados.size === 1 ? [...achados][0] + resto : inteiro;
  };
}

const LINHAS_DO_QUADRO = { obrig: "Obrigatórias", optat: "Optativas", eleti: "Eletivas" } as const;
const milhar = (t: string) => Number(t.replace(".", ""));

/**
 * Linha de horas do Quadro Resumo. São cinco números, e o faltante é o total menos o aprovado. Se
 * sobrar número na linha, fica a combinação que fecha essa conta. A soma das horas lidas é
 * conferida contra este quadro, e por isso ele recebe tanto cuidado.
 */
export function repararQuadro(linha: string): string {
  const m = /^\W*C?HT\s+Discip\S*\s+(obrig|optat|eleti)\S*\s+(.*)$/i.exec(linha);
  if (!m) return linha;
  const numeros = m[2]
    .split(/\s+/)
    .map((t) => (RE_ZERO.test(t) ? "0" : t.replace(/^[^\d]+|[^\d]+$/g, "")))
    .filter((t) => /^(?:\d{1,3}|\d{1,2}\.\d{3})$/.test(t));
  if (numeros.length < 5 || numeros.length > 9) return linha;
  let certos: string[] | null = numeros.length === 5 ? numeros : null;
  const escolher = (de: number, ate: string[]) => {
    if (certos) return;
    if (ate.length === 5) {
      if (milhar(ate[0]) - milhar(ate[2]) === milhar(ate[3]) && milhar(ate[1]) >= milhar(ate[2])) certos = ate;
      return;
    }
    for (let i = de; i <= numeros.length - (5 - ate.length); i++) escolher(i + 1, [...ate, numeros[i]]);
  };
  escolher(0, []);
  if (!certos) return linha;
  return `CHT Disciplinas ${LINHAS_DO_QUADRO[m[1].toLowerCase() as keyof typeof LINHAS_DO_QUADRO]} ${(certos as string[]).join(" ")}`;
}

/** Conserto completo de uma linha, com a lista de códigos que existem. */
export function criarReparo(conhecidos: ReadonlySet<string>): (texto: string) => string {
  const corrigir = corretorDeCodigos(conhecidos);
  return (texto) => {
    const quadro = repararQuadro(texto);
    if (quadro !== texto) return quadro;
    const toks = repararLinha(texto).split(" ");
    for (let i = 0; i < toks.length; i++) {
      // Código partido em pedaços, como "ICSF 1 3".
      if (/^[A-Z]{2,5}\d?[A-Z0-9]?$/.test(toks[i]) && !conhecidos.has(toks[i])) {
        for (const n of [3, 2]) {
          const junto = toks.slice(i, i + n).join("");
          if (toks.slice(i + 1, i + n).every((t) => t.length <= 2) && conhecidos.has(junto)) {
            toks.splice(i, n, junto);
            break;
          }
        }
      }
      // Período colado no código, como em "11ICSF13".
      const colado = /^(\d)\d?([A-Z]{2,5}\d[A-Z0-9]{0,3})$/.exec(toks[i]);
      if (colado && conhecidos.has(colado[2])) toks.splice(i, 1, colado[1], colado[2]);
      toks[i] = corrigir(toks[i]);
    }
    return toks.join(" ");
  };
}
