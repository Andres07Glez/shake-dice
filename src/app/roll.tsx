import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Die3D } from '@/components/die-3d';
import { Palette } from '@/constants/dice-theme';
import { useDiceSound } from '@/hooks/use-dice-sound';
import { useShake } from '@/hooks/use-shake';
import { rollDie } from '@/lib/dice3d';
import { HISTORY_LIMIT, loadHistory, RollEntry, saveHistory } from '@/lib/storage';

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export default function RollScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { dice } = useLocalSearchParams<{ dice?: string }>();
  const count = dice === '2' ? 2 : 1;
  const dieSize = count === 1 ? Math.min(170, width * 0.42) : Math.min(124, width * 0.29);

  // `values` = hacia dónde se lanzan los dados; `shown` = resultado ya aterrizado.
  const [values, setValues] = useState<number[]>(() => [5, 3].slice(0, count));
  const [shown, setShown] = useState<number[] | null>(null);
  const [rollKey, setRollKey] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [history, setHistory] = useState<RollEntry[]>([]);

  const { play: playSound, muted, toggleMuted } = useDiceSound();
  const rollingRef = useRef(false);
  const pending = useRef<number[]>([]);
  const landed = useRef(0);

  useEffect(() => {
    loadHistory().then(setHistory);
  }, []);

  const roll = useCallback(() => {
    if (rollingRef.current) return;
    rollingRef.current = true;
    const next = Array.from({ length: count }, rollDie);
    pending.current = next;
    landed.current = 0;
    setShown(null);
    setValues(next);
    setRollKey((k) => k + 1);
    setRolling(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    playSound();
  }, [count, playSound]);

  const handleLanded = useCallback(() => {
    landed.current += 1;
    if (landed.current < count) return;
    const result = pending.current;
    rollingRef.current = false;
    setRolling(false);
    setShown(result);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setHistory((prev) => {
      const updated = [{ id: Date.now(), values: result }, ...prev].slice(0, HISTORY_LIMIT);
      saveHistory(updated);
      return updated;
    });
  }, [count]);

  useShake(roll);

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
          <Text style={styles.modeText}>{count === 1 ? '1 dado' : '2 dados'}</Text>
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
        <View style={styles.diceRow}>
          {values.map((v, i) => (
            <Die3D
              key={i}
              size={dieSize}
              value={v}
              rollKey={rollKey}
              delay={i * 130}
              onLanded={handleLanded}
            />
          ))}
        </View>
      </View>

      <View style={styles.result} accessibilityLiveRegion="polite">
        {shown ? (
          <Animated.View key={rollKey} entering={ZoomIn.springify().damping(12)} style={styles.resultInner}>
            <Text style={styles.total}>{sum(shown)}</Text>
            {count === 2 && <Text style={styles.breakdown}>{shown.join('  +  ')}</Text>}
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
                <Text style={styles.chipText}>
                  {entry.values.length === 2
                    ? `${entry.values[0]}+${entry.values[1]}=${sum(entry.values)}`
                    : String(entry.values[0])}
                </Text>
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
        <Text style={styles.ctaText}>{rolling ? 'Rodando…' : 'Lanzar'}</Text>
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
  diceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  result: { minHeight: 96, alignItems: 'center', justifyContent: 'center' },
  resultInner: { alignItems: 'center' },
  total: { color: Palette.text, fontSize: 64, fontWeight: '800', lineHeight: 70 },
  breakdown: { color: Palette.textMuted, fontSize: 18, fontWeight: '600', letterSpacing: 1 },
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
