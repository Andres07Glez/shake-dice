import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Die } from '@/components/die';
import { Palette } from '@/constants/dice-theme';
import { kindsForSides, rollKind } from '@/lib/dice-kinds';
import {
  Advantage,
  advantageName,
  clampSpec,
  maxCount,
  MAX_MODIFIER,
  MIN_MODIFIER,
  notation,
  RollSpec,
  RPG_SIDES,
} from '@/lib/rpg';
import { loadRpgSpec, saveRpgSpec } from '@/lib/storage';

const DEFAULT_SPEC: RollSpec = { sides: 20, count: 1, modifier: 0, advantage: 'none' };

const ADVANTAGE_OPTIONS: { value: Advantage; label: string }[] = [
  { value: 'none', label: 'Normal' },
  { value: 'adv', label: 'Ventaja' },
  { value: 'dis', label: 'Desventaja' },
];

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Retraso (ms) hasta que, manteniendo pulsado, el botón empieza a repetirse, y cada cuánto lo hace. */
const HOLD_DELAY_MS = 450;
const HOLD_REPEAT_MS = 85;

type StepperProps = {
  label: string;
  value: string;
  disabled?: boolean;
  canMinus: boolean;
  canPlus: boolean;
  onStep: (delta: number) => void;
};

/** Contador con − y +; manteniendo pulsado sigue sumando o restando. */
function Stepper({ label, value, disabled = false, canMinus, canPlus, onStep }: StepperProps) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Cada pulsación tiene su número: un bucle de repetición solo sigue vivo mientras sea el de la
  // pulsación actual, así que no puede quedar uno huérfano sumando por su cuenta.
  const hold = useRef(0);
  // Qué botones pueden dar un paso ahora mismo (se lee dentro del bucle, que se creó con valores viejos).
  const allowed = useRef({ minus: canMinus, plus: canPlus });
  useEffect(() => {
    allowed.current = { minus: canMinus && !disabled, plus: canPlus && !disabled };
  }, [canMinus, canPlus, disabled]);

  const stop = useCallback(() => {
    hold.current += 1;
    clearTimeout(timer.current);
  }, []);
  useEffect(() => stop, [stop]);

  const start = (delta: number) => {
    stop();
    const id = hold.current;
    onStep(delta);
    Haptics.selectionAsync().catch(() => {});
    const repeat = () => {
      const can = delta < 0 ? allowed.current.minus : allowed.current.plus;
      if (hold.current !== id || !can) return; // soltado, otra pulsación o tope alcanzado
      onStep(delta);
      timer.current = setTimeout(repeat, HOLD_REPEAT_MS);
    };
    timer.current = setTimeout(repeat, HOLD_DELAY_MS);
  };

  // Los botones no se desactivan en los topes: un `Pressable` desactivado a mitad de pulsación deja
  // de avisar de que se suelta el dedo. En el tope solo se atenúan y los pasos no hacen nada.
  const button = (delta: number, symbol: string, enabled: boolean) => (
    <Pressable
      onPressIn={() => !disabled && start(delta)}
      onPressOut={stop}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || !enabled }}
      accessibilityLabel={`${delta < 0 ? 'Menos' : 'Más'} ${label.toLowerCase()}`}
      style={[styles.stepButton, (disabled || !enabled) && styles.stepButtonOff]}>
      <Text style={styles.stepSymbol}>{symbol}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.stepper, disabled && { opacity: 0.45 }]}>
      <Text style={styles.sectionLabel}>{label}</Text>
      <View style={styles.stepRow}>
        {button(-1, '−', canMinus)}
        <Text style={styles.stepValue}>{value}</Text>
        {button(1, '+', canPlus)}
      </View>
    </View>
  );
}

