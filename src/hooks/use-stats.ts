import { useEffect, useSyncExternalStore } from 'react';

import { addOutcomes, Outcome, Stats } from '@/lib/stats';
import { loadStats, saveStats } from '@/lib/storage';

/**
 * Los contadores viven en un solo sitio (como los ajustes, ver `use-settings.ts`). Las anotaciones esperan a
 * la primera lectura y se aplican en orden, así una tirada temprana no pisa lo guardado.
 */
let current: Stats = {};
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => (loaded ? current : null);

function publish(next: Stats) {
  current = next;
  loaded = true;
  listeners.forEach((listener) => listener());
}

const ensureLoaded = () => (loading ??= loadStats().then(publish));

/** Suma estos resultados. Se llama al aterrizar los dados, desde cualquier pantalla. */
export function recordOutcomes(outcomes: readonly Outcome[]) {
  if (outcomes.length === 0) return;
  ensureLoaded().then(() => {
    const next = addOutcomes(current, outcomes);
    saveStats(next);
    publish(next);
  });
}

/** Pone todos los contadores a cero. */
export function resetStats() {
  ensureLoaded().then(() => {
    saveStats({});
    publish({});
  });
}

/** Contadores guardados (`null` hasta la primera lectura). */
export function useStats(): Stats | null {
  const stats = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    ensureLoaded();
  }, []);
  return stats;
}
