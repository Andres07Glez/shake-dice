/**
 * Tipos de dado de la app: el cubo clásico (d6) y los dados de rol (d4, d8, d10, d12, d20 y la pareja
 * de d10 que forma el d100), con sus valores, colores y la orientación con la que cae cada resultado.
 */

import type { Mat } from './dice3d';
import { getPolyhedron, readableYaw, ShapeName, upAngles } from './polyhedra';
import type { Polyhedron } from './polyhedra';

export type DieKindId = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100t' | 'd100u';

/** Los dados con texto (ver `decide.ts`) tienen un id por sólido: `text-hexa`, `text-coin`… */
export type TextKindId = `text-${ShapeName}`;

export type DieKind = {
  id: DieKindId | TextKindId;
  /** Caras del dado de juego al que pertenece (el d100 son dos d10: decenas y unidades). */
  sides: number;
  shape: ShapeName | 'cube';
  /** Valores posibles, de menor a mayor (uno por cara). */
  values: number[];
  /** Colores [claro, oscuro] del cuerpo del dado. */
  colors: [string, string];
  /** Color propio de cada cara según su valor (si falta, la cara usa `colors`). Solo en 3D. */
  faceColors?: Record<number, [string, string]>;
  /** Anillo grabado cerca del borde de las caras con valor (el de las monedas). Solo en 3D. */
  ring?: boolean;
  /** Radio del dado (de su centro al vértice más lejano) en múltiplos de su tamaño. */
  radius: number;
  /** Elevación de la cámara en grados (por defecto la de `DEFAULT_TILT`). */
  tilt?: number;
  /** Texto que lleva la cara de ese valor. */
  label: (value: number) => string;
};

const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

const plain = (value: number) => String(value);

/**
 * A 55° de elevación las dos caras traseras del d12 quedan casi de canto (el punto crítico del
 * dodecaedro son ~58°), y según la guiñada con la que cae asoman como una raya o una cara aplastada.
 * Desde ≥72° se ven siempre la cara de arriba y las cinco laterales, sin ninguna casi de canto.
 */
export const D12_TILT = 75;

export const KINDS: Record<DieKindId, DieKind> = {
  d4: { id: 'd4', sides: 4, shape: 'tetra', values: range(1, 4), colors: ['#46c28f', '#1d7a57'], radius: 0.8, label: plain },
  d6: { id: 'd6', sides: 6, shape: 'cube', values: range(1, 6), colors: ['#fffdf6', '#e8dfc9'], radius: 0.87, label: plain },
  d8: { id: 'd8', sides: 8, shape: 'octa', values: range(1, 8), colors: ['#5b8ff0', '#2a52b5'], radius: 0.74, label: plain },
  d10: { id: 'd10', sides: 10, shape: 'trapezo', values: range(1, 10), colors: ['#a768e0', '#6a2fa6'], radius: 0.72, label: plain },
  d12: { id: 'd12', sides: 12, shape: 'dodeca', values: range(1, 12), colors: ['#f09a4c', '#b5560f'], radius: 0.7, tilt: D12_TILT, label: plain },
  d20: { id: 'd20', sides: 20, shape: 'icosa', values: range(1, 20), colors: ['#e0584d', '#a31a14'], radius: 0.7, label: plain },
  // El d100 se tira con dos d10: uno con las decenas (00–90) y otro con las unidades (0–9).
  d100t: {
    id: 'd100t',
    sides: 100,
    shape: 'trapezo',
    values: range(0, 90, 10),
    colors: ['#e07ab8', '#9a2f78'],
    radius: 0.72,
    label: (v) => (v === 0 ? '00' : String(v)),
  },
  d100u: { id: 'd100u', sides: 100, shape: 'trapezo', values: range(0, 9), colors: ['#a768e0', '#6a2fa6'], radius: 0.72, label: plain },
};

/** Dados físicos que hacen falta para un dado de juego de `sides` caras (el d100 son dos). */
export function kindsForSides(sides: number): DieKind[] {
  if (sides === 100) return [KINDS.d100t, KINDS.d100u];
  return [KINDS[`d${sides}` as DieKindId] ?? KINDS.d6];
}

