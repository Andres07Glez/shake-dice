/**
 * Partidas locales para varios jugadores en un mismo teléfono: quién juega, el marcador de Farkle y la
 * hoja de Generala. Son funciones puras (sin React ni almacenamiento) para poder probarlas con scripts.
 * Cada reductor devuelve una partida nueva, o la misma si la jugada no es válida.
 */
import type { GameId } from './games';

/** Con un solo jugador no hay partida: la mesa funciona libre, como siempre. */
export const MIN_MATCH_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const MAX_NAME_LENGTH = 12;

/** Farkle: quien llega a esta cifra abre la última ronda. */
export const FARKLE_TARGET = 10000;

export const UPPER_CATEGORIES = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'] as const;
/** Los ids de la parte baja coinciden con los de `ComboId` (`src/lib/games.ts`), así comparten nombre. */
export const LOWER_CATEGORIES = ['three', 'four', 'full', 'small', 'large', 'yahtzee', 'chance'] as const;
export type UpperCategory = (typeof UPPER_CATEGORIES)[number];
export type LowerCategory = (typeof LOWER_CATEGORIES)[number];
export type YahtzeeCategory = UpperCategory | LowerCategory;
export const YAHTZEE_CATEGORIES: readonly YahtzeeCategory[] = [...UPPER_CATEGORIES, ...LOWER_CATEGORIES];

/** Con 63 puntos o más en la parte alta (tres de cada cara) se suman 35. */
export const UPPER_BONUS_AT = 63;
export const UPPER_BONUS = 35;

/** Hoja de un jugador: la categoría que falta está abierta; una tachada vale 0. */
export type YahtzeeCard = Partial<Record<YahtzeeCategory, number>>;

type Base = {
  /** Nombres ya resueltos, en orden de turno. */
  players: string[];
  /** A quién le toca (en Farkle, tras apuntar, ya es el siguiente). */
  current: number;
  /** Turnos jugados en total; las rondas salen de dividir entre los jugadores. */
  turns: number;
};

export type Match =
  | (Base & { game: 'catan' | 'monopoly' })
  | (Base & { game: 'farkle'; scores: number[]; trigger: number | null })
  | (Base & { game: 'yahtzee'; cards: YahtzeeCard[] });

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0;

export const clampName = (name: string) => Array.from(name).slice(0, MAX_NAME_LENGTH).join('');

/** Nombre de cada jugador: el que escribió, o "Jugador n"; si dos se llaman igual, el segundo lleva un número. */
export function resolveNames(names: string[], defaultName: (n: number) => string): string[] {
  const used = new Set<string>();
  return names.map((raw, i) => {
    const base = raw.trim() || defaultName(i + 1);
    let name = base;
    for (let k = 2; used.has(name); k++) name = `${base} ${k}`;
    used.add(name);
    return name;
  });
}

export function newMatch(game: GameId, players: string[]): Match {
  const base = { players, current: 0, turns: 0 };
  switch (game) {
    case 'farkle':
      return { ...base, game, scores: players.map(() => 0), trigger: null };
    case 'yahtzee':
      return { ...base, game, cards: players.map(() => ({})) };
    default:
      return { ...base, game };
  }
}

/** Número de ronda (desde 1) en la que se juega. */
export const roundOf = (m: Match) => Math.floor(m.turns / m.players.length) + 1;

// ---------------------------------------------------------------------------------------------
// Generala (Yahtzee)
// ---------------------------------------------------------------------------------------------

/**
 * Puntos que valen unos dados en una categoría (0 si no la forman). Sin la regla del comodín:
 * una segunda Generala no suma el bonus de 100 ni deja puntuar jugadas "a la fuerza".
 */
export function categoryScore(category: YahtzeeCategory, values: number[]): number {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const v of values) counts[v] += 1;
  const most = Math.max(...counts);
  const total = sum(values);
  const run = (n: number) => {
    for (let from = 1; from + n - 1 <= 6; from++) {
      if (counts.slice(from, from + n).every((c) => c > 0)) return true;
    }
    return false;
  };

  switch (category) {
    case 'three':
      return most >= 3 ? total : 0;
    case 'four':
      return most >= 4 ? total : 0;
    case 'full':
      return counts.includes(3) && counts.includes(2) ? 25 : 0;
    case 'small':
      return run(4) ? 30 : 0;
    case 'large':
      return run(5) ? 40 : 0;
    case 'yahtzee':
      return most === 5 ? 50 : 0;
    case 'chance':
      return total;
    default:
      return counts[UPPER_CATEGORIES.indexOf(category) + 1] * (UPPER_CATEGORIES.indexOf(category) + 1);
  }
}

