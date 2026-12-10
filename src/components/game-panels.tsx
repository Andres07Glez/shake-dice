import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { Palette } from '@/constants/dice-theme';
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
function Placeholder({ rolling, idle }: { rolling: boolean; idle: string }) {
  return <Text style={styles.placeholder}>{rolling ? '…' : idle}</Text>;
}

/** Ficha numerada como las de Catán: el número y los puntos de probabilidad (rojos en el 6 y el 8). */
function CatanPanel({ values, turn, rolling, rollKey }: PanelProps) {
  if (!turn.shown) return <Placeholder rolling={rolling} idle="Toca lanzar o agita el teléfono" />;
  const total = sum(values);
  const hot = catanHot(total);
  const robber = total === 7;
  return (
    <Animated.View key={rollKey} entering={ZoomIn.springify().damping(12)} style={styles.center}>
      <View style={styles.token}>
        <LinearGradient colors={[Palette.ivoryLight, Palette.ivoryDark]} style={StyleSheet.absoluteFill} />
        <Text style={[styles.tokenNumber, hot && { color: Palette.pipRed }]}>{total}</Text>
        {!robber && (
          <View style={styles.dots}>
            {Array.from({ length: catanDots(total) }, (_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: hot ? Palette.pipRed : Palette.pip }]} />
            ))}
          </View>
        )}
        {robber && <Text style={styles.tokenRobber}>🦹</Text>}
      </View>
      <Text style={[styles.note, robber && styles.noteGold]}>
        {robber ? '¡Ladrón! Mueve el ladrón; con más de 7 cartas, descartas la mitad' : 'Producen las casillas con este número'}
      </Text>
    </Animated.View>
  );
}

