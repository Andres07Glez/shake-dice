import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  matchFont,
  Path,
  Rect,
  SkFont,
  Skia,
  Text as SkiaText,
  vec,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { Platform, View } from 'react-native';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';

import { DieGlow, DieShadow } from '@/components/die-shadow';
import { useDieMotion } from '@/hooks/use-die-motion';
import { useTheme } from '@/hooks/use-theme';
import { glassTint, withAlpha } from '@/lib/colors';
import { DieKind, getPolyModel, PolyModel } from '@/lib/dice-kinds';
import { DEFAULT_TILT, polyReflection, PolySide, polySides } from '@/lib/dice3d';
import { PolyFace } from '@/lib/polyhedra';

type Props = {
  kind: DieKind;
  size: number;
  /** Valor del dado que debe quedar hacia ARRIBA al terminar la tirada. */
  value: number;
  /** Cada vez que cambia (y es > 0) se lanza el dado hacia `value`. */
  rollKey: number;
  /** Retraso en ms antes de empezar (útil para desfasar varios dados). */
  delay?: number;
  /** Vibración al rebotar. */
  haptics?: boolean;
  /** Mientras es `true` el dado gira y salta en el aire sin caer; la caída llega con el siguiente `rollKey`. */
  shaking?: boolean;
  onLanded?: () => void;
};

const FONT_FAMILY = Platform.select({ ios: 'Helvetica', default: 'sans-serif' });
const TEXT_COLOR = '#fffdf6';

/** Cómo se remata cada cara según el acabado del tema. */
type Finish = {
  /** Paradas del degradado de la cara (el vidrio lleva tres colores: brillo, color y fondo). */
  positions?: number[];
  edge: string;
  shade: string;
  /** Filo claro del anillo de la moneda. */
  ring: string;
};
const FINISHES: Record<'solid' | 'glass', Finish> = {
  solid: { edge: 'rgba(25, 12, 0, 0.6)', shade: '#1a0f00', ring: 'rgba(255,244,214,0.6)' },
  glass: { positions: [0, 0.36, 1], edge: 'rgba(225, 246, 255, 0.8)', shade: '#020b16', ring: 'rgba(225, 246, 255, 0.8)' },
};
/** Radio del anillo de la moneda, en fracción del radio de la cara, y cuánto del radio puede ocupar el texto dentro de él. */
const RING_RADIUS = 0.86;
const RING_TEXT_FIT = 0.78;

/** Número (o esquina del d4) ya medido y colocado en coordenadas locales de la cara. */
type Label = {
  text: string;
  /** Punto de anclaje y giro del texto (px). */
  ax: number;
  ay: number;
  rotate: number;
  /** Origen del texto respecto al anclaje, para centrarlo. */
  tx: number;
  ty: number;
  width: number;
  /** Los 6 y los 9 llevan una raya debajo para no confundirlos al girar el dado. */
  underline: boolean;
};

function useLabels(kind: DieKind, model: PolyModel, scale: number, fontSize: number) {
  return useMemo(() => {
    const tetra = model.vertexValue !== null;
    const font = matchFont({ fontFamily: FONT_FAMILY, fontSize, fontWeight: 'bold' });
    const baseline = fontSize * 0.36; // la mitad de la altura de un dígito, para centrarlo en vertical

    const make = (text: string, ax: number, ay: number, rotate: number): Label => {
      const width = font.measureText(text).width;
      return {
        text,
        ax,
        ay,
        rotate,
        tx: -width / 2,
        ty: baseline,
        width,
        underline: /^\d*[69]$/.test(text),
      };
    };

    const labels = model.poly.faces.map((face, i) => {
      // Sin valor (el canto de la moneda) no hay texto que dibujar.
      if (!tetra) return Number.isNaN(model.faceValue[i]) ? [] : [make(kind.label(model.faceValue[i]), 0, 0, 0)];
      // d4: el número va en cada esquina, con la parte de arriba apuntando al vértice.
      return face.polygon.map(([u, v], k) => {
        const dist = Math.hypot(u, v);
        const value = model.vertexValue![face.vertexIds[k]];
        return make(kind.label(value), u * 0.56 * scale, v * 0.56 * scale, Math.atan2(u / dist, -v / dist));
      });
    });
    return { font, labels };
  }, [kind, model, scale, fontSize]);
}

/** Tamaño de letra con el que el número más ancho cabe en la cara más pequeña. */
function fitFontSize(kind: DieKind, model: PolyModel, scale: number) {
  // Solo cuentan las caras con texto: el canto de la moneda es una tira finísima que no lleva nada.
  const written = model.poly.faces.filter((_, i) => model.vertexValue !== null || !Number.isNaN(model.faceValue[i]));
  // Con anillo (moneda) el texto tiene que quedar dentro de él.
  const inradius = Math.min(...written.map((f) => f.inradius)) * scale * (kind.ring ? RING_TEXT_FIT : 1);
  if (model.vertexValue) return inradius * 0.7; // d4: números pequeños en las esquinas
  const ref = matchFont({ fontFamily: FONT_FAMILY, fontSize: 100, fontWeight: 'bold' });
  const widest = Math.max(...kind.values.map((v) => ref.measureText(kind.label(v)).width));
  return Math.min(inradius * 1.1, ((inradius * 1.7) / widest) * 100);
}

