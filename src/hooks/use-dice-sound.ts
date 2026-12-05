import { useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useState } from 'react';

import { loadMuted, saveMuted } from '@/lib/storage';

const SOURCE = require('@/assets/audios/sonido-dado.mp3');

/** Sonido de dados: `play()` lo reproduce desde el inicio; el silencio se recuerda entre sesiones. */
export function useDiceSound() {
  const player = useAudioPlayer(SOURCE);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    loadMuted().then(setMuted);
  }, []);

  const play = useCallback(() => {
    if (muted) return;
    try {
      player.seekTo(0);
      player.play();
    } catch {
      // si el audio falla, la app sigue funcionando sin sonido
    }
  }, [muted, player]);

  const toggleMuted = useCallback(() => {
    setMuted((current) => {
      saveMuted(!current);
      return !current;
    });
  }, []);

  return { play, muted, toggleMuted };
}
