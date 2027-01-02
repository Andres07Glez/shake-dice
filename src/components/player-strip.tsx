import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useStrings } from '@/i18n';
import { FARKLE_TARGET, isFinished, Match, roundOf, totals, winners } from '@/lib/match';
import { themed, usePalette } from '@/hooks/use-theme';

type Props = {
  match: Match;
  /** Jugador que está jugando ahora (hasta pasar el turno, no siempre es `match.current`). */
  actor: number;
  accent: string;
  onPress: () => void;
};

/** Franja sobre la mesa: ronda, de quién es el turno y los jugadores con sus puntos. Al tocarla se abre el marcador. */
export function PlayerStrip({ match, actor, accent, onPress }: Props) {
  const palette = usePalette();
  const styles = useStyles();
  const t = useStrings();
  const points = totals(match);
  const finished = isFinished(match);
  const lastRound = match.game === 'farkle' && match.trigger !== null && !finished;

  let status = t.match.turnOf(match.players[actor]);
  if (finished) {
    const won = winners(match);
    status = won.length === 1 ? t.match.winner(match.players[won[0]]) : t.match.tie(won.map((i) => match.players[i]).join(', '));
  } else if (lastRound && match.game === 'farkle' && match.trigger !== null) {
    status = t.match.lastRound(match.players[match.trigger], FARKLE_TARGET);
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={onPress}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`${t.match.openScoreboard}. ${t.match.round(roundOf(match))}. ${status}`}
        style={styles.head}>
        <Text style={styles.round}>{t.match.round(roundOf(match))}</Text>
        <Text style={[styles.status, (finished || lastRound) && { color: palette.accent }]} numberOfLines={1}>
          {status}
        </Text>
        <Text style={[styles.chevron, { color: accent }]}>›</Text>
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {match.players.map((name, i) => {
          const on = i === actor && !finished;
          return (
            <Pressable
              key={i}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityLabel={points ? `${name}: ${t.match.points(points[i])}` : name}
              style={[styles.chip, on && { borderColor: accent, backgroundColor: `${accent}2e` }]}>
              <Text style={[styles.name, on && { color: palette.text }]} numberOfLines={1}>
                {name}
              </Text>
              {points && <Text style={[styles.points, on && { color: accent }]}>{points[i]}</Text>}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  wrap: { gap: 8, paddingTop: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { color: palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  status: { flex: 1, color: palette.text, fontSize: 14, fontWeight: '800' },
  chevron: { fontSize: 22, fontWeight: '700', lineHeight: 22 },
  chips: { gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: palette.card,
  },
  name: { color: palette.textMuted, fontSize: 14, fontWeight: '700', maxWidth: 110 },
  points: { color: palette.text, fontSize: 14, fontWeight: '800' },
}));
