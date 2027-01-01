import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Strings, useStrings } from '@/i18n';
import { selection } from '@/lib/haptics';
import {
  categoryScore,
  FARKLE_TARGET,
  isFinished,
  LOWER_CATEGORIES,
  Match,
  totals,
  UPPER_BONUS_AT,
  UPPER_CATEGORIES,
  winners,
  YahtzeeCategory,
  yahtzeeTotals,
} from '@/lib/match';
import { themed, usePalette } from '@/hooks/use-theme';

type Props = {
  visible: boolean;
  match: Match;
  actor: number;
  accent: string;
  /**
   * Dados de la jugada que se está apuntando (Generala). Con ellos, las casillas abiertas del jugador de turno
   * enseñan lo que valdrían y se pueden tocar; sin ellos el marcador solo se mira.
   */
  pickValues: number[] | null;
  onScore: (category: YahtzeeCategory, points: number) => void;
  onRestart: () => void;
  onClose: () => void;
};

const LABEL_WIDTH = 124;
const MIN_COLUMN = 62;

const isUpper = (c: YahtzeeCategory): c is (typeof UPPER_CATEGORIES)[number] =>
  (UPPER_CATEGORIES as readonly string[]).includes(c);

/** Las jugadas de la parte baja comparten nombre con las combinaciones del panel (mismo id). */
const categoryName = (t: Strings, c: YahtzeeCategory) => (isUpper(c) ? t.match.upper[c] : t.combos[c]);

/** Marcador de la partida; sirve también para apuntar una jugada de Generala. El contenido se monta al abrirlo. */
export function ScoreSheet({ visible, ...rest }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={rest.onClose}>
      {visible && <Body {...rest} />}
    </Modal>
  );
}

function Body({ match, actor, accent, pickValues, onScore, onRestart, onClose }: Omit<Props, 'visible'>) {
  const palette = usePalette();
  const styles = useStyles();
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<YahtzeeCategory | null>(null);
  const [confirming, setConfirming] = useState(false);
  const finished = isFinished(match);
  const picking = pickValues !== null && match.game === 'yahtzee' && !finished;

  let title = t.match.scoreboard;
  let subtitle: string | null = null;
  if (finished) {
    const won = winners(match);
    title = won.length === 1 ? t.match.winner(match.players[won[0]]) : t.match.tie(won.map((i) => match.players[i]).join(', '));
  } else if (picking) {
    subtitle = t.match.pickPrompt;
  } else if (match.game === 'farkle') {
    subtitle = t.match.farkleGoal(FARKLE_TARGET);
  }

  // Con la partida acabada no hay nada que perder; a medias se pide confirmación.
  function restart() {
    if (finished) onRestart();
    else setConfirming(true);
  }

  const pickedPoints = picked && pickValues ? categoryScore(picked, pickValues) : 0;

  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t.match.close} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.grabber} />
        <Text style={[styles.title, finished && { color: palette.accent }]}>{title}</Text>
        {subtitle !== null && <Text style={styles.subtitle}>{subtitle}</Text>}

        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          {match.game === 'yahtzee' ? (
            <YahtzeeTable
              match={match}
              actor={actor}
              accent={accent}
              pickValues={picking ? pickValues : null}
              picked={picked}
              onPick={(c) => {
                selection();
                setPicked(c);
              }}
            />
          ) : (
            <RankList match={match} actor={actor} accent={accent} />
          )}
        </ScrollView>

        <View style={styles.footer}>
          {picking ? (
            <>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.7 }]}>
                <Text style={styles.secondaryText}>{t.match.cancel}</Text>
              </Pressable>
              <Pressable
                onPress={() => picked && onScore(picked, pickedPoints)}
                disabled={!picked}
                accessibilityRole="button"
                style={({ pressed }) => [styles.primary, pressed && { transform: [{ scale: 0.97 }] }]}>
                <LinearGradient
                  colors={picked ? palette.cta : palette.ctaOff}
                  style={StyleSheet.absoluteFill}
                />
                <Text style={[styles.primaryText, !picked && { color: palette.textMuted }]} numberOfLines={1}>
                  {picked ? t.match.scoreIn(pickedPoints, categoryName(t, picked)) : t.match.pickFirst}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                onPress={restart}
                accessibilityRole="button"
                style={({ pressed }) => [finished ? styles.primary : styles.secondary, pressed && { opacity: 0.8 }]}>
                {finished && <LinearGradient colors={palette.cta} style={StyleSheet.absoluteFill} />}
                <Text style={finished ? styles.primaryText : styles.secondaryText}>{t.match.restart}</Text>
              </Pressable>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                style={({ pressed }) => [finished ? styles.secondary : styles.primary, pressed && { opacity: 0.8 }]}>
                {!finished && <LinearGradient colors={palette.cta} style={StyleSheet.absoluteFill} />}
                <Text style={finished ? styles.secondaryText : styles.primaryText}>{t.match.close}</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>

      <ConfirmDialog
        visible={confirming}
        icon="🔄"
        title={t.match.restartTitle}
        body={t.match.restartBody}
        cancelLabel={t.match.cancel}
        confirmLabel={t.match.restartConfirm}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onRestart();
        }}
      />
    </View>
  );
}