/** Valor al azar de un dado. */
export function rollKind(kind: DieKind): number {
  return kind.values[Math.floor(Math.random() * kind.values.length)];
}

// ─── Modelo 3D de un poliedro con sus números ───────────────────────────────────────────────────

export type PolyModel = {
  poly: Polyhedron;
  /** Marcos y distancias de las caras, tal como los pide `polySides`. */
  frames: Mat[];
  dists: number[];
  /** Valor que lleva cada cara (índice = cara). En el d4 es el de cada vértice, ver `vertexValue`. */
  faceValue: number[];
  /** Solo en el d4: el número va en los vértices y el resultado es el que queda arriba. */
  vertexValue: number[] | null;
  /** Orientación [rotX, rotZ, guiñada] que deja ese valor arriba. */
  targets: Map<number, [number, number, number]>;
};

const models = new Map<DieKind['id'], PolyModel>();

/** Reparte los valores entre las caras con las opuestas sumando siempre lo mismo (1+20, 2+19…). */
function assignFaceValues(poly: Polyhedron, values: number[]): number[] {
  const n = poly.faces.length;
  const assigned: number[] = new Array(n).fill(NaN);
  let pair = 0;
  for (let i = 0; i < n; i++) {
    if (!Number.isNaN(assigned[i])) continue;
    const a = poly.faces[i].normal;
    const opposite = poly.faces.findIndex(
      (f, j) =>
        j !== i &&
        Number.isNaN(assigned[j]) &&
        Math.abs(f.normal[0] + a[0]) + Math.abs(f.normal[1] + a[1]) + Math.abs(f.normal[2] + a[2]) < 1e-6,
    );
    assigned[i] = values[pair];
    if (opposite >= 0) assigned[opposite] = values[n - 1 - pair];
    pair++;
  }
  return assigned;
}

export function getPolyModel(kind: DieKind): PolyModel {
  const hit = models.get(kind.id);
  if (hit) return hit;
  if (kind.shape === 'cube') throw new Error('El cubo no es un poliedro: usa Die3D');

  const poly = getPolyhedron(kind.shape);
  const targets = new Map<number, [number, number, number]>();
  let faceValue: number[];
  let vertexValue: number[] | null = null;

  if (kind.shape === 'tetra') {
    // Cada vértice lleva un número y se lee el del vértice que queda arriba; cada cara lo repite en sus esquinas.
    vertexValue = [...kind.values];
    faceValue = poly.faces.map(() => NaN);
    poly.vertices.forEach((v, i) => {
      const [rx, rz] = upAngles(v);
      targets.set(kind.values[i], [rx, rz, 0]);
    });
  } else if (kind.shape === 'coin') {
    // Solo las dos tapas (normal en ±y) llevan valor: la de arriba, el primero, y la de abajo, el segundo.
    // El canto queda sin valor (NaN) y sin texto.
    faceValue = poly.faces.map((f) => (Math.abs(f.normal[1]) > 0.99 ? (f.normal[1] < 0 ? kind.values[0] : kind.values[1]) : NaN));
    poly.faces.forEach((face, i) => {
      if (Number.isNaN(faceValue[i])) return;
      const [rx, rz] = upAngles(face.normal);
      targets.set(faceValue[i], [rx, rz, readableYaw(face, rx, rz)]);
    });
  } else {
    faceValue = assignFaceValues(poly, kind.values);
    poly.faces.forEach((face, i) => {
      const [rx, rz] = upAngles(face.normal);
      targets.set(faceValue[i], [rx, rz, readableYaw(face, rx, rz)]);
    });
  }

  const model: PolyModel = {
    poly,
    frames: poly.faces.map((f) => f.frame),
    dists: poly.faces.map((f) => f.dist),
    faceValue,
    vertexValue,
    targets,
  };
  models.set(kind.id, model);
  return model;
}
