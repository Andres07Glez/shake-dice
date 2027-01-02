import {
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  RoundedRect,
  vec,
} from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';

import type { DieSkin } from '@/constants/themes';
import { CORE_DEPTH, SideInfo } from '@/lib/dice3d';

/** Posiciones de los puntos en una cuadrícula 3x3 (0..8, fila por fila). */
export const PIPS: Record<number, number[]> = {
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
  /** Transformación de las 6 caras, calculada una sola vez por dado (ver `dieSides`). */
  sides: SharedValue<SideInfo[]>;
  /** Aspecto del tema. Llega por prop desde fuera del `Canvas`. */
  skin: DieSkin;
};

function useFace(p: Props, part: 'face' | 'core') {
  const { value, sides } = p;
  const index = value - 1;
  // El reflejo puede no estar calculado todavía en el primer fotograma tras cambiar de tema.
  const matrix = useDerivedValue(() => sides.value[index]?.[part]);
  const opacity = useDerivedValue(
    () => (part === 'face' ? sides.value[index]?.faceVisible : sides.value[index]?.coreVisible) ?? 0,
  );
  const shade = useDerivedValue(() => 0.55 * (1 - (sides.value[index]?.brightness ?? 1)));
  return { matrix, opacity, shade };
}

/**
 * "Núcleo" del cubo: una cara lisa un poco hacia dentro que tapa los huecos
 * que dejan las esquinas redondeadas de las caras exteriores.
 */
export function DieCore(props: Props) {
  const { size, skin } = props;
  const c = size * CORE_DEPTH;
  const { matrix, opacity, shade } = useFace(props, 'core');
  return (
    <Group matrix={matrix} opacity={opacity}>
      <RoundedRect x={-c} y={-c} width={c * 2} height={c * 2} r={size * 0.04} color={skin.core} />
      <RoundedRect
        x={-c}
        y={-c}
        width={c * 2}
        height={c * 2}
        r={size * 0.04}
        color={skin.shade}
        opacity={shade}
      />
    </Group>
  );
}

/** `plain` dibuja solo la cara y sus puntos, sin brillos ni filos: es la del reflejo en la mesa. */
export function DieFace(props: Props & { plain?: boolean }) {
  const { value, size, skin, plain = false } = props;
  const h = size / 2;
  const radius = size * 0.12;
  const { matrix, opacity, shade } = useFace(props, 'face');

  const bigPip = value === 1;
  const pipR = size * (bigPip ? 0.135 : 0.095);
  const pipColors = bigPip ? skin.pipOne : skin.pip;

  return (
    <Group matrix={matrix} opacity={opacity}>
      <RoundedRect x={-h} y={-h} width={size} height={size} r={radius}>
        <LinearGradient start={vec(-h, -h)} end={vec(h, h)} colors={skin.face} />
      </RoundedRect>

      {/* Reflejo del vidrio: una franja en diagonal que va del borde izquierdo al de arriba. */}
      {!plain && skin.gloss && (
        <Path
          path={`M ${-h} ${-h * 0.1} L ${h * 0.1} ${-h} L ${h * 0.55} ${-h} L ${-h} ${h * 0.55} Z`}
          color={skin.gloss}
        />
      )}

      {PIPS[value].map((cell) => {
        const px = (-0.24 + (cell % 3) * 0.24) * size;
        const py = (-0.24 + Math.floor(cell / 3) * 0.24) * size;
        return (
          <Group key={cell}>
            {!plain && skin.pipHalo && <Circle cx={px} cy={py + pipR * 0.18} r={pipR * 1.14} color={skin.pipHalo} />}
            <Circle cx={px} cy={py} r={pipR}>
              <RadialGradient
                c={vec(px - pipR * 0.3, py - pipR * 0.35)}
                r={pipR * 1.5}
                colors={pipColors}
              />
            </Circle>
          </Group>
        );
      })}

      {/* Sombreado según la luz */}
      <RoundedRect x={-h} y={-h} width={size} height={size} r={radius} color={skin.shade} opacity={shade} />

      {/* Borde: filo claro hacia dentro y contorno fino, para dar volumen */}
      {!plain && (
        <>
          <RoundedRect
            x={-h + size * 0.012}
            y={-h + size * 0.012}
            width={size * 0.976}
            height={size * 0.976}
            r={radius * 0.9}
            style="stroke"
            strokeWidth={size * 0.014}
            color={skin.rim}
          />
          <RoundedRect
            x={-h}
            y={-h}
            width={size}
            height={size}
            r={radius}
            style="stroke"
            strokeWidth={1}
            color={skin.outline}
          />
        </>
      )}
    </Group>
  );
}
