/**
 * Cálculo dos gestos do canvas navegável (fluxograma): arrastar, roda do mouse e
 * pinça de dois dedos. Funções puras, em coordenadas do viewport, para a tela só
 * repassar os ponteiros e o teste conferir a geometria sem navegador.
 */

export interface Ponto {
  x: number;
  y: number;
}

export const ZOOM_MIN = 0.35;
export const ZOOM_MAX = 1.8;

/** Movimento abaixo disso é um toque parado, e o bloco tocado recebe o clique. */
export const LIMIAR_ARRASTO_PX = 6;

export function limitarZoom(zoom: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
}

/** Novo pan para que o ponto do board sob `ancora` continue sob ela após o zoom. */
export function zoomAncorado(pan: Ponto, zoom: number, novoZoom: number, ancora: Ponto): Ponto {
  return {
    x: ancora.x - ((ancora.x - pan.x) / zoom) * novoZoom,
    y: ancora.y - ((ancora.y - pan.y) / zoom) * novoZoom,
  };
}

export function passouDoLimiar(deslocamento: Ponto): boolean {
  return Math.hypot(deslocamento.x, deslocamento.y) > LIMIAR_ARRASTO_PX;
}

export interface InicioPinca {
  a: Ponto;
  b: Ponto;
  pan: Ponto;
  zoom: number;
}

/**
 * Vista durante a pinça. O zoom acompanha a razão entre as distâncias dos dedos e
 * o ponto do board que estava sob o ponto médio inicial segue o ponto médio atual,
 * então afastar os dedos aproxima e arrastá-los juntos move o board.
 */
export function vistaDaPinca(inicio: InicioPinca, a: Ponto, b: Ponto): { pan: Ponto; zoom: number } {
  const distanciaInicial = Math.max(1, Math.hypot(inicio.b.x - inicio.a.x, inicio.b.y - inicio.a.y));
  const distancia = Math.hypot(b.x - a.x, b.y - a.y);
  const zoom = limitarZoom(inicio.zoom * (distancia / distanciaInicial));
  const medioInicial = { x: (inicio.a.x + inicio.b.x) / 2, y: (inicio.a.y + inicio.b.y) / 2 };
  const medio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const noBoard = {
    x: (medioInicial.x - inicio.pan.x) / inicio.zoom,
    y: (medioInicial.y - inicio.pan.y) / inicio.zoom,
  };
  return { zoom, pan: { x: medio.x - noBoard.x * zoom, y: medio.y - noBoard.y * zoom } };
}
