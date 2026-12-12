/**
 * Geometría de los dados poliédricos (d4, d8, d10, d12 y d20).
 *
 * Cada sólido se define solo por sus vértices; las caras se obtienen de la envolvente convexa
 * (todo plano que pasa por tres vértices y deja a los demás de un mismo lado). Eso evita listar a mano
 * las 20 caras del icosaedro o las 12 del dodecaedro.
 *
 * Todo se calcula en el hilo de JS, una sola vez por sólido. Las unidades son "radios": el vértice más
 * lejano del centro está a distancia 1 y el componente que dibuja lo multiplica por su tamaño.
 */

import type { Mat, Vec3 } from './dice3d';

/** `hexa` es el cubo como poliedro (para los dados con texto) y `coin` un prisma muy bajo: la moneda. */
export type ShapeName = 'tetra' | 'hexa' | 'octa' | 'trapezo' | 'dodeca' | 'icosa' | 'coin';

/** Lados del prisma de la moneda: los suficientes para que el canto parezca redondo y acanalado. */
export const COIN_SIDES = 20;
/** Mitad del grosor de la moneda en múltiplos de su radio (una moneda "gordita", para que se vea el canto). */
const COIN_HALF_THICKNESS = 0.15;

export type PolyFace = {
  /** Normal hacia fuera (unitaria). */
  normal: Vec3;
  /** Distancia del centro al plano de la cara. */
  dist: number;
  /**
   * Marco de la cara, column-major: eje u (derecha del texto), eje v (abajo del texto), normal y centro.
   * Multiplicarlo por un punto local (u, v, 0) lo lleva al espacio del dado.
   */
  frame: Mat;
  /** Contorno de la cara en coordenadas locales (u, v), con el centro de la cara en el origen. */
  polygon: [number, number][];
  /** Distancia del centro al lado más cercano: cuánto cabe un número sin tocar el borde. */
  inradius: number;
  /** Índice, en `Polyhedron.vertices`, de cada punto de `polygon`. */
  vertexIds: number[];
};

export type Polyhedron = {
  vertices: Vec3[];
  faces: PolyFace[];
  /** Distancia del centro a la cara más cercana: la altura del centro cuando el dado está apoyado. */
  rest: number;
};

const PHI = (1 + Math.sqrt(5)) / 2;
const EPS = 1e-6;

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const scaleVec = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const unit = (a: Vec3): Vec3 => scaleVec(a, 1 / len(a));
const deg = (rad: number) => (rad * 180) / Math.PI;

// ─── Vértices de cada sólido ─────────────────────────────────────────────────────────────────

function tetrahedron(): Vec3[] {
  return [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ];
}

function hexahedron(): Vec3[] {
  const out: Vec3[] = [];
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      for (const c of [-1, 1]) out.push([a, b, c]);
    }
  }
  return out;
}

/** Prisma regular de `COIN_SIDES` lados con el eje en y: las dos tapas son las caras de la moneda. */
function coin(): Vec3[] {
  const out: Vec3[] = [];
  for (const y of [-COIN_HALF_THICKNESS, COIN_HALF_THICKNESS]) {
    for (let i = 0; i < COIN_SIDES; i++) {
      const angle = (i * 2 * Math.PI) / COIN_SIDES;
      out.push([Math.cos(angle), y, Math.sin(angle)]);
    }
  }
  return out;
}

function octahedron(): Vec3[] {
  return [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
}

function icosahedron(): Vec3[] {
  const out: Vec3[] = [];
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      out.push([0, a, b * PHI], [a, b * PHI, 0], [b * PHI, 0, a]);
    }
  }
  return out;
}

function dodecahedron(): Vec3[] {
  const out: Vec3[] = [];
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      for (const c of [-1, 1]) out.push([a, b, c]);
      out.push([0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [b * PHI, 0, a / PHI]);
    }
  }
  return out;
}

/**
 * Trapezoedro pentagonal (el d10): dos vértices en los polos y dos anillos de cinco desfasados 36°.
 * Las diez caras son cometas; son planas solo si la altura del polo cumple `h = z0 · (1 + cos36°) / (1 - cos36°)`,
 * con `z0` la altura de los anillos, así que se despeja `z0` a partir de `h`.
 */
function trapezohedron(): Vec3[] {
  const radius = 1;
  const pole = 1.0;
  const c = Math.cos(Math.PI / 5);
  const ring = (pole * (1 - c)) / (1 + c);
  const out: Vec3[] = [
    [0, pole, 0],
    [0, -pole, 0],
  ];
  for (let i = 0; i < 5; i++) {
    const up = (i * 2 * Math.PI) / 5;
    const down = up + Math.PI / 5;
    out.push([radius * Math.cos(up), ring, radius * Math.sin(up)]);
    out.push([radius * Math.cos(down), -ring, radius * Math.sin(down)]);
  }
  return out;
}

const SHAPE_VERTICES: Record<ShapeName, () => Vec3[]> = {
  tetra: tetrahedron,
  hexa: hexahedron,
  coin,
  octa: octahedron,
  trapezo: trapezohedron,
  dodeca: dodecahedron,
  icosa: icosahedron,
};

// ─── Caras a partir de los vértices ─────────────────────────────────────────────────────────

