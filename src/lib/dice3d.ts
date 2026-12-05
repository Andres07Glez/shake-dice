/**
 * Matemática 3D del dado. Cada cara calcula su matriz 4x4 completa y se dibuja
 * con Skia, así la proyección es idéntica en Android e iOS.
 * Todas las funciones son worklets: se ejecutan en el hilo de UI de Reanimated.
 *
 * Ejes: x → derecha, y → abajo, z → hacia el espectador.
 * Las matrices internas son column-major (como CSS `matrix3d`); `faceTransform`
 * devuelve la final en row-major, que es lo que espera Skia.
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

/** Cámara mirando desde arriba (~55° de elevación): se ve la cara superior y dos laterales. */
const TILT_X = -55;

/** Dirección hacia la luz (arriba-izquierda, hacia el espectador). */
const LIGHT: Vec3 = [-0.4, -0.7, 0.55];

/** Distancia de la cámara, en múltiplos del tamaño del dado. */
const CAMERA = 5;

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

/**
 * Orientación del cubo SIN cámara ni perspectiva.
 * Orden de aplicación: rotY(guiñada) · rotX · rotZ · cara.
 */
export function modelMatrix(value: number, rx: number, ry: number, rz: number): Mat {
  'worklet';
  return mul(mul(mul(rotY(ry), rotX(rx)), rotZ(rz)), faceRotation(value));
}

/** Normal de la cara (en el espacio de la vista) a partir de la matriz de modelo. */
export function faceNormal(m: Mat): Vec3 {
  'worklet';
  return [m[8], m[9], m[10]];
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

/**
 * Transformación de una cara del cubo:
 *   traslación a (ox, oy) · perspectiva · cámara · modelo · translateZ(depth)
 *
 * `depth` es la distancia de la cara al centro (size/2 para la cara visible;
 * algo menos para el "núcleo" interior que tapa los huecos de las esquinas).
 *
 * - `matrix`: row-major, lista para el prop `matrix` de Skia.
 * - `brightness` (0–1): iluminación de la cara según la luz.
 * - `visible` (0|1): si la cara mira hacia la cámara (se descartan las traseras).
 */
export function faceTransform(
  value: number,
  rx: number,
  ry: number,
  rz: number,
  size: number,
  depth: number,
  ox: number,
  oy: number,
): { matrix: Mat; brightness: number; visible: number } {
  'worklet';
  const model = mul(rotX(TILT_X), modelMatrix(value, rx, ry, rz));
  const n = faceNormal(model);
  const dot = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
  const brightness = Math.min(1, Math.max(0, 0.3 + 0.7 * dot));
  // Cámara en (0, 0, CAMERA·size): la cara se ve si su normal apunta hacia la cámara.
  const visible = n[2] * CAMERA * size - depth > 0 ? 1 : 0;
  const full = mul(
    mul(mul(translate(ox, oy, 0), perspective(size * CAMERA)), model),
    translate(0, 0, depth),
  );
  return { matrix: transpose(full), brightness, visible };
}
