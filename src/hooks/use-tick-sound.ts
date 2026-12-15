import { useAudioPlayer } from 'expo-audio';
import { useCallback, useRef } from 'react';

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

  return useCallback(() => {
    if (muted) return;
    const players = [a, b, c, d];
    const player = players[next.current];
    next.current = (next.current + 1) % players.length;
    try {
      player.seekTo(0);
      player.play();
    } catch {
      // si el audio falla, la ruleta sigue funcionando sin sonido
    }
  }, [muted, a, b, c, d]);
}
