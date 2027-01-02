import { router } from 'expo-router';
import { useRef } from 'react';
import {
  Keyboard,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { usePlayers } from '@/hooks/use-players';
import { useStrings } from '@/i18n';
import { selection } from '@/lib/haptics';
import { MAX_NAME_LENGTH, MAX_PLAYERS, MIN_MATCH_PLAYERS } from '@/lib/match';
import { ScreenBackground } from '@/components/screen-background';
import { themed, usePalette } from '@/hooks/use-theme';

const COUNTS = Array.from({ length: MAX_PLAYERS }, (_, i) => i + 1);

/** Quién juega: cuántos y cómo se llaman. Con 2 o más, los juegos llevan turnos y marcador. */
export default function PlayersScreen() {
  const palette = usePalette();
  const styles = useStyles();
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const { names, setCount, setName } = usePlayers();
  const count = names?.length ?? null;
  const match = count !== null && count >= MIN_MATCH_PLAYERS;

  // Teclado: el contenido acaba sobre él y el campo que se edita se lleva a la vista (si no, el teclado lo tapa).
  const keyboard = useKeyboardInset();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const namesY = useRef(0);
  const rowYs = useRef<number[]>([]);
  const focused = useRef(-1);

  function revealFocused() {
    const row = rowYs.current[focused.current];
    if (row === undefined) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, namesY.current + row - 90), animated: true });
  }
  // Al cambiar la zona visible con el teclado abierto (sale el teclado o se encoge la ventana) se coloca el campo.
  const onScrollLayout = () => {
    if (keyboard.open.current) setTimeout(revealFocused, 60);
  };
  const onNamesLayout = (e: LayoutChangeEvent) => {
    namesY.current = e.nativeEvent.layout.y;
  };

  function chooseCount(n: number) {
    selection();
    setCount(n);
  }

  return (
    <ScreenBackground style={{ flex: 1 }}>
      <View style={{ flex: 1, paddingBottom: keyboard.padding }} onLayout={keyboard.onRootLayout}>
        <ScrollView
          ref={scrollRef}
          onLayout={onScrollLayout}
          contentContainerStyle={[
            styles.screen,
            { paddingTop: insets.top + 12, paddingBottom: keyboard.visible ? 16 : insets.bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t.players.backLabel}
            style={styles.backButton}>
            <Text style={styles.backText}>{t.players.back}</Text>
          </Pressable>
  
          <View style={styles.header}>
            <Text style={styles.kicker}>{t.players.kicker}</Text>
            <Text style={styles.title}>{t.players.title}</Text>
          </View>
  
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t.players.countTitle}</Text>
            <View style={styles.segments} accessibilityRole="radiogroup">
              {COUNTS.map((n) => {
                const on = count === n;
                return (
                  <Pressable
                    key={n}
                    onPress={() => chooseCount(n)}
                    disabled={count === null}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={t.players.count(n)}
                    style={[styles.segment, on && styles.segmentOn]}>
                    <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{n}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.help}>{match ? t.players.matchHelp : t.players.soloHelp}</Text>
          </View>
  
          {names && match && (
            <View style={styles.card} onLayout={onNamesLayout}>
              <Text style={styles.label}>{t.players.namesTitle}</Text>
              {names.map((name, i) => (
                <TextInput
                  key={i}
                  value={name}
                  onChangeText={(text) => setName(i, text)}
                  onLayout={(e) => {
                    rowYs.current[i] = e.nativeEvent.layout.y;
                  }}
                  onFocus={() => {
                    focused.current = i;
                    // Si el teclado ya está abierto (se salta de un campo a otro) no vuelve a avisar.
                    if (Keyboard.isVisible()) setTimeout(revealFocused, 60);
                  }}
                  maxLength={MAX_NAME_LENGTH}
                  placeholder={t.players.defaultName(i + 1)}
                  placeholderTextColor={palette.textMuted}
                  accessibilityLabel={t.players.nameLabel(i + 1)}
                  autoCapitalize="words"
                  autoCorrect={false}
                  returnKeyType="done"
                  selectionColor={palette.accent}
                  style={styles.input}
                />
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    </ScreenBackground>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  screen: { flexGrow: 1, paddingHorizontal: 20, gap: 22 },
  backButton: { paddingVertical: 8, alignSelf: 'flex-start' },
  backText: { color: palette.text, fontSize: 16, fontWeight: '600' },
  header: { gap: 8 },
  kicker: { color: palette.accent, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: palette.text, fontSize: 34, fontWeight: '800', lineHeight: 40 },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 22,
    backgroundColor: palette.card,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
  },
  cardTitle: { color: palette.text, fontSize: 18, fontWeight: '800' },
  help: { color: palette.textMuted, fontSize: 13, lineHeight: 18 },
  label: { color: palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  segments: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  segmentOn: { borderColor: palette.accent, backgroundColor: palette.accent },
  segmentText: { color: palette.text, fontSize: 16, fontWeight: '800' },
  segmentTextOn: { color: palette.onAccent },
  input: {
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    color: palette.text,
    fontSize: 17,
    fontWeight: '600',
  },
}));
