import AsyncStorage from '@react-native-async-storage/async-storage';

const MODE_KEY = 'dado:mode';
const HISTORY_KEY = 'dado:history';
const MAX_HISTORY = 12;

export const MAX_DICE = 6;
export type DiceCount = 1 | 2 | 3 | 4 | 5 | 6;
export type RollEntry = { id: number; values: number[] };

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
          e.values.every((v: unknown) => typeof v === 'number'),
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

export const HISTORY_LIMIT = MAX_HISTORY;
