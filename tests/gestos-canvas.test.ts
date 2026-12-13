import { describe, expect, it } from "vitest";
import {
  limitarZoom,
  passouDoLimiar,
  vistaDaPinca,
  zoomAncorado,
} from "../src/ui/gestos-canvas";

describe("gestos do canvas do fluxograma", () => {
  it("limita o zoom ao intervalo permitido", () => {
    expect(limitarZoom(0.1)).toBe(0.35);
    expect(limitarZoom(5)).toBe(1.8);
    expect(limitarZoom(1)).toBe(1);
  });

  it("zoom ancorado mantém parado o ponto do board que está sob a âncora", () => {
    const pan = { x: 40, y: -20 };
    const ancora = { x: 200, y: 150 };
    const zoom = 0.72;
    const novo = 1.2;
    const resultado = zoomAncorado(pan, zoom, novo, ancora);
    // ponto do board sob a âncora antes e depois
    const antes = { x: (ancora.x - pan.x) / zoom, y: (ancora.y - pan.y) / zoom };
    const depois = {
      x: (ancora.x - resultado.x) / novo,
      y: (ancora.y - resultado.y) / novo,
    };
    expect(depois.x).toBeCloseTo(antes.x);
    expect(depois.y).toBeCloseTo(antes.y);
  });

  it("pinça afastando os dedos aproxima na proporção da distância", () => {
    const inicio = {
      a: { x: 100, y: 100 },
      b: { x: 200, y: 100 },
      pan: { x: 0, y: 0 },
      zoom: 0.5,
    };
    const vista = vistaDaPinca(inicio, { x: 50, y: 100 }, { x: 250, y: 100 });
    expect(vista.zoom).toBeCloseTo(1);
    // o ponto médio não se moveu, então o ponto do board sob ele fica parado
    expect((150 - vista.pan.x) / vista.zoom).toBeCloseTo((150 - 0) / 0.5);
  });

  it("pinça arrastando os dois dedos juntos move o board sem mudar o zoom", () => {
    const inicio = {
      a: { x: 100, y: 100 },
      b: { x: 200, y: 100 },
      pan: { x: 10, y: 20 },
      zoom: 0.72,
    };
    const vista = vistaDaPinca(inicio, { x: 130, y: 60 }, { x: 230, y: 60 });
    expect(vista.zoom).toBeCloseTo(0.72);
    expect(vista.pan.x).toBeCloseTo(40);
    expect(vista.pan.y).toBeCloseTo(-20);
  });

  it("pinça respeita os limites de zoom", () => {
    const inicio = {
      a: { x: 100, y: 100 },
      b: { x: 110, y: 100 },
      pan: { x: 0, y: 0 },
      zoom: 1,
    };
    expect(vistaDaPinca(inicio, { x: 0, y: 100 }, { x: 400, y: 100 }).zoom).toBe(1.8);
  });

  it("toque parado não conta como arrasto, para o bloco continuar clicável", () => {
    expect(passouDoLimiar({ x: 3, y: -4 })).toBe(false);
    expect(passouDoLimiar({ x: 8, y: 0 })).toBe(true);
  });
});
