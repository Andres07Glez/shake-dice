import { useEffect, useRef } from 'react';
import {
  Easing,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { thump } from '@/lib/haptics';

/** Orientación que deja una cara hacia arriba: [rotX, rotZ] y, opcional, la guiñada base `ry` (grados). */
export type DieAngles = readonly [rx: number, rz: number, yaw?: number];

type Options = {
  size: number;
  /** Orientación que debe tener el dado al terminar la tirada. */
  angles: DieAngles;
  /** Cada vez que cambia (y es > 0) se lanza el dado hacia `angles`. */
  rollKey: number;
  /** Retraso en ms antes de empezar (útil para desfasar varios dados). */
  delay?: number;
  /** Vibración al rebotar. */
  haptics?: boolean;
  /**
   * Mientras es `true` el dado gira y salta en el aire sin caer. La caída llega con el
   * siguiente `rollKey`, que lo lleva (desde donde esté) hasta `angles`.
   */
  shaking?: boolean;
  onLanded?: () => void;
};

const SPIN_MS = 1450;
const INITIAL_YAW = 24;
/** Duración base (ms) de una vuelta completa por eje mientras se agita; cada dado la varía un poco. */
const TUMBLE_MS = { x: 520, y: 700, z: 910 };

/**
 * Movimiento de un dado 3D (cubo o poliedro): giro libre mientras se agita, y la tirada completa
 * con tres rebotes que termina en `angles`. Devuelve los ángulos de giro y la altura del salto.
 */
export function useDieMotion({
  size,
  angles,
  rollKey,
  delay = 0,
  haptics = true,
  shaking = false,
  onLanded,
}: Options) {
  const [initX, initZ, initYaw = 0] = angles;
  const rx = useSharedValue(initX);
  const ry = useSharedValue(INITIAL_YAW + initYaw);
  const rz = useSharedValue(initZ);
  const lift = useSharedValue(0); // altura del salto (px, positivo = arriba)

  // Un dado que se monta con una tirada en curso (`rollKey > 0`) también se lanza, para que no
  // se quede quieto cuando los demás giran (p. ej. al subir la cantidad de dados).
  const lastKey = useRef(rollKey > 0 ? rollKey - 1 : rollKey);
  const wasShaking = useRef(false);
  const landedRef = useRef(onLanded);
  useEffect(() => {
    landedRef.current = onLanded;
  }, [onLanded]);
  const handleLanded = () => landedRef.current?.();

  // Agitando: el dado gira sin parar en los tres ejes y salta en el aire. Una vuelta completa
  // deja el dado en la misma pose, así que el bucle no da saltos. No hay cleanup: la caída
  // (siguiente efecto) sustituye estas animaciones partiendo del valor en curso.
  useEffect(() => {
    if (!shaking) return;
    wasShaking.current = true;
    const tumble = (angle: typeof rx, ms: number) => {
      const jitter = ms * (0.85 + Math.random() * 0.3);
      angle.set(
        withRepeat(
          withTiming(angle.get() + 360, { duration: jitter, easing: Easing.linear }),
          -1,
          false,
        ),
      );
    };
    tumble(rx, TUMBLE_MS.x);
    tumble(ry, TUMBLE_MS.y);
    tumble(rz, TUMBLE_MS.z);

    const hop = (h: number, ms: number) =>
      withTiming(size * h, { duration: ms, easing: Easing.inOut(Easing.quad) });
    lift.set(
      withSequence(
        withTiming(size * 0.6, { duration: 280, easing: Easing.out(Easing.quad) }),
        withRepeat(withSequence(hop(0.8, 170), hop(0.45, 170)), -1, false),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shaking]);

  useEffect(() => {
    if (rollKey === lastKey.current) return;
    lastKey.current = rollKey;

    const [a, c, yawBase = 0] = angles;
    const yaw = yawBase + (Math.random() - 0.5) * 70; // guiñada final aleatoria
    // Siempre se gira hacia delante desde el ángulo actual (también si venía agitándose).
    const next = (prev: number, base: number, spins: number) =>
      Math.ceil((prev - base) / 360) * 360 + base + 360 * spins;
    // Si venía agitándose, el dado ya está en el aire y girando: cae desde donde está, sin volver a
    // subir ni arrancar un giro mucho más rápido que el del agitado, para que agitar y caer se sientan
    // como un solo movimiento (y no como una segunda tirada).
    const fromShake = wasShaking.current;
    const tx = next(rx.get(), a, fromShake ? 1 : 2 + Math.floor(Math.random() * 2));
    const ty = next(ry.get(), yaw, fromShake ? 1 : 1 + Math.floor(Math.random() * 2));
    const tz = next(rz.get(), c, fromShake ? Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2));

    // Si venía agitándose no hay retraso: con `withDelay` el dado se quedaría congelado en el aire
    // hasta que le toque; ya llega desfasado de los demás porque cada uno gira a su ritmo.
    const wait = fromShake ? 0 : delay;
    wasShaking.current = false;

    const spin = { duration: SPIN_MS, easing: fromShake ? Easing.out(Easing.quad) : Easing.out(Easing.cubic) };
    rx.set(withDelay(wait, withTiming(tx, spin)));
    ry.set(withDelay(wait, withTiming(ty, spin)));
    rz.set(withDelay(wait, withTiming(tz, spin)));

    const up = (h: number, ms: number) =>
      withTiming(size * h, { duration: ms, easing: Easing.out(Easing.quad) });
    const down = (ms: number, kind: 'heavy' | 'medium' | 'light', last = false) =>
      withTiming(0, { duration: ms, easing: Easing.in(Easing.quad) }, (finished) => {
        'worklet';
        if (!finished) return;
        if (haptics) scheduleOnRN(thump, kind);
        if (last) scheduleOnRN(handleLanded);
      });

    const steps = [
      ...(fromShake ? [down(380, 'heavy')] : [up(0.95, 430), down(430, 'heavy')]),
      up(0.24, 180),
      down(180, 'medium'),
      up(0.08, 110),
      down(110, 'light', true),
    ];
    lift.set(withDelay(wait, withSequence(steps[0], ...steps.slice(1))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollKey]);

  return { rx, ry, rz, lift };
}
