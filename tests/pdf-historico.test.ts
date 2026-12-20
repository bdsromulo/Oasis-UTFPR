// Leitura do PDF do histórico: espaços falsos (BUG-02) e PDF sem texto (BUG-01).
// Os PDFs são montados aqui, sem dado de aluno, e rodam em qualquer máquina.
import { describe, expect, it } from "vitest";
import { extrairLinhas } from "../src/domain/historico/extrair-linhas";
import { parseHistorico } from "../src/domain/historico/parser";
import { motivoDaRecusa } from "../src/domain/historico/recusa";
import { ajustarToleranciaDeEspaco } from "../scripts/worker-pdf";

const CORPO = 10;
const LARGURA = 0.6;

/** PDF de uma página com o conteúdo dado e uma fonte em que toda letra mede 0,6. */
function montarPdf(conteudo: string): ArrayBuffer {
  const larguras = Array(95).fill(LARGURA * 1000).join(" ");
  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 126 /Widths [${larguras}] >>`,
  ];
  let pdf = "%PDF-1.4\n";
  const posicoes = objetos.map((corpo, i) => {
    const inicio = pdf.length;
    pdf += `${i + 1} 0 obj\n${corpo}\nendobj\n`;
    return inicio;
  });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${posicoes
    .map((p) => `${String(p).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf).buffer as ArrayBuffer;
}

/** Uma letra por operação, cada uma afastada da anterior por `folga` (fração do corpo). */
function letraPorLetra(texto: string, folga: number): string {
  const avanco = (LARGURA + folga) * CORPO;
  const letras = [...texto].map((c, i) => `${i ? avanco.toFixed(3) : 0} 0 Td (${c}) Tj`);
  return `BT /F1 ${CORPO} Tf 1 0 0 1 40 500 Tm\n${letras.join("\n")}\nET`;
}

const lerTexto = async (conteudo: string) =>
  (await extrairLinhas(montarPdf(conteudo))).map((l) => l.texto);

describe("espaços na leitura do PDF", () => {
  it("não separa as letras quando a impressão arredonda o avanço para pixel inteiro", async () => {
    expect(await lerTexto(letraPorLetra("ICSD20 Fundamentos 3.255", 0.16))).toEqual([
      "ICSD20 Fundamentos 3.255",
    ]);
  });

  it("mantém separadas as palavras afastadas sem o caractere de espaço", async () => {
    const conteudo = `BT /F1 ${CORPO} Tf 1 0 0 1 40 500 Tm (Aluno) Tj ${5 * LARGURA * CORPO + 0.3 * CORPO} 0 Td (Regular) Tj ET`;
    expect(await lerTexto(conteudo)).toEqual(["Aluno Regular"]);
  });

  it("acusa quando o pdf.js muda e o ajuste deixa de valer", () => {
    expect(() => ajustarToleranciaDeEspaco("nada a trocar aqui")).toThrow(/pdf\.js/);
  });
});

describe("motivo da recusa do arquivo", () => {
  it("explica o PDF sem texto e diz como gerar outro", async () => {
    const linhas = await lerTexto("10 10 100 100 re f");
    expect(linhas).toEqual([]);
    expect(motivoDaRecusa(linhas, parseHistorico(linhas))).toMatch(/não tem texto.*Salvar como PDF/);
  });

  it("recusa com a mensagem geral o PDF com texto que não é histórico", () => {
    const linhas = ["Um documento qualquer"];
    expect(motivoDaRecusa(linhas, parseHistorico(linhas))).toMatch(/^Não reconheci este PDF/);
  });
});
