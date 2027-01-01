import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DIE_2D_BOX, Die2D } from '@/components/die-2d';
import { Die3D } from '@/components/die-3d';
import { useStrings } from '@/i18n';
import { selection } from '@/lib/haptics';
import { FLAT_FROM_COUNT, rollDie } from '@/lib/dice3d';
import { DiceCount, loadMode, MAX_DICE, saveMode } from '@/lib/storage';
import { ScreenBackground } from '@/components/screen-background';
import { themed, usePalette } from '@/hooks/use-theme';

const OPTIONS = Array.from({ length: MAX_DICE }, (_, i) => (i + 1) as DiceCount);

/** Dados por fila en la vista previa: 1 y 2 en una fila, 3 en triángulo (2 + 1) y de 4 en adelante repartidos. */
const previewPerRow = (count: number) => (count <= 2 ? count : count === 3 || count === 4 ? 2 : 3);
const previewDieSize = (count: number) => (count === 3 ? 52 : count < FLAT_FROM_COUNT ? 58 : 56);
/** Cuánto se acercan las filas de abajo a la de arriba, en múltiplos del tamaño (solo con cubos 3D). */
const PREVIEW_OVERLAP = 0.4;

const rollMany = (count: number) => Array.from({ length: count }, rollDie);

export default function SelectScreen() {
  const palette = usePalette();
  const styles = useStyles();
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<DiceCount | null>(null);
  // La vista previa enseña los dados de la cantidad elegida (por defecto, la clásica de 2).
  const shownCount = selected ?? 2;
  const [values, setValues] = useState<number[]>(() => [3, 6]);
  const [rollKey, setRollKey] = useState(0);

  useEffect(() => {
    loadMode().then((mode) => {
      if (!mode) return;
      setSelected((current) => current ?? mode);
      setValues(rollMany(mode));
    });
  }, []);

  function previewRoll(count: number) {
    setValues(rollMany(count));
    setRollKey((k) => k + 1);
  }

  function choose(count: DiceCount) {
    setSelected(count);
    previewRoll(count);
    selection();
  }

  function start() {
    if (!selected) return;
    saveMode(selected);
    router.push({ pathname: '/roll', params: { dice: String(selected) } });
  }

  const perRow = previewPerRow(shownCount);
  const dieSize = previewDieSize(shownCount);
  const flat = shownCount >= FLAT_FROM_COUNT;

  return (
    <ScreenBackground
      style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.header}>
        <View style={styles.kickerRow}>
          <Text style={styles.kicker}>{t.select.kicker}</Text>
          <View style={styles.headerButtons}>
            <Pressable
              onPress={() => router.push('/stats')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t.select.statsLabel}
              style={({ pressed }) => [styles.settingsButton, pressed && { opacity: 0.7 }]}>
              <Text style={styles.settingsIcon}>📊</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/settings')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t.select.settingsLabel}
              style={({ pressed }) => [styles.settingsButton, pressed && { opacity: 0.7 }]}>
              <Text style={styles.settingsIcon}>⚙️</Text>
            </Pressable>
          </View>
        </View>
        <Text style={styles.title}>{t.select.title}</Text>
      </View>

      <View style={[styles.card, selected !== null && styles.cardSelected]}>
        <Pressable
          onPress={() => previewRoll(shownCount)}
          accessibilityRole="button"
          accessibilityLabel={t.previewRoll}
          style={styles.preview}>
          <View
            style={[
              styles.previewDice,
              { width: perRow * dieSize * (flat ? DIE_2D_BOX.w : 1.5) + 2 },
            ]}>
            {values.slice(0, shownCount).map((v, i) =>
              flat ? (
                <Die2D
                  key={i}
                  size={dieSize}
                  value={v}
                  rollKey={rollKey}
                  delay={i * 110}
                  haptics={false}
                />
              ) : (
                <View key={i} style={{ marginTop: i >= perRow ? -dieSize * PREVIEW_OVERLAP : 0 }}>
                  <Die3D size={dieSize} value={v} rollKey={rollKey} delay={i * 110} haptics={false} />
                </View>
              ),
            )}
          </View>
        </Pressable>

        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>{selected ? t.diceCount(selected) : t.select.chooseCount}</Text>
          <Text style={styles.cardSubtitle}>
            {selected ? t.select.range(selected) : t.select.chooseHint}
          </Text>
        </View>

        <View style={styles.picker} accessibilityRole="radiogroup">
          {OPTIONS.map((n) => {
            const on = selected === n;
            return (
              <Pressable
                key={n}
                onPress={() => choose(n)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t.diceCount(n)}
                style={[styles.pickerButton, on && styles.pickerButtonOn]}>
                <Text style={[styles.pickerText, on && styles.pickerTextOn]}>{n}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.actions}>
        <View style={styles.links}>
          <Pressable
            onPress={() => router.push('/games')}
            accessibilityRole="button"
            accessibilityLabel={t.select.gamesLabel}
            style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}>
            <Text style={styles.linkEmoji}>🎲</Text>
            <Text style={styles.linkTitle} numberOfLines={1} adjustsFontSizeToFit>
              {t.select.gamesTitle}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/rpg')}
            accessibilityRole="button"
            accessibilityLabel={t.select.rpgLabel}
            style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}>
            <Text style={styles.linkEmoji}>🐉</Text>
            <Text style={styles.linkTitle} numberOfLines={1} adjustsFontSizeToFit>
              {t.select.rpgTitle}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/decide')}
            accessibilityRole="button"
            accessibilityLabel={t.select.decideLabel}
            style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}>
            <Text style={styles.linkEmoji}>🪙</Text>
            <Text style={styles.linkTitle} numberOfLines={1} adjustsFontSizeToFit>
              {t.select.decideTitle}
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={start}
          disabled={!selected}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.cta,
            !selected && styles.ctaDisabled,
            pressed && { transform: [{ scale: 0.97 }] },
          ]}>
          <LinearGradient
            colors={selected ? palette.cta : palette.ctaOff}
            style={StyleSheet.absoluteFill}
          />
          <Text style={[styles.ctaText, !selected && { color: palette.textMuted }]}>
            {selected ? t.continue : t.select.pickOption}
          </Text>
        </Pressable>
      </View>
    </ScreenBackground>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, justifyContent: 'space-between' },
  header: { gap: 10, paddingTop: 12 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Los márgenes negativos dejan la fila tan alta como el texto, para no alargar una pantalla sin scroll.
  settingsButton: { width: 36, height: 36, marginVertical: -12, alignItems: 'center', justifyContent: 'center' },
  settingsIcon: { fontSize: 22 },
  headerButtons: { flexDirection: 'row', gap: 10 },
  kicker: { color: palette.accent, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: palette.text, fontSize: 36, fontWeight: '800', lineHeight: 42 },
  card: {
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: palette.card,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
  },
  cardSelected: {
    borderColor: palette.accent,
    backgroundColor: palette.accentSoft,
  },
  preview: { height: 170, alignItems: 'center', justifyContent: 'center' },
  previewDice: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  cardText: { gap: 4, alignItems: 'center' },
  cardTitle: { color: palette.text, fontSize: 22, fontWeight: '800' },
  cardSubtitle: { color: palette.textMuted, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  picker: { flexDirection: 'row', justifyContent: 'space-between' },
  pickerButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  pickerButtonOn: { borderColor: palette.accent, backgroundColor: palette.accent },
  pickerText: { color: palette.text, fontSize: 20, fontWeight: '800' },
  pickerTextOn: { color: palette.onAccent },
  actions: { gap: 12 },
  links: { flexDirection: 'row', gap: 10 },
  link: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 18,
    backgroundColor: palette.card,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
  },
  linkEmoji: { fontSize: 24 },
  linkTitle: { flexShrink: 1, color: palette.text, fontSize: 16, fontWeight: '800' },
  cta: {
    borderWidth: palette.ctaBorderWidth,
    borderColor: palette.ctaBorder,
    height: 58,
    borderRadius: 29,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaDisabled: { opacity: 0.8 },
  ctaText: { color: palette.ctaText, fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
}));