/** Caras de la envolvente convexa: planos por tres vértices con todos los demás de un lado. */
function hullFaces(verts: Vec3[]): { normal: Vec3; ids: number[] }[] {
  const found = new Map<string, { normal: Vec3; ids: number[] }>();
  const n = verts.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        const raw = cross(sub(verts[j], verts[i]), sub(verts[k], verts[i]));
        const l = len(raw);
        if (l < EPS) continue;
        const normal = scaleVec(raw, 1 / l);
        const d = dot(normal, verts[i]);
        let above = false;
        let below = false;
        const ids: number[] = [];
        for (let m = 0; m < n; m++) {
          const s = dot(normal, verts[m]) - d;
          if (s > EPS) above = true;
          else if (s < -EPS) below = true;
          else ids.push(m);
        }
        if (above && below) continue;
        const key = ids.join(',');
        if (!found.has(key)) found.set(key, { normal: above ? scaleVec(normal, -1) : normal, ids });
      }
    }
  }
  return [...found.values()];
}

function buildFace(verts: Vec3[], hull: { normal: Vec3; ids: number[] }): PolyFace {
  const { normal } = hull;
  const pts = hull.ids.map((id) => verts[id]);
  const center: Vec3 = [0, 0, 0];
  for (const p of pts) {
    center[0] += p[0] / pts.length;
    center[1] += p[1] / pts.length;
    center[2] += p[2] / pts.length;
  }

  // Ordena los vértices alrededor de la normal.
  const first = unit(sub(pts[0], center));
  const second = cross(normal, first);
  const order = hull.ids
    .map((id, idx) => {
      const r = sub(pts[idx], center);
      return { id, angle: Math.atan2(dot(r, second), dot(r, first)) };
    })
    .sort((a, b) => a.angle - b.angle);
  const ids = order.map((o) => o.id);
  const ordered = ids.map((id) => verts[id]);

  // "Arriba" del número: hacia el vértice más lejano del centro (la punta de la cometa del d10).
  let upIdx = 0;
  let best = -1;
  let worst = Infinity;
  ordered.forEach((p, idx) => {
    const d = len(sub(p, center));
    worst = Math.min(worst, d);
    if (d > best + 1e-9) {
      best = d;
      upIdx = idx;
    }
  });
  // Un cuadrado (las caras del cubo) tiene los cuatro vértices a la misma distancia: apuntar a uno
  // dejaría el texto girado 45°, así que se apunta al punto medio de un lado.
  const square = ordered.length === 4 && best - worst < 1e-9;
  const up = square
    ? unit(sub(scaleVec(add(ordered[0], ordered[1]), 0.5), center))
    : unit(sub(ordered[upIdx], center));
  const ev = scaleVec(up, -1); // v crece hacia abajo, como en el lienzo de Skia
  const eu = cross(ev, normal); // así eu × ev = normal: el texto se lee bien visto desde fuera

  const polygon = ordered.map((p): [number, number] => {
    const r = sub(p, center);
    return [dot(r, eu), dot(r, ev)];
  });

  let inradius = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const [px, py] = polygon[i];
    const [qx, qy] = polygon[(i + 1) % polygon.length];
    const edge = Math.hypot(qx - px, qy - py);
    inradius = Math.min(inradius, Math.abs(px * qy - py * qx) / edge);
  }

  return {
    normal,
    dist: dot(normal, center),
    frame: [...eu, 0, ...ev, 0, ...normal, 0, ...center, 1],
    polygon,
    inradius,
    vertexIds: ids,
  };
}

const cache = new Map<ShapeName, Polyhedron>();

/** Sólido ya construido (se calcula la primera vez que se pide). */
export function getPolyhedron(shape: ShapeName): Polyhedron {
  const hit = cache.get(shape);
  if (hit) return hit;

  const raw = SHAPE_VERTICES[shape]();
  const radius = Math.max(...raw.map(len));
  const vertices = raw.map((v) => scaleVec(v, 1 / radius));
  const faces = hullFaces(vertices).map((hull) => buildFace(vertices, hull));
  const poly: Polyhedron = { vertices, faces, rest: Math.min(...faces.map((f) => f.dist)) };
  cache.set(shape, poly);
  return poly;
}

// ─── Orientación de aterrizaje ──────────────────────────────────────────────────────────────

/**
 * Ángulos [rotX, rotZ] (grados) que llevan la dirección `dir` (en el espacio del dado) hacia ARRIBA (-y).
 * El modelo es `rotY(ry) · rotX(rx) · rotZ(rz)`: rotZ pone la dirección en el plano x = 0 y rotX la sube.
 * La guiñada `ry` no mueve el "arriba", así que queda libre.
 */
export function upAngles(dir: Vec3): [number, number] {
  const [a, b, c] = dir;
  const r = Math.hypot(a, b);
  const rz = r < EPS ? 0 : deg(Math.atan2(a, b)) + 180;
  const rx = deg(Math.atan2(c, r));
  return [rx, rz];
}

/** Aplica `rotX(rx) · rotZ(rz)` a un vector (las mismas rotaciones que `dice3d`). */
function applyTilt(v: Vec3, rx: number, rz: number): Vec3 {
  const cz = Math.cos((rz * Math.PI) / 180);
  const sz = Math.sin((rz * Math.PI) / 180);
  const cx = Math.cos((rx * Math.PI) / 180);
  const sx = Math.sin((rx * Math.PI) / 180);
  const x1 = cz * v[0] - sz * v[1];
  const y1 = sz * v[0] + cz * v[1];
  return [x1, cx * y1 - sx * v[2], sx * y1 + cx * v[2]];
}

/**
 * Guiñada `ry` (grados) con la que el "arriba" del número de una cara que ya está boca arriba apunta
 * hacia el fondo de la pantalla (-z), que es como se lee un dado sobre la mesa.
 */
export function readableYaw(face: PolyFace, rx: number, rz: number): number {
  const up: Vec3 = [-face.frame[4], -face.frame[5], -face.frame[6]];
  const w = applyTilt(up, rx, rz);
  return deg(Math.atan2(w[0], -w[2]));
}
