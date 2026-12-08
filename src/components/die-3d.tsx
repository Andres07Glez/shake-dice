import { Canvas } from '@shopify/react-native-skia';
import { View } from 'react-native';
import { useDerivedValue } from 'react-native-reanimated';

import { DieShadow } from '@/components/die-shadow';
import { DieCore, DieFace } from '@/components/die-face';
import { useDieMotion } from '@/hooks/use-die-motion';
import { dieSides, FACE_ANGLES, FACES } from '@/lib/dice3d';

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

export function Die3D({
  size,
  value,
  rollKey,
  delay = 0,
  haptics = true,
  shaking = false,
  onLanded,
}: Props) {
  const { rx, ry, rz, lift } = useDieMotion({
    size,
    angles: FACE_ANGLES[value],
    rollKey,
    delay,
    haptics,
    shaking,
    onLanded,
  });

  // Caja de layout del dado y Canvas más grande (para que el salto no se recorte).
  const boxW = size * 1.5;
  const boxH = size * 1.85;
  const canvasW = size * 1.9;
  const canvasH = size * 3.1;
  const cx = canvasW / 2;
  const cy = size * 2.0;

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
        <DieShadow lift={lift} span={size} cx={cx} cy={cy} ground={size * 0.45} />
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
