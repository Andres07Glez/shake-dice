import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Die3D } from '@/components/die-3d';
import { Palette } from '@/constants/dice-theme';
import { rollDie } from '@/lib/dice3d';
import { DiceCount, loadMode, saveMode } from '@/lib/storage';

type OptionProps = {
  count: DiceCount;
  title: string;
  subtitle: string;
  selected: boolean;
  onPress: () => void;
};

function OptionCard({ count, title, subtitle, selected, onPress }: OptionProps) {
  const [values, setValues] = useState<number[]>(count === 1 ? [5] : [3, 6]);
  const [rollKey, setRollKey] = useState(0);

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(selected ? 1.02 : 1, { damping: 14, stiffness: 180 }) }],
  }));

  function handlePress() {
    // Pequeña tirada de vista previa para que la tarjeta se sienta "viva".
    setValues(Array.from({ length: count }, rollDie));
    setRollKey((k) => k + 1);
    onPress();
  }

  return (
    <Animated.View style={scaleStyle}>
      <Pressable
        onPress={handlePress}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={title}
        style={[styles.card, selected && styles.cardSelected]}>
        <View style={styles.preview}>
          {values.map((v, i) => (
            <View key={i} style={styles.previewDie}>
              <Die3D size={58} value={v} rollKey={rollKey} delay={i * 110} haptics={false} />
            </View>
          ))}
        </View>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardSubtitle}>{subtitle}</Text>
        </View>
        <View style={[styles.radio, selected && styles.radioOn]}>
          {selected && <View style={styles.radioDot} />}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function SelectScreen() {
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<DiceCount | null>(null);

  useEffect(() => {
    loadMode().then((mode) => {
      if (mode) setSelected((current) => current ?? mode);
    });
  }, []);

  function choose(count: DiceCount) {
    setSelected(count);
    Haptics.selectionAsync().catch(() => {});
  }

  function start() {
    if (!selected) return;
    saveMode(selected);
    router.push({ pathname: '/roll', params: { dice: String(selected) } });
  }

  return (
    <LinearGradient
      colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]}
      style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.header}>
        <Text style={styles.kicker}>LANZADOR DE DADOS</Text>
        <Text style={styles.title}>¿Con cuántos{'\n'}dados juegas?</Text>
      </View>

      <View style={styles.options} accessibilityRole="radiogroup">
        <OptionCard
          count={1}
          title="1 dado"
          subtitle="Un solo lanzamiento, del 1 al 6"
          selected={selected === 1}
          onPress={() => choose(1)}
        />
        <OptionCard
          count={2}
          title="2 dados"
          subtitle="Dos dados a la vez, suma del 2 al 12"
          selected={selected === 2}
          onPress={() => choose(2)}
        />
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
          colors={selected ? [Palette.gold, Palette.goldDark] : ['#4b5a55', '#3a4642']}
          style={StyleSheet.absoluteFill}
        />
        <Text style={[styles.ctaText, !selected && { color: Palette.textMuted }]}>
          {selected ? 'Continuar' : 'Elige una opción'}
        </Text>
      </Pressable>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20, justifyContent: 'space-between' },
  header: { gap: 10, paddingTop: 12 },
  kicker: { color: Palette.gold, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: Palette.text, fontSize: 36, fontWeight: '800', lineHeight: 42 },
  options: { gap: 16 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 24,
    backgroundColor: Palette.card,
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
  },
  cardSelected: {
    borderColor: Palette.gold,
    backgroundColor: 'rgba(242, 193, 78, 0.10)',
  },
  preview: { flexDirection: 'row', width: 130, justifyContent: 'center' },
  previewDie: { marginHorizontal: -10 },
  cardText: { flex: 1, gap: 4 },
  cardTitle: { color: Palette.text, fontSize: 22, fontWeight: '800' },
  cardSubtitle: { color: Palette.textMuted, fontSize: 13, lineHeight: 18 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Palette.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: Palette.gold },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Palette.gold },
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
