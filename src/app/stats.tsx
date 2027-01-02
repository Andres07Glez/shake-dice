import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { resetStats, useStats } from '@/hooks/use-stats';
import { Strings, useStrings } from '@/i18n';
import { notify, selection } from '@/lib/haptics';
import { STAT_IDS, StatId, totalOf, Verdict, verdictOf } from '@/lib/stats';
import { ScreenBackground } from '@/components/screen-background';
import { themed, usePalette } from '@/hooks/use-theme';

/** Nombre del contador: los dados van como "d6"; la moneda y el sí/no, como en `/decide`. */
const nameOf = (t: Strings, id: StatId) =>
  id === 'coin' ? t.decide.modes.coin : id === 'yesno' ? t.decide.modes.yesno : id;

/** Texto de cada fila. */
const faceLabel = (t: Strings, id: StatId, face: number) => {
  if (id === 'coin') return face === 0 ? t.decide.heads : t.decide.tails;
  if (id === 'yesno') return face === 0 ? t.decide.yes : t.decide.no;
  return String(face + 1);
};

/** El veredicto lleva icono y texto, no solo color. */
function VerdictCard({ verdict }: { verdict: Verdict }) {
  const palette = usePalette();
  const styles = useStyles();
  const t = useStrings();
  const { icon, title, help, color } =
    verdict.kind === 'fair'
      ? { icon: '✅', title: t.stats.fair, help: t.stats.fairHelp, color: '#7fd6a4' }
      : verdict.kind === 'uneven'
        ? { icon: '⚠️', title: t.stats.uneven, help: t.stats.unevenHelp, color: palette.accent }
        : { icon: '⏳', title: t.stats.few, help: t.stats.fewHelp(verdict.missing), color: palette.text };
  return (
    <View style={styles.verdict}>
      <Text style={styles.verdictIcon}>{icon}</Text>
      <View style={styles.verdictText}>
        <Text style={[styles.verdictTitle, { color }]}>{title}</Text>
        <Text style={styles.help}>{help}</Text>
      </View>
    </View>
  );
}

/**
 * Barras de frecuencia, una por cara: el número y el porcentaje van escritos en cada fila y una raya marca
 * lo que saldría con un dado perfecto.
 */
function FrequencyChart({ id, counts }: { id: StatId; counts: number[] }) {
  const styles = useStyles();
  const t = useStrings();
  const total = totalOf(counts);
  const expected = total / counts.length;
  const top = Math.max(...counts, expected);
  return (
    <View style={styles.chart}>
      {counts.map((count, face) => {
        const label = faceLabel(t, id, face);
        const percent = Math.round((count / total) * 100);
        return (
          <View key={face} style={styles.row} accessible accessibilityLabel={t.stats.rowLabel(label, count, percent)}>
            <Text style={styles.face} numberOfLines={1}>
              {label}
            </Text>
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${(count / top) * 100}%` }]} />
              <View style={[styles.expected, { left: `${(expected / top) * 100}%` }]} />
            </View>
            <Text style={styles.count} numberOfLines={1}>
              {count}
              <Text style={styles.percent}>{` · ${percent} %`}</Text>
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export default function StatsScreen() {
  const styles = useStyles();
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const stats = useStats();
  const [chosen, setChosen] = useState<StatId | null>(null);
  const [confirming, setConfirming] = useState(false);

  const ids = stats ? STAT_IDS.filter((id) => stats[id] && totalOf(stats[id]) > 0) : [];
  // Sin elegir nada (o si se borró lo elegido) se enseña el contador con más resultados.
  const busiest = ids.reduce<StatId | null>((best, id) => (!best || totalOf(stats![id]!) > totalOf(stats![best]!) ? id : best), null);
  const selected = chosen && ids.includes(chosen) ? chosen : busiest;
  const counts = selected ? stats?.[selected] : undefined;

  function clear() {
    setConfirming(false);
    notify('success');
    resetStats();
  }

  return (
    <ScreenBackground style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.stats.backLabel}
          style={styles.backButton}>
          <Text style={styles.backText}>{t.stats.back}</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.kicker}>{t.stats.kicker}</Text>
          <Text style={styles.title}>{t.stats.title}</Text>
        </View>

        {stats && !selected && (
          <View style={styles.card}>
            <Text style={styles.empty}>{t.stats.empty}</Text>
          </View>
        )}

        {selected && counts && (
          <>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {ids.map((id) => {
                const on = id === selected;
                return (
                  <Pressable
                    key={id}
                    onPress={() => {
                      selection();
                      setChosen(id);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    style={[styles.chip, on && styles.chipOn]}>
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{nameOf(t, id)}</Text>
                  </Pressable>
                );
              })}
            </View>

            <VerdictCard verdict={verdictOf(counts)} />

            <View style={styles.card}>
              <Text style={styles.total}>{t.stats.total(totalOf(counts))}</Text>
              <FrequencyChart id={selected} counts={counts} />
              <Text style={styles.help}>
                {t.stats.expected}
                {selected === 'd10' ? ` ${t.stats.d100Note}` : ''}
              </Text>
            </View>

            <Pressable
              onPress={() => setConfirming(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.clearButton, pressed && { opacity: 0.7 }]}>
              <Text style={styles.clearText}>{t.stats.clear}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirming}
        icon="🗑️"
        title={t.stats.clearTitle}
        body={t.stats.clearBody}
        cancelLabel={t.stats.cancel}
        confirmLabel={t.stats.clearConfirm}
        onCancel={() => setConfirming(false)}
        onConfirm={clear}
      />
    </ScreenBackground>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  screen: { flexGrow: 1, paddingHorizontal: 20, gap: 18 },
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
  empty: { color: palette.textMuted, fontSize: 15, lineHeight: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minWidth: 52,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  chipOn: { borderColor: palette.accent, backgroundColor: palette.accent },
  chipText: { color: palette.text, fontSize: 15, fontWeight: '800' },
  chipTextOn: { color: palette.onAccent },
  verdict: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 22,
    backgroundColor: palette.card,
    borderWidth: 1.5,
    borderColor: palette.cardBorder,
  },
  verdictIcon: { fontSize: 26 },
  verdictText: { flex: 1, gap: 4 },
  verdictTitle: { fontSize: 18, fontWeight: '800' },
  help: { color: palette.textMuted, fontSize: 13, lineHeight: 18 },
  total: { color: palette.text, fontSize: 18, fontWeight: '800' },
  chart: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 22 },
  face: { width: 40, color: palette.text, fontSize: 14, fontWeight: '700' },
  track: { flex: 1, height: 14, justifyContent: 'center' },
  // Base recta a la izquierda y extremo redondeado, como en cualquier barra.
  bar: { height: 14, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: palette.accentDark },
  expected: { position: 'absolute', top: -3, bottom: -3, width: 2, marginLeft: -1, backgroundColor: palette.text },
  count: { width: 76, color: palette.text, fontSize: 13, fontWeight: '800', textAlign: 'right' },
  percent: { color: palette.textMuted, fontWeight: '600' },
  clearButton: { paddingVertical: 12, alignItems: 'center' },
  clearText: { color: '#ff8f84', fontSize: 16, fontWeight: '700' },
}));