type FaceProps = {
  face: PolyFace;
  index: number;
  sides: SharedValue<PolySide[]>;
  /** Colores del degradado de esta cara, de claro a oscuro. */
  colors: string[];
  finish: Finish;
  /** Radio (px) del anillo grabado de la cara, o `null` si no lleva. */
  ring: number | null;
  scale: number;
  size: number;
  font: SkFont;
  labels: Label[];
  /** Dibuja también la sombra del número. Con muchas caras (d20) se omite: ahí se nota poco y cuesta mucho. */
  engraved: boolean;
};

function PolyFaceView({ face, index, sides, colors, finish, ring, scale, size, font, labels, engraved }: FaceProps) {
  // Las caras traseras llevan una matriz fuera del lienzo (ver `HIDDEN_MATRIX`), así que no hace falta
  // una opacidad aparte: Skia descarta sus trazos sin dibujarlos.
  const matrix = useDerivedValue(() => sides.value[index].matrix);
  const shade = useDerivedValue(() => 0.55 * (1 - sides.value[index].brightness));

  const { path, reach } = useMemo(() => {
    const points = face.polygon.map(([u, v]) => ({ x: u * scale, y: v * scale }));
    const far = Math.max(...points.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    return { path: Skia.PathBuilder.Make().addPoly(points, true).build(), reach: far };
  }, [face, scale]);

  const outline = Math.max(1, size * 0.022);
  const lift = Math.max(0.6, size * 0.012); // sombra del número, para que "grabe" la cara
  const ringWidth = Math.max(1.5, size * 0.034);

  return (
    <Group matrix={matrix}>
      <Path path={path}>
        <LinearGradient start={vec(-reach, -reach)} end={vec(reach, reach)} colors={colors} positions={finish.positions} />
      </Path>
      <Path path={path} color={finish.shade} opacity={shade} />

      {/* Anillo grabado: una sombra desplazada y un filo claro encima, como el relieve de una moneda */}
      {ring !== null && (
        <>
          <Circle cx={lift} cy={lift} r={ring} style="stroke" strokeWidth={ringWidth} color="rgba(0,0,0,0.35)" />
          <Circle cx={0} cy={0} r={ring} style="stroke" strokeWidth={ringWidth} color={finish.ring} />
        </>
      )}

      {labels.map((label, k) => (
        <Group
          key={k}
          transform={[{ translateX: label.ax }, { translateY: label.ay }, { rotate: label.rotate }]}>
          {engraved && (
            <SkiaText x={label.tx + lift} y={label.ty + lift} text={label.text} font={font} color="rgba(0,0,0,0.38)" />
          )}
          <SkiaText x={label.tx} y={label.ty} text={label.text} font={font} color={TEXT_COLOR} />
          {label.underline && (
            <Rect
              x={label.tx}
              y={label.ty + font.getSize() * 0.12}
              width={label.width}
              height={Math.max(1, font.getSize() * 0.07)}
              color={TEXT_COLOR}
            />
          )}
        </Group>
      ))}

      {/* Filo en las aristas (oscuro, o claro en vidrio), con la unión redondeada para suavizar las esquinas */}
      <Path path={path} style="stroke" strokeWidth={outline} strokeJoin="round" color={finish.edge} />
    </Group>
  );
}

type ReflectionProps = {
  model: PolyModel;
  /** Tono de cada cara (0 o 1), o `null` para repartirlos según la luz. */
  tones: number[] | null;
  /** Color de cada tono. */
  colors: [string, string];
  scale: number;
  size: number;
  tilt: number;
  rx: SharedValue<number>;
  ry: SharedValue<number>;
  rz: SharedValue<number>;
  lift: SharedValue<number>;
  cx: number;
  cy: number;
  strength: number;
};

/** Reflejo del dado en la mesa de vidrio: dos rellenos y sus filos, sin números. */
function PolyReflection({ model, tones, colors, scale, size, tilt, rx, ry, rz, lift, cx, cy, strength }: ReflectionProps) {
  const faces = useMemo(
    () => model.poly.faces.map(({ normal, dist, vertexIds }) => ({ normal, dist, vertexIds })),
    [model],
  );
  const { vertices, rest } = model.poly;
  const paths = useDerivedValue(() =>
    polyReflection(vertices, faces, tones, scale, rest * scale, rx.value, ry.value, rz.value, size, cx, cy, lift.value, tilt),
  );
  const first = useDerivedValue(() => paths.value[0]);
  const second = useDerivedValue(() => paths.value[1]);
  const opacity = useDerivedValue(() => strength * Math.max(0, 1 - lift.value / size));

  return (
    <Group opacity={opacity}>
      <Path path={first} color={colors[0]} />
      <Path path={second} color={colors[1]} />
      <Path path={first} style="stroke" strokeWidth={1} color="#e1f6ff" />
      <Path path={second} style="stroke" strokeWidth={1} color="#e1f6ff" />
    </Group>
  );
}

/**
 * Dado poliédrico 3D (d4, d8, d10, d12 o d20) con el mismo contrato que `Die3D`: gira mientras se
 * agita, rebota al caer y se queda con `value` hacia arriba. Solo se dibujan las caras que miran a la
 * cámara (el sólido es convexo, así que no hay caras que se tapen entre sí).
 */
export function DiePoly({
  kind,
  size,
  value,
  rollKey,
  delay = 0,
  haptics = true,
  shaking = false,
  onLanded,
}: Props) {
  const model = getPolyModel(kind);
  const { frames, dists } = model;
  const scale = size * kind.radius;
  const tilt = kind.tilt ?? DEFAULT_TILT;

  const { rx, ry, rz, lift } = useDieMotion({
    size,
    angles: model.targets.get(value) ?? [0, 0, 0],
    rollKey,
    delay,
    haptics,
    shaking,
    onLanded,
  });

  // Colores de cada cara. En vidrio se tiñen con el color propio del dado; la moneda toma los del tema.
  const theme = useTheme();
  const glass = theme.finish === 'glass';
  const finish = FINISHES[theme.finish];
  const { reflection, glow } = theme.die;
  const coin = kind.shape === 'coin';
  const own = model.poly.faces.map((_, i) => kind.faceColors?.[model.faceValue[i]]);
  const base = own.map((colors) => (coin && theme.coin ? (colors ? theme.coin.face : theme.coin.rim) : (colors ?? kind.colors)));
  const faceColors = base.map((colors) => (glass ? glassTint(colors) : colors));

  // El sí/no tiene dos colores de cara: el reflejo los separa. Los demás van de un color, con luz y sombra.
  const first = own.find(Boolean);
  const twoColors = !coin && first !== undefined;
  const tones = twoColors ? own.map((colors) => (colors?.[0] === first[0] ? 0 : 1)) : null;
  const main = coin && theme.coin ? theme.coin.face : kind.colors;
  const toneColors: [string, string] = twoColors
    ? [glassTint(first)[1], glassTint(own.find((colors) => colors && colors[0] !== first[0]) ?? first)[1]]
    : [glassTint(main)[0], glassTint(main)[2]];
  // La luz bajo el dado toma su color; la moneda y el sí/no, la del tema.
  const glowColor = glow && (coin || twoColors ? glow : withAlpha(kind.colors[0], 0.6));

  // Misma caja y mismo lienzo que el cubo, para que ambos encajen igual en la mesa.
  const boxW = size * 1.5;
  const boxH = size * 1.85;
  const canvasW = size * 1.9;
  const canvasH = size * (reflection > 0 ? 3.5 : 3.1);
  const cx = canvasW / 2;
  const cy = size * 2.0;

  const sides = useDerivedValue(() =>
    polySides(frames, dists, scale, rx.value, ry.value, rz.value, size, cx, cy - lift.value, tilt),
  );
  const fontSize = useMemo(() => fitFontSize(kind, model, scale), [kind, model, scale]);
  const { font, labels } = useLabels(kind, model, scale, fontSize);
  // La moneda tiene 22 caras, pero solo dos llevan texto: ahí la sombra del texto sí sale barata.
  const engraved = model.poly.faces.length <= 12 || kind.shape === 'coin';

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
        <DieShadow lift={lift} span={size} cx={cx} cy={cy} ground={model.poly.rest * scale * 0.9} />
        {glowColor && (
          <DieGlow lift={lift} span={size} cx={cx} cy={cy} ground={model.poly.rest * scale * 1.1} color={glowColor} />
        )}
        {reflection > 0 && (
          <PolyReflection
            model={model}
            tones={tones}
            colors={toneColors}
            scale={scale}
            size={size}
            tilt={tilt}
            rx={rx}
            ry={ry}
            rz={rz}
            lift={lift}
            cx={cx}
            cy={cy}
            strength={reflection}
          />
        )}
        {model.poly.faces.map((face, i) => (
          <PolyFaceView
            key={i}
            face={face}
            index={i}
            sides={sides}
            colors={faceColors[i]}
            finish={finish}
            ring={kind.ring && !Number.isNaN(model.faceValue[i]) ? model.poly.faces[i].inradius * scale * RING_RADIUS : null}
            scale={scale}
            size={size}
            font={font}
            labels={labels[i]}
            engraved={engraved}
          />
        ))}
      </Canvas>
    </View>
  );
}
