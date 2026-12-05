import { BlurMask, Canvas, Oval } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { DieCore, DieFace } from '@/components/die-face';
import { FACE_ANGLES, FACES } from '@/lib/dice3d';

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
  onLanded?: () => void;
};

const SPIN_MS = 1450;
const INITIAL_YAW = 24;

function thump(kind: 'heavy' | 'medium' | 'light') {
  const style =
    kind === 'heavy'
      ? Haptics.ImpactFeedbackStyle.Heavy
      : kind === 'medium'
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light;
  Haptics.impactAsync(style).catch(() => {});
}

export function Die3D({ size, value, rollKey, delay = 0, haptics = true, onLanded }: Props) {
  const [initX, initZ] = FACE_ANGLES[value];
  const rx = useSharedValue(initX);
  const ry = useSharedValue(INITIAL_YAW);
  const rz = useSharedValue(initZ);
  const lift = useSharedValue(0); // altura del salto (px, positivo = arriba)

  // Último ángulo objetivo, para que cada tirada siga girando siempre hacia delante.
  const target = useRef({ x: initX, y: INITIAL_YAW, z: initZ });
  const lastKey = useRef(rollKey);
  const landedRef = useRef(onLanded);
  useEffect(() => {
    landedRef.current = onLanded;
  }, [onLanded]);
  const handleLanded = () => landedRef.current?.();

  useEffect(() => {
    if (rollKey === lastKey.current) return;
    lastKey.current = rollKey;

    const [a, c] = FACE_ANGLES[value];
    const yaw = (Math.random() - 0.5) * 70; // guiñada final aleatoria
    const next = (prev: number, base: number, spins: number) =>
      Math.ceil((prev - base) / 360) * 360 + base + 360 * spins;
    const tx = next(target.current.x, a, 2 + Math.floor(Math.random() * 2));
    const ty = next(target.current.y, yaw, 1 + Math.floor(Math.random() * 2));
    const tz = next(target.current.z, c, 1 + Math.floor(Math.random() * 2));
    target.current = { x: tx, y: ty, z: tz };

    const spin = { duration: SPIN_MS, easing: Easing.out(Easing.cubic) };
    rx.value = withDelay(delay, withTiming(tx, spin));
    ry.value = withDelay(delay, withTiming(ty, spin));
    rz.value = withDelay(delay, withTiming(tz, spin));

    const up = (h: number, ms: number) =>
      withTiming(size * h, { duration: ms, easing: Easing.out(Easing.quad) });
    const down = (ms: number, kind: 'heavy' | 'medium' | 'light', last = false) =>
      withTiming(0, { duration: ms, easing: Easing.in(Easing.quad) }, (finished) => {
        'worklet';
        if (!finished) return;
        if (haptics) scheduleOnRN(thump, kind);
        if (last) scheduleOnRN(handleLanded);
      });

    lift.value = withDelay(
      delay,
      withSequence(
        up(0.95, 430),
        down(430, 'heavy'),
        up(0.24, 180),
        down(180, 'medium'),
        up(0.08, 110),
        down(110, 'light', true),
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

  const faceProps = { size, cx, cy, rx, ry, rz, lift };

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
