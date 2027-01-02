/**
 * Matemática 3D del dado. Cada cara calcula su matriz 4x4 completa y se dibuja
 * con Skia, así la proyección es idéntica en Android e iOS.
 * Todas las funciones son worklets: se ejecutan en el hilo de UI de Reanimated.
 *
 * Ejes: x → derecha, y → abajo, z → hacia el espectador.
 * Las matrices internas son column-major (como CSS `matrix3d`); `dieSides`
 * devuelve las finales en row-major, que es lo que espera Skia.
 *
 * Disposición del dado (caras opuestas suman 7), en el espacio del modelo:
 *   frente(+z)=1, atrás(-z)=6, derecha(+x)=3, izquierda(-x)=4, arriba(-y)=2, abajo(+y)=5
 * El resultado de la tirada es la cara que queda ARRIBA (-y).
 */

export type Mat = number[];
export type Vec3 = [number, number, number];

export const FACES = [1, 2, 3, 4, 5, 6] as const;

/**
 * Ángulos [rotX, rotZ] (grados) que dejan cada cara hacia arriba.
 * El giro sobre el eje vertical (ry) es libre: es la "guiñada" aleatoria con la que cae.
 */
export const FACE_ANGLES: Record<number, [number, number]> = {
  2: [0, 0],
  1: [90, 0],
  6: [-90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [0, 180],
};

/** Elevación de la cámara (grados sobre la mesa): ~55° deja ver la cara superior y dos laterales. */
export const DEFAULT_TILT = 55;

/** Dirección hacia la luz (arriba-izquierda, hacia el espectador). */
const LIGHT: Vec3 = [-0.4, -0.7, 0.55];

/** Distancia de la cámara, en múltiplos del tamaño del dado. */
const CAMERA = 5;

/** Profundidad del "núcleo" interior del cubo, en múltiplos del tamaño (algo menos que 0.5). */
export const CORE_DEPTH = 0.46;

/**
 * A partir de esta cantidad de dados se dibujan planos (2D) en lugar de cubos 3D:
 * con muchos cubos Skia a la vez se nota la bajada de rendimiento.
 */
export const FLAT_FROM_COUNT = 4;

export function rollDie(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function identity(): Mat {
  'worklet';
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

/** a · b (column-major). */
function mul(a: Mat, b: Mat): Mat {
  'worklet';
  const out: Mat = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += a[k * 4 + r] * b[c * 4 + k];
      }
      out[c * 4 + r] = sum;
    }
  }
  return out;
}

function rad(deg: number): number {
  'worklet';
  return (deg * Math.PI) / 180;
}

function rotX(deg: number): Mat {
  'worklet';
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
}

function rotY(deg: number): Mat {
  'worklet';
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
}

function rotZ(deg: number): Mat {
  'worklet';
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function translate(x: number, y: number, z: number): Mat {
  'worklet';
  const m = identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

function perspective(d: number): Mat {
  'worklet';
  const m = identity();
  m[11] = -1 / d;
  return m;
}

/** Rotación que coloca la cara `value` en su lado del cubo (su normal local es +z). */
function faceRotation(value: number): Mat {
  'worklet';
  switch (value) {
    case 1:
      return identity();
    case 6:
      return rotY(180);
    case 3:
      return rotY(90);
    case 4:
      return rotY(-90);
    case 2:
      return rotX(90);
    default:
      return rotX(-90);
  }
}

/** Rotaciones de cada cara (índice = valor - 1). Son constantes: se calculan una sola vez. */
const FACE_ROT: Mat[] = FACES.map((value) => faceRotation(value));

/** Orientación del cubo con la cámara: rotX(cámara) · rotY(guiñada) · rotX · rotZ. */
function baseModel(rx: number, ry: number, rz: number, tilt: number): Mat {
  'worklet';
  return mul(mul(mul(rotX(-tilt), rotY(ry)), rotX(rx)), rotZ(rz));
}

function transpose(m: Mat): Mat {
  'worklet';
  const out: Mat = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      out[r * 4 + c] = m[c * 4 + r];
    }
  }
  return out;
}

