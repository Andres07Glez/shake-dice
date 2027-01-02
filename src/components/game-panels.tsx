import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { useStrings } from '@/i18n';
import {
  catanDots,
  catanHot,
  farkleKeepable,
  farkleScore,
  Game,
  GameTurn,
  isDouble,
  JAIL_DOUBLES,
  YAHTZEE_ROLLS,
  yahtzeeCombos,
} from '@/lib/games';
import { TOKEN } from '@/constants/themes';
import { themed, usePalette } from '@/hooks/use-theme';

const DANGER = '#ff7a6e';

type Props = {
  game: Game;
  values: number[];
  held: boolean[];
  turn: GameTurn;
  /** Los dados están en el aire. */
  rolling: boolean;
  /** Cambia con cada tirada para repetir la animación de entrada. */
  rollKey: number;
  /** Hay una partida con marcador: los puntos del turno ya se apuntan solos. */
  tracked?: boolean;
};

/** Zona de resultado de cada juego, bajo la mesa. */
export function GamePanel({ game, ...rest }: Props) {
  switch (game.id) {
    case 'catan':
      return <CatanPanel {...rest} />;
    case 'monopoly':
      return <MonopolyPanel {...rest} />;
    case 'yahtzee':
      return <YahtzeePanel game={game} {...rest} />;
    case 'farkle':
      return <FarklePanel game={game} {...rest} />;
  }
}

type PanelProps = Omit<Props, 'game'>;

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** Texto de ayuda mientras no hay resultado que enseñar. */
function Placeholder({ rolling }: { rolling: boolean }) {
  const styles = useStyles();
  const t = useStrings();
  return <Text style={styles.placeholder}>{rolling ? '…' : t.tapToRoll}</Text>;
}

/** Ficha numerada como las de Catán: el número y los puntos de probabilidad (rojos en el 6 y el 8). */
function CatanPanel({ values, turn, rolling, rollKey }: PanelProps) {
  const styles = useStyles();
  const t = useStrings();
  if (!turn.shown) return <Placeholder rolling={rolling} />;
  const total = sum(values);
  const hot = catanHot(total);
  const robber = total === 7;
  return (
    <Animated.View key={rollKey} entering={ZoomIn.springify().damping(12)} style={styles.center}>
      <View style={styles.token}>
        <LinearGradient colors={[TOKEN.light, TOKEN.dark]} style={StyleSheet.absoluteFill} />
        <Text style={[styles.tokenNumber, hot && { color: TOKEN.hot }]}>{total}</Text>
        {!robber && (
          <View style={styles.dots}>
            {Array.from({ length: catanDots(total) }, (_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: hot ? TOKEN.hot : TOKEN.ink }]} />
            ))}
          </View>
        )}
        {robber && <Text style={styles.tokenRobber}>🦹</Text>}
      </View>
      <Text style={[styles.note, robber && styles.noteGold]}>
        {robber ? t.panels.catanRobber : t.panels.catanProduce}
      </Text>
    </Animated.View>
  );
}