export function yahtzeeTotals(card: YahtzeeCard) {
  const scored = (list: readonly YahtzeeCategory[]) => sum(list.map((c) => card[c] ?? 0));
  const upper = scored(UPPER_CATEGORIES);
  const bonus = upper >= UPPER_BONUS_AT ? UPPER_BONUS : 0;
  const lower = scored(LOWER_CATEGORIES);
  return {
    upper,
    /** Ya no queda ninguna categoría de la parte alta por rellenar: el bonus está decidido. */
    upperDone: UPPER_CATEGORIES.every((c) => card[c] !== undefined),
    bonus,
    lower,
    total: upper + bonus + lower,
  };
}

export const isCardFull = (card: YahtzeeCard) => YAHTZEE_CATEGORIES.every((c) => card[c] !== undefined);

// ---------------------------------------------------------------------------------------------
// Turnos y marcador
// ---------------------------------------------------------------------------------------------

/** La partida acabó: Farkle cuando la última ronda vuelve a quien la abrió; Generala con todas las hojas llenas. */
export function isFinished(m: Match): boolean {
  switch (m.game) {
    case 'farkle':
      return m.trigger !== null && m.current === m.trigger;
    case 'yahtzee':
      return m.cards.every(isCardFull);
    default:
      return false;
  }
}

/** Puntos de cada jugador, o `null` en los juegos sin marcador. */
export function totals(m: Match): number[] | null {
  switch (m.game) {
    case 'farkle':
      return m.scores;
    case 'yahtzee':
      return m.cards.map((c) => yahtzeeTotals(c).total);
    default:
      return null;
  }
}

/** Índices de quien gana (varios si empatan); vacío mientras la partida sigue o si no hay marcador. */
export function winners(m: Match): number[] {
  const points = totals(m);
  if (!points || !isFinished(m)) return [];
  const best = Math.max(...points);
  return points.flatMap((p, i) => (p === best ? [i] : []));
}

const advance = <T extends Match>(m: T): T => ({ ...m, current: (m.current + 1) % m.players.length, turns: m.turns + 1 });

/** Catán y Bienes raíces no llevan puntos: solo pasa el turno al siguiente. */
export function passTurn(m: Match): Match {
  return isFinished(m) ? m : advance(m);
}

/** Farkle: apunta los puntos del turno (0 si se arruinó) y pasa al siguiente; abre la última ronda al llegar a la meta. */
export function endFarkleTurn(m: Match, points: number): Match {
  if (m.game !== 'farkle' || isFinished(m) || !isCount(points)) return m;
  const scores = m.scores.slice();
  scores[m.current] += points;
  const trigger = m.trigger ?? (scores[m.current] >= FARKLE_TARGET ? m.current : null);
  return advance({ ...m, scores, trigger });
}

/** Generala: apunta una jugada en una categoría abierta del jugador al que le toca. */
export function scoreYahtzee(m: Match, category: YahtzeeCategory, points: number): Match {
  if (m.game !== 'yahtzee' || isFinished(m) || !isCount(points)) return m;
  if (m.cards[m.current][category] !== undefined) return m;
  const cards = m.cards.map((card, i) => (i === m.current ? { ...card, [category]: points } : card));
  return advance({ ...m, cards });
}

// ---------------------------------------------------------------------------------------------
// Lectura de lo guardado
// ---------------------------------------------------------------------------------------------

/**
 * Valida una partida guardada. Solo vale si es del mismo juego y de los mismos jugadores que ahora:
 * si cambiaron los nombres o su número, se empieza una nueva en lugar de arrastrar puntos ajenos.
 */
export function parseMatch(raw: unknown, game: GameId, players: string[]): Match | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (p.game !== game) return null;
  if (!Array.isArray(p.players) || p.players.length !== players.length) return null;
  if (!players.every((name, i) => p.players && (p.players as unknown[])[i] === name)) return null;
  const n = players.length;
  if (!isCount(p.current) || p.current >= n || !isCount(p.turns)) return null;
  const base = { players, current: p.current, turns: p.turns };

  switch (game) {
    case 'farkle': {
      const scores = p.scores;
      if (!Array.isArray(scores) || scores.length !== n || !scores.every(isCount)) return null;
      const trigger = p.trigger;
      if (trigger !== null && !(isCount(trigger) && trigger < n)) return null;
      return { ...base, game, scores, trigger };
    }
    case 'yahtzee': {
      const cards = p.cards;
      if (!Array.isArray(cards) || cards.length !== n) return null;
      const clean: YahtzeeCard[] = [];
      for (const card of cards as unknown[]) {
        if (typeof card !== 'object' || card === null) return null;
        const out: YahtzeeCard = {};
        for (const category of YAHTZEE_CATEGORIES) {
          const value = (card as Record<string, unknown>)[category];
          if (value === undefined) continue;
          if (!isCount(value)) return null;
          out[category] = value;
        }
        clean.push(out);
      }
      return { ...base, game, cards: clean };
    }
    default:
      return { ...base, game };
  }
}