/** `m · translate(0, 0, depth)`, ya transpuesta a row-major (lo que espera Skia). */
function slideAlongZ(m: Mat, depth: number): Mat {
  'worklet';
  const out = transpose(m);
  // La columna 3 (column-major) pasa a ser col3 + depth · col2; en row-major son los
  // elementos 3, 7, 11 y 15.
  out[3] = m[12] + depth * m[8];
  out[7] = m[13] + depth * m[9];
  out[11] = m[14] + depth * m[10];
  out[15] = m[15] + depth * m[11];
  return out;
}

/** Datos de dibujo de una cara de un poliedro (d4, d8, d10, d12, d20). */
export type PolySide = {
  /** Matriz (row-major) de la cara, lista para el prop `matrix` de Skia. Las caras traseras llevan `HIDDEN_MATRIX`. */
  matrix: Mat;
  /** Iluminación de la cara según la luz (0–1). */
  brightness: number;
};

/**
 * Matriz de las caras traseras: las manda lejos del lienzo para que Skia descarte todo lo que dibujan
 * (relleno, degradado, números y filo) sin rasterizarlo. Es mucho más barato que dejarlas con opacidad 0,
 * porque con la opacidad Skia sigue preparando el degradado y los glifos de cada cara oculta.
 */
const HIDDEN_MATRIX: Mat = [1, 0, 0, -10000, 0, 1, 0, -10000, 0, 0, 1, 0, 0, 0, 0, 1];

/**
 * Transformación de todas las caras de un poliedro convexo en una sola pasada. Como es convexo,
 * basta con descartar las caras traseras: no hace falta ordenar por profundidad.
 *
 * `frames` son los marcos de cada cara (column-major: eje u, eje v, normal y centro, en unidades del
 * radio del dado = 1) y `dists` la distancia del centro a su plano. `scale` pasa esas unidades a píxeles.
 * Cada cara se dibuja en coordenadas locales (u, v) en píxeles, con +z saliendo hacia fuera.
 *
 * Esta función corre en cada fotograma por cada dado, así que solo trabaja las caras visibles (en un d20
 * son la mitad) y multiplica la matriz de la cara directamente, sin matrices intermedias.
 */
export function polySides(
  frames: Mat[],
  dists: number[],
  scale: number,
  rx: number,
  ry: number,
  rz: number,
  size: number,
  ox: number,
  oy: number,
  tilt: number = DEFAULT_TILT,
): PolySide[] {
  'worklet';
  const base = baseModel(rx, ry, rz, tilt);
  const viewport = mul(translate(ox, oy, 0), perspective(size * CAMERA));
  const v = mul(viewport, base);
  const sides: PolySide[] = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    // Normal de la cara en el espacio de la vista (la parte de rotación de `base` por la normal).
    const nz = base[2] * f[8] + base[6] * f[9] + base[10] * f[10];
    // Cámara en (0, 0, CAMERA·size): la cara se ve si su normal apunta hacia ella.
    if (nz * CAMERA * size - dists[i] * scale <= 0) {
      sides.push({ matrix: HIDDEN_MATRIX, brightness: 1 });
      continue;
    }
    const nx = base[0] * f[8] + base[4] * f[9] + base[8] * f[10];
    const ny = base[1] * f[8] + base[5] * f[9] + base[9] * f[10];
    const dot = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];

    // viewBase · marco de la cara (ejes u, v, normal y centro en píxeles), escrito en row-major.
    const cx = f[12] * scale;
    const cy = f[13] * scale;
    const cz = f[14] * scale;
    const m: Mat = new Array(16);
    for (let r = 0; r < 4; r++) {
      const a = v[r];
      const b = v[4 + r];
      const c = v[8 + r];
      m[r * 4] = a * f[0] + b * f[1] + c * f[2];
      m[r * 4 + 1] = a * f[4] + b * f[5] + c * f[6];
      m[r * 4 + 2] = a * f[8] + b * f[9] + c * f[10];
      m[r * 4 + 3] = a * cx + b * cy + c * cz + v[12 + r];
    }
    sides.push({ matrix: m, brightness: Math.min(1, Math.max(0, 0.3 + 0.7 * dot)) });
  }
  return sides;
}

