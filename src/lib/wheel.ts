/**
 * Geometría y movimiento de la ruleta de decisión. Son funciones puras (las que se usan durante la
 * animación llevan `'worklet'` porque corren en el hilo de la interfaz).
 *
 * Convenciones: el disco se dibuja con radio 1 (el componente lo multiplica por su tamaño) y los
 * ángulos van en grados, en sentido horario y medidos desde la derecha. La flecha está fija a la
 * derecha (ángulo 0), así que el texto del sector ganador queda horizontal y se lee de izquierda a
 * derecha. El sector `k` ocupa los ángulos [k·paso, (k+1)·paso) del disco, con `paso = 360 / n`; al
 * girar el disco un ángulo `a`, un punto del disco en `φ` aparece en `φ + a`.
 */

/** Cuánto se aplasta el disco en vertical al inclinarlo hacia la cámara (seno de la elevación). */
export const WHEEL_RATIO = 0.78;

/** Duración (ms) de una vuelta completa mientras se agita el teléfono. */
export const SHAKE_TURN_MS = 400;
/** Velocidad (°/s) del giro mientras se agita: una vuelta cada `SHAKE_TURN_MS`. */
export const SHAKE_SPEED = 360 / (SHAKE_TURN_MS / 1000);

/** Cada cuántos grados de giro cambia el grupo de bombillas encendido. */
const BULB_TOGGLE_DEG = 36;

export const mod360 = (a: number) => {
  'worklet';
  return ((a % 360) + 360) % 360;
};

/** Ángulo de giro del disco que deja el centro del sector `k` (de `n`) bajo la flecha, con un desvío en fracción de sector. */
export function restAngle(k: number, n: number, offset = 0): number {
  return mod360(-(k + 0.5 + offset) * (360 / n));
}

/** Cuánto hay que girar desde `current` hasta `rest` hacia delante, dando antes `extraTurns` vueltas completas. */
export function spinDistance(current: number, rest: number, extraTurns: number): number {
  return mod360(rest - current) + 360 * extraTurns;
}

/**
 * Duración de una frenada con `Easing.out(cubic)` que empieza a la velocidad `speed` (°/s) y recorre
 * `distance` grados: la velocidad inicial de esa curva es 3·distancia/duración, así que para que el giro
 * del agitado enlace sin tirón con la frenada se despeja la duración.
 */
export function brakeDuration(distance: number, speed: number): number {
  return (3 * distance * 1000) / speed;
}

/** Puntos del contorno de un sector (centro, arco exterior, centro), con el arco cada `maxStep` grados. */
export function wedgePoints(k: number, n: number, inner: number, outer: number, maxStep = 4): { x: number; y: number }[] {
  const step = 360 / n;
  const from = k * step;
  const segments = Math.max(1, Math.ceil(step / maxStep));
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = rad(from + (step * i) / segments);
    pts.push({ x: outer * Math.cos(a), y: outer * Math.sin(a) });
  }
  for (let i = segments; i >= 0; i--) {
    const a = rad(from + (step * i) / segments);
    pts.push({ x: inner * Math.cos(a), y: inner * Math.sin(a) });
  }
  return pts;
}

/**
 * Fase (0–1) con la que la siguiente clavija se acerca a la flecha. Las clavijas están en los límites
 * de los sectores: vale 0 justo cuando una pasa bajo la flecha y se acerca a 1 justo antes.
 */
export function pegPhase(angle: number, step: number): number {
  'worklet';
  const p = (angle / step) % 1;
  return p < 0 ? p + 1 : p;
}

/** Empuje de la clavija sobre la flecha (0–1): crece al acercarse y se suelta de golpe al pasar. */
export function pointerPush(angle: number, step: number): number {
  'worklet';
  const p = pegPhase(angle, step);
  return p > 0.72 ? (p - 0.72) / 0.28 : 0;
}

/**
 * Opacidad de un grupo de bombillas del bisel (`group` 0 o 1). Con la ruleta girando se alternan los dos
 * grupos cada pocos grados; en la celebración (`flash` entre 0 y 1, exclusivo) parpadean con la misma
 * cadencia de `flash`.
 */
export function bulbOpacity(angle: number, flash: number, group: 0 | 1): number {
  'worklet';
  const tick = flash > 0 && flash < 1 ? Math.floor(flash * 14) : Math.floor(angle / BULB_TOGGLE_DEG);
  return Math.abs(tick) % 2 === group ? 1 : 0.22;
}
