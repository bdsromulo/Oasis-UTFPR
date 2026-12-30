// PDF mínimo, com uma imagem JPEG por página e, por cima, o texto que ficou à mostra (TASK-106,
// BUG-34). Escrito à mão para não trazer biblioteca. O texto coberto e os metadados do original
// não entram, então não há o que recuperar sob a tarja.
import { operacoesDeTexto, type TrechoDeTexto } from "./camadaDeTexto";

export interface PaginaDeImagem {
  jpeg: Uint8Array;
  pixels: { largura: number; altura: number };
  /** Tamanho da página, em pontos do PDF. */
  pontos: { largura: number; altura: number };
  /** Texto à mostra, em pontos, com a origem no canto de baixo. Fica selecionável e invisível. */
  textos?: TrechoDeTexto[];
}

export function pdfDeImagens(paginas: PaginaDeImagem[]): Uint8Array {
  const codificador = new TextEncoder();
  const partes: Uint8Array[] = [];
  const posicoes: number[] = [];
  let tamanho = 0;
  const escrever = (parte: string | Uint8Array) => {
    const bytes = typeof parte === "string" ? codificador.encode(parte) : parte;
    partes.push(bytes);
    tamanho += bytes.length;
  };
  const objeto = (...corpo: (string | Uint8Array)[]) => {
    posicoes.push(tamanho);
    escrever(`${posicoes.length} 0 obj\n`);
    corpo.forEach(escrever);
    escrever("\nendobj\n");
  };

  escrever("%PDF-1.4\n");
  objeto("<< /Type /Catalog /Pages 2 0 R >>");
  const filhos = paginas.map((_, i) => `${4 + i * 3} 0 R`).join(" ");
  objeto(`<< /Type /Pages /Count ${paginas.length} /Kids [${filhos}] >>`);
  objeto("<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>");
  paginas.forEach(({ jpeg, pixels, pontos, textos = [] }, i) => {
    const n = 4 + i * 3;
    const desenho = `q ${pontos.largura} 0 0 ${pontos.altura} 0 0 cm /I Do Q\n${operacoesDeTexto(textos)}`;
    objeto(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pontos.largura} ${pontos.altura}] /Contents ${n + 1} 0 R ` +
        `/Resources << /XObject << /I ${n + 2} 0 R >> /Font << /T 3 0 R >> >> >>`,
    );
    objeto(`<< /Length ${desenho.length} >>\nstream\n${desenho}\nendstream`);
    objeto(
      `<< /Type /XObject /Subtype /Image /Width ${pixels.largura} /Height ${pixels.altura} /ColorSpace /DeviceRGB ` +
        `/BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      jpeg,
      "\nendstream",
    );
  });

  const indice = tamanho;
  const linhas = posicoes.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
  escrever(`xref\n0 ${posicoes.length + 1}\n0000000000 65535 f \n${linhas}`);
  escrever(`trailer\n<< /Size ${posicoes.length + 1} /Root 1 0 R >>\nstartxref\n${indice}\n%%EOF`);

  const pdf = new Uint8Array(tamanho);
  let posicao = 0;
  for (const parte of partes) {
    pdf.set(parte, posicao);
    posicao += parte.length;
  }
  return pdf;
}