/** Datos de dibujo de una cara del cubo. */
export type SideInfo = {
  /** Matriz (row-major) de la cara exterior, lista para el prop `matrix` de Skia. */
  face: Mat;
  /** Matriz (row-major) del núcleo interior de esa cara. */
  core: Mat;
  /** Iluminación de la cara según la luz (0–1). */
  brightness: number;
  /** 1 si la cara exterior mira hacia la cámara, 0 si es trasera. */
  faceVisible: number;
  /** 1 si el núcleo de esa cara es visible, 0 si no. */
  coreVisible: number;
};

/**
 * Transformación de las 6 caras del dado en una sola pasada:
 *   traslación a (ox, oy) · perspectiva · cámara · modelo · translateZ(profundidad)
 *
 * La parte común a todas las caras (cámara, giro y perspectiva) se calcula una vez
 * por dado y cada cara solo añade su rotación fija y su profundidad.
 * El resultado va en el orden de `FACES` (índice = valor - 1).
 */
export function dieSides(
  rx: number,
  ry: number,
  rz: number,
  size: number,
  ox: number,
  oy: number,
): SideInfo[] {
  'worklet';
  const base = baseModel(rx, ry, rz, DEFAULT_TILT);
  const viewport = mul(translate(ox, oy, 0), perspective(size * CAMERA));
  const faceDepth = size / 2;
  const coreDepth = size * CORE_DEPTH;
  const sides: SideInfo[] = [];
  for (let i = 0; i < 6; i++) {
    const model = mul(base, FACE_ROT[i]);
    // Normal de la cara (en el espacio de la vista).
    const nx = model[8];
    const ny = model[9];
    const nz = model[10];
    const dot = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    const toCamera = nz * CAMERA * size;
    const full = mul(viewport, model);
    sides.push({
      face: slideAlongZ(full, faceDepth),
      core: slideAlongZ(full, coreDepth),
      brightness: Math.min(1, Math.max(0, 0.3 + 0.7 * dot)),
      // Cámara en (0, 0, CAMERA·size): la cara se ve si su normal apunta hacia ella.
      faceVisible: toCamera - faceDepth > 0 ? 1 : 0,
      coreVisible: toCamera - coreDepth > 0 ? 1 : 0,
    });
  }
  return sides;
}

/**
 * Reflejo del cubo en una mesa brillante: el mismo cubo visto en espejo respecto al plano de la mesa
 * (`y = size / 2`, bajo el dado en reposo). `(ox, oy)` es el centro del dado en el suelo; al saltar
 * `lift` px, el reflejo baja lo mismo y se apaga. `faceVisible` lleva ya la opacidad de cada cara.
 */
