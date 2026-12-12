/**
 * Dados de decisión: la moneda, el sí/no y un dado con las caras que escribe el usuario. Son funciones
 * puras (sin interfaz) para poder probarlas con un script.
 *
 * El dado es un sólido 3D que depende de cuántas opciones haya (moneda, cubo, octaedro…) y casi nunca
 * tiene tantas caras como opciones, así que las opciones se reparten por las caras en círculo: la cara
 * `v` lleva la opción `v % n`. Para que el sorteo sea exacto no se tira "una cara": se elige primero la
 * opción (todas con la misma probabilidad) y después una de las caras que la llevan.
 */

import { D12_TILT, DieKind } from './dice-kinds';
import type { ShapeName } from './polyhedra';

export type DecideMode = 'coin' | 'yesno' | 'custom';
export const DECIDE_MODES: readonly DecideMode[] = ['coin', 'yesno', 'custom'];

export const MIN_FACES = 2;
export const MAX_FACES = 20;
/** Más largo no cabe en la cara del dado con una letra legible. */
export const MAX_FACE_LENGTH = 10;

/** Caras con las que arranca el dado personalizado la primera vez. */
export const DEFAULT_FACES = ['Pizza', 'Tacos', 'Sushi'];

export const isDecideMode = (m: unknown): m is DecideMode => m === 'coin' || m === 'yesno' || m === 'custom';

/** Quita espacios sobrantes, descarta las caras vacías y las recorta a lo que cabe en el dado. */
export function cleanFaces(raw: readonly string[]): string[] {
  return raw
    .map((face) => Array.from(face.trim()).slice(0, MAX_FACE_LENGTH).join(''))
    .filter((face) => face.length > 0)
    .slice(0, MAX_FACES);
}

/** ¿Hay caras suficientes para tirar? (las vacías no cuentan). */
export const canRollFaces = (raw: readonly string[]) => cleanFaces(raw).length >= MIN_FACES;

// ─── Qué sólido toca ────────────────────────────────────────────────────────────────────────────

/** Sólido 3D del dado y cuántas caras físicas tiene. */
export type Solid = { shape: ShapeName; faces: number };

/** Cada sólido sirve hasta `upTo` opciones: según se añaden caras, el dado cambia de forma. */
const SOLIDS: (Solid & { upTo: number })[] = [
  { upTo: 2, shape: 'coin', faces: 2 },
  { upTo: 6, shape: 'hexa', faces: 6 },
  { upTo: 8, shape: 'octa', faces: 8 },
  { upTo: 10, shape: 'trapezo', faces: 10 },
  { upTo: 12, shape: 'dodeca', faces: 12 },
  { upTo: MAX_FACES, shape: 'icosa', faces: 20 },
];

/** Sólido para `count` opciones (el más pequeño donde caben). */
export function solidFor(count: number): Solid {
  const solid = SOLIDS.find((s) => count <= s.upTo) ?? SOLIDS[SOLIDS.length - 1];
  return { shape: solid.shape, faces: solid.faces };
}

/** El sí/no es siempre un d20 "oráculo" (diez caras de cada); la moneda y el personalizado siguen a `solidFor`. */
export function solidForMode(mode: DecideMode, count: number): Solid {
  if (mode === 'yesno') return { shape: 'icosa', faces: 20 };
  if (mode === 'coin') return { shape: 'coin', faces: 2 };
  return solidFor(count);
}

// ─── Sorteo ─────────────────────────────────────────────────────────────────────────────────────

/** Opción que lleva la cara física `face` cuando hay `count` opciones. */
export const optionOf = (face: number, count: number) => face % count;

/**
 * Cara física hacia la que se lanza el dado: primero una opción al azar (todas igual de probables) y
 * luego una de las caras que la llevan (`option`, `option + count`, `option + 2·count`…).
 */
export function rollTarget(count: number, faces: number): number {
  const option = Math.floor(Math.random() * count);
  const copies = Math.ceil((faces - option) / count);
  return option + count * Math.floor(Math.random() * copies);
}

// ─── Aspecto ────────────────────────────────────────────────────────────────────────────────────

/** Colores [claro, oscuro] por opción. Las dos primeras son verde y rojo: el sí y el no. */
const PALETTE: [string, string][] = [
  ['#46c28f', '#1d7a57'],
  ['#e0584d', '#a31a14'],
  ['#5b8ff0', '#2a52b5'],
  ['#f09a4c', '#b5560f'],
  ['#a768e0', '#6a2fa6'],
  ['#e07ab8', '#9a2f78'],
  ['#3fb6c9', '#1b6f80'],
  ['#c9b13f', '#7d6c12'],
];

const COIN_FACE: [string, string] = ['#e2b04a', '#a06c12'];
const COIN_RIM: [string, string] = ['#b78322', '#6f4a0a'];

/** Radio de cada sólido en múltiplos del tamaño del dado (los de siempre, ver `KINDS`). */
const RADIUS: Record<string, number> = { coin: 0.6, hexa: 0.87, octa: 0.74, trapezo: 0.72, dodeca: 0.7, icosa: 0.7 };

/**
 * Dado 3D con el texto de cada opción. Cada texto distinto tiene su color (el mismo texto repetido
 * comparte color, así se ve el peso de una opción); la moneda es siempre dorada.
 */
export function textKind(solid: Solid, labels: readonly string[]): DieKind {
  const count = labels.length;
  const values = Array.from({ length: solid.faces }, (_, i) => i);
  const coin = solid.shape === 'coin';

  const colorOf = new Map<string, [string, string]>();
  for (const label of labels) {
    if (!colorOf.has(label)) colorOf.set(label, PALETTE[colorOf.size % PALETTE.length]);
  }
  const faceColors: Record<number, [string, string]> = {};
  for (const v of values) faceColors[v] = coin ? COIN_FACE : colorOf.get(labels[optionOf(v, count)])!;

  return {
    id: `text-${solid.shape}`,
    sides: solid.faces,
    shape: solid.shape,
    values,
    colors: coin ? COIN_RIM : PALETTE[0],
    faceColors,
    ring: coin,
    radius: RADIUS[solid.shape],
    tilt: solid.shape === 'dodeca' ? D12_TILT : undefined,
    // El canto de la moneda no tiene valor (NaN) y no lleva texto.
    label: (v) => (Number.isInteger(v) ? (labels[optionOf(v, count)] ?? '') : ''),
  };
}