/** Farkle: jugadores de mayor a menor puntuación, con su avance hacia la meta. En los demás juegos, el orden de turno. */
function RankList({ match, actor, accent }: { match: Match; actor: number; accent: string }) {
  const styles = useStyles();
  const t = useStrings();
  const points = totals(match);
  const finished = isFinished(match);
  const order = match.players.map((name, i) => ({ name, i }));
  if (points) order.sort((a, b) => points[b.i] - points[a.i] || a.i - b.i);

  return (
    <View style={styles.list}>
      {!points && <Text style={styles.label}>{t.match.order}</Text>}
      {order.map(({ name, i }, rank) => {
        const on = i === actor && !finished;
        return (
          <View key={i} style={[styles.rankRow, on && { borderColor: accent, backgroundColor: `${accent}1f` }]}>
            <Text style={styles.rank}>{points ? rank + 1 : i + 1}</Text>
            <View style={styles.rankText}>
              <View style={styles.rankLine}>
                <Text style={styles.rankName} numberOfLines={1}>
                  {name}
                </Text>
                {on && <Text style={[styles.turnTag, { color: accent }]}>{t.match.youAreNext}</Text>}
                {points && <Text style={styles.rankPoints}>{points[i]}</Text>}
              </View>
              {points && (
                <View style={styles.bar}>
                  <View
                    style={[styles.barFill, { backgroundColor: accent, width: `${Math.min(100, (points[i] / FARKLE_TARGET) * 100)}%` }]}
                  />
                </View>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

type TableProps = {
  match: Match;
  actor: number;
  accent: string;
  pickValues: number[] | null;
  picked: YahtzeeCategory | null;
  onPick: (category: YahtzeeCategory) => void;
};

/** Hoja de Generala: una fila por categoría y una columna por jugador (se desplaza si no caben). */
function YahtzeeTable({ match, actor, accent, pickValues, picked, onPick }: TableProps) {
  const palette = usePalette();
  const styles = useStyles();
  const t = useStrings();
  const { width } = useWindowDimensions();
  if (match.game !== 'yahtzee') return null;

  const n = match.players.length;
  const column = Math.max(MIN_COLUMN, Math.floor((width - 40 - LABEL_WIDTH) / n));
  const sums = match.cards.map(yahtzeeTotals);
  const finished = isFinished(match);

  const tint = (i: number) => (i === actor && !finished ? { backgroundColor: `${accent}1f` } : null);

  const cell = (i: number, category: YahtzeeCategory) => {
    const value = match.cards[i][category];
    if (value !== undefined) return <Text style={styles.cellValue}>{value}</Text>;
    if (pickValues && i === actor) {
      const on = picked === category;
      return (
        <Pressable
          onPress={() => onPick(category)}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
          accessibilityLabel={`${categoryName(t, category)}: ${categoryScore(category, pickValues)}`}
          style={[styles.pick, on && { backgroundColor: palette.accent, borderColor: palette.accent }]}>
          <Text style={[styles.pickText, on && { color: palette.onAccent }]}>{categoryScore(category, pickValues)}</Text>
        </Pressable>
      );
    }
    return <Text style={styles.cellEmpty}>·</Text>;
  };

  const row = (label: string, render: (i: number) => ReactNode, key: string, strong = false) => (
    <View key={key} style={styles.tableRow}>
      <Text style={[styles.rowLabel, strong && styles.rowLabelStrong]} numberOfLines={1}>
        {label}
      </Text>
      {match.players.map((_, i) => (
        <View key={i} style={[styles.cell, { width: column }, tint(i)]}>
          {render(i)}
        </View>
      ))}
    </View>
  );

  const categoryRows = (list: readonly YahtzeeCategory[]) =>
    list.map((c) => row(categoryName(t, c), (i) => cell(i, c), c));

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View>
        <View style={styles.tableRow}>
          <Text style={[styles.rowLabel, styles.label]}>{t.match.upperSection.toUpperCase()}</Text>
          {match.players.map((name, i) => (
            <View key={i} style={[styles.cell, { width: column }, tint(i)]}>
              <Text style={[styles.head, i === actor && !finished && { color: accent }]} numberOfLines={1}>
                {name}
              </Text>
            </View>
          ))}
        </View>
        {categoryRows(UPPER_CATEGORIES)}
        {row(
          t.match.bonus,
          (i) => (
            <Text style={[styles.cellValue, sums[i].bonus > 0 && { color: palette.accent }]}>
              {sums[i].bonus > 0 ? `+${sums[i].bonus}` : sums[i].upperDone ? '0' : `${sums[i].upper}/${UPPER_BONUS_AT}`}
            </Text>
          ),
          'bonus',
        )}
        <View style={styles.divider} />
        {categoryRows(LOWER_CATEGORIES)}
        <View style={styles.divider} />
        {row(t.match.total, (i) => <Text style={[styles.cellValue, styles.totalValue]}>{sums[i].total}</Text>, 'total', true)}
      </View>
    </ScrollView>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  sheet: {
    maxHeight: '88%',
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 10,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: palette.sheet,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: palette.cardBorder,
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: palette.cardBorder },
  title: { color: palette.text, fontSize: 24, fontWeight: '800' },
  subtitle: { color: palette.textMuted, fontSize: 13, lineHeight: 18 },
  body: { flexGrow: 0 },
  footer: { flexDirection: 'row', gap: 12, paddingTop: 6 },
  primary: { flex: 1.6, height: 54, borderRadius: 27, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  primaryText: { color: palette.ctaText, fontSize: 16, fontWeight: '800' },
  secondary: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: palette.card,
  },
  secondaryText: { color: palette.text, fontSize: 16, fontWeight: '800' },
  label: { color: palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  list: { gap: 10, paddingBottom: 4 },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: palette.card,
  },
  rank: { width: 22, color: palette.textMuted, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  rankText: { flex: 1, gap: 8 },
  rankLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rankName: { flexShrink: 1, color: palette.text, fontSize: 17, fontWeight: '800' },
  turnTag: { flex: 1, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  rankPoints: { color: palette.text, fontSize: 18, fontWeight: '800', marginLeft: 'auto' },
  bar: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.1)', overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  tableRow: { flexDirection: 'row', alignItems: 'center', minHeight: 38 },
  rowLabel: { width: LABEL_WIDTH, color: palette.text, fontSize: 14, fontWeight: '600', paddingRight: 8 },
  rowLabelStrong: { fontWeight: '800' },
  cell: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingVertical: 3 },
  head: { color: palette.text, fontSize: 13, fontWeight: '800', paddingHorizontal: 4 },
  cellValue: { color: palette.text, fontSize: 15, fontWeight: '700' },
  totalValue: { color: palette.accent, fontSize: 17, fontWeight: '800' },
  cellEmpty: { color: palette.cardBorder, fontSize: 18 },
  pick: {
    minWidth: 44,
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: palette.accent,
    backgroundColor: palette.accentSoft,
  },
  pickText: { color: palette.accent, fontSize: 14, fontWeight: '800' },
  divider: { height: 1, backgroundColor: palette.cardBorder, marginVertical: 4 },
}));
