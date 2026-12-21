// PDF mínimo, com uma imagem JPEG por página e mais nada (TASK-106). Escrito à mão para não
// trazer biblioteca. Sem camada de texto e sem metadados, não há o que recuperar sob a tarja.

export interface PaginaDeImagem {
  jpeg: Uint8Array;
  pixels: { largura: number; altura: number };
  /** Tamanho da página, em pontos do PDF. */
  pontos: { largura: number; altura: number };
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
  const filhos = paginas.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  objeto(`<< /Type /Pages /Count ${paginas.length} /Kids [${filhos}] >>`);
  paginas.forEach(({ jpeg, pixels, pontos }, i) => {
    const n = 3 + i * 3;
    const desenho = `q ${pontos.largura} 0 0 ${pontos.altura} 0 0 cm /I Do Q`;
    objeto(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pontos.largura} ${pontos.altura}] /Contents ${n + 1} 0 R ` +
        `/Resources << /XObject << /I ${n + 2} 0 R >> >> >>`,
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
