import { Accelerometer } from 'expo-sensors';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/** Aceleración (en g) por encima de la cual una muestra cuenta como "agitando". */
const SHAKE_THRESHOLD = 2.4;
/** Tiempo sin picos de aceleración tras el que se considera que se dejó de agitar. */
const STOP_MS = 650;
const UPDATE_INTERVAL_MS = 80;
/**
 * Picos seguidos, dentro de `PEAK_WINDOW_MS`, que hacen falta para empezar a agitar. Agitar de verdad
 * da varios; un golpe suelto (dejar el teléfono en la mesa, un tropiezo) da uno solo y no debe lanzar
 * una tirada nueva.
 */
const PEAKS_TO_START = 2;
const PEAK_WINDOW_MS = 500;
/**
 * Tiempo (ms) tras aterrizar en el que se ignora el agitado: la vibración de la caída la lee el
 * acelerómetro como un agitado nuevo y contaría dos tiradas por un solo gesto.
 */
export const SHAKE_COOLDOWN_MS = 1200;

/**
 * Detecta el agitado del teléfono como un gesto continuo:
 * - `onStart` se llama cuando llegan `PEAKS_TO_START` picos de aceleración seguidos;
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
    // En la web no hay acelerómetro: sin agitado, solo el botón.
    if (!enabled || Platform.OS === 'web') return;
    let shaking = false;
    let peaks = 0;
    let firstPeakAt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    Accelerometer.setUpdateInterval(UPDATE_INTERVAL_MS);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const g = Math.sqrt(x * x + y * y + z * z);
      if (g <= SHAKE_THRESHOLD) return;
      if (!shaking) {
        const now = Date.now();
        if (now - firstPeakAt > PEAK_WINDOW_MS) {
          firstPeakAt = now;
          peaks = 1;
        } else {
          peaks += 1;
        }
        if (peaks < PEAKS_TO_START) return;
        peaks = 0;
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
