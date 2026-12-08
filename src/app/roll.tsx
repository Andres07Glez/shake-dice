import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DIE_2D_BOX } from '@/components/die-2d';
import { Die } from '@/components/die';
import { Palette } from '@/constants/dice-theme';
import { useDiceSound } from '@/hooks/use-dice-sound';
import { useShake } from '@/hooks/use-shake';
import { rollKind } from '@/lib/dice-kinds';
import { FLAT_FROM_COUNT } from '@/lib/dice3d';
import {
  advantageName,
  evaluateRoll,
  formatEntry,
  notation,
  parseSpec,
  physicalKinds,
  RollResult,
  RollSpec,
} from '@/lib/rpg';
import { HISTORY_LIMIT, loadHistory, RollEntry, saveHistory } from '@/lib/storage';

/** Desglose bajo el total: "4 + 6 + 3", o "17 (descartado 5) + 2" con ventaja o desventaja. */
function breakdownOf(spec: RollSpec, result: RollResult): string | null {
  const mod = spec.modifier === 0 ? '' : spec.modifier > 0 ? `  +  ${spec.modifier}` : `  −  ${-spec.modifier}`;
  if (result.kept !== null) {
    return `${result.parts[result.kept]}  (descartado ${result.parts[1 - result.kept]})${mod}`;
  }
  if (result.parts.length === 1 && !mod) return null;
  return result.parts.join('  +  ') + mod;
}

/**
 * Tamaño del dado y dados por fila: 1, 2 y 3 en una fila (cubos 3D), 4 en 2×2 y 5 y 6 en 3+2 y 3+3
 * (dados planos, ver `FLAT_FROM_COUNT`).
 * `slot` es lo que ocupa cada dado en horizontal, en múltiplos de su tamaño: la caja de `Die3D` mide
 * 1.5, pero con 3 dados se solapa un poco (0.125 a cada lado) para que quepan; la de `Die2D` mide 1.2.
 */
function layoutFor(count: number, width: number) {
  if (count === 1) return { dieSize: Math.min(170, width * 0.42), perRow: 1, slot: 1.5 };
  if (count === 2) return { dieSize: Math.min(124, width * 0.29), perRow: 2, slot: 1.5 };
  if (count < FLAT_FROM_COUNT) {
    return { dieSize: Math.min(100, (width - 40) / (3 * 1.25)), perRow: 3, slot: 1.25 };
  }
  const perRow = count === 4 ? 2 : 3;
  const slot = DIE_2D_BOX.w;
  return { dieSize: Math.min(count === 4 ? 130 : 108, (width - 40) / (perRow * slot)), perRow, slot };
}

/** Posición (en `values` de cada dado) con la que se muestran los dados antes de la primera tirada. */
const INITIAL_INDEX = [4, 2, 0, 3, 1, 5];

type Phase = 'idle' | 'shaking' | 'landing';

/** Tiempo (ms) tras aterrizar en el que se ignora el agitado (lo provocan las vibraciones). */
const SHAKE_COOLDOWN_MS = 1200;

