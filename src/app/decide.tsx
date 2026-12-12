import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Die2D } from '@/components/die-2d';
import { Palette } from '@/constants/dice-theme';
import { useDiceSound } from '@/hooks/use-dice-sound';
import { SHAKE_COOLDOWN_MS, useShake } from '@/hooks/use-shake';
import { useStrings } from '@/i18n';
import {
  canRollFaces,
  cleanFaces,
  DECIDE_MODES,
  DecideMode,
  DEFAULT_FACES,
  MAX_FACE_LENGTH,
  MAX_FACES,
  MIN_FACES,
  rollFace,
  tileKind,
} from '@/lib/decide';
import { loadDecide, saveDecide } from '@/lib/storage';

type Phase = 'idle' | 'shaking' | 'landing';

/** Tirada en curso sobre un dado concreto: si el dado cambia (otro modo, otras caras) deja de valer. */
type Session = { key: string; n: number; target: number; landed: boolean };

const DIE_SIZE = 130;
const RECENT_LIMIT = 6;

export default function DecideScreen() {
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<DecideMode>('coin');
  const [custom, setCustom] = useState<string[]>(DEFAULT_FACES);
  const [loaded, setLoaded] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [editing, setEditing] = useState(false);
  // Las últimas tiradas son de un modo concreto: al cambiar de modo empieza una lista nueva.
  const [history, setHistory] = useState<{ mode: DecideMode; items: string[] }>({ mode: 'coin', items: [] });
  const recent = history.mode === mode ? history.items : [];

  const phaseRef = useRef<Phase>('idle');
  const ignoreShakeUntil = useRef(0);
  const { play: playSound, playLoop: playSoundLoop, endLoop: endSoundLoop, muted, toggleMuted } = useDiceSound();

  // Recupera lo último que se configuró y, después, lo va guardando.
  useEffect(() => {
    loadDecide().then((saved) => {
      if (saved) {
        setMode(saved.mode);
        setCustom(saved.faces);
      }
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) saveDecide({ mode, faces: custom });
  }, [loaded, mode, custom]);

  const labels = useMemo(
    () =>
      mode === 'coin'
        ? [t.decide.heads, t.decide.tails]
        : mode === 'yesno'
          ? [t.decide.yes, t.decide.no]
          : cleanFaces(custom),
    [mode, custom, t],
  );
  const kind = useMemo(() => tileKind(mode, labels), [mode, labels]);
  const canRoll = mode !== 'custom' || canRollFaces(custom);

  // Cambiar de modo o de caras da un dado nuevo (se dibuja con un "?" y sin tirada).
  const dieKey = `${mode}|${labels.join('\u0001')}`;
  const active = session?.key === dieKey ? session : null;
  const rolling = phase !== 'idle';
  const result = active?.landed ? labels[active.target] : null;

  const changePhase = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  /** Sortea la cara y deja caer el dado. */
  function land(fromShake: boolean) {
    setSession({ key: dieKey, n: (active?.n ?? 0) + 1, target: rollFace(labels.length), landed: false });
    changePhase('landing');
    // Viniendo del agitado ya suena el bucle: se deja terminar en lugar de reiniciar el sonido.
    if (fromShake) endSoundLoop();
    else playSound();
  }

  function roll() {
    if (phaseRef.current !== 'idle' || !canRoll) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    land(false);
  }

  function startShake() {
    if (phaseRef.current !== 'idle' || !canRoll || Date.now() < ignoreShakeUntil.current) return;
    setSession((s) => (s ? { ...s, landed: false } : s));
    changePhase('shaking');
    playSoundLoop();
  }
  function stopShake() {
    if (phaseRef.current === 'shaking') land(true);
  }
  // Al escribir una cara el teléfono se mueve: sin agitado mientras hay un campo en edición.
  useShake(startShake, stopShake, !editing);

  function handleLanded() {
    ignoreShakeUntil.current = Date.now() + SHAKE_COOLDOWN_MS;
    changePhase('idle');
    setSession((s) => (s ? { ...s, landed: true } : s));
    if (active) {
      const label = labels[active.target];
      setHistory((h) => ({ mode, items: [label, ...(h.mode === mode ? h.items : [])].slice(0, RECENT_LIMIT) }));
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  function chooseMode(next: DecideMode) {
    if (next === mode || rolling) return;
    setMode(next);
    Haptics.selectionAsync().catch(() => {});
  }

  const setFace = (index: number, text: string) =>
    setCustom((faces) => faces.map((f, i) => (i === index ? text : f)));
  const addFace = () => {
    setCustom((faces) => (faces.length < MAX_FACES ? [...faces, ''] : faces));
    Haptics.selectionAsync().catch(() => {});
  };
  const removeFace = (index: number) => {
    setCustom((faces) => (faces.length > MIN_FACES ? faces.filter((_, i) => i !== index) : faces));
    Haptics.selectionAsync().catch(() => {});
  };

  return (
    <LinearGradient colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]} style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t.decide.backLabel}
              style={styles.backButton}>
              <Text style={styles.backText}>{t.classicDice}</Text>
            </Pressable>
            <Pressable
              onPress={toggleMuted}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={muted ? t.muteOff : t.muteOn}
              style={styles.soundButton}>
              <Text style={styles.soundIcon}>{muted ? '🔇' : '🔊'}</Text>
            </Pressable>
          </View>

          <View style={styles.header}>
            <Text style={styles.kicker}>{t.decide.kicker}</Text>
            <Text style={styles.title}>{t.decide.title}</Text>
          </View>

          <View style={styles.stage}>
            <View style={styles.felt} />
            <Die2D
              key={dieKey}
              kind={kind}
              size={DIE_SIZE}
              value={active?.target ?? -1}
              rollKey={active?.n ?? 0}
              shaking={phase === 'shaking'}
              onLanded={handleLanded}
            />
          </View>

          <View style={styles.result} accessibilityLiveRegion="polite">
            {result !== null ? (
              <Animated.Text
                key={active?.n}
                entering={ZoomIn.springify().damping(12)}
                style={styles.resultText}
                numberOfLines={1}
                adjustsFontSizeToFit
                accessibilityLabel={t.decide.resultLabel(result)}>
                {result}
              </Animated.Text>
            ) : (
              <Text style={styles.placeholder}>
                {rolling ? '…' : canRoll ? t.tapToRoll : t.decide.needTwo}
              </Text>
            )}
          </View>

          {recent.length > 0 && (
            <Animated.View entering={FadeIn} style={styles.history}>
              <Text style={styles.sectionLabel}>{t.rollScreen.recent}</Text>
              <View style={styles.chips}>
                {recent.map((label, i) => (
                  <View key={`${i}-${label}`} style={[styles.chip, i === 0 && styles.chipFirst]}>
                    <Text style={styles.chipText}>{label}</Text>
                  </View>
                ))}
              </View>
            </Animated.View>
          )}

          <View style={styles.segments} accessibilityRole="radiogroup">
            {DECIDE_MODES.map((option) => {
              const on = mode === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => chooseMode(option)}
                  disabled={rolling}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on, disabled: rolling }}
                  style={[styles.segment, on && styles.segmentOn, rolling && !on && { opacity: 0.5 }]}>
                  <Text style={[styles.segmentText, on && styles.segmentTextOn]} numberOfLines={1}>
                    {t.decide.modes[option]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {mode === 'custom' && (
            <View style={styles.editor}>
              <Text style={styles.sectionLabel}>{t.decide.facesSection}</Text>
              {custom.map((face, i) => (
                <View key={i} style={styles.faceRow}>
                  <TextInput
                    value={face}
                    onChangeText={(text) => setFace(i, text)}
                    onFocus={() => setEditing(true)}
                    onBlur={() => setEditing(false)}
                    editable={!rolling}
                    maxLength={MAX_FACE_LENGTH}
                    placeholder={t.decide.faceLabel(i + 1)}
                    placeholderTextColor={Palette.textMuted}
                    returnKeyType="done"
                    autoCorrect={false}
                    accessibilityLabel={t.decide.faceLabel(i + 1)}
                    style={styles.input}
                  />
                  <Pressable
                    onPress={() => removeFace(i)}
                    disabled={rolling || custom.length <= MIN_FACES}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={t.decide.removeFace(i + 1)}
                    accessibilityState={{ disabled: rolling || custom.length <= MIN_FACES }}
                    style={[styles.removeButton, (rolling || custom.length <= MIN_FACES) && { opacity: 0.35 }]}>
                    <Text style={styles.removeText}>✕</Text>
                  </Pressable>
                </View>
              ))}
              {custom.length < MAX_FACES && (
                <Pressable
                  onPress={addFace}
                  disabled={rolling}
                  accessibilityRole="button"
                  accessibilityLabel={t.decide.addFace}
                  style={[styles.addButton, rolling && { opacity: 0.5 }]}>
                  <Text style={styles.addText}>{`+  ${t.decide.addFace}`}</Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
          <Pressable
            onPress={roll}
            disabled={rolling || !canRoll}
            accessibilityRole="button"
            accessibilityLabel={t.rollScreen.rollLabel}
            accessibilityState={{ disabled: rolling || !canRoll }}
            style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.97 }] }]}>
            <LinearGradient
              colors={rolling ? ['#6b6240', '#524a2f'] : canRoll ? [Palette.gold, Palette.goldDark] : ['#4b5a55', '#3a4642']}
              style={StyleSheet.absoluteFill}
            />
            <Text style={[styles.ctaText, !canRoll && !rolling && { color: Palette.textMuted }]}>
              {phase === 'shaking' ? t.shaking : phase === 'landing' ? t.rolling : t.roll}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 16, gap: 16 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backButton: { paddingVertical: 8 },
  backText: { color: Palette.text, fontSize: 16, fontWeight: '600' },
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
  header: { gap: 8 },
  kicker: { color: Palette.gold, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: Palette.text, fontSize: 34, fontWeight: '800', lineHeight: 40 },
  stage: { height: 210, alignItems: 'center', justifyContent: 'center' },
  felt: {
    position: 'absolute',
    width: '110%',
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
  },
  result: { minHeight: 64, alignItems: 'center', justifyContent: 'center' },
  resultText: { color: Palette.text, fontSize: 44, fontWeight: '800', maxWidth: '100%' },
  placeholder: { color: Palette.textMuted, fontSize: 15, textAlign: 'center' },
  history: { gap: 8 },
  sectionLabel: { color: Palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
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
  segments: { flexDirection: 'row', gap: 6 },
  segment: {
    flex: 1,
    height: 44,
    paddingHorizontal: 6,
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
  editor: { gap: 10 },
  faceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    color: Palette.text,
    fontSize: 16,
    fontWeight: '600',
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  removeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  removeText: { color: Palette.text, fontSize: 14, fontWeight: '700' },
  addButton: {
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Palette.gold,
  },
  addText: { color: Palette.gold, fontSize: 15, fontWeight: '800' },
  footer: { paddingHorizontal: 20, paddingTop: 8 },
  cta: {
    height: 62,
    borderRadius: 31,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { color: '#2b1d00', fontSize: 20, fontWeight: '800', letterSpacing: 1 },
});
