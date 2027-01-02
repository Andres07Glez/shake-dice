import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_THEME, THEME_IDS, ThemeId } from '../constants/themes';
import { DecideMode, isDecideMode, MAX_FACE_LENGTH, MAX_FACES, MIN_FACES } from './decide';
import type { GameId } from './games';
import { clampName, MAX_PLAYERS, Match, parseMatch } from './match';
import { Advantage, clampSpec, isAdvantage, isRpgSides, RollSpec } from './rpg';
import { parseStats, Stats } from './stats';

const MODE_KEY = 'dado:mode';
const HISTORY_KEY = 'dado:history';
const MAX_HISTORY = 12;

export const MAX_DICE = 6;
export type DiceCount = 1 | 2 | 3 | 4 | 5 | 6;
/**
 * Tirada del historial. Las de rol guardan además el dado, el modificador y la ventaja; las del
 * modo clásico (d6 sueltos) no, y así siguen valiendo las que ya estaban guardadas.
 */
export type RollEntry = {
  id: number;
  /** Valor de cada dado físico (el d100 son dos por tirada: decenas y unidades). */
  values: number[];
  sides?: number;
  modifier?: number;
  advantage?: Advantage;
};

export function isDiceCount(n: number): n is DiceCount {
  return Number.isInteger(n) && n >= 1 && n <= MAX_DICE;
}

export async function loadMode(): Promise<DiceCount | null> {
  try {
    const raw = Number(await AsyncStorage.getItem(MODE_KEY));
    return isDiceCount(raw) ? raw : null;
  } catch {
    return null;
  }
}

export async function saveMode(mode: DiceCount): Promise<void> {
  try {
    await AsyncStorage.setItem(MODE_KEY, String(mode));
  } catch {
    // el almacenamiento es solo una comodidad; ignorar errores
  }
}

const RPG_KEY = 'dado:rpg';

/** Última tirada de rol configurada (dado, cantidad, modificador y ventaja). */
export async function loadRpgSpec(): Promise<RollSpec | null> {
  try {
    const raw = await AsyncStorage.getItem(RPG_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const p = parsed as Partial<RollSpec> | null;
    if (!p || !isRpgSides(p.sides) || !isAdvantage(p.advantage)) return null;
    return clampSpec({
      sides: p.sides,
      count: Number(p.count) || 1,
      modifier: Number(p.modifier) || 0,
      advantage: p.advantage,
    });
  } catch {
    return null;
  }
}

export async function saveRpgSpec(spec: RollSpec): Promise<void> {
  try {
    await AsyncStorage.setItem(RPG_KEY, JSON.stringify(spec));
  } catch {
    // ignorar
  }
}

const DECIDE_KEY = 'dado:decide';

/** Última configuración de los dados de decisión: cuál estaba elegido y las caras del personalizado. */
export type DecideState = { mode: DecideMode; faces: string[] };

export async function loadDecide(): Promise<DecideState | null> {
  try {
    const raw = await AsyncStorage.getItem(DECIDE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<DecideState> | null;
    if (!p || !isDecideMode(p.mode) || !Array.isArray(p.faces)) return null;
    // Se conservan las caras vacías (el usuario puede estar a medio escribir), pero acotadas.
    const faces = p.faces
      .filter((f): f is string => typeof f === 'string')
      .slice(0, MAX_FACES)
      .map((f) => Array.from(f).slice(0, MAX_FACE_LENGTH).join(''));
    return faces.length >= MIN_FACES ? { mode: p.mode, faces } : null;
  } catch {
    return null;
  }
}

export async function saveDecide(state: DecideState): Promise<void> {
  try {
    await AsyncStorage.setItem(DECIDE_KEY, JSON.stringify(state));
  } catch {
    // ignorar
  }
}

const MUTED_KEY = 'dado:muted';

export async function loadMuted(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(MUTED_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function saveMuted(muted: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    // ignorar
  }
}

export async function loadHistory(): Promise<RollEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (e): e is RollEntry =>
          typeof e?.id === 'number' &&
          Array.isArray(e?.values) &&
          e.values.every((v: unknown) => typeof v === 'number') &&
          (e.sides === undefined || isRpgSides(e.sides)) &&
          (e.modifier === undefined || Number.isInteger(e.modifier)) &&
          (e.advantage === undefined || isAdvantage(e.advantage)),
      )
      .slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

export async function saveHistory(history: RollEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
  } catch {
    // ignorar
  }
}

export async function clearHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignorar
  }
}

