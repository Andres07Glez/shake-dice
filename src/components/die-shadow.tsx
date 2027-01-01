import { BlurMask, Oval } from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';

type Props = {
  /** Altura del salto del dado (px, positivo = arriba). */
  lift: SharedValue<number>;
  /** Referencia de tamaño: el ancho del dado (para el cubo, su arista). */
  span: number;
  /** Centro del dado en el lienzo. */
  cx: number;
  cy: number;
  /** Distancia del centro del dado al suelo (px). */
  ground: number;
};

/** Sombra en el suelo: se encoge y se desvanece cuando el dado sube. Va dentro de un `Canvas` de Skia. */
export function DieShadow({ lift, span, cx, cy, ground }: Props) {
  const shadowT = useDerivedValue(() => Math.min(1, lift.value / (span * 0.95)));
  const shadowW = useDerivedValue(() => span * 1.3 * (1 - 0.35 * shadowT.value));
  const shadowH = useDerivedValue(() => span * 0.85 * (1 - 0.35 * shadowT.value));
  const shadowX = useDerivedValue(() => cx - shadowW.value / 2);
  const shadowY = useDerivedValue(() => cy + ground - shadowH.value / 2);
  const shadowOpacity = useDerivedValue(() => 0.6 * (1 - 0.65 * shadowT.value));

  return (
    <Oval x={shadowX} y={shadowY} width={shadowW} height={shadowH} color="black" opacity={shadowOpacity}>
      <BlurMask blur={span * 0.14} style="normal" />
    </Oval>
  );
}

/** Luz que atraviesa un dado de vidrio y cae sobre la mesa, algo desplazada; se apaga al saltar. */
export function DieGlow({ lift, span, cx, cy, ground, color }: Props & { color: string }) {
  const opacity = useDerivedValue(() => 1 - 0.75 * Math.min(1, lift.value / (span * 0.95)));
  return (
    <Oval
      x={cx - span * 0.2}
      y={cy + ground}
      width={span * 0.9}
      height={span * 0.38}
      color={color}
      opacity={opacity}>
      <BlurMask blur={span * 0.16} style="normal" />
    </Oval>
  );
}
