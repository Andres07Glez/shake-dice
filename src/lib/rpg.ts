/**
 * Reglas de los dados de rol: qué se tira (`RollSpec`), qué dados físicos hacen falta y cómo se
 * calcula el resultado (suma, modificador, ventaja o desventaja y críticos del d20).
 */

import { getStrings } from '@/i18n';

import { DieKind, KINDS, kindsForSides } from './dice-kinds';
import type { RollEntry } from './storage';

export const RPG_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;
export type RpgSides = (typeof RPG_SIDES)[number];

/** Ventaja: se tiran dos d20 y vale el mayor. Desventaja: vale el menor. */
export type Advantage = 'none' | 'adv' | 'dis';

export const MAX_COUNT = 6;
/** Con el d100 cada tirada son dos dados físicos, así que caben tres. */
export const MAX_COUNT_D100 = 3;
export const MIN_MODIFIER = -30;
export const MAX_MODIFIER = 30;

export type RollSpec = {
  sides: RpgSides;
  /** Dados de juego a tirar (cada d100 son dos dados físicos). */
  count: number;
  modifier: number;
  advantage: Advantage;
};

export const CLASSIC_SPEC: RollSpec = { sides: 6, count: 1, modifier: 0, advantage: 'none' };

export const isRpgSides = (n: unknown): n is RpgSides =>
  typeof n === 'number' && (RPG_SIDES as readonly number[]).includes(n);

export const isAdvantage = (a: unknown): a is Advantage => a === 'none' || a === 'adv' || a === 'dis';

export const maxCount = (sides: RpgSides) => (sides === 100 ? MAX_COUNT_D100 : MAX_COUNT);

/** Deja la tirada dentro de lo que la app sabe dibujar: ventaja solo con un d20, cantidad y modificador acotados. */
export function clampSpec(spec: RollSpec): RollSpec {
  const advantage = spec.sides === 20 ? spec.advantage : 'none';
  const count = advantage === 'none' ? Math.min(maxCount(spec.sides), Math.max(1, Math.round(spec.count))) : 1;
  const modifier = Math.min(MAX_MODIFIER, Math.max(MIN_MODIFIER, Math.round(spec.modifier)));
  return { sides: spec.sides, count, modifier, advantage };
}

/** Lee la tirada de los parámetros de la ruta (todo opcional: sin nada sale un d6). */
export function parseSpec(params: { sides?: string; dice?: string; mod?: string; adv?: string }): RollSpec {
  const sides = Number(params.sides);
  const advantage = params.adv;
  return clampSpec({
    sides: isRpgSides(sides) ? sides : 6,
    count: Number(params.dice) || 1,
    modifier: Number(params.mod) || 0,
    advantage: isAdvantage(advantage) ? advantage : 'none',
  });
}

/** Dados físicos de la tirada, en orden: el d100 va como decenas + unidades; con ventaja son dos d20. */
export function physicalKinds(spec: RollSpec): DieKind[] {
  if (spec.advantage !== 'none') return [KINDS.d20, KINDS.d20];
  const kinds = kindsForSides(spec.sides);
  return Array.from({ length: spec.count }, () => kinds).flat();
}

export type RollResult = {
  /** Resultado de cada dado de juego (el d100 ya sumado: 00 + 0 es 100). */
  parts: number[];
  /** Con ventaja o desventaja, cuál de los dos dados cuenta. */
  kept: number | null;
  total: number;
  /** Crítico (20 natural) o pifia (1 natural) de un solo d20. */
  crit: 'max' | 'min' | null;
};

/** Calcula el resultado de una tirada a partir de los valores de los dados físicos. */
export function evaluateRoll(spec: RollSpec, values: number[]): RollResult {
  const parts =
    spec.sides === 100
      ? Array.from({ length: Math.floor(values.length / 2) }, (_, i) => values[2 * i] + values[2 * i + 1] || 100)
      : values;

  let kept: number | null = null;
  let base = parts.reduce((a, b) => a + b, 0);
  if (spec.advantage !== 'none' && parts.length === 2) {
    const first = spec.advantage === 'adv' ? parts[0] >= parts[1] : parts[0] <= parts[1];
    kept = first ? 0 : 1;
    base = parts[kept];
  }

  let crit: RollResult['crit'] = null;
  if (spec.sides === 20 && (kept !== null || parts.length === 1)) {
    const natural = kept !== null ? parts[kept] : parts[0];
    if (natural === 20) crit = 'max';
    else if (natural === 1) crit = 'min';
  }
  return { parts, kept, total: base + spec.modifier, crit };
}

const signed = (n: number) => (n < 0 ? `-${-n}` : `+${n}`);

/** Notación habitual de la tirada: "d20", "2d6+3", "d8-1". */
export function notation(spec: RollSpec): string {
  const count = spec.count > 1 ? String(spec.count) : '';
  return `${count}d${spec.sides}${spec.modifier ? signed(spec.modifier) : ''}`;
}

/** Nombre de la ventaja en el idioma del teléfono (vacío si no hay). */
export const advantageName = (a: Advantage) => getStrings().advantageName[a];

/** Tirada con la que se hizo una entrada del historial (las antiguas no guardan nada: son d6 sin más). */
export function specOfEntry(entry: RollEntry): RollSpec {
  const sides = isRpgSides(entry.sides) ? entry.sides : 6;
  const advantage = entry.advantage ?? 'none';
  const count = sides === 100 ? Math.floor(entry.values.length / 2) : advantage !== 'none' ? 1 : entry.values.length;
  return { sides, count: Math.max(1, count), modifier: entry.modifier ?? 0, advantage };
}

/** Texto de una tirada del historial: "a+b+c=suma" en los d6 de siempre, "2d8+3: 14" en los de rol. */
export function formatEntry(entry: RollEntry): string {
  const rpg = entry.sides !== undefined;
  const { values } = entry;
  if (!rpg) {
    return values.length === 1 ? String(values[0]) : `${values.join('+')}=${values.reduce((a, b) => a + b, 0)}`;
  }
  const spec = specOfEntry(entry);
  const adv = advantageName(spec.advantage);
  return `${notation(spec)}${adv ? ` ${adv}` : ''}: ${evaluateRoll(spec, values).total}`;
}
