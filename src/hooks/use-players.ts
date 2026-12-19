import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { clampName, MAX_PLAYERS } from '@/lib/match';
import { loadPlayers, savePlayers } from '@/lib/storage';

/**
 * Los jugadores viven en un solo sitio (como los ajustes, ver `use-settings.ts`): lo que se escribe en
 * `/players` lo ve al instante la lista de juegos y la mesa, sin volver a leer el almacenamiento.
 */
let current: string[] | null = null;
let loading = false;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => current;

function publish(next: string[]) {
  current = next;
  listeners.forEach((listener) => listener());
}

/**
 * Nombres guardados de los jugadores, en orden de turno (`null` hasta la primera lectura). Un nombre vacío
 * quiere decir "Jugador n"; para el nombre que se enseña, ver `resolveNames` en `src/lib/match.ts`.
 */
export function usePlayers() {
  const names = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (current || loading) return;
    loading = true;
    loadPlayers().then((loaded) => {
      if (!current) publish(loaded);
      loading = false;
    });
  }, []);

  const setCount = useCallback((count: number) => {
    if (!current) return;
    const size = Math.min(MAX_PLAYERS, Math.max(1, Math.round(count)));
    const next = Array.from({ length: size }, (_, i) => current?.[i] ?? '');
    savePlayers(next);
    publish(next);
  }, []);

  const setName = useCallback((index: number, name: string) => {
    if (!current || index < 0 || index >= current.length) return;
    const next = current.slice();
    next[index] = clampName(name);
    savePlayers(next);
    publish(next);
  }, []);

  return { names, setCount, setName };
}
