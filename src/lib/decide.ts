/**
 * Dados de decisión: la moneda, el sí/no y una ruleta con las opciones que escribe el usuario. Son
 * funciones puras (sin interfaz) para poder probarlas con un script.
 *
 * La moneda (2 tapas) y el sí/no (un d20 con diez caras de cada) son sólidos 3D con menos caras que
 * opciones repetidas, así que las opciones se reparten por las caras en círculo: la cara `v` lleva la
 * opción `v % n`. La ruleta tiene un sector por opción. En todos los casos el sorteo es exacto: se elige
 * primero la opción (todas con la misma probabilidad) y después una de las caras que la llevan.
 */

import type { DieKind } from './dice-kinds';
import type { ShapeName } from './polyhedra';

export type DecideMode = 'coin' | 'yesno' | 'custom';
export const DECIDE_MODES: readonly DecideMode[] = ['coin', 'yesno', 'custom'];

export const MIN_FACES = 2;
export const MAX_FACES = 20;
/** Más largo no cabe en un sector de la ruleta con una letra legible. */
export const MAX_FACE_LENGTH = 10;

/** Opciones con las que arranca la ruleta la primera vez. */
export const DEFAULT_FACES = ['Pizza', 'Tacos', 'Sushi'];

export const isDecideMode = (m: unknown): m is DecideMode => m === 'coin' || m === 'yesno' || m === 'custom';

/** Quita espacios sobrantes, descarta las opciones vacías y las recorta a lo que cabe en la ruleta. */
export function cleanFaces(raw: readonly string[]): string[] {
  return raw
    .map((face) => Array.from(face.trim()).slice(0, MAX_FACE_LENGTH).join(''))
    .filter((face) => face.length > 0)
    .slice(0, MAX_FACES);
}

/** ¿Hay opciones suficientes para tirar? (las vacías no cuentan). */
export const canRollFaces = (raw: readonly string[]) => cleanFaces(raw).length >= MIN_FACES;

// ─── Qué se dibuja ──────────────────────────────────────────────────────────────────────────────

/** Qué se tira: un sólido 3D con `faces` caras físicas, o la ruleta con un sector por opción. */
export type Solid = { shape: ShapeName; faces: number } | { shape: 'wheel'; faces: number };

export function solidForMode(mode: DecideMode, count: number): Solid {
  if (mode === 'coin') return { shape: 'coin', faces: 2 };
  if (mode === 'yesno') return { shape: 'icosa', faces: 20 };
  return { shape: 'wheel', faces: count };
}

// ─── Sorteo ─────────────────────────────────────────────────────────────────────────────────────

/** Opción que lleva la cara física `face` cuando hay `count` opciones. */
export const optionOf = (face: number, count: number) => face % count;

/**
 * Cara física (o sector) hacia la que se lanza: primero una opción al azar (todas igual de probables)
 * y luego una de las caras que la llevan (`option`, `option + count`, `option + 2·count`…). En la ruleta
 * `faces === count`, así que el resultado es la propia opción.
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

/**
 * Color de cada opción. Cada texto distinto tiene el suyo y un texto repetido comparte color, así
 * se ve el peso de una opción. Cuando dos sectores vecinos tendrían el mismo color (por repetirse el
 * texto o por dar la vuelta la paleta) la ruleta los separa con su divisor.
 */
export function optionColors(labels: readonly string[]): [string, string][] {
  const colorOf = new Map<string, [string, string]>();
  for (const label of labels) {
    if (!colorOf.has(label)) colorOf.set(label, PALETTE[colorOf.size % PALETTE.length]);
  }
  return labels.map((label) => colorOf.get(label)!);
}

const COIN_FACE: [string, string] = ['#e2b04a', '#a06c12'];
const COIN_RIM: [string, string] = ['#b78322', '#6f4a0a'];

/** Radio de cada sólido en múltiplos del tamaño del dado (los de siempre, ver `KINDS`). */
const RADIUS: Partial<Record<ShapeName, number>> = { coin: 0.6, icosa: 0.7 };

/** Dado 3D con el texto de cada opción: la moneda (dorada, con anillo grabado) o el d20 del sí/no. */
export function textKind(solid: { shape: ShapeName; faces: number }, labels: readonly string[]): DieKind {
  const count = labels.length;
  const values = Array.from({ length: solid.faces }, (_, i) => i);
  const coin = solid.shape === 'coin';
  const colors = optionColors(labels);

  const faceColors: Record<number, [string, string]> = {};
  for (const v of values) faceColors[v] = coin ? COIN_FACE : colors[optionOf(v, count)];

  return {
    id: `text-${solid.shape}`,
    sides: solid.faces,
    shape: solid.shape,
    values,
    colors: coin ? COIN_RIM : PALETTE[0],
    faceColors,
    ring: coin,
    radius: RADIUS[solid.shape] ?? 0.7,
    // El canto de la moneda no tiene valor (NaN) y no lleva texto.
    label: (v) => (Number.isInteger(v) ? (labels[optionOf(v, count)] ?? '') : ''),
  };
}
