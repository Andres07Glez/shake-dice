import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DIE_2D_BOX, Die2D } from '@/components/die-2d';
import { Die3D } from '@/components/die-3d';
import { Palette } from '@/constants/dice-theme';
import { FLAT_FROM_COUNT, rollDie } from '@/lib/dice3d';
import { DiceCount, loadMode, MAX_DICE, saveMode } from '@/lib/storage';

const OPTIONS = Array.from({ length: MAX_DICE }, (_, i) => (i + 1) as DiceCount);

/** Dados por fila en la vista previa: hasta 3 en una fila y, a partir de 4, repartidos en dos. */
const previewPerRow = (count: number) => (count <= 3 ? count : count === 4 ? 2 : 3);
const previewDieSize = (count: number) => (count < FLAT_FROM_COUNT ? 58 : 56);

const diceLabel = (count: number) => `${count} ${count === 1 ? 'dado' : 'dados'}`;
const rangeLabel = (count: number) =>
  count === 1 ? 'Un solo lanzamiento, del 1 al 6' : `Suma de los ${count} dados, del ${count} al ${count * 6}`;

const rollMany = (count: number) => Array.from({ length: count }, rollDie);

export default function SelectScreen() {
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
    Haptics.selectionAsync().catch(() => {});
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
    <LinearGradient
      colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]}
      style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.header}>
        <Text style={styles.kicker}>LANZADOR DE DADOS</Text>
        <Text style={styles.title}>¿Con cuántos{'\n'}dados juegas?</Text>
      </View>

      <View style={[styles.card, selected !== null && styles.cardSelected]}>
        <Pressable
          onPress={() => previewRoll(shownCount)}
          accessibilityRole="button"
          accessibilityLabel="Lanzar vista previa"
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
                <Die3D
                  key={i}
                  size={dieSize}
                  value={v}
                  rollKey={rollKey}
                  delay={i * 110}
                  haptics={false}
                />
              ),
            )}
          </View>
        </Pressable>

        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>{selected ? diceLabel(selected) : 'Elige cuántos'}</Text>
          <Text style={styles.cardSubtitle}>
            {selected ? rangeLabel(selected) : 'De 1 a 6 dados, según el juego'}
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
                accessibilityLabel={diceLabel(n)}
                style={[styles.pickerButton, on && styles.pickerButtonOn]}>
                <Text style={[styles.pickerText, on && styles.pickerTextOn]}>{n}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push('/rpg')}
          accessibilityRole="button"
          accessibilityLabel="Dados de rol"
          style={({ pressed }) => [styles.rpgLink, pressed && { opacity: 0.7 }]}>
          <Text style={styles.rpgEmoji}>🐉</Text>
          <View style={styles.rpgText}>
            <Text style={styles.rpgTitle}>Dados de rol</Text>
            <Text style={styles.rpgSubtitle}>d4 a d100, modificadores, ventaja y desventaja</Text>
          </View>
          <Text style={styles.rpgChevron}>›</Text>
        </Pressable>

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
            colors={selected ? [Palette.gold, Palette.goldDark] : ['#4b5a55', '#3a4642']}
            style={StyleSheet.absoluteFill}
          />
          <Text style={[styles.ctaText, !selected && { color: Palette.textMuted }]}>
            {selected ? 'Continuar' : 'Elige una opción'}
          </Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, justifyContent: 'space-between' },
  header: { gap: 10, paddingTop: 12 },
  kicker: { color: Palette.gold, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: Palette.text, fontSize: 36, fontWeight: '800', lineHeight: 42 },
  card: {
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: Palette.card,
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
  },
  cardSelected: {
    borderColor: Palette.gold,
    backgroundColor: 'rgba(242, 193, 78, 0.10)',
  },
  preview: { height: 170, alignItems: 'center', justifyContent: 'center' },
  previewDice: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  cardText: { gap: 4, alignItems: 'center' },
  cardTitle: { color: Palette.text, fontSize: 22, fontWeight: '800' },
  cardSubtitle: { color: Palette.textMuted, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  picker: { flexDirection: 'row', justifyContent: 'space-between' },
  pickerButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  pickerButtonOn: { borderColor: Palette.gold, backgroundColor: Palette.gold },
  pickerText: { color: Palette.text, fontSize: 20, fontWeight: '800' },
  pickerTextOn: { color: '#2b1d00' },
  actions: { gap: 12 },
  rpgLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: Palette.card,
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
  },
  rpgEmoji: { fontSize: 26 },
  rpgText: { flex: 1, gap: 2 },
  rpgTitle: { color: Palette.text, fontSize: 16, fontWeight: '800' },
  rpgSubtitle: { color: Palette.textMuted, fontSize: 12 },
  rpgChevron: { color: Palette.gold, fontSize: 28, fontWeight: '700' },
  cta: {
    height: 58,
    borderRadius: 29,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaDisabled: { opacity: 0.8 },
  ctaText: { color: '#2b1d00', fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
});