export const HISTORY_LIMIT = MAX_HISTORY;

const SETTINGS_KEY = 'dado:settings';

export type Volume = 'low' | 'medium' | 'high';
export const VOLUMES: readonly Volume[] = ['low', 'medium', 'high'];
/**
 * Volumen del reproductor (0 a 1) de cada nivel; `high` es el sonido tal cual está grabado. El oído no
 * percibe el volumen de forma lineal (la mitad de amplitud apenas se nota), así que los niveles bajan rápido.
 */
export const VOLUME_LEVEL: Record<Volume, number> = { low: 0.15, medium: 0.5, high: 1 };

/** Ajustes de la app. Cada campo nuevo necesita su valor por defecto en `DEFAULT_SETTINGS`. */
export type Settings = {
  /** Enseñar (y guardar) las últimas tiradas bajo los dados. */
  showHistory: boolean;
  /** Vibración al lanzar, elegir y aterrizar (ver `src/lib/haptics.ts`). */
  haptics: boolean;
  /** Mantener la pantalla encendida mientras se tiran los dados. */
  keepAwake: boolean;
  /** Volumen de los sonidos de dados y ruleta. */
  volume: Volume;
  /** Colores, fondo y aspecto de los dados de 6 caras (ver `src/constants/themes.ts`). */
  theme: ThemeId;
};

export const DEFAULT_SETTINGS: Settings = {
  showHistory: true,
  haptics: true,
  keepAwake: true,
  volume: 'high',
  theme: DEFAULT_THEME,
};

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<Settings> | null;
    return {
      showHistory: typeof p?.showHistory === 'boolean' ? p.showHistory : DEFAULT_SETTINGS.showHistory,
      haptics: typeof p?.haptics === 'boolean' ? p.haptics : DEFAULT_SETTINGS.haptics,
      keepAwake: typeof p?.keepAwake === 'boolean' ? p.keepAwake : DEFAULT_SETTINGS.keepAwake,
      volume: VOLUMES.find((v) => v === p?.volume) ?? DEFAULT_SETTINGS.volume,
      theme: THEME_IDS.find((id) => id === p?.theme) ?? DEFAULT_SETTINGS.theme,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignorar
  }
}

const PLAYERS_KEY = 'dado:players';

/** Quién juega por defecto: una sola persona, sin partida (los juegos funcionan libres, como siempre). */
export const DEFAULT_PLAYERS: string[] = [''];

/**
 * Nombres de los jugadores, en orden de turno. Uno vacío usa "Jugador n" (el texto sale del idioma al
 * mostrarlo, por eso no se guarda). Su número es el de jugadores: de 1 a `MAX_PLAYERS`.
 */
export async function loadPlayers(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(PLAYERS_KEY);
    if (!raw) return DEFAULT_PLAYERS;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length < 1) return DEFAULT_PLAYERS;
    return parsed
      .slice(0, MAX_PLAYERS)
      .map((name) => (typeof name === 'string' ? clampName(name) : ''));
  } catch {
    return DEFAULT_PLAYERS;
  }
}

export async function savePlayers(names: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(PLAYERS_KEY, JSON.stringify(names));
  } catch {
    // ignorar
  }
}

const matchKey = (game: GameId) => `dado:match:${game}`;

/** Partida a medias de un juego, si es de estos mismos jugadores (ver `parseMatch`). */
export async function loadMatch(game: GameId, players: string[]): Promise<Match | null> {
  try {
    const raw = await AsyncStorage.getItem(matchKey(game));
    return raw ? parseMatch(JSON.parse(raw), game, players) : null;
  } catch {
    return null;
  }
}

export async function saveMatch(match: Match): Promise<void> {
  try {
    await AsyncStorage.setItem(matchKey(match.game), JSON.stringify(match));
  } catch {
    // ignorar
  }
}

const STATS_KEY = 'dado:stats';

/** Cuántas veces ha salido cada resultado (ver `src/lib/stats.ts`). */
export async function loadStats(): Promise<Stats> {
  try {
    const raw = await AsyncStorage.getItem(STATS_KEY);
    return raw ? parseStats(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export async function saveStats(stats: Stats): Promise<void> {
  try {
    await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignorar
  }
}
