// O PDF que sai do aparelho é montado aqui (TASK-106). O texto por cima está em camada-de-texto.test.ts.
import { describe, expect, it } from "vitest";
import { pdfDeImagens } from "../src/domain/historico/pdfDeImagens";
import * as pdfjs from "./pdfjs-node";

/** JPEG cinza de 1 por 1. */
const JPEG = Uint8Array.from(
  Buffer.from(
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z",
    "base64",
  ),
);

describe("PDF de imagens", () => {
  it("abre com as páginas no tamanho certo e sem texto quando nenhum é passado", async () => {
    const pdf = pdfDeImagens([
      { jpeg: JPEG, pixels: { largura: 1, altura: 1 }, pontos: { largura: 595.5, altura: 842 } },
      { jpeg: JPEG, pixels: { largura: 1, altura: 1 }, pontos: { largura: 842, altura: 595 } },
    ]);
    const doc = await pdfjs.getDocument({ data: pdf.slice() }).promise;
    expect(doc.numPages).toBe(2);
    const primeira = await doc.getPage(1);
    expect(primeira.getViewport({ scale: 1 })).toMatchObject({ width: 595.5, height: 842 });
    expect((await primeira.getTextContent()).items).toEqual([]);
    const { fnArray } = await primeira.getOperatorList();
    expect(fnArray).toContain(pdfjs.OPS.paintImageXObject);
    await doc.destroy();
  });

  it("não leva autor, título nem data", () => {
    const texto = Buffer.from(pdfDeImagens([{ jpeg: JPEG, pixels: { largura: 1, altura: 1 }, pontos: { largura: 10, altura: 10 } }])).toString("latin1");
    expect(texto).not.toMatch(/\/Info|\/Author|\/Title|\/CreationDate/);
  });
});
