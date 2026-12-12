import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/constants/dice-theme';
import { useStrings } from '@/i18n';
import { Game, GAMES } from '@/lib/games';

function GameCard({ game, index }: { game: Game; index: number }) {
  const t = useStrings();
  const { name, help } = t.games[game.id];
  return (
    <Animated.View entering={FadeInDown.delay(60 + index * 70).duration(320)}>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          router.push({ pathname: '/game', params: { id: game.id } });
        }}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${t.diceCount(game.dice)}. ${help}`}
        style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 }]}>
        <View style={[styles.tile, { backgroundColor: `${game.accent}2e`, borderColor: `${game.accent}88` }]}>
          <Text style={styles.emoji}>{game.emoji}</Text>
        </View>
        <View style={styles.cardText}>
          <View style={styles.titleRow}>
            <Text style={styles.cardTitle}>{name}</Text>
            <View style={[styles.badge, { borderColor: `${game.accent}88` }]}>
              <Text style={[styles.badgeText, { color: game.accent }]}>{t.diceCount(game.dice)}</Text>
            </View>
          </View>
          <Text style={styles.cardHelp}>{help}</Text>
        </View>
        <Text style={[styles.chevron, { color: game.accent }]}>›</Text>
      </Pressable>
    </Animated.View>
  );
}

export default function GamesScreen() {
  const t = useStrings();
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]} style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.gamesScreen.back}
          style={styles.backButton}>
          <Text style={styles.backText}>{t.classicDice}</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.kicker}>{t.gamesScreen.kicker}</Text>
          <Text style={styles.title}>{t.gamesScreen.title}</Text>
          <Text style={styles.subtitle}>{t.gamesScreen.subtitle}</Text>
        </View>

        <View style={styles.list}>
          {GAMES.map((game, i) => (
            <GameCard key={game.id} game={game} index={i} />
          ))}
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 20, gap: 22 },
  backButton: { paddingVertical: 8, alignSelf: 'flex-start' },
  backText: { color: Palette.text, fontSize: 16, fontWeight: '600' },
  header: { gap: 8 },
  kicker: { color: Palette.gold, fontSize: 12, fontWeight: '700', letterSpacing: 3 },
  title: { color: Palette.text, fontSize: 34, fontWeight: '800', lineHeight: 40 },
  subtitle: { color: Palette.textMuted, fontSize: 14, lineHeight: 20 },
  list: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 22,
    backgroundColor: Palette.card,
    borderWidth: 1.5,
    borderColor: Palette.cardBorder,
  },
  tile: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  emoji: { fontSize: 32 },
  cardText: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardTitle: { color: Palette.text, fontSize: 20, fontWeight: '800' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  cardHelp: { color: Palette.textMuted, fontSize: 13, lineHeight: 18 },
  chevron: { fontSize: 30, fontWeight: '700' },
});