export function reflectionSides(
  rx: number,
  ry: number,
  rz: number,
  size: number,
  ox: number,
  oy: number,
  lift: number,
  strength: number,
): SideInfo[] {
  'worklet';
  // y' = size - y: espejo respecto a y = size / 2, antes de inclinar la cámara.
  const mirror = identity();
  mirror[5] = -1;
  mirror[13] = size;
  const base = mul(mul(rotX(-DEFAULT_TILT), mirror), mul(mul(rotY(ry), rotX(rx)), rotZ(rz)));
  const viewport = mul(translate(ox, oy + lift, 0), perspective(size * CAMERA));
  const depth = size / 2;
  const camera = size * CAMERA;
  const fade = strength * Math.max(0, 1 - lift / size);
  const sides: SideInfo[] = [];
  for (let i = 0; i < 6; i++) {
    const model = mul(base, FACE_ROT[i]);
    const nx = model[8];
    const ny = model[9];
    const nz = model[10];
    // El cubo reflejado no está en el origen: la cara se ve si su normal apunta hacia la cámara desde su centro.
    const toCamera = nz * camera - (nx * model[12] + ny * model[13] + nz * model[14]) - depth;
    const face = slideAlongZ(mul(viewport, model), depth);
    const dot = nx * LIGHT[0] - ny * LIGHT[1] + nz * LIGHT[2];
    const visible = toCamera > 0 ? fade : 0;
    sides.push({
      face,
      core: face,
      brightness: Math.min(1, Math.max(0, 0.3 + 0.7 * dot)),
      faceVisible: visible,
      coreVisible: 0,
    });
  }
  return sides;
}

/**
 * Reflejo de un poliedro en la mesa: sus caras visibles en espejo, reunidas en dos trazados SVG (uno por
 * tono). Dibujar dos trazados cuesta mucho menos que repetir el dado cara a cara. `floor` es la altura del
 * centro sobre la mesa (px); `tones` dice el tono (0 o 1) de cada cara y, sin él, manda la luz que recibe.
 */
export function polyReflection(
  vertices: Vec3[],
  faces: { normal: Vec3; dist: number; vertexIds: number[] }[],
  tones: number[] | null,
  scale: number,
  floor: number,
  rx: number,
  ry: number,
  rz: number,
  size: number,
  ox: number,
  oy: number,
  lift: number,
  tilt: number,
): [string, string] {
  'worklet';
  const camera = rotX(-tilt);
  const orientation = mul(mul(rotY(ry), rotX(rx)), rotZ(rz));
  // y' = 2·floor - y: espejo respecto a la mesa, antes de inclinar la cámara.
  const mirror = identity();
  mirror[5] = -1;
  mirror[13] = 2 * floor;
  const m = mul(mul(camera, mirror), orientation);
  const upright = mul(camera, orientation);
  const distance = size * CAMERA;

  const points: string[] = [];
  for (let i = 0; i < vertices.length; i++) {
    const x = vertices[i][0] * scale;
    const y = vertices[i][1] * scale;
    const z = vertices[i][2] * scale;
    const w = 1 - (m[2] * x + m[6] * y + m[10] * z + m[14]) / distance;
    const px = ox + (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
    const py = oy + lift + (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    points.push(`${Math.round(px * 10) / 10} ${Math.round(py * 10) / 10}`);
  }

  // Un `M` suelto no dibuja nada y evita un trazado vacío cuando un tono no tiene ninguna cara visible.
  const paths: [string, string] = ['M 0 0 ', 'M 0 0 '];
  for (let i = 0; i < faces.length; i++) {
    const a = faces[i].normal[0];
    const b = faces[i].normal[1];
    const c = faces[i].normal[2];
    const nx = m[0] * a + m[4] * b + m[8] * c;
    const ny = m[1] * a + m[5] * b + m[9] * c;
    const nz = m[2] * a + m[6] * b + m[10] * c;
    const plane = faces[i].dist * scale + nx * m[12] + ny * m[13] + nz * m[14];
    if (nz * distance - plane <= 0) continue;
    let tone = tones ? tones[i] : 0;
    if (!tones) {
      const lit =
        (upright[0] * a + upright[4] * b + upright[8] * c) * LIGHT[0] +
        (upright[1] * a + upright[5] * b + upright[9] * c) * LIGHT[1] +
        (upright[2] * a + upright[6] * b + upright[10] * c) * LIGHT[2];
      tone = lit > 0.35 ? 0 : 1;
    }
    const ids = faces[i].vertexIds;
    let path = `M ${points[ids[0]]}`;
    for (let k = 1; k < ids.length; k++) path += ` L ${points[ids[k]]}`;
    paths[tone] += `${path} Z `;
  }
  return paths;
}
