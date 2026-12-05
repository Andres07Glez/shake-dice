import {
  Circle,
  Group,
  LinearGradient,
  RadialGradient,
  RoundedRect,
  vec,
} from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';

import { Palette } from '@/constants/dice-theme';
import { faceTransform } from '@/lib/dice3d';

/** Posiciones de los puntos en una cuadrícula 3x3 (0..8, fila por fila). */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

type Props = {
  value: number;
  size: number;
  /** Centro del dado dentro del Canvas. */
  cx: number;
  cy: number;
  rx: SharedValue<number>;
  ry: SharedValue<number>;
  rz: SharedValue<number>;
  lift: SharedValue<number>;
};

function useFace(p: Props, depth: number) {
  const { value, size, cx, cy, rx, ry, rz, lift } = p;
  const info = useDerivedValue(() =>
    faceTransform(value, rx.value, ry.value, rz.value, size, depth, cx, cy - lift.value),
  );
  const matrix = useDerivedValue(() => info.value.matrix);
  const opacity = useDerivedValue(() => info.value.visible);
  const shade = useDerivedValue(() => 0.55 * (1 - info.value.brightness));
  return { matrix, opacity, shade };
}

/**
 * "Núcleo" del cubo: una cara lisa un poco hacia dentro que tapa los huecos
 * que dejan las esquinas redondeadas de las caras exteriores.
 */
export function DieCore(props: Props) {
  const { size } = props;
  const c = size * 0.46;
  const { matrix, opacity, shade } = useFace(props, c);
  return (
    <Group matrix={matrix} opacity={opacity}>
      <RoundedRect x={-c} y={-c} width={c * 2} height={c * 2} r={size * 0.04} color="#cfc2a2" />
      <RoundedRect
        x={-c}
        y={-c}
        width={c * 2}
        height={c * 2}
        r={size * 0.04}
        color="#2a1c05"
        opacity={shade}
      />
    </Group>
  );
}

export function DieFace(props: Props) {
  const { value, size } = props;
  const h = size / 2;
  const radius = size * 0.12;
  const { matrix, opacity, shade } = useFace(props, h);

  const bigPip = value === 1;
  const pipR = size * (bigPip ? 0.135 : 0.095);

  return (
    <Group matrix={matrix} opacity={opacity}>
      <RoundedRect x={-h} y={-h} width={size} height={size} r={radius}>
        <LinearGradient
          start={vec(-h, -h)}
          end={vec(h, h)}
          colors={[Palette.ivoryLight, Palette.ivoryDark]}
        />
      </RoundedRect>

      {PIPS[value].map((cell) => {
        const px = (-0.24 + (cell % 3) * 0.24) * size;
        const py = (-0.24 + Math.floor(cell / 3) * 0.24) * size;
        return (
          <Circle key={cell} cx={px} cy={py} r={pipR}>
            <RadialGradient
              c={vec(px - pipR * 0.3, py - pipR * 0.35)}
              r={pipR * 1.5}
              colors={bigPip ? ['#e8574c', Palette.pipRed, '#6e0f0a'] : ['#55555f', Palette.pip, '#000000']}
            />
          </Circle>
        );
      })}

      {/* Sombreado según la luz */}
      <RoundedRect
        x={-h}
        y={-h}
        width={size}
        height={size}
        r={radius}
        color="#2a1c05"
        opacity={shade}
      />

      {/* Borde: filo claro hacia dentro y contorno oscuro fino, para dar volumen */}
      <RoundedRect
        x={-h + size * 0.012}
        y={-h + size * 0.012}
        width={size * 0.976}
        height={size * 0.976}
        r={radius * 0.9}
        style="stroke"
        strokeWidth={size * 0.014}
        color="rgba(255, 255, 255, 0.55)"
      />
      <RoundedRect
        x={-h}
        y={-h}
        width={size}
        height={size}
        r={radius}
        style="stroke"
        strokeWidth={1}
        color="rgba(90, 70, 30, 0.4)"
      />
    </Group>
  );
}
