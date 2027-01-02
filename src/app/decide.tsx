import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Die } from '@/components/die';
import { Wheel } from '@/components/wheel';
import { useDiceSound } from '@/hooks/use-dice-sound';
import { useScreenAwake } from '@/hooks/use-screen-awake';
import { useSettings } from '@/hooks/use-settings';
import { SHAKE_COOLDOWN_MS, useShake } from '@/hooks/use-shake';
import { recordOutcomes } from '@/hooks/use-stats';
import { useTickSound } from '@/hooks/use-tick-sound';
import { useStrings } from '@/i18n';
import { notify, selection, thump } from '@/lib/haptics';
import {
  canRollFaces,
  cleanFaces,
  DECIDE_MODES,
  DecideMode,
  DEFAULT_FACES,
  MAX_FACE_LENGTH,
  MAX_FACES,
  MIN_FACES,
  optionColors,
  optionOf,
  rollTarget,
  solidForMode,
  textKind,
} from '@/lib/decide';
import { loadDecide, saveDecide } from '@/lib/storage';
import { ScreenBackground } from '@/components/screen-background';
import { themed, usePalette } from '@/hooks/use-theme';

type Phase = 'idle' | 'shaking' | 'landing';

/**
 * Tirada en curso sobre un dado o ruleta concretos. `key` es el modo y el sólido (otro = dado nuevo);
 * `target` es la cara física (o el sector) a la que se lanzó y `texts` las opciones que había: si se
 * editan, el resultado ya no vale (el dado o la ruleta siguen en pantalla y enseñan los textos nuevos).
 */
type Session = { key: string; n: number; target: number; landed: boolean; texts: string };

const DIE_SIZE = 118;
const RECENT_LIMIT = 6;
/** Altura de la zona del dado: la ruleta, inclinada y con su grosor, necesita más que un dado. */
const STAGE_DIE = 236;
const STAGE_WHEEL = 290;

