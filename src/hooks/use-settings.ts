import { useCallback, useEffect, useState } from 'react';

import { loadSettings, saveSettings, Settings } from '@/lib/storage';

/**
 * Ajustes guardados en el teléfono. `settings` es `null` hasta que se leen, para que ninguna pantalla
 * enseñe por un instante algo que el usuario tiene desactivado. Cada pantalla los lee al abrirse: los
 * ajustes solo se cambian desde `/settings`, que se abre antes de las demás pantallas.
 */
export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  return { settings, update };
}
