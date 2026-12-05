import AsyncStorage from '@react-native-async-storage/async-storage';

const MODE_KEY = 'dado:mode';
const HISTORY_KEY = 'dado:history';
const MAX_HISTORY = 8;

export type DiceCount = 1 | 2;
export type RollEntry = { id: number; values: number[] };

export async function loadMode(): Promise<DiceCount | null> {
  try {
    const raw = await AsyncStorage.getItem(MODE_KEY);
    return raw === '1' ? 1 : raw === '2' ? 2 : null;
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
