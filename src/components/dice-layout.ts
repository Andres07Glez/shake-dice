import { DIE_2D_BOX } from '@/components/die-2d';
import { FLAT_FROM_COUNT } from '@/lib/dice3d';

/**
 * Tamaño del dado y dados por fila: 1 y 2 en una fila (cubos 3D), 3 en triángulo (2 arriba y 1 abajo,
 * centrado), 4 en 2×2 y 5 y 6 en 3+2 y 3+3 (dados planos, ver `FLAT_FROM_COUNT`).
 * `slot` es lo que ocupa cada dado en horizontal, en múltiplos de su tamaño: la caja de `Die3D` mide
 * 1.5 y la de `Die2D` 1.2. `overlap` es cuánto se meten las filas siguientes dentro de la anterior (en
 * múltiplos del tamaño): la caja de un cubo es más alta que el cubo, así que se pueden acercar.
 */
export function layoutFor(count: number, width: number) {
  if (count === 1) return { dieSize: Math.min(170, width * 0.42), perRow: 1, slot: 1.5, overlap: 0 };
  if (count === 2) return { dieSize: Math.min(124, width * 0.29), perRow: 2, slot: 1.5, overlap: 0 };
  if (count < FLAT_FROM_COUNT) {
    // Triángulo: con tres dados en fila se tocaban y parecía que se atravesaban.
    return { dieSize: Math.min(92, (width - 40) / (2 * 1.5)), perRow: 2, slot: 1.5, overlap: 0.4 };
  }
  const perRow = count === 4 ? 2 : 3;
  const slot = DIE_2D_BOX.w;
  return { dieSize: Math.min(count === 4 ? 130 : 108, (width - 40) / (perRow * slot)), perRow, slot, overlap: 0 };
}

/** Posición (en `values` de cada dado) con la que se muestran los dados antes de la primera tirada. */
export const INITIAL_INDEX = [4, 2, 0, 3, 1, 5];
