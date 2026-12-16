import { useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';

import { useSettings } from '@/hooks/use-settings';
import { VOLUME_LEVEL } from '@/lib/storage';

const SOURCE = require('@/assets/audios/wheel-tick.wav');

/**
 * Clic corto de la ruleta (uno por sector que pasa bajo la flecha). Con la ruleta a toda velocidad los
 * clics llegan antes de que acabe el anterior, así que se reparten entre varios reproductores en rotación
 * en lugar de reiniciar uno solo. Respeta el silencio que se le pasa (el mismo del botón de sonido).
 */
export function useTickSound(muted: boolean) {
  const a = useAudioPlayer(SOURCE);
  const b = useAudioPlayer(SOURCE);
  const c = useAudioPlayer(SOURCE);
  const d = useAudioPlayer(SOURCE);
  const next = useRef(0);
  // Al salir de la pantalla los reproductores se liberan, pero aún pueden llegar clics en cola de la
  // ruleta que seguía girando: después de salir no se toca ningún reproductor.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const { settings } = useSettings();
  const level = VOLUME_LEVEL[settings?.volume ?? 'high'];

  // El volumen elegido en ajustes, igual para los cuatro reproductores.
  useEffect(() => {
    for (const player of [a, b, c, d]) {
      try {
        player.volume = level;
      } catch {
        // ignorar
      }
    }
  }, [level, a, b, c, d]);

  return useCallback(() => {
    if (muted || !alive.current) return;
    const players = [a, b, c, d];
    const player = players[next.current];
    next.current = (next.current + 1) % players.length;
    try {
      // `seekTo` devuelve una promesa: si el reproductor ya se liberó falla después, fuera de este `try`.
      Promise.resolve(player.seekTo(0)).catch(() => {});
      player.play();
    } catch {
      // si el audio falla, la ruleta sigue funcionando sin sonido
    }
  }, [muted, a, b, c, d]);
}