function MonopolyPanel({ values, turn, rolling, rollKey }: PanelProps) {
  const jail = turn.streak >= JAIL_DOUBLES;
  const doubles = turn.shown && isDouble(values) && !jail;
  const total = sum(values);
  return (
    <View style={styles.center}>
      {turn.shown ? (
        <Animated.View key={rollKey} entering={ZoomIn.springify().damping(12)} style={styles.center}>
          <Text style={[styles.total, jail && { color: DANGER }]}>{total}</Text>
          <Text style={[styles.note, (doubles || jail) && styles.noteGold, jail && { color: DANGER }]}>
            {jail
              ? '¡Tres dobles seguidos! Directo a la cárcel'
              : doubles
                ? '¡Dobles! Mueve y vuelve a tirar'
                : `Avanza ${total} casillas`}
          </Text>
        </Animated.View>
      ) : (
        <Placeholder rolling={rolling} idle="Toca lanzar o agita el teléfono" />
      )}
      <View style={styles.streakRow} accessibilityLabel={`Dobles seguidos: ${turn.streak} de ${JAIL_DOUBLES}`}>
        <Text style={styles.label}>DOBLES SEGUIDOS</Text>
        <View style={styles.pips}>
          {Array.from({ length: JAIL_DOUBLES }, (_, i) => {
            const on = i < turn.streak;
            const last = on && i === JAIL_DOUBLES - 1;
            return (
              <View
                key={i}
                style={[styles.streakPip, on && { backgroundColor: last ? DANGER : Palette.gold, borderColor: last ? DANGER : Palette.gold }]}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

function YahtzeePanel({ game, values, held, turn, rolling, rollKey }: PanelProps & { game: Game }) {
  const left = YAHTZEE_ROLLS - turn.rolls;
  const combos = turn.shown ? yahtzeeCombos(values) : [];
  const [best, ...others] = combos;
  const allHeld = held.every(Boolean);
  return (
    <View style={styles.center}>
      <View style={styles.streakRow} accessibilityLabel={`Te quedan ${left} tiros`}>
        <Text style={styles.label}>TIROS</Text>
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
          <Text style={styles.comboName}>{best.label}</Text>
          <Text style={styles.comboPoints}>{`${best.points} puntos`}</Text>
          {others.length > 0 && (
            <View style={styles.chips}>
              {others.slice(0, 3).map((c) => (
                <View key={c.id} style={styles.chip}>
                  <Text style={styles.chipText}>{`${c.label} ${c.points}`}</Text>
                </View>
              ))}
            </View>
          )}
          <Text style={styles.hint}>
            {left === 0 ? 'Sin tiros: apunta la jugada' : allHeld ? 'Suelta algún dado para relanzar' : 'Toca los dados que quieras guardar'}
          </Text>
        </Animated.View>
      ) : (
        <Placeholder rolling={rolling} idle="Toca lanzar o agita el teléfono" />
      )}
    </View>
  );
}

function FarklePanel({ game, values, held, turn, rolling, rollKey }: PanelProps & { game: Game }) {
  const picked = values.filter((_, i) => held[i]);
  const keepable = farkleKeepable(picked);
  const live = turn.banked + (keepable ? farkleScore(picked) : 0);
  const over = turn.farkle || turn.stood !== null;
  const points = turn.stood ?? live;

  if (!turn.shown) {
    return <Placeholder rolling={rolling} idle="Toca lanzar o agita el teléfono" />;
  }

  return (
    <Animated.View key={rollKey} entering={FadeIn.duration(180)} style={styles.center}>
      {turn.farkle ? (
        <>
          <Text style={[styles.total, { color: DANGER }]}>¡Farkle!</Text>
          <Text style={styles.note}>Ningún dado puntúa: pierdes los puntos del turno</Text>
        </>
      ) : (
        <>
          <Text style={styles.label}>{turn.stood !== null ? 'TE PLANTAS CON' : 'PUNTOS DEL TURNO'}</Text>
          <Text style={[styles.total, { color: over ? Palette.gold : Palette.text }]}>{points}</Text>
          <Text style={[styles.note, turn.hot && styles.noteGold, !keepable && picked.length > 0 && { color: DANGER }]}>
            {turn.stood !== null
              ? 'Apunta los puntos y pasa el turno'
              : turn.hot
                ? '¡Dados calientes! Tiras otra vez los 6'
                : picked.length === 0
                  ? 'Toca los dados que puntúan para retenerlos'
                  : keepable
                    ? `Retenidos: +${farkleScore(picked)}`
                    : 'Esos dados no puntúan juntos'}
          </Text>
        </>
      )}
      <View style={[styles.legend, { borderColor: game.accent }]}>
        <Text style={styles.legendText}>1 = 100 · 5 = 50 · trío = n×100 (tres 1 = 1000)</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 4 },
  placeholder: { color: Palette.textMuted, fontSize: 15 },
  total: { color: Palette.text, fontSize: 56, fontWeight: '800', lineHeight: 62 },
  note: { color: Palette.textMuted, fontSize: 14, fontWeight: '600', textAlign: 'center', paddingHorizontal: 12 },
  noteGold: { color: Palette.gold, fontWeight: '800' },
  label: { color: Palette.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  hint: { color: Palette.textMuted, fontSize: 12, marginTop: 4 },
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
  tokenNumber: { color: Palette.pip, fontSize: 40, fontWeight: '800', lineHeight: 44 },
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
    borderColor: Palette.cardBorder,
    backgroundColor: 'transparent',
  },
  comboName: { color: Palette.text, fontSize: 30, fontWeight: '800', lineHeight: 36 },
  comboPoints: { color: Palette.gold, fontSize: 16, fontWeight: '800', letterSpacing: 1 },
  chips: { flexDirection: 'row', gap: 6, marginTop: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.cardBorder,
  },
  chipText: { color: Palette.text, fontSize: 12, fontWeight: '700' },
  legend: { marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, borderWidth: 1, opacity: 0.8 },
  legendText: { color: Palette.textMuted, fontSize: 11, fontWeight: '600' },
});