export default function DecideScreen() {
  const palette = usePalette();
  const styles = useStyles();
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

  // Teclado: dónde está cada campo (para llevarlo a la vista) y cuál se acaba de añadir (para enfocarlo).
  const scrollRef = useRef<ScrollViewInstance>(null);
  const editorY = useRef(0);
  const rowYs = useRef<number[]>([]);
  const focused = useRef(-1);
  const [newRow, setNewRow] = useState(-1);
  // Altura del teclado y de la pantalla. La ventana de Android a veces se encoge sola al salir el teclado y a
  // veces no, así que el relleno de abajo es solo lo que el teclado todavía tapa (ver `keyboardPadding`).
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [heights, setHeights] = useState({ base: 0, now: 0 });
  const keyboardOpen = useRef(false);

  const phaseRef = useRef<Phase>('idle');
  const ignoreShakeUntil = useRef(0);
  const { play: playSound, playLoop: playSoundLoop, endLoop: endSoundLoop, muted, toggleMuted } = useDiceSound();
  const playTick = useTickSound(muted);
  // Hasta que se leen los ajustes no se enseña ni se anota nada (ver `useSettings`).
  const { settings } = useSettings();
  const showHistory = settings?.showHistory === true;
  useScreenAwake(settings?.keepAwake === true);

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
  const solid = useMemo(() => solidForMode(mode, labels.length), [mode, labels.length]);
  const isWheel = solid.shape === 'wheel';
  // La moneda y el sí/no son sólidos 3D; el personalizado es una ruleta con un sector por opción.
  const kind = useMemo(() => (solid.shape === 'wheel' ? null : textKind(solid, labels)), [solid, labels]);
  const colors = useMemo(() => optionColors(labels), [labels]);
  const { width: screenWidth } = useWindowDimensions();
  const wheelRadius = Math.min(142, (screenWidth - 40) / 2 / 1.22);
  const canRoll = mode !== 'custom' || canRollFaces(custom);

  // Cambiar de modo o de sólido da un dado nuevo; editar los textos solo cambia lo que está escrito en él.
  const dieKey = `${mode}|${solid.shape}`;
  const texts = labels.join('\u0001');
  const active = session?.key === dieKey ? session : null;
  const rolling = phase !== 'idle';
  const result =
    active?.landed && active.texts === texts ? labels[optionOf(active.target, labels.length)] : null;

  const changePhase = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  /** Sortea la cara y deja caer el dado. */
  function land(fromShake: boolean) {
    setSession({
      key: dieKey,
      n: (active?.n ?? 0) + 1,
      target: rollTarget(labels.length, solid.faces),
      landed: false,
      texts,
    });
    changePhase('landing');
    // La ruleta no usa el sonido de dados: suena con sus propios clics (`useTickSound`).
    if (isWheel) return;
    // Viniendo del agitado ya suena el bucle: se deja terminar en lugar de reiniciar el sonido.
    if (fromShake) endSoundLoop();
    else playSound();
  }

  function roll() {
    if (phaseRef.current !== 'idle' || !canRoll) return;
    Keyboard.dismiss();
    thump('light');
    land(false);
  }

  function startShake() {
    if (phaseRef.current !== 'idle' || !canRoll || Date.now() < ignoreShakeUntil.current) return;
    setSession((s) => (s ? { ...s, landed: false } : s));
    changePhase('shaking');
    if (!isWheel) playSoundLoop();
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
    // La ruleta no cuenta: sus opciones las escribe el usuario y cambian de una vez a otra.
    if (active && mode !== 'custom') recordOutcomes([{ id: mode, face: optionOf(active.target, labels.length) }]);
    if (active && showHistory) {
      const label = labels[optionOf(active.target, labels.length)];
      setHistory((h) => ({ mode, items: [label, ...(h.mode === mode ? h.items : [])].slice(0, RECENT_LIMIT) }));
    }
    notify('success');
  }

  function chooseMode(next: DecideMode) {
    if (next === mode || rolling) return;
    setMode(next);
    selection();
  }

  /** Lleva el campo que se está editando a la parte de arriba de la zona visible (sobre el teclado). */
  function revealFocused() {
    const row = rowYs.current[focused.current];
    if (row === undefined) scrollRef.current?.scrollToEnd({ animated: true });
    else scrollRef.current?.scrollTo({ y: Math.max(0, editorY.current + row - 90), animated: true });
  }
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      keyboardOpen.current = true;
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardOpen.current = false;
      setKeyboardHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Lo que el teclado tapa del borde inferior. En Android a borde de pantalla, `insets.bottom` ya incluye el teclado
  // (su altura más la barra de navegación): se usa tal cual; si aún no lo incluye, se suma la barra. En iOS el
  // teclado ya cuenta su zona segura. Si la ventana se encoge sola, se resta lo que ya se encogió.
  const overlap =
    keyboardHeight === 0
      ? 0
      : Platform.OS !== 'android'
        ? keyboardHeight
        : insets.bottom >= keyboardHeight
          ? insets.bottom
          : keyboardHeight + insets.bottom;
  const keyboardPadding = Math.max(0, overlap - Math.max(0, heights.base - heights.now));

  // Con el teclado cerrado se anota la altura completa; abierto, solo la actual.
  const onRootLayout = (e: LayoutChangeEvent) => {
    const height = e.nativeEvent.layout.height;
    setHeights((prev) => ({ base: keyboardOpen.current ? prev.base : height, now: height }));
  };
  // Al cambiar la zona visible con el teclado abierto (sale el teclado o se encoge la ventana) se coloca el campo.
  const onScrollLayout = () => {
    if (keyboardOpen.current) setTimeout(revealFocused, 60);
  };

  const setFace = (index: number, text: string) =>
    setCustom((faces) => faces.map((f, i) => (i === index ? text : f)));
  const addFace = () => {
    if (custom.length >= MAX_FACES) return;
    setCustom([...custom, '']);
    setNewRow(custom.length); // la cara nueva toma el foco: se puede escribir sin tocar nada más
    selection();
  };
  const removeFace = (index: number) => {
    setCustom((faces) => (faces.length > MIN_FACES ? faces.filter((_, i) => i !== index) : faces));
    setNewRow(-1);
    selection();
  };

  return (
    <ScreenBackground style={styles.screen}>
      <View style={[styles.flex, { paddingBottom: keyboardPadding }]} onLayout={onRootLayout}>
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          onLayout={onScrollLayout}
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Pressable onPress={Keyboard.dismiss} accessible={false} style={styles.tapArea}>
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

            <View style={[styles.stage, { height: isWheel ? STAGE_WHEEL : STAGE_DIE }]}>
              <View style={styles.felt} />
              {kind ? (
                <Die
                  key={dieKey}
                  kind={kind}
                  flat={false}
                  size={DIE_SIZE}
                  value={active?.target ?? 0}
                  rollKey={active?.n ?? 0}
                  shaking={phase === 'shaking'}
                  onLanded={handleLanded}
                />
              ) : (
                <Wheel
                  key={dieKey}
                  labels={labels}
                  colors={colors}
                  radius={wheelRadius}
                  target={active?.target ?? 0}
                  rollKey={active?.n ?? 0}
                  shaking={phase === 'shaking'}
                  onLanded={handleLanded}
                  onTick={playTick}
                />
              )}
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

            {showHistory && recent.length > 0 && (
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
              <View style={styles.editor} onLayout={(e) => (editorY.current = e.nativeEvent.layout.y)}>
                <Text style={styles.sectionLabel}>{t.decide.facesSection}</Text>
                {custom.map((face, i) => (
                  <View key={i} style={styles.faceRow} onLayout={(e) => (rowYs.current[i] = e.nativeEvent.layout.y)}>
                    <TextInput
                      value={face}
                      onChangeText={(text) => setFace(i, text)}
                      autoFocus={newRow === i}
                      onFocus={() => {
                        focused.current = i;
                        setEditing(true);
                        // Si el teclado ya está abierto (se salta de un campo a otro) no vuelve a avisar.
                        if (Keyboard.isVisible()) setTimeout(revealFocused, 60);
                      }}
                      onBlur={() => setEditing(false)}
                      editable={!rolling}
                      maxLength={MAX_FACE_LENGTH}
                      placeholder={t.decide.faceLabel(i + 1)}
                      placeholderTextColor={palette.textMuted}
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
          </Pressable>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: keyboardHeight > 0 ? 12 : insets.bottom + 20 }]}>
          <Pressable
            onPress={roll}
            disabled={rolling || !canRoll}
            accessibilityRole="button"
            accessibilityLabel={t.rollScreen.rollLabel}
            accessibilityState={{ disabled: rolling || !canRoll }}
            style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.97 }] }]}>
            <LinearGradient
              colors={rolling ? palette.ctaBusy : canRoll ? palette.cta : palette.ctaOff}
              style={StyleSheet.absoluteFill}
            />
            <Text style={[styles.ctaText, !canRoll && !rolling && { color: palette.textMuted }]}>
              {phase === 'shaking' ? t.shaking : phase === 'landing' ? t.rolling : t.roll}
            </Text>
          </Pressable>
        </View>
      </View>
    </ScreenBackground>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 16 },
  // Un toque en cualquier hueco de la pantalla cierra el teclado; lo que se pulsa (campos, botones) sigue funcionando.
  tapArea: { flexGrow: 1, gap: 16 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backButton: { paddingVertical: 8 },
  backText: { color: palette.text, fontSize: 16, fontWeight: '600' },
  soundButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.cardBorder,
  },
  soundIcon: { fontSize: 18 },
  header: { gap: 8 },
  kicker: { color: palette.accent, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: palette.text, fontSize: 34, fontWeight: '800', lineHeight: 40 },
  stage: { alignItems: 'center', justifyContent: 'center' },
  felt: {
    position: 'absolute',
    width: '110%',
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
  },
  result: { minHeight: 64, alignItems: 'center', justifyContent: 'center' },
  resultText: { color: palette.text, fontSize: 44, fontWeight: '800', maxWidth: '100%' },
  placeholder: { color: palette.textMuted, fontSize: 15, textAlign: 'center' },
  history: { gap: 8 },
  sectionLabel: { color: palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.cardBorder,
  },
  chipFirst: { borderColor: palette.accent },
  chipText: { color: palette.text, fontSize: 14, fontWeight: '700' },
  segments: { flexDirection: 'row', gap: 6 },
  segment: {
    flex: 1,
    height: 44,
    paddingHorizontal: 6,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  segmentOn: { borderColor: palette.accent, backgroundColor: palette.accent },
  segmentText: { color: palette.text, fontSize: 13, fontWeight: '700' },
  segmentTextOn: { color: palette.onAccent },
  editor: { gap: 10 },
  faceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    color: palette.text,
    fontSize: 16,
    fontWeight: '600',
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  removeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  removeText: { color: palette.text, fontSize: 14, fontWeight: '700' },
  addButton: {
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: palette.accent,
  },
  addText: { color: palette.accent, fontSize: 15, fontWeight: '800' },
  footer: { paddingHorizontal: 20, paddingTop: 8 },
  cta: {
    borderWidth: palette.ctaBorderWidth,
    borderColor: palette.ctaBorder,
    height: 62,
    borderRadius: 31,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { color: palette.ctaText, fontSize: 20, fontWeight: '800', letterSpacing: 1 },
}));
