import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { PIPS } from '@/components/die-face';
import { THEMES } from '@/constants/themes';
import { useTheme } from '@/hooks/use-theme';
import { glassTint, withAlpha } from '@/lib/colors';
import { DieKind } from '@/lib/dice-kinds';
import { thump } from '@/lib/haptics';

type Props = {
  size: number;
  /** Valor con el que debe quedar el dado al terminar la tirada (1–6, o el de `kind`). */
  value: number;
  /** Dado de rol (d4, d8…): se dibuja como ficha con su número. Sin él, el d6 de puntos de siempre. */
  kind?: DieKind;
  /** Cada vez que cambia (y es > 0) se lanza el dado hacia `value`. */
  rollKey: number;
  /** Retraso en ms antes de empezar (útil para desfasar los dados). */
  delay?: number;
  /** Vibración al rebotar. */
  haptics?: boolean;
  /** Mientras es `true` el dado gira y salta sin caer; la caída llega con el siguiente `rollKey`. */
  shaking?: boolean;
  onLanded?: () => void;
};

/** Caja de layout del dado, en múltiplos de su tamaño (deja sitio al salto y a la sombra). */
export const DIE_2D_BOX = { w: 1.2, h: 1.35 };

const GLOW = require('@/assets/images/glow.png');

const SPIN_MS = 1450;
const FLICKER_MS = 85;
/** Momento (ms desde que empieza la caída) en que se fija la cara definitiva: tras el primer bote. */
const SETTLE_MS = 880;

const randomFace = (kind?: DieKind) =>
  kind
    ? kind.values[Math.floor(Math.random() * kind.values.length)]
    : Math.floor(Math.random() * 6) + 1;

/**
 * Dado plano (2D) con el mismo contrato que `Die3D`, pero casi sin coste de dibujo: son vistas
 * normales. Mientras rueda cambia de cara rápidamente y gira; al caer rebota y se queda en `value`.
 * Se usa cuando hay muchos dados a la vez.
 */
