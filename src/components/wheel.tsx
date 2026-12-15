import * as Haptics from 'expo-haptics';
import {
  BlurMask,
  Canvas,
  Circle,
  Group,
  LinearGradient,
  matchFont,
  Oval,
  Path,
  RadialGradient,
  Rect,
  Skia,
  Text as SkiaText,
  vec,
} from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import {
  Easing,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { thump } from '@/lib/haptics';
import {
  bulbOpacity,
  brakeDuration,
  pointerPush,
  restAngle,
  SHAKE_SPEED,
  SHAKE_TURN_MS,
  spinDistance,
  WHEEL_RATIO,
  wedgePoints,
} from '@/lib/wheel';

type Props = {
  /** Texto de cada sector (al menos dos; si faltan se enseñan signos de interrogación). */
  labels: string[];
  /** Colores [claro, oscuro] de cada sector. */
  colors: [string, string][];
  /** Radio del disco en px. */
  radius: number;
  /** Sector (índice de `labels`) bajo el que debe quedar la flecha al terminar la tirada. */
  target: number;
  /** Cada vez que cambia (y es > 0) se lanza la ruleta hacia `target`. */
  rollKey: number;
  /** Mientras es `true` la ruleta gira sin parar; la frenada llega con el siguiente `rollKey`. */
  shaking?: boolean;
  /** Vibración suave en cada sector que pasa bajo la flecha y golpe al detenerse. */
  haptics?: boolean;
  onLanded?: () => void;
  /** Se llama (con un mínimo de `SOUND_TICK_MIN_MS` entre llamadas) cada vez que un sector pasa bajo la flecha. */
  onTick?: () => void;
};

const FONT_FAMILY = Platform.select({ ios: 'Helvetica', default: 'sans-serif' });
const TEXT_COLOR = '#fffdf6';
const BULBS = 24;
/** Radio de los sectores y del bisel, en fracción del radio del disco. */
const SECTORS = 0.93;
const BEZEL = 0.965;
const HUB = 0.18;
const TICK_MIN_MS = 60;
/** Separación mínima entre clics de sonido: más junto sería un zumbido y saturaría los reproductores. */
const SOUND_TICK_MIN_MS = 35;

const FALLBACK_LABELS = ['?', '?'];
const FALLBACK_COLORS: [string, string][] = [
  ['#46c28f', '#1d7a57'],
  ['#e0584d', '#a31a14'],
];

/**
 * Ruleta 3D de decisión: un disco inclinado con grosor metálico, bisel con bombillas, clavijas en cada
 * sector y una flecha que se empuja con cada clavija que pasa. Gira sin parar mientras se agita y frena
 * con una desaceleración larga hasta dejar el sector elegido bajo la flecha; el sector ganador pulsa y
 * las bombillas parpadean. Va dentro de un `Canvas` propio y solo se dibuja lo que se mueve.
 */
export function Wheel({
  labels,
  colors,
  radius: R,
  target,
  rollKey,
  shaking = false,
  haptics = true,
  onLanded,
  onTick,
}: Props) {
  const usable = labels.length >= 2;
  const names = usable ? labels : FALLBACK_LABELS;
  const palette = usable ? colors : FALLBACK_COLORS;
  const n = names.length;
  const step = 360 / n;

  const Rr = R * WHEEL_RATIO; // radio vertical del disco inclinado
  const thickness = R * 0.1;
  const width = R * 2.44; // cabe el disco y la flecha, que sobresale por la derecha
  const cx = width / 2;
  const cy = R * 0.14 + Rr;
  const height = cy + Rr + thickness + R * 0.32;

  const angle = useSharedValue(restAngle(0, n, 0.1)); // giro del disco (grados, sentido horario)
  const win = useSharedValue(0); // pulso del sector ganador
  const flash = useSharedValue(0); // celebración: 0 = apagada, de 0 a 1 mientras parpadean las bombillas
  // El ganador vale solo para la tirada y las opciones con las que se hizo: si empieza otra tirada, se
  // agita o se editan las opciones, el resaltado desaparece sin más.
  const signature = names.join('\u0001');
  const [won, setWon] = useState({ index: -1, signature: '', rollKey: -1 });
  const winner = !shaking && won.rollKey === rollKey && won.signature === signature ? won.index : -1;

  const shakingRef = useRef(false);
  const wasShaking = useRef(false);
  const lastKey = useRef(rollKey);
  const lastTick = useRef(0);
  const lastSoundTick = useRef(0);
  const targetRef = useRef(target);
  const landedRef = useRef(onLanded);
  const tickRef = useRef(onTick);
  useEffect(() => {
    landedRef.current = onLanded;
    tickRef.current = onTick;
    targetRef.current = target;
  }, [onLanded, onTick, target]);

  // ─── Dibujo estático (se recalcula solo si cambian las opciones o el tamaño) ───
  const shapes = useMemo(() => {
    const outer = R * SECTORS;
    const wedges = names.map((_, k) =>
      Skia.PathBuilder.Make().addPoly(wedgePoints(k, n, 0, outer), true).build(),
    );

    const dividers = Skia.PathBuilder.Make();
    const pegs = Skia.PathBuilder.Make();
    const pegGlints = Skia.PathBuilder.Make();
    for (let k = 0; k < n; k++) {
      const a = (k * step * Math.PI) / 180;
      const c = Math.cos(a);
      const s = Math.sin(a);
      dividers.moveTo(R * HUB * c, R * HUB * s).lineTo(outer * c, outer * s);
      pegs.addCircle(R * 0.885 * c, R * 0.885 * s, R * 0.026);
      pegGlints.addCircle(R * 0.885 * c - R * 0.007, R * 0.885 * s - R * 0.009, R * 0.009);
    }

    // Pared lateral: el borde inferior de la elipse de arriba, bajado `thickness`.
    const wall: { x: number; y: number }[] = [];
    const arc = 48;
    for (let i = 0; i <= arc; i++) {
      const a = (i * Math.PI) / arc;
      wall.push({ x: cx + R * Math.cos(a), y: cy + Rr * Math.sin(a) });
    }
    for (let i = arc; i >= 0; i--) {
      const a = (i * Math.PI) / arc;
      wall.push({ x: cx + R * Math.cos(a), y: cy + Rr * Math.sin(a) + thickness });
    }

    const pointer = Skia.PathBuilder.Make()
      .moveTo(R * 0.8, 0)
      .lineTo(R * 1.13, -R * 0.085)
      .lineTo(R * 1.13, R * 0.085)
      .close()
      .build();

    return {
      wedges,
      dividers: dividers.build(),
      pegs: pegs.build(),
      pegGlints: pegGlints.build(),
      wall: Skia.PathBuilder.Make().addPoly(wall, true).build(),
      pointer,
    };
  }, [names, n, step, R, Rr, cx, cy, thickness]);

  // Letra: la mayor con la que el texto más largo cabe a lo largo del sector y su altura en el arco.
  const text = useMemo(() => {
    const ref = matchFont({ fontFamily: FONT_FAMILY, fontSize: 100, fontWeight: 'bold' });
    const widest = Math.max(1, ...names.map((l) => ref.measureText(l).width));
    const arcAtText = (2 * Math.PI * 0.56 * R) / n;
    const fontSize = Math.max(7, Math.min(((R * 0.56) / widest) * 100, arcAtText * 0.62, R * 0.17));
    const font = matchFont({ fontFamily: FONT_FAMILY, fontSize, fontWeight: 'bold' });
    return {
      font,
      fontSize,
      items: names.map((l) => ({ text: l, width: font.measureText(l).width })),
    };
  }, [names, n, R]);

  // ─── Animación ───
  const rotation = useDerivedValue(() => [{ rotate: (angle.value * Math.PI) / 180 }]);
  const pointerTilt = useDerivedValue(() => [{ rotate: -pointerPush(angle.value, step) * 0.5 }]);
  const bulbsA = useDerivedValue(() => bulbOpacity(angle.value, flash.value, 0));
  const bulbsB = useDerivedValue(() => bulbOpacity(angle.value, flash.value, 1));

  const tick = useCallback(() => {
    const now = Date.now();
    // El clic suena siempre (también agitando): con más opciones los sectores pasan más seguido y suenan más rápido.
    if (now - lastSoundTick.current >= SOUND_TICK_MIN_MS) {
      lastSoundTick.current = now;
      tickRef.current?.();
    }
    if (!haptics || shakingRef.current) return;
    if (now - lastTick.current < TICK_MIN_MS) return;
    lastTick.current = now;
    Haptics.selectionAsync().catch(() => {});
  }, [haptics]);
  // Una vibración suave cada vez que un sector pasa bajo la flecha.
  useAnimatedReaction(
    () => Math.floor(angle.value / step),
    (current, previous) => {
      if (previous !== null && current !== previous) scheduleOnRN(tick);
    },
    [step, tick],
  );

  // Agitando: gira a velocidad constante hasta que llegue la frenada.
  useEffect(() => {
    shakingRef.current = shaking;
    if (!shaking) return;
    wasShaking.current = true;
    win.set(0);
    flash.set(0);
    angle.set(withRepeat(withTiming(angle.get() + 360, { duration: SHAKE_TURN_MS, easing: Easing.linear }), -1, false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shaking]);

  const signatureRef = useRef(signature);
  const rollKeyRef = useRef(rollKey);
  useEffect(() => {
    signatureRef.current = signature;
    rollKeyRef.current = rollKey;
  }, [signature, rollKey]);

  const finish = useCallback(() => {
    setWon({ index: targetRef.current, signature: signatureRef.current, rollKey: rollKeyRef.current });
    win.set(
      withSequence(
        withTiming(0.6, { duration: 240 }),
        withTiming(0.15, { duration: 240 }),
        withTiming(0.6, { duration: 240 }),
        withTiming(0.22, { duration: 420 }),
      ),
    );
    flash.set(
      withTiming(1, { duration: 1400, easing: Easing.linear }, () => {
        'worklet';
        flash.set(0);
      }),
    );
    if (haptics) thump('heavy');
    landedRef.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [haptics]);

  // Frenada: desde donde esté (también si venía agitándose) hasta dejar `target` bajo la flecha.
  useEffect(() => {
    if (rollKey === lastKey.current) return;
    lastKey.current = rollKey;
    const fromShake = wasShaking.current;
    wasShaking.current = false;
    win.set(0);
    flash.set(0);

    const rest = restAngle(target, n, (Math.random() - 0.5) * 0.6); // no cae siempre en el centro exacto
    const from = angle.get();
    const distance = spinDistance(from, rest, fromShake ? 2 : 4 + Math.floor(Math.random() * 2));
    // Si venía agitándose se enlaza con la velocidad del giro; si no, arranca con un buen empujón.
    const duration = fromShake ? Math.min(3800, Math.max(2400, brakeDuration(distance, SHAKE_SPEED))) : 4400;
    angle.set(
      withTiming(from + distance, { duration, easing: Easing.out(Easing.cubic) }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(finish);
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollKey]);

  // ─── Medidas de los adornos ───
  const bulbR = R * 0.024;
  const bulbs = useMemo(
    () =>
      Array.from({ length: BULBS }, (_, i) => {
        const a = (i * 2 * Math.PI) / BULBS;
        return { x: R * BEZEL * Math.cos(a), y: R * BEZEL * Math.sin(a), group: i % 2 };
      }),
    [R],
  );
  const line = Math.max(1.5, R * 0.012);
  const engrave = Math.max(0.6, R * 0.006);
  const shadowText = n <= 12;
  const xc = R * 0.56; // centro del texto a lo largo del radio

  return (
    <View style={{ width, height }} pointerEvents="none">
      <Canvas style={{ width, height }}>
        {/* Sombra en el suelo */}
        <Oval x={cx - R * 1.1} y={cy - Rr * 0.55 + thickness} width={R * 2.2} height={Rr * 2.05} color="black" opacity={0.5}>
          <BlurMask blur={R * 0.12} style="normal" />
        </Oval>

        {/* Grosor del disco: una pared metálica con brillo vertical */}
        <Path path={shapes.wall}>
          <LinearGradient
            start={vec(cx - R, 0)}
            end={vec(cx + R, 0)}
            colors={['#4a3006', '#e0b050', '#8a5d10', '#3d2705']}
            positions={[0, 0.32, 0.68, 1]}
          />
        </Path>
        <Path path={shapes.wall} style="stroke" strokeWidth={line} color="rgba(30, 16, 0, 0.7)" strokeJoin="round" />

        {/* Todo lo del disco se dibuja plano y se inclina aplastándolo en vertical */}
        <Group transform={[{ translateX: cx }, { translateY: cy }, { scaleY: WHEEL_RATIO }]}>
          <Circle r={R} color="#2a1a03" />

          {/* Disco que gira: sectores, divisores, texto, clavijas y buje */}
          <Group transform={rotation}>
            {shapes.wedges.map((path, k) => (
              <Path key={k} path={path}>
                <RadialGradient c={vec(0, 0)} r={R * SECTORS} colors={[palette[k][1], palette[k][0]]} />
              </Path>
            ))}
            {winner >= 0 && winner < n && <Path path={shapes.wedges[winner]} color="white" opacity={win} />}
            <Path path={shapes.dividers} style="stroke" strokeWidth={line} color="rgba(255, 255, 255, 0.75)" />

            {text.items.map((item, k) => (
              <Group key={k} transform={[{ rotate: (((k + 0.5) * step) * Math.PI) / 180 }]}>
                {shadowText && (
                  <SkiaText
                    x={xc - item.width / 2 + engrave}
                    y={text.fontSize * 0.36 + engrave}
                    text={item.text}
                    font={text.font}
                    color="rgba(0,0,0,0.4)"
                  />
                )}
                <SkiaText x={xc - item.width / 2} y={text.fontSize * 0.36} text={item.text} font={text.font} color={TEXT_COLOR} />
              </Group>
            ))}

            <Path path={shapes.pegs} color="#f4cf6a" />
            <Path path={shapes.pegGlints} color="rgba(255,255,255,0.9)" />

            {/* Buje con una muesca: así se nota que gira */}
            <Circle r={R * HUB * 1.12} color="#3a2506" />
            <Circle r={R * HUB}>
              <RadialGradient c={vec(-R * 0.04, -R * 0.05)} r={R * HUB * 1.2} colors={['#fbe39a', '#d9a43a', '#8a5d10']} />
            </Circle>
            <Rect x={-R * 0.1} y={-R * 0.014} width={R * 0.2} height={R * 0.028} color="rgba(60, 36, 4, 0.8)" />
            <Circle r={R * 0.045} color="#5b3a08" />
          </Group>

          {/* Brillo y volumen: fijos, no giran con el disco */}
          <Circle r={R * SECTORS}>
            <RadialGradient
              c={vec(-R * 0.3, -R * 0.35)}
              r={R * 1.45}
              colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.34)']}
              positions={[0, 0.42, 1]}
            />
          </Circle>

          {/* Bisel dorado con su filo y las bombillas */}
          <Circle r={R * BEZEL} style="stroke" strokeWidth={R * 0.075}>
            <LinearGradient
              start={vec(-R, -R)}
              end={vec(R, R)}
              colors={['#f8dc86', '#c8962b', '#7a520c', '#e6bf58']}
              positions={[0, 0.35, 0.7, 1]}
            />
          </Circle>
          <Circle r={R * SECTORS} style="stroke" strokeWidth={line} color="rgba(40, 24, 0, 0.7)" />
          <Circle r={R} style="stroke" strokeWidth={line} color="rgba(30, 16, 0, 0.75)" />
          {[0, 1].map((group) => (
            <Group key={group} opacity={group === 0 ? bulbsA : bulbsB}>
              {bulbs
                .filter((b) => b.group === group)
                .map((b, i) => (
                  <Group key={i}>
                    <Circle cx={b.x} cy={b.y} r={bulbR * 2} color="rgba(255, 214, 110, 0.35)" />
                    <Circle cx={b.x} cy={b.y} r={bulbR} color="#fff3c4" />
                  </Group>
                ))}
            </Group>
          ))}

          {/* Flecha fija a la derecha: la empujan las clavijas y vuelve de golpe */}
          <Group origin={vec(R * 1.12, 0)} transform={pointerTilt}>
            <Group transform={[{ translateX: R * 0.025 }, { translateY: R * 0.05 }]} opacity={0.4}>
              <Path path={shapes.pointer} color="black">
                <BlurMask blur={R * 0.03} style="normal" />
              </Path>
            </Group>
            <Path path={shapes.pointer}>
              <LinearGradient start={vec(R * 0.8, -R * 0.08)} end={vec(R * 1.13, R * 0.08)} colors={['#fbe39a', '#d9a43a', '#8a5d10']} />
            </Path>
            <Path path={shapes.pointer} style="stroke" strokeWidth={line} strokeJoin="round" color="rgba(40, 24, 0, 0.8)" />
            <Circle cx={R * 1.07} cy={0} r={R * 0.05}>
              <RadialGradient c={vec(R * 1.06, -R * 0.015)} r={R * 0.06} colors={['#ff9a8f', '#d4362a', '#7e1209']} />
            </Circle>
          </Group>
        </Group>
      </Canvas>
    </View>
  );
}
