import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/constants/dice-theme';
import { usePlayers } from '@/hooks/use-players';
import { useStrings } from '@/i18n';
import { selection } from '@/lib/haptics';
import { MAX_NAME_LENGTH, MAX_PLAYERS, MIN_MATCH_PLAYERS } from '@/lib/match';

const COUNTS = Array.from({ length: MAX_PLAYERS }, (_, i) => i + 1);

/** Quién juega: cuántos y cómo se llaman. Con 2 o más, los juegos llevan turnos y marcador. */
export default function PlayersScreen() {
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const { names, setCount, setName } = usePlayers();
  const count = names?.length ?? null;
  const match = count !== null && count >= MIN_MATCH_PLAYERS;

  function chooseCount(n: number) {
    selection();
    setCount(n);
  }

  return (
    <LinearGradient colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}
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
          <View style={styles.card}>
            <Text style={styles.label}>{t.players.namesTitle}</Text>
            {names.map((name, i) => (
              <TextInput
                key={i}
                value={name}
                onChangeText={(text) => setName(i, text)}
                maxLength={MAX_NAME_LENGTH}
                placeholder={t.players.defaultName(i + 1)}
                placeholderTextColor={Palette.textMuted}
                accessibilityLabel={t.players.nameLabel(i + 1)}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="done"
                selectionColor={Palette.gold}
                style={styles.input}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1, paddingHorizontal: 20, gap: 22 },
  backButton: { paddingVertical: 8, alignSelf: 'flex-start' },
  backText: { color: Palette.text, fontSize: 16, fontWeight: '600' },
  header: { gap: 8 },
  kicker: { color: Palette.gold, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: Palette.text, fontSize: 34, fontWeight: '800', lineHeight: 40 },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 22,
    backgroundColor: Palette.card,
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
  },
  cardTitle: { color: Palette.text, fontSize: 18, fontWeight: '800' },
  help: { color: Palette.textMuted, fontSize: 13, lineHeight: 18 },
  label: { color: Palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  segments: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  segmentOn: { borderColor: Palette.gold, backgroundColor: Palette.gold },
  segmentText: { color: Palette.text, fontSize: 16, fontWeight: '800' },
  segmentTextOn: { color: '#2b1d00' },
  input: {
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    color: Palette.text,
    fontSize: 17,
    fontWeight: '600',
  },
});
