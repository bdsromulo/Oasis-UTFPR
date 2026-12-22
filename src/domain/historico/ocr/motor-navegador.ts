/**
 * Liga o `tesseract.js` ao preparo da imagem no navegador (TASK-107).
 *
 * Motor e modelo são servidos pelo próprio site, em `ocr/` (ver `motorOcr()` no `vite.config.ts`).
 * O padrão da biblioteca é baixar tudo de uma CDN, e por isso os três caminhos são explícitos.
 */
import { createWorker, PSM } from "tesseract.js";
import type { DocumentoLido } from "./leitor";
import type { PalavraLida } from "./montagem";
import type { DoWorker, ParaWorker } from "./protocolo";

const BASE = () => new URL(`${import.meta.env.BASE_URL}ocr`, location.href).href;

/** O modelo e o motor não chegaram. Quase sempre é conexão. */
const FALHA_DO_MOTOR = "Não consegui baixar o leitor de imagens. Confira sua conexão e tente de novo.";

async function abrirMotor() {
  const base = BASE();
  let falhar: (e: Error) => void = () => {};
  const falha = new Promise<never>((_, rejeitar) => (falhar = rejeitar));
  // A biblioteca engole a falha de download do modelo e a promessa dela nunca termina. O aviso
  // só chega por `errorHandler`.
  const motor = await Promise.race([
    createWorker("por", 1, {
      workerPath: `${base}/worker.min.js`,
      corePath: base,
      langPath: base,
      workerBlobURL: false,
      cacheMethod: "none",
      errorHandler: (e: unknown) => falhar(new Error(String(e))),
    }),
    falha,
  ]);
  falha.catch(() => {});
  await motor.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, user_defined_dpi: "300" });
  return motor;
}

type Motor = Awaited<ReturnType<typeof abrirMotor>>;

export interface LeitorDeImagens {
  lerPagina(rgba: ImageData, pontos: { largura: number; altura: number }): Promise<void>;
  /** Fecha a votação e devolve os trechos de cada página, na ordem em que entraram. */
  terminar(conhecidos: string[]): Promise<DocumentoLido>;
  encerrar(): void;
}

export async function abrirLeitorDeImagens(): Promise<LeitorDeImagens> {
  // Dois motores dividem as montagens de uma página. No celular a memória não comporta.
  const cabem = (navigator.hardwareConcurrency ?? 2) >= 6 && !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 2 : 1;
  const abertos = await Promise.allSettled(Array.from({ length: cabem }, abrirMotor));
  const motores = abertos.flatMap((a) => (a.status === "fulfilled" ? [a.value] : []));
  if (motores.length === 0) throw new Error(FALHA_DO_MOTOR);

  const preparo = new Worker(new URL("./preparo.worker.ts", import.meta.url), { type: "module" });
  const enviar = (m: ParaWorker, transferir: Transferable[] = []) => preparo.postMessage(m, transferir);
  let concluir: { resolver: (v: DoWorker) => void; rejeitar: (e: Error) => void } | null = null;
  const esperar = () => new Promise<DoWorker>((resolver, rejeitar) => (concluir = { resolver, rejeitar }));

  const livres = [...motores];
  const fila: { id: number; pgm: Uint8Array }[] = [];
  const ler = async (motor: Motor, { id, pgm }: { id: number; pgm: Uint8Array }) => {
    try {
      const { data } = await motor.recognize(new Blob([pgm as Uint8Array<ArrayBuffer>]), {}, { blocks: true, text: false });
      const palavras: PalavraLida[] = (data.blocks ?? []).flatMap((b) =>
        b.paragraphs.flatMap((p) =>
          p.lines.flatMap((l) => l.words.map((w) => ({ texto: w.text, confianca: w.confidence, ...w.bbox }))),
        ),
      );
      enviar({ tipo: "palavras", id, palavras });
    } catch (e) {
      concluir?.rejeitar(e instanceof Error ? e : new Error(String(e)));
    }
    livres.push(motor);
    seguir();
  };
  const seguir = () => {
    while (livres.length > 0 && fila.length > 0) void ler(livres.pop()!, fila.shift()!);
  };

  preparo.onmessage = ({ data }: MessageEvent<DoWorker>) => {
    if (data.tipo === "ler") {
      fila.push(data);
      seguir();
    } else if (data.tipo === "erro") concluir?.rejeitar(new Error(data.mensagem));
    else concluir?.resolver(data);
  };
  preparo.onerror = (e) => concluir?.rejeitar(new Error(e.message || "O leitor de imagens parou."));

  return {
    async lerPagina({ data, width, height }, pontos) {
      const fim = esperar();
      enviar({ tipo: "pagina", rgba: data.buffer as ArrayBuffer, larguraPx: width, alturaPx: height, pontos }, [data.buffer as ArrayBuffer]);
      await fim;
    },
    async terminar(conhecidos) {
      const fim = esperar();
      enviar({ tipo: "terminar", conhecidos });
      const r = await fim;
      return r.tipo === "documento" ? r.lido : { paginas: [], confirmados: [] };
    },
    encerrar() {
      preparo.terminate();
      concluir?.rejeitar(new Error("encerrado"));
      for (const m of motores) void m.terminate();
    },
  };
}