function MonopolyPanel({ values, turn, rolling, rollKey }: PanelProps) {
  const palette = usePalette();
  const styles = useStyles();
  const t = useStrings();
  const jail = turn.streak >= JAIL_DOUBLES;
  const doubles = turn.shown && isDouble(values) && !jail;
  const total = sum(values);
  return (
    <View style={styles.center}>
      {turn.shown ? (
        <Animated.View key={rollKey} entering={ZoomIn.springify().damping(12)} style={styles.center}>
          <Text style={[styles.total, jail && { color: DANGER }]}>{total}</Text>
          <Text style={[styles.note, (doubles || jail) && styles.noteGold, jail && { color: DANGER }]}>
            {jail ? t.panels.monopolyJail : doubles ? t.panels.monopolyDoubles : t.panels.monopolyMove(total)}
          </Text>
        </Animated.View>
      ) : (
        <Placeholder rolling={rolling} />
      )}
      <View style={styles.streakRow} accessibilityLabel={t.panels.doublesLabel(turn.streak, JAIL_DOUBLES)}>
        <Text style={styles.label}>{t.panels.doublesRow}</Text>
        <View style={styles.pips}>
          {Array.from({ length: JAIL_DOUBLES }, (_, i) => {
            const on = i < turn.streak;
            const last = on && i === JAIL_DOUBLES - 1;
            return (
              <View
                key={i}
                style={[styles.streakPip, on && { backgroundColor: last ? DANGER : palette.accent, borderColor: last ? DANGER : palette.accent }]}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

function YahtzeePanel({ game, values, held, turn, rolling, rollKey }: PanelProps & { game: Game }) {
  const styles = useStyles();
  const t = useStrings();
  const left = YAHTZEE_ROLLS - turn.rolls;
  const combos = turn.shown ? yahtzeeCombos(values) : [];
  const [best, ...others] = combos;
  const allHeld = held.every(Boolean);
  return (
    <View style={styles.center}>
      <View style={styles.streakRow} accessibilityLabel={t.panels.rollsLeft(left)}>
        <Text style={styles.label}>{t.panels.rollsRow}</Text>
        <View style={styles.pips}>
          {Array.from({ length: YAHTZEE_ROLLS }, (_, i) => (
            <View
              key={i}
              style={[styles.streakPip, i < left && { backgroundColor: game.accent, borderColor: game.accent }]}
            />
          ))}
        </View>
      </View>
      {best ? (
        <Animated.View key={rollKey} entering={ZoomIn.springify().damping(14)} style={styles.center}>
          <Text style={styles.comboName}>{t.combos[best.id]}</Text>
          <Text style={styles.comboPoints}>{t.panels.points(best.points)}</Text>
          {others.length > 0 && (
            <View style={styles.chips}>
              {others.slice(0, 3).map((c) => (
                <View key={c.id} style={styles.chip}>
                  <Text style={styles.chipText}>{`${t.combos[c.id]} ${c.points}`}</Text>
                </View>
              ))}
            </View>
          )}
          <Text style={styles.hint}>
            {left === 0 ? t.panels.noRollsLeft : allHeld ? t.panels.releaseToReroll : t.panels.tapToKeep}
          </Text>
        </Animated.View>
      ) : (
        <Placeholder rolling={rolling} />
      )}
    </View>
  );
}

function FarklePanel({ game, values, held, turn, rolling, rollKey, tracked }: PanelProps & { game: Game }) {
  const palette = usePalette();
  const styles = useStyles();
  const t = useStrings();
  const picked = values.filter((_, i) => held[i]);
  const keepable = farkleKeepable(picked);
  const live = turn.banked + (keepable ? farkleScore(picked) : 0);
  const over = turn.farkle || turn.stood !== null;
  const points = turn.stood ?? live;

  if (!turn.shown) {
    return <Placeholder rolling={rolling} />;
  }

  return (
    <Animated.View key={rollKey} entering={FadeIn.duration(180)} style={styles.center}>
      {turn.farkle ? (
        <>
          <Text style={[styles.total, { color: DANGER }]}>{t.panels.farkle}</Text>
          <Text style={styles.note}>{t.panels.farkleLost}</Text>
        </>
      ) : (
        <>
          <Text style={styles.label}>{turn.stood !== null ? t.panels.standsWith : t.panels.turnPoints}</Text>
          <Text style={[styles.total, { color: over ? palette.accent : palette.text }]}>{points}</Text>
          <Text style={[styles.note, turn.hot && styles.noteGold, !keepable && picked.length > 0 && { color: DANGER }]}>
            {turn.stood !== null
              ? tracked
                ? t.panels.standTracked
                : t.panels.standNote
              : turn.hot
                ? t.panels.hotDice
                : picked.length === 0
                  ? t.panels.tapScoring
                  : keepable
                    ? t.panels.kept(farkleScore(picked))
                    : t.panels.notScoring}
          </Text>
        </>
      )}
      <View style={[styles.legend, { borderColor: game.accent }]}>
        <Text style={styles.legendText}>{t.panels.farkleLegend}</Text>
      </View>
    </Animated.View>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  center: { alignItems: 'center', gap: 4 },
  placeholder: { color: palette.textMuted, fontSize: 15 },
  total: { color: palette.text, fontSize: 56, fontWeight: '800', lineHeight: 62 },
  note: { color: palette.textMuted, fontSize: 14, fontWeight: '600', textAlign: 'center', paddingHorizontal: 12 },
  noteGold: { color: palette.accent, fontWeight: '800' },
  label: { color: palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  hint: { color: palette.textMuted, fontSize: 12, marginTop: 4 },
  token: {
    width: 92,
    height: 92,
    borderRadius: 46,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(90, 70, 30, 0.45)',
  },
  tokenNumber: { color: TOKEN.ink, fontSize: 40, fontWeight: '800', lineHeight: 44 },
  tokenRobber: { fontSize: 16, lineHeight: 18 },
  dots: { flexDirection: 'row', gap: 3, height: 10, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  streakRow: { alignItems: 'center', gap: 6, marginTop: 6 },
  pips: { flexDirection: 'row', gap: 8 },
  streakPip: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: palette.cardBorder,
    backgroundColor: 'transparent',
  },
  comboName: { color: palette.text, fontSize: 30, fontWeight: '800', lineHeight: 36 },
  comboPoints: { color: palette.accent, fontSize: 16, fontWeight: '800', letterSpacing: 1 },
  chips: { flexDirection: 'row', gap: 6, marginTop: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.cardBorder,
  },
  chipText: { color: palette.text, fontSize: 12, fontWeight: '700' },
  legend: { marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, borderWidth: 1, opacity: 0.8 },
  legendText: { color: palette.textMuted, fontSize: 11, fontWeight: '600' },
}));
