import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';

const TAG = 'dado-play';

/**
 * Mantiene la pantalla encendida mientras la pantalla que lo usa esté abierta y `keep` sea `true`
 * (es el ajuste "Pantalla encendida"). Al cerrarla, o si se apaga el ajuste, vuelve al comportamiento normal.
 */
export function useScreenAwake(keep: boolean) {
  useEffect(() => {
    if (!keep) return;
    // Si el sistema no lo permite, la pantalla se apaga como siempre: no es un error de la app.
    activateKeepAwakeAsync(TAG).catch(() => {});
    return () => {
      Promise.resolve(deactivateKeepAwake(TAG)).catch(() => {});
    };
  }, [keep]);
}
