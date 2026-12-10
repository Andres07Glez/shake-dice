/**
 * Presets de juegos de mesa: qué dados usa cada juego y las reglas que la app comprueba por el
 * jugador (el 7 de Catán, los dobles de Monopoly, las jugadas de Yahtzee y los puntos de Farkle).
 * Todo son funciones puras para poder probarlas sin la interfaz.
 */

export type GameId = 'catan' | 'monopoly' | 'yahtzee' | 'farkle';

/** Cómo se juega: `sum` suma los dados, `hold` deja retener dados entre tiradas. */
export type GameRule = 'catan' | 'monopoly' | 'yahtzee' | 'farkle';

export type Game = {
  id: GameId;
  name: string;
  emoji: string;
  /** Color propio del juego (tarjeta y detalles). */
  accent: string;
  /** Dados d6 que se tiran. */
  dice: number;
  /** Una línea para la lista de juegos. */
  tagline: string;
  /** Qué hace la app por ti, para la tarjeta de la lista. */
  help: string;
};

export const GAMES: Game[] = [
  {
    id: 'catan',
    name: 'Colonos',
    emoji: '🌾',
    accent: '#5fb97a',
    dice: 2,
    tagline: 'Suma de 2 dados',
    help: 'Con los puntos de probabilidad y el aviso del ladrón',
  },
  {
    id: 'monopoly',
    name: 'Bienes raíces',
    emoji: '🎩',
    accent: '#e0584d',
    dice: 2,
    tagline: 'Suma de 2 dados',
    help: 'Cuenta los dobles seguidos y avisa de la cárcel',
  },
  {
    id: 'yahtzee',
    name: 'Generala',
    emoji: '🎲',
    accent: '#5b8ff0',
    dice: 5,
    tagline: '5 dados, 3 tiros',
    help: 'Retén dados, relanza y mira qué jugada llevas',
  },
  {
    id: 'farkle',
    name: 'Farkle',
    emoji: '🔥',
    accent: '#f09a4c',
    dice: 6,
    tagline: '6 dados, arriesga',
    help: 'Retén lo que puntúa, suma el turno o plántate',
  },
];

export const gameById = (id: string | undefined): Game | undefined => GAMES.find((g) => g.id === id);

export const isDouble = (values: number[]) => values.length === 2 && values[0] === values[1];

/** Tres dobles seguidos mandan a la cárcel en Monopoly. */
export const JAIL_DOUBLES = 3;

/** Puntos de probabilidad de la ficha de Catán (de 1 en el 2 y el 12 a 5 en el 6 y el 8). */
export const catanDots = (total: number) => (total === 7 ? 6 : 6 - Math.abs(7 - total));

/** Los números más probables (6 y 8) van en rojo en las fichas de Catán. */
export const catanHot = (total: number) => total === 6 || total === 8;

/** Tiradas por turno en Yahtzee. */
export const YAHTZEE_ROLLS = 3;

export type Combo = { id: string; label: string; points: number };

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function countsOf(values: number[]) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const v of values) counts[v] += 1;
  return counts;
}

/**
 * Jugadas de Yahtzee que forman los dados, de más a menos puntos. "Azar" (la suma) siempre vale.
 * Puntuación clásica: Yahtzee 50, escalera grande 40, pequeña 30, full 25, póker y trío suman los dados.
 */
export function yahtzeeCombos(values: number[]): Combo[] {
  const counts = countsOf(values);
  const most = Math.max(...counts);
  const has = (from: number, n: number) => counts.slice(from, from + n).every((c) => c > 0);
  const total = sum(values);

  const combos: Combo[] = [];
  if (most === 5) combos.push({ id: 'yahtzee', label: 'Generala', points: 50 });
  if (has(1, 5) || has(2, 5)) combos.push({ id: 'large', label: 'Escalera grande', points: 40 });
  else if (has(1, 4) || has(2, 4) || has(3, 4)) combos.push({ id: 'small', label: 'Escalera pequeña', points: 30 });
  if (counts.includes(3) && counts.includes(2)) combos.push({ id: 'full', label: 'Full', points: 25 });
  if (most >= 4) combos.push({ id: 'four', label: 'Póker', points: total });
  if (most >= 3) combos.push({ id: 'three', label: 'Trío', points: total });
  combos.push({ id: 'chance', label: 'Azar', points: total });
  return combos.sort((a, b) => b.points - a.points);
}

/** Puntos de un grupo de dados en Farkle (0 si no puntúa nada). Cada dado cuenta en una sola combinación. */
export function farkleScore(values: number[]): number {
  if (values.length === 0) return 0;
  const counts = countsOf(values);

  let score = 0;
  for (let face = 1; face <= 6; face++) {
    const n = counts[face];
    if (n >= 3) {
      score += n === 3 ? (face === 1 ? 1000 : face * 100) : n === 4 ? 1000 : n === 5 ? 2000 : 3000;
    } else if (face === 1) {
      score += 100 * n;
    } else if (face === 5) {
      score += 50 * n;
    }
  }

  if (values.length === 6) {
    const faces = counts.slice(1);
    const straight = faces.every((c) => c === 1);
    const threePairs = faces.every((c) => c % 2 === 0) && faces.reduce((a, c) => a + c / 2, 0) === 3;
    if (straight || threePairs) score = Math.max(score, 1500);
  }
  return score;
}

/**
 * ¿Se puede retener este grupo? Tiene que puntuar y todos sus dados tienen que contar:
 * quitar cualquiera debe bajar los puntos (no vale retener un 2 suelto "de acompañante").
 */
export function farkleKeepable(values: number[]): boolean {
  const score = farkleScore(values);
  if (score === 0) return false;
  return values.every((_, i) => farkleScore(values.filter((__, j) => j !== i)) < score);
}

/** Farkle: la tirada no tiene ningún dado que puntúe. */
export const isFarkle = (values: number[]) => farkleScore(values) === 0;

/** Estado del turno en curso (cada juego usa solo una parte). */
export type GameTurn = {
  /** Tiradas hechas en el turno. */
  rolls: number;
  /** Los dados ya cayeron y se enseña su resultado. */
  shown: boolean;
  /** Monopoly: dobles seguidos. */
  streak: number;
  /** Farkle: puntos de los dados ya fijados en el turno. */
  banked: number;
  /** Farkle: la última tirada no puntuó nada. */
  farkle: boolean;
  /** Farkle: puntos con los que se plantó el jugador (o `null` si sigue jugando). */
  stood: number | null;
  /** Farkle: se fijaron los 6 dados y se vuelve a tirar con todos. */
  hot: boolean;
};

export const NEW_TURN: GameTurn = { rolls: 0, shown: false, streak: 0, banked: 0, farkle: false, stood: null, hot: false };
