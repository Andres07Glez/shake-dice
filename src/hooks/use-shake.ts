import { Accelerometer } from 'expo-sensors';
import { useEffect, useRef } from 'react';

/** Aceleración (en g) por encima de la cual una muestra cuenta como "agitando". */
const SHAKE_THRESHOLD = 2.4;
/** Tiempo sin picos de aceleración tras el que se considera que se dejó de agitar. */
const STOP_MS = 650;
const UPDATE_INTERVAL_MS = 80;

/**
 * Detecta el agitado del teléfono como un gesto continuo:
 * - `onStart` se llama en el primer pico de aceleración;
 * - `onStop` se llama cuando pasan `STOP_MS` sin picos nuevos (es decir, al dejar de agitar).
 */
export function useShake(onStart: () => void, onStop: () => void, enabled = true) {
  const start = useRef(onStart);
  const stop = useRef(onStop);
  useEffect(() => {
    start.current = onStart;
    stop.current = onStop;
  }, [onStart, onStop]);

  useEffect(() => {
    if (!enabled) return;
    let shaking = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    Accelerometer.setUpdateInterval(UPDATE_INTERVAL_MS);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const g = Math.sqrt(x * x + y * y + z * z);
      if (g <= SHAKE_THRESHOLD) return;
      if (!shaking) {
        shaking = true;
        start.current();
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        shaking = false;
        stop.current();
      }, STOP_MS);
    });
    return () => {
      subscription.remove();
      clearTimeout(timer);
    };
  }, [enabled]);
}
