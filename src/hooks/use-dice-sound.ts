import { useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useState } from 'react';

import { loadMuted, saveMuted } from '@/lib/storage';

const SOURCE = require('@/assets/audios/sonido-dado.mp3');

/**
 * Sonido de dados: `play()` lo reproduce una vez desde el inicio y `playLoop()` lo repite
 * (para mientras se agita el teléfono). El silencio se recuerda entre sesiones.
 */
export function useDiceSound() {
  const player = useAudioPlayer(SOURCE);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    loadMuted().then(setMuted);
  }, []);

  // Al silenciar, se corta también el sonido que esté sonando (p. ej. el bucle del agitado).
  useEffect(() => {
    if (!muted) return;
    try {
      player.pause();
    } catch {
      // ignorar
    }
  }, [muted, player]);

  const start = useCallback(
    (loop: boolean) => {
      if (muted) return;
      try {
        // El reproductor es un objeto nativo: `loop` solo se puede cambiar asignándolo.
        // eslint-disable-next-line react-hooks/immutability
        player.loop = loop;
        player.seekTo(0);
        player.play();
      } catch {
        // si el audio falla, la app sigue funcionando sin sonido
      }
    },
    [muted, player],
  );

  const play = useCallback(() => start(false), [start]);

  // Al pasar de agitar a caer el sonido no se reinicia: se deja de repetir y acaba la vuelta en curso.
  const endLoop = useCallback(() => {
    try {
      // eslint-disable-next-line react-hooks/immutability
      player.loop = false;
    } catch {
      // ignorar
    }
  }, [player]);
  const playLoop = useCallback(() => start(true), [start]);

  const toggleMuted = useCallback(() => {
    setMuted((current) => {
      saveMuted(!current);
      return !current;
    });
  }, []);

  return { play, playLoop, endLoop, muted, toggleMuted };
}
