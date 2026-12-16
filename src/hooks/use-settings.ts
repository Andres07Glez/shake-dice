import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { loadSettings, saveSettings, Settings } from '@/lib/storage';

/**
 * Los ajustes viven en un solo sitio (este módulo) y todos los `useSettings` de la app lo comparten. Antes
 * cada llamada tenía su propia copia: al cambiar el volumen en `/settings`, el hook de sonido de esa misma
 * pantalla no se enteraba y la vista previa sonaba igual.
 */
let current: Settings | null = null;
let loading = false;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => current;

function publish(next: Settings) {
  current = next;
  listeners.forEach((listener) => listener());
}

/**
 * Ajustes guardados en el teléfono. `settings` es `null` hasta que se leen la primera vez (después ya
 * están en memoria), para que ninguna pantalla enseñe por un instante algo que el usuario tiene desactivado.
 */
export function useSettings() {
  const settings = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (current || loading) return;
    loading = true;
    loadSettings().then((loaded) => {
      if (!current) publish(loaded);
      loading = false;
    });
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    if (!current) return;
    const next = { ...current, ...patch };
    saveSettings(next);
    publish(next);
  }, []);

  return { settings, update };
}
