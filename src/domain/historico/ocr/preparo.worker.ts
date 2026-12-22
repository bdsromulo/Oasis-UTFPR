// Preparo da imagem e votação fora da linha principal, para a tela não travar (TASK-107).
import { paraCinza } from "./imagem";
import { conferirPorVoto, lerPagina, type PaginaLida } from "./leitor";
import type { PalavraLida } from "./montagem";
import type { DoWorker, ParaWorker } from "./protocolo";

const contexto = self as unknown as {
  onmessage: ((e: MessageEvent<ParaWorker>) => void) | null;
  postMessage(m: DoWorker, transferir?: Transferable[]): void;
};

const paginas: PaginaLida[] = [];
const esperando = new Map<number, (p: PalavraLida[]) => void>();
let proximo = 0;

const motor = (pgm: Uint8Array) =>
  new Promise<PalavraLida[]>((resolver) => {
    const id = proximo++;
    esperando.set(id, resolver);
    contexto.postMessage({ tipo: "ler", id, pgm }, [pgm.buffer as ArrayBuffer]);
  });

contexto.onmessage = async ({ data }) => {
  try {
    if (data.tipo === "palavras") {
      esperando.get(data.id)?.(data.palavras);
      esperando.delete(data.id);
    } else if (data.tipo === "pagina") {
      const cinza = paraCinza(new Uint8ClampedArray(data.rgba), data.larguraPx, data.alturaPx);
      paginas.push(await lerPagina(cinza, data.pontos, motor));
      contexto.postMessage({ tipo: "pagina-pronta" });
    } else {
      contexto.postMessage({ tipo: "documento", paginas: conferirPorVoto(paginas, new Set(data.conhecidos)) });
    }
  } catch (e) {
    contexto.postMessage({ tipo: "erro", mensagem: e instanceof Error ? e.message : String(e) });
  }
};
