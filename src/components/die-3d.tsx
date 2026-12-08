import { BlurMask, Canvas, Oval } from '@shopify/react-native-skia';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { DieCore, DieFace } from '@/components/die-face';
import { dieSides, FACE_ANGLES, FACES } from '@/lib/dice3d';
import { thump } from '@/lib/haptics';

type Props = {
  size: number;
  /** Valor 1–6 que debe quedar hacia ARRIBA al terminar la tirada. */
  value: number;
  /** Cada vez que cambia (y es > 0) se lanza el dado hacia `value`. */
  rollKey: number;
  /** Retraso en ms antes de empezar (útil para desfasar dos dados). */
  delay?: number;
  /** Vibración al rebotar. */
  haptics?: boolean;
  /**
   * Mientras es `true` el dado gira y salta en el aire sin caer. La caída llega con el
   * siguiente `rollKey`, que lo lleva (desde donde esté) hasta `value`.
   */
  shaking?: boolean;
  onLanded?: () => void;
};

const SPIN_MS = 1450;
const INITIAL_YAW = 24;
/** Duración base (ms) de una vuelta completa por eje mientras se agita; cada dado la varía un poco. */
const TUMBLE_MS = { x: 520, y: 700, z: 910 };

export function Die3D({
  size,
  value,
  rollKey,
  delay = 0,
  haptics = true,
  shaking = false,
  onLanded,
}: Props) {
  const [initX, initZ] = FACE_ANGLES[value];
  const rx = useSharedValue(initX);
  const ry = useSharedValue(INITIAL_YAW);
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

    const [a, c] = FACE_ANGLES[value];
    const yaw = (Math.random() - 0.5) * 70; // guiñada final aleatoria
    // Siempre se gira hacia delante desde el ángulo actual (también si venía agitándose).
    const next = (prev: number, base: number, spins: number) =>
      Math.ceil((prev - base) / 360) * 360 + base + 360 * spins;
    const tx = next(rx.get(), a, 2 + Math.floor(Math.random() * 2));
    const ty = next(ry.get(), yaw, 1 + Math.floor(Math.random() * 2));
    const tz = next(rz.get(), c, 1 + Math.floor(Math.random() * 2));

    // Si venía agitándose no hay retraso: con `withDelay` el dado se quedaría congelado en el aire
    // hasta que le toque; ya llega desfasado de los demás porque cada uno gira a su ritmo.
    const wait = wasShaking.current ? 0 : delay;
    wasShaking.current = false;

    const spin = { duration: SPIN_MS, easing: Easing.out(Easing.cubic) };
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

    lift.set(
      withDelay(
        wait,
        withSequence(
          up(0.95, 430),
          down(430, 'heavy'),
          up(0.24, 180),
          down(180, 'medium'),
          up(0.08, 110),
          down(110, 'light', true),
        ),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollKey]);

  // Caja de layout del dado y Canvas más grande (para que el salto no se recorte).
  const boxW = size * 1.5;
  const boxH = size * 1.85;
  const canvasW = size * 1.9;
  const canvasH = size * 3.1;
  const cx = canvasW / 2;
  const cy = size * 2.0;

  // Sombra en el suelo: se encoge y se desvanece cuando el dado sube.
  const shadowT = useDerivedValue(() => Math.min(1, lift.value / (size * 0.95)));
  const shadowW = useDerivedValue(() => size * 1.3 * (1 - 0.35 * shadowT.value));
  const shadowH = useDerivedValue(() => size * 0.85 * (1 - 0.35 * shadowT.value));
  const shadowX = useDerivedValue(() => cx - shadowW.value / 2);
  const shadowY = useDerivedValue(() => cy + size * 0.45 - shadowH.value / 2);
  const shadowOpacity = useDerivedValue(() => 0.6 * (1 - 0.65 * shadowT.value));

  // La parte común a las 6 caras (giro, cámara, perspectiva) se calcula una vez por dado.
  const sides = useDerivedValue(() => dieSides(rx.value, ry.value, rz.value, size, cx, cy - lift.value));
  const faceProps = { size, sides };

  return (
    <View style={{ width: boxW, height: boxH }} pointerEvents="none">
      <Canvas
        style={{
          position: 'absolute',
          width: canvasW,
          height: canvasH,
          left: (boxW - canvasW) / 2,
          top: boxH / 2 - cy,
        }}>
        <Oval
          x={shadowX}
          y={shadowY}
          width={shadowW}
          height={shadowH}
          color="black"
          opacity={shadowOpacity}>
          <BlurMask blur={size * 0.14} style="normal" />
        </Oval>
        {FACES.map((face) => (
          <DieCore key={`core-${face}`} value={face} {...faceProps} />
        ))}
        {FACES.map((face) => (
          <DieFace key={face} value={face} {...faceProps} />
        ))}
      </Canvas>
    </View>
  );
}