export function Die2D({
  size,
  value,
  kind,
  rollKey,
  delay = 0,
  haptics = true,
  shaking = false,
  onLanded,
}: Props) {
  const rot = useSharedValue(((value * 37) % 30) - 15); // giro (grados)
  const lift = useSharedValue(0); // altura del salto (px)
  const [face, setFace] = useState(value);

  // Un dado que se monta con una tirada en curso (`rollKey > 0`) también se lanza, para que no
  // se quede quieto cuando los demás giran (p. ej. al subir la cantidad de dados).
  const lastKey = useRef(rollKey > 0 ? rollKey - 1 : rollKey);
  const wasShaking = useRef(false);
  const landedRef = useRef(onLanded);
  useEffect(() => {
    landedRef.current = onLanded;
  }, [onLanded]);
  const handleLanded = () => landedRef.current?.();

  // Agitando: gira sin parar, salta y cambia de cara hasta que llega la caída.
  useEffect(() => {
    if (!shaking) return;
    wasShaking.current = true;
    const dir = Math.random() < 0.5 ? -1 : 1;
    rot.set(
      withRepeat(
        withTiming(rot.get() + dir * 360, {
          duration: 480 + Math.random() * 200,
          easing: Easing.linear,
        }),
        -1,
        false,
      ),
    );
    const hop = (h: number, ms: number) =>
      withTiming(size * h, { duration: ms, easing: Easing.inOut(Easing.quad) });
    lift.set(
      withSequence(
        withTiming(size * 0.4, { duration: 250, easing: Easing.out(Easing.quad) }),
        withRepeat(withSequence(hop(0.55, 160), hop(0.25, 160)), -1, false),
      ),
    );
    const id = setInterval(() => setFace(randomFace(kind)), FLICKER_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shaking]);

  // Caída: vuelta y media, tres rebotes y la cara definitiva tras el primero.
  useEffect(() => {
    if (rollKey === lastKey.current) return;
    lastKey.current = rollKey;

    // Si venía agitándose no hay retraso: con `withDelay` se quedaría congelado en el aire. Además ya
    // está girando y en el aire, así que cae desde donde está, sin volver a subir ni girar mucho más
    // rápido, para que agitar y caer se sientan como un solo movimiento.
    const fromShake = wasShaking.current;
    const wait = fromShake ? 0 : delay;
    wasShaking.current = false;

    const base = (Math.random() - 0.5) * 24; // inclinación final aleatoria
    const spins = fromShake ? 1 : 1 + Math.floor(Math.random() * 2);
    const target = Math.ceil((rot.get() - base) / 360) * 360 + base + 360 * spins;
    rot.set(
      withDelay(
        wait,
        withTiming(target, {
          duration: SPIN_MS,
          easing: fromShake ? Easing.out(Easing.quad) : Easing.out(Easing.cubic),
        }),
      ),
    );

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
      ...(fromShake ? [down(380, 'heavy')] : [up(0.5, 430), down(430, 'heavy')]),
      up(0.14, 180),
      down(180, 'medium'),
      up(0.05, 110),
      down(110, 'light', true),
    ];
    lift.set(withDelay(wait, withSequence(steps[0], ...steps.slice(1))));

    // La cara va cambiando mientras rueda y se fija al terminar el primer bote.
    let flicker: ReturnType<typeof setInterval> | undefined;
    const begin = setTimeout(() => {
      flicker = setInterval(() => setFace(randomFace(kind)), FLICKER_MS);
    }, wait);
    const settle = setTimeout(() => {
      clearInterval(flicker);
      setFace(value);
    }, wait + SETTLE_MS);
    return () => {
      clearTimeout(begin);
      clearTimeout(settle);
      clearInterval(flicker);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rollKey]);

  const boxW = size * DIE_2D_BOX.w;
  const boxH = size * DIE_2D_BOX.h;

  const dieStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -lift.get() },
      { rotate: `${rot.get()}deg` },
      { scale: 1 + (lift.get() / size) * 0.3 },
    ],
  }));
  // Luz que el dado de vidrio deja en la mesa y su reflejo: bajan y se apagan cuando el dado sube.
  const glowStyle = useAnimatedStyle(() => ({ opacity: 1 - 0.75 * Math.min(1, lift.get() / (size * 0.5)) }));
  const mirrorStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - lift.get() / (size * 0.6)),
    transform: [{ translateY: lift.get() * 0.5 }],
  }));
  // La sombra del suelo se encoge y se desvanece cuando el dado sube.
  const shadowStyle = useAnimatedStyle(() => {
    const t = Math.min(1, lift.get() / (size * 0.5));
    return { opacity: 0.45 * (1 - 0.6 * t), transform: [{ scaleX: 1 - 0.3 * t }] };
  });

  // Los dados de rol (todos menos el d6) llevan su número en lugar de puntos.
  const numeric = kind !== undefined && kind.shape !== 'cube';
  const bigPip = face === 1;
  const pipR = size * (bigPip ? 0.135 : 0.095);
  const radius = size * 0.2;
  const { die: skin, finish } = useTheme();
  const glass = finish === 'glass';
  // En vidrio, las fichas de rol se tiñen con su color; en los demás temas conservan su acabado de siempre.
  const tint = numeric && glass ? glassTint(kind.colors) : null;
  const look = numeric && !glass ? THEMES.felt.die : skin;
  const faceColors: [string, string, ...string[]] = tint ?? (numeric ? kind.colors : skin.face);
  const mirrorColor = tint ? tint[1] : look.face[0];
  const glowColor = look.glow && (numeric ? withAlpha(kind.colors[0], 0.6) : look.glow);
  const pipColor = (bigPip ? skin.pipOne : skin.pip)[1];

  return (
    <View style={{ width: boxW, height: boxH }} pointerEvents="none">
      <Animated.View
        style={[
          styles.shadow,
          {
            width: size * 0.95,
            height: size * 0.3,
            left: (boxW - size * 0.95) / 2,
            top: boxH / 2 + size * 0.38,
            borderRadius: size,
          },
          shadowStyle,
        ]}
      />
      {glowColor && (
        <Animated.Image
          source={GLOW}
          style={[
            {
              position: 'absolute',
              width: size * 1.15,
              height: size * 0.5,
              left: (boxW - size * 1.15) / 2 + size * 0.08,
              top: boxH / 2 + size * 0.34,
              tintColor: glowColor,
            },
            glowStyle,
          ]}
        />
      )}
      {look.reflection > 0 && (
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: size * 0.9,
              height: size * 0.3,
              left: (boxW - size * 0.9) / 2,
              top: (boxH + size) / 2 + size * 0.02,
            },
            mirrorStyle,
          ]}>
          <LinearGradient
            colors={[mirrorColor, `${mirrorColor}00`]}
            style={[StyleSheet.absoluteFill, { opacity: look.reflection, borderRadius: radius * 0.6 }]}
          />
        </Animated.View>
      )}
      <Animated.View
        style={[
          { position: 'absolute', width: size, height: size, left: (boxW - size) / 2, top: (boxH - size) / 2 },
          dieStyle,
        ]}>
        <View style={[styles.body, { borderRadius: radius }]}>
          <LinearGradient
            colors={faceColors}
            locations={tint ? [0, 0.36, 1] : undefined}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {/* Luz suave en la parte de arriba y sombra en la de abajo, para dar volumen */}
          <LinearGradient
            colors={look.sheen}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
          {look.gloss && (
            <View
              style={{
                position: 'absolute',
                width: size * 1.6,
                height: size * 0.2,
                left: -size * 0.53,
                top: size * 0.14,
                backgroundColor: look.gloss,
                transform: [{ rotate: '-45deg' }],
              }}
            />
          )}
          {numeric && (
            <View style={styles.numberBox}>
              <Text
                style={[styles.number, { fontSize: size * (kind.label(face).length > 1 ? 0.4 : 0.5) }]}
                allowFontScaling={false}>
                {kind.label(face)}
              </Text>
              <Text style={[styles.tag, { fontSize: size * 0.17 }]} allowFontScaling={false}>
                {`d${kind.sides}`}
              </Text>
            </View>
          )}
          {!numeric && PIPS[face].map((cell) => {
            const cx = size / 2 + (-0.24 + (cell % 3) * 0.24) * size;
            const cy = size / 2 + (-0.24 + Math.floor(cell / 3) * 0.24) * size;
            return (
              <View
                key={cell}
                style={[
                  styles.pip,
                  {
                    width: pipR * 2,
                    height: pipR * 2,
                    borderRadius: pipR,
                    left: cx - pipR,
                    top: cy - pipR,
                    backgroundColor: pipColor,
                    // Cerco oscuro para que el punto claro resalte sobre el vidrio.
                    borderWidth: skin.pipHalo ? Math.max(1, pipR * 0.14) : 0,
                    borderColor: skin.pipHalo ?? undefined,
                  },
                ]}>
                <View
                  style={{
                    position: 'absolute',
                    width: pipR * 0.7,
                    height: pipR * 0.7,
                    borderRadius: pipR,
                    left: pipR * 0.35,
                    top: pipR * 0.25,
                    backgroundColor: 'rgba(255,255,255,0.22)',
                  }}
                />
              </View>
            );
          })}
        </View>
        {/* Filo claro hacia dentro y contorno oscuro fino */}
        <View
          style={[
            StyleSheet.absoluteFill,
            styles.outline,
            { borderRadius: radius, borderColor: look.outline },
          ]}
        />
        <View
          style={[
            styles.edge,
            {
              top: size * 0.012,
              left: size * 0.012,
              right: size * 0.012,
              bottom: size * 0.012,
              borderRadius: radius * 0.9,
              borderWidth: Math.max(1, size * 0.014),
              borderColor: look.rim,
            },
          ]}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', backgroundColor: 'black' },
  body: { flex: 1, overflow: 'hidden' },
  pip: { position: 'absolute' },
  numberBox: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  number: {
    color: '#fffdf6',
    fontWeight: '800',
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  tag: { color: 'rgba(255, 253, 246, 0.6)', fontWeight: '700', marginTop: -2 },
  outline: { borderWidth: 1 },
  edge: { position: 'absolute' },
});
