/** Mezclas de color para derivar el acabado de vidrio a partir del color propio de cada dado o sector. */

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Mezcla dos colores `#rrggbb`: `t = 0` es `a` y `t = 1` es `b`. */
export function mix(a: string, b: string, t: number): string {
  const from = channels(a);
  const to = channels(b);
  return `#${from.map((c, i) => Math.round(c + (to[i] - c) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** El color `#rrggbb` con esa opacidad. */
export const withAlpha = (hex: string, alpha: number) => `rgba(${channels(hex).join(', ')}, ${alpha})`;

/**
 * Vidrio teñido a partir de los colores [claro, oscuro] de un dado: brillo, color y fondo profundo. El brillo
 * va en la propia cara (como degradado), así que no cuesta ningún dibujo más.
 */
export const glassTint = ([light, dark]: [string, string]): [string, string, string] => [
  mix(light, '#ffffff', 0.4),
  mix(light, dark, 0.45),
  mix(dark, '#031220', 0.45),
];