export default function RollScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { dice, sides, mod, adv } = useLocalSearchParams<{
    dice?: string;
    sides?: string;
    mod?: string;
    adv?: string;
  }>();
  // Sin `sides` es el modo clásico (d6 sueltos); con él, una tirada de rol (ver /rpg).
  const rpg = sides !== undefined;
  const spec = useMemo(() => parseSpec({ dice, sides, mod, adv }), [dice, sides, mod, adv]);
  // Dados físicos que hay en la mesa: el d100 son dos y con ventaja se tiran dos d20.
  const kinds = useMemo(() => physicalKinds(spec), [spec]);
  const count = kinds.length;
  const { dieSize, perRow, slot } = layoutFor(count, width);
  const flat = count >= FLAT_FROM_COUNT;

  // `values` = hacia dónde se lanzan los dados; `shown` = resultado ya aterrizado.
  const [values, setValues] = useState<number[]>(() =>
    kinds.map((k, i) => k.values[INITIAL_INDEX[i % INITIAL_INDEX.length] % k.values.length]),
  );
  const [shown, setShown] = useState<number[] | null>(null);
  const [rollKey, setRollKey] = useState(0);
  // idle → (agitando) shaking → landing → idle; el botón salta directamente de idle a landing.
  const [phase, setPhase] = useState<Phase>('idle');
  const rolling = phase !== 'idle';
  const [history, setHistory] = useState<RollEntry[]>([]);

  const { play: playSound, playLoop: playSoundLoop, endLoop: endSoundLoop, muted, toggleMuted } = useDiceSound();
  const phaseRef = useRef<Phase>('idle');
  const ignoreShakeUntil = useRef(0);
  const pending = useRef<number[]>([]);
  const landed = useRef(0);
  const historyRef = useRef<RollEntry[]>([]);

  useEffect(() => {
    loadHistory().then((saved) => {
      historyRef.current = saved;
      setHistory(saved);
    });
  }, []);

  const changePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  /** Sortea el resultado y deja caer los dados (con los rebotes de siempre). */
  const land = useCallback((fromShake = false) => {
    const next = kinds.map(rollKind);
    pending.current = next;
    landed.current = 0;
    setValues(next);
    setRollKey((k) => k + 1);
    changePhase('landing');
    // Viniendo del agitado ya suena el bucle: se deja terminar en lugar de reiniciar el sonido.
    if (fromShake) endSoundLoop();
    else playSound();
  }, [kinds, changePhase, playSound, endSoundLoop]);

  // Botón "Lanzar": tirada completa de una vez.
  const roll = useCallback(() => {
    if (phaseRef.current !== 'idle') return;
    setShown(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    land();
  }, [land]);

  // Agitar el teléfono: los dados vuelan mientras dure la agitación y caen al dejar de agitar.
  const startShake = useCallback(() => {
    if (phaseRef.current !== 'idle') return;
    // Las vibraciones del final de la caída las lee el acelerómetro como una agitación nueva:
    // se ignora cualquier agitado justo después de aterrizar.
    if (Date.now() < ignoreShakeUntil.current) return;
    setShown(null);
    changePhase('shaking');
    playSoundLoop();
  }, [changePhase, playSoundLoop]);

  const stopShake = useCallback(() => {
    if (phaseRef.current !== 'shaking') return;
    land(true);
  }, [land]);

  const handleLanded = useCallback(() => {
    landed.current += 1;
    if (landed.current < count) return;
    const result = pending.current;
    ignoreShakeUntil.current = Date.now() + SHAKE_COOLDOWN_MS;
    changePhase('idle');
    setShown(result);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const entry: RollEntry = rpg
      ? { id: Date.now(), values: result, sides: spec.sides, modifier: spec.modifier, advantage: spec.advantage }
      : { id: Date.now(), values: result };
    const updated = [entry, ...historyRef.current].slice(0, HISTORY_LIMIT);
    historyRef.current = updated;
    setHistory(updated);
    saveHistory(updated);
  }, [count, rpg, spec, changePhase]);

  useShake(startShake, stopShake);

  const result = shown ? evaluateRoll(spec, shown) : null;
  const breakdown = result ? breakdownOf(spec, result) : null;

  return (
    <LinearGradient
      colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]}
      style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Cambiar número de dados"
          style={styles.backButton}>
          <Text style={styles.backText}>‹  Cambiar dados</Text>
        </Pressable>
        <View style={styles.topRight}>
          <Text style={styles.modeText}>
            {rpg
              ? `${notation(spec)}${spec.advantage !== 'none' ? ` · ${advantageName(spec.advantage)}` : ''}`
              : `${count} ${count === 1 ? 'dado' : 'dados'}`}
          </Text>
          <Pressable
            onPress={toggleMuted}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={muted ? 'Activar sonido' : 'Silenciar sonido'}
            style={styles.soundButton}>
            <Text style={styles.soundIcon}>{muted ? '🔇' : '🔊'}</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.table}>
        <View style={styles.felt} />
        <View style={[styles.diceRow, { width: perRow * dieSize * slot + 2 }]}>
          {values.map((v, i) => (
            <View
              key={i}
              style={{
                marginHorizontal: flat ? 0 : -dieSize * ((1.5 - slot) / 2),
                // Con ventaja o desventaja, el d20 que no cuenta se apaga al aterrizar.
                opacity: result && result.kept !== null && result.kept !== i ? 0.4 : 1,
              }}>
              <Die
                kind={kinds[i]}
                flat={flat}
                size={dieSize}
                value={v}
                rollKey={rollKey}
                shaking={phase === 'shaking'}
                delay={i * 130}
                onLanded={handleLanded}
              />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.result} accessibilityLiveRegion="polite">
        {shown ? (
          <Animated.View key={rollKey} entering={ZoomIn.springify().damping(12)} style={styles.resultInner}>
            <Text style={[styles.total, result?.crit === 'max' && styles.totalCrit, result?.crit === 'min' && styles.totalFail]}>
              {result?.total}
            </Text>
            {result?.crit && (
              <Text style={[styles.critText, result.crit === 'min' && styles.totalFail]}>
                {result.crit === 'max' ? '¡Crítico!' : '¡Pifia!'}
              </Text>
            )}
            {breakdown && <Text style={styles.breakdown}>{breakdown}</Text>}
          </Animated.View>
        ) : (
          <Text style={styles.placeholder}>{rolling ? '…' : 'Toca lanzar o agita el teléfono'}</Text>
        )}
      </View>

      {history.length > 0 && (
        <Animated.View entering={FadeIn} style={styles.history}>
          <Text style={styles.historyLabel}>ÚLTIMAS TIRADAS</Text>
          <View style={styles.chips}>
            {history.slice(0, 6).map((entry, i) => (
              <View key={entry.id} style={[styles.chip, i === 0 && styles.chipFirst]}>
                <Text style={styles.chipText}>{formatEntry(entry)}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      )}

      <Pressable
        onPress={roll}
        disabled={rolling}
        accessibilityRole="button"
        accessibilityLabel="Lanzar dados"
        style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.97 }] }]}>
        <LinearGradient
          colors={rolling ? ['#6b6240', '#524a2f'] : [Palette.gold, Palette.goldDark]}
          style={StyleSheet.absoluteFill}
        />
        <Text style={styles.ctaText}>
          {phase === 'shaking' ? 'Agitando…' : phase === 'landing' ? 'Rodando…' : 'Lanzar'}
        </Text>
      </Pressable>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backButton: { paddingVertical: 8 },
  backText: { color: Palette.text, fontSize: 16, fontWeight: '600' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  soundButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.cardBorder,
  },
  soundIcon: { fontSize: 18 },
  modeText: { color: Palette.gold, fontSize: 13, fontWeight: '700', letterSpacing: 1.5 },
  table: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  felt: {
    position: 'absolute',
    width: '120%',
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
  },
  diceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  result: { minHeight: 96, alignItems: 'center', justifyContent: 'center' },
  resultInner: { alignItems: 'center' },
  total: { color: Palette.text, fontSize: 64, fontWeight: '800', lineHeight: 70 },
  totalCrit: { color: Palette.gold },
  totalFail: { color: '#ff7a6e' },
  critText: { color: Palette.gold, fontSize: 16, fontWeight: '800', letterSpacing: 2 },
  breakdown: {
    color: Palette.textMuted,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 1,
    textAlign: 'center',
  },
  placeholder: { color: Palette.textMuted, fontSize: 15 },
  history: { gap: 8, marginBottom: 18 },
  historyLabel: { color: Palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.cardBorder,
  },
  chipFirst: { borderColor: Palette.gold },
  chipText: { color: Palette.text, fontSize: 14, fontWeight: '700' },
  cta: {
    height: 62,
    borderRadius: 31,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { color: '#2b1d00', fontSize: 20, fontWeight: '800', letterSpacing: 1 },
});