export default function RpgScreen() {
  const insets = useSafeAreaInsets();
  const [spec, setSpec] = useState<RollSpec>(DEFAULT_SPEC);
  const [values, setValues] = useState<number[]>(() => kindsForSides(DEFAULT_SPEC.sides).map((k) => k.values[k.values.length - 1]));
  const [rollKey, setRollKey] = useState(0);

  const kinds = kindsForSides(spec.sides);
  const d20 = spec.sides === 20;
  const withAdvantage = spec.advantage !== 'none';

  // Recupera la última tirada configurada.
  useEffect(() => {
    loadRpgSpec().then((saved) => {
      if (!saved) return;
      setSpec(saved);
      setValues(kindsForSides(saved.sides).map(rollKind));
    });
  }, []);

  function previewRoll(sides: number) {
    setValues(kindsForSides(sides).map(rollKind));
    setRollKey((k) => k + 1);
  }

  function chooseSides(sides: (typeof RPG_SIDES)[number]) {
    if (sides === spec.sides) return;
    setSpec((s) => clampSpec({ ...s, sides }));
    previewRoll(sides);
    Haptics.selectionAsync().catch(() => {});
  }

  function chooseAdvantage(advantage: Advantage) {
    setSpec((s) => clampSpec({ ...s, advantage }));
    Haptics.selectionAsync().catch(() => {});
  }

  const stepCount = useCallback(
    (delta: number) => setSpec((s) => clampSpec({ ...s, count: s.count + delta })),
    [],
  );
  const stepModifier = useCallback(
    (delta: number) => setSpec((s) => clampSpec({ ...s, modifier: s.modifier + delta })),
    [],
  );

  function start() {
    saveRpgSpec(spec);
    router.push({
      pathname: '/roll',
      params: {
        sides: String(spec.sides),
        dice: String(spec.count),
        mod: String(spec.modifier),
        adv: spec.advantage,
      },
    });
  }

  const previewSize = 70;

  return (
    <LinearGradient
      colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]}
      style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Volver a los dados clásicos"
          style={styles.backButton}>
          <Text style={styles.backText}>‹  Dados clásicos</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.kicker}>DADOS DE ROL</Text>
          <Text style={styles.title}>Prepara{'\n'}tu tirada</Text>
        </View>

        <View style={styles.card}>
          <Pressable
            onPress={() => previewRoll(spec.sides)}
            accessibilityRole="button"
            accessibilityLabel="Lanzar vista previa"
            style={styles.preview}>
            <View style={styles.previewDice}>
              {kinds.map((kind, i) => (
                <Die
                  key={`${kind.id}-${i}`}
                  kind={kind}
                  flat={false}
                  size={previewSize}
                  value={values[i] ?? kind.values[0]}
                  rollKey={rollKey}
                  delay={i * 110}
                  haptics={false}
                />
              ))}
            </View>
          </Pressable>

          <View style={styles.cardText}>
            <Text style={styles.notation}>{notation(spec)}</Text>
            {withAdvantage && <Text style={styles.cardSubtitle}>{`Con ${advantageName(spec.advantage)}`}</Text>}
          </View>

          <View style={styles.sidesRow} accessibilityRole="radiogroup">
            {RPG_SIDES.map((n) => {
              const on = spec.sides === n;
              return (
                <Pressable
                  key={n}
                  onPress={() => chooseSides(n)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`Dado de ${n} caras`}
                  style={[styles.sidesButton, on && styles.sidesButtonOn]}>
                  <Text style={[styles.sidesText, on && styles.sidesTextOn]}>{`d${n}`}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.steppers}>
            <Stepper
              label="Cantidad"
              value={String(spec.count)}
              disabled={withAdvantage}
              canMinus={spec.count > 1}
              canPlus={spec.count < maxCount(spec.sides)}
              onStep={stepCount}
            />
            <Stepper
              label="Modificador"
              value={signed(spec.modifier)}
              canMinus={spec.modifier > MIN_MODIFIER}
              canPlus={spec.modifier < MAX_MODIFIER}
              onStep={stepModifier}
            />
          </View>

          <View style={[d20 ? null : { opacity: 0.4 }]}>
            <Text style={styles.sectionLabel}>VENTAJA / DESVENTAJA · SOLO D20</Text>
            <View style={styles.segments} accessibilityRole="radiogroup">
              {ADVANTAGE_OPTIONS.map((option) => {
                const on = spec.advantage === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => chooseAdvantage(option.value)}
                    disabled={!d20}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on, disabled: !d20 }}
                    style={[styles.segment, on && styles.segmentOn]}>
                    <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <Pressable
          onPress={start}
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.97 }] }]}>
          <LinearGradient colors={[Palette.gold, Palette.goldDark]} style={StyleSheet.absoluteFill} />
          <Text style={styles.ctaText}>Continuar</Text>
        </Pressable>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, gap: 18, justifyContent: 'space-between' },
  backButton: { paddingVertical: 8, alignSelf: 'flex-start' },
  backText: { color: Palette.text, fontSize: 16, fontWeight: '600' },
  header: { gap: 8 },
  kicker: { color: Palette.gold, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: Palette.text, fontSize: 34, fontWeight: '800', lineHeight: 40 },
  card: {
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: 'rgba(242, 193, 78, 0.10)',
    borderWidth: 1.5,
    borderColor: Palette.gold,
  },
  preview: { height: 150, alignItems: 'center', justifyContent: 'center' },
  previewDice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  cardText: { gap: 2, alignItems: 'center' },
  notation: { color: Palette.text, fontSize: 28, fontWeight: '800', letterSpacing: 1 },
  cardSubtitle: { color: Palette.textMuted, fontSize: 13 },
  sidesRow: { flexDirection: 'row', gap: 6 },
  sidesButton: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  sidesButtonOn: { borderColor: Palette.gold, backgroundColor: Palette.gold },
  sidesText: { color: Palette.text, fontSize: 14, fontWeight: '800' },
  sidesTextOn: { color: '#2b1d00' },
  steppers: { flexDirection: 'row', gap: 12 },
  stepper: { flex: 1, gap: 8 },
  sectionLabel: { color: Palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  stepButtonOff: { opacity: 0.35 },
  stepSymbol: { color: Palette.text, fontSize: 24, fontWeight: '700', lineHeight: 28 },
  stepValue: { color: Palette.text, fontSize: 24, fontWeight: '800', minWidth: 48, textAlign: 'center' },
  segments: { flexDirection: 'row', gap: 6, marginTop: 8 },
  segment: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  segmentOn: { borderColor: Palette.gold, backgroundColor: Palette.gold },
  segmentText: { color: Palette.text, fontSize: 13, fontWeight: '700' },
  segmentTextOn: { color: '#2b1d00' },
  cta: {
    height: 58,
    borderRadius: 29,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { color: '#2b1d00', fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
});
