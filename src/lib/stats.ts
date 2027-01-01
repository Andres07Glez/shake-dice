/**
 * Estadísticas: cuántas veces ha salido cada cara de cada tipo de dado (y de la moneda y el sí/no). Solo se
 * guardan contadores, no las tiradas. Son funciones puras para poder probarlas con un script.
 */

export const STAT_IDS = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'coin', 'yesno'] as const;
export type StatId = (typeof STAT_IDS)[number];

/** Resultados posibles de cada contador. */
export const STAT_SIDES: Record<StatId, number> = { d4: 4, d6: 6, d8: 8, d10: 10, d12: 12, d20: 20, coin: 2, yesno: 2 };

/** Un contador por cara; un tipo que nunca se ha tirado no aparece. */
export type Stats = Partial<Record<StatId, number[]>>;

/** Un resultado que anotar; `face` empieza en 0 (en los dados, el valor menos 1; en la moneda, 0 es cara). */
export type Outcome = { id: StatId; face: number };

/**
 * Resultado de un dado físico según su id de `KINDS` y su valor. El d100 son dos d10 (decenas y unidades),
 * así que cada uno cuenta como una tirada de d10, donde el 0 y el 00 son la cara del 10.
 */
export function outcomeOfDie(kind: string, value: number): Outcome | null {
  if (kind === 'd100t') return { id: 'd10', face: (value / 10 || 10) - 1 };
  if (kind === 'd100u') return { id: 'd10', face: (value || 10) - 1 };
  const id = STAT_IDS.find((s) => s === kind);
  if (!id || !Number.isInteger(value) || value < 1 || value > STAT_SIDES[id]) return null;
  return { id, face: value - 1 };
}

export function addOutcomes(stats: Stats, outcomes: readonly Outcome[]): Stats {
  const next: Stats = { ...stats };
  for (const { id, face } of outcomes) {
    if (!Number.isInteger(face) || face < 0 || face >= STAT_SIDES[id]) continue;
    const counts = (next[id] ?? Array<number>(STAT_SIDES[id]).fill(0)).slice();
    counts[face] += 1;
    next[id] = counts;
  }
  return next;
}

/** Valida lo guardado: se descarta cada contador que no tenga la forma esperada. */
export function parseStats(raw: unknown): Stats {
  const stats: Stats = {};
  if (typeof raw !== 'object' || raw === null) return stats;
  for (const id of STAT_IDS) {
    const counts = (raw as Record<string, unknown>)[id];
    if (
      Array.isArray(counts) &&
      counts.length === STAT_SIDES[id] &&
      counts.every((c) => Number.isInteger(c) && (c as number) >= 0)
    ) {
      stats[id] = counts as number[];
    }
  }
  return stats;
}

export const totalOf = (counts: readonly number[]) => counts.reduce((a, b) => a + b, 0);

/** Con menos de 5 resultados esperados por cara la prueba chi-cuadrado no es de fiar. */
export const MIN_EXPECTED = 5;

/**
 * Valor crítico de chi-cuadrado al 1 % según el número de caras (grados de libertad = caras − 1): un dado
 * perfecto lo supera solo 1 de cada 100 veces.
 */
const CRITICAL: Record<number, number> = { 2: 6.635, 4: 11.345, 6: 15.086, 8: 18.475, 10: 21.666, 12: 24.725, 20: 36.191 };

export type Verdict = { kind: 'few'; missing: number } | { kind: 'fair' } | { kind: 'uneven' };

/** ¿Las diferencias entre caras son las normales del azar? */
export function verdictOf(counts: readonly number[]): Verdict {
  const sides = counts.length;
  const total = totalOf(counts);
  const needed = MIN_EXPECTED * sides;
  if (total < needed) return { kind: 'few', missing: needed - total };
  const expected = total / sides;
  const chi2 = counts.reduce((acc, c) => acc + (c - expected) ** 2 / expected, 0);
  return { kind: chi2 > CRITICAL[sides] ? 'uneven' : 'fair' };
}
