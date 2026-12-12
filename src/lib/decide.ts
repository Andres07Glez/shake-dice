/**
 * Dados de decisión: la moneda, el sí/no y un dado con las caras que escribe el usuario.
 * Son funciones puras (sin interfaz) para poder probarlas con un script. El dado siempre se tira
 * sobre los índices de sus caras (0..n-1): el texto de cada cara es solo lo que se enseña, así que
 * dos caras con el mismo texto cuentan como dos (da más peso a una opción).
 */

import type { TileKind } from './dice-kinds';

export type DecideMode = 'coin' | 'yesno' | 'custom';
export const DECIDE_MODES: readonly DecideMode[] = ['coin', 'yesno', 'custom'];

export const MIN_FACES = 2;
export const MAX_FACES = 12;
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

/** Índice de la cara que sale, con la misma probabilidad para todas. */
export const rollFace = (count: number) => Math.floor(Math.random() * count);

const COLORS: Record<DecideMode, [string, string]> = {
  coin: ['#e8b54a', '#9a6a12'],
  yesno: ['#46c28f', '#1d7a57'],
  custom: ['#a768e0', '#6a2fa6'],
};

/** Dado plano con los textos dados: el valor de cada cara es su posición y `-1` enseña un "?". */
export function tileKind(mode: DecideMode, labels: readonly string[]): TileKind {
  return {
    id: 'tile',
    shape: 'tile',
    sides: labels.length,
    values: labels.map((_, i) => i),
    colors: COLORS[mode],
    label: (v) => (v < 0 ? '?' : (labels[v] ?? '')),
    tag: null,
    round: mode === 'coin',
  };
}
