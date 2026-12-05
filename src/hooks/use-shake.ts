import { Accelerometer } from 'expo-sensors';
import { useEffect, useRef } from 'react';

/** Llama a `onShake` cuando el teléfono se agita (aceleración > ~2.4 g). */
export function useShake(onShake: () => void, enabled = true) {
  const callback = useRef(onShake);
  useEffect(() => {
    callback.current = onShake;
  }, [onShake]);

  useEffect(() => {
    if (!enabled) return;
    let last = 0;
    Accelerometer.setUpdateInterval(80);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const g = Math.sqrt(x * x + y * y + z * z);
      const now = Date.now();
      if (g > 2.4 && now - last > 1200) {
        last = now;
        callback.current();
      }
    });
    return () => subscription.remove();
  }, [enabled]);
}
