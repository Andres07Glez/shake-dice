import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { INITIAL_INDEX } from '@/components/dice-layout';
import { GamePanel } from '@/components/game-panels';
import { HoldDice } from '@/components/hold-dice';
import { Palette } from '@/constants/dice-theme';
import { useDiceSound } from '@/hooks/use-dice-sound';
import { SHAKE_COOLDOWN_MS, useShake } from '@/hooks/use-shake';
import { useStrings } from '@/i18n';
import { rollDie } from '@/lib/dice3d';
import {
  farkleKeepable,
  farkleScore,
  Game,
  GAMES,
  gameById,
  GameTurn,
  isDouble,
  isFarkle,
  JAIL_DOUBLES,
  NEW_TURN,
  YAHTZEE_ROLLS,
} from '@/lib/games';

type Phase = 'idle' | 'shaking' | 'landing';

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // `key` reinicia la mesa si se cambia de juego sin salir de la pantalla.
  const game = gameById(id) ?? GAMES[0];
  return <GameTable key={game.id} game={game} />;
}

function GameTable({ game }: { game: Game }) {
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const count = game.dice;
  const none = () => Array<boolean>(count).fill(false);
  const hold = game.id === 'yahtzee' || game.id === 'farkle';

  // Cada dato vive en un estado (para dibujar) y en una referencia (para que el agitado, que llama
  // a funciones creadas antes, vea siempre el valor de ahora).
  const [values, setValuesState] = useState<number[]>(() =>
    Array.from({ length: count }, (_, i) => INITIAL_INDEX[i % INITIAL_INDEX.length] + 1),
  );
  const [rollKeys, setRollKeys] = useState<number[]>(() => Array<number>(count).fill(0));
  const [held, setHeldState] = useState<boolean[]>(none);
  const [locked, setLockedState] = useState<boolean[]>(none);
  const [turn, setTurnState] = useState<GameTurn>(NEW_TURN);
  const [phase, setPhase] = useState<Phase>('idle');
  const [rollKey, setRollKey] = useState(0);

  const valuesRef = useRef(values);
  const heldRef = useRef(held);
  const lockedRef = useRef(locked);
  const turnRef = useRef(turn);
  const phaseRef = useRef<Phase>('idle');
  const ignoreShakeUntil = useRef(0);
  const pending = useRef<number[]>(values);
  const landed = useRef(0);
  const expected = useRef(0);
  const counter = useRef(0);

  const { play: playSound, playLoop: playSoundLoop, endLoop: endSoundLoop, muted, toggleMuted } = useDiceSound();

  const setHeld = (next: boolean[]) => {
    heldRef.current = next;
    setHeldState(next);
  };
  const setLocked = (next: boolean[]) => {
    lockedRef.current = next;
    setLockedState(next);
  };
  const patchTurn = (patch: Partial<GameTurn>) => {
    turnRef.current = { ...turnRef.current, ...patch };
    setTurnState(turnRef.current);
  };
  const changePhase = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const turnOver =
    (game.id === 'yahtzee' && turn.rolls >= YAHTZEE_ROLLS) ||
    (game.id === 'farkle' && (turn.farkle || turn.stood !== null));

  /**
   * ¿Se puede tirar ahora? En Yahtzee quedan tiros y algún dado suelto; en Farkle no se ha acabado el
   * turno y, desde la segunda tirada, hay retenidos dados que puntúan.
   */
  function canRoll(): boolean {
    const t = turnRef.current;
    if (game.id === 'yahtzee') return t.rolls < YAHTZEE_ROLLS && !(t.rolls > 0 && heldRef.current.every(Boolean));
    if (game.id === 'farkle') {
      if (t.farkle || t.stood !== null) return false;
      return t.rolls === 0 || farkleKeepable(valuesRef.current.filter((_, i) => heldRef.current[i]));
    }
    return true;
  }

  /** Deja la mesa lista para tirar (y dice si se puede). En Farkle fija los dados retenidos y suma sus puntos. */
  function prepare(): boolean {
    if (!canRoll()) return false;
    const t = turnRef.current;
    patchTurn({ shown: false, hot: false });
    if (game.id === 'farkle' && t.rolls > 0) {
      const picked = valuesRef.current.filter((_, i) => heldRef.current[i]);
      const fixed = lockedRef.current.map((l, i) => l || heldRef.current[i]);
      const hot = fixed.every(Boolean); // con los 6 puntuando se vuelve a tirar con todos
      patchTurn({ banked: t.banked + farkleScore(picked), hot });
      setLocked(hot ? none() : fixed);
      setHeld(none());
    }
    if (game.id === 'monopoly' && t.streak >= JAIL_DOUBLES) patchTurn({ streak: 0 });
    return true;
  }

  /** Sortea los dados sueltos y los deja caer (los retenidos y los fijados no se mueven). */
  function land(fromShake: boolean) {
    const next = valuesRef.current.slice();
    const free: number[] = [];
    for (let i = 0; i < count; i++) {
      if (heldRef.current[i] || lockedRef.current[i]) continue;
      free.push(i);
      next[i] = rollDie();
    }
    pending.current = next;
    expected.current = free.length;
    landed.current = 0;
    valuesRef.current = next;
    setValuesState(next);

    counter.current += 1;
    const key = counter.current;
    setRollKeys((keys) => keys.map((k, i) => (free.includes(i) ? key : k)));
    setRollKey(key);
    changePhase('landing');
    // Viniendo del agitado ya suena el bucle: se deja terminar en lugar de reiniciar el sonido.
    if (fromShake) endSoundLoop();
    else playSound();
  }

  function handleLanded() {
    landed.current += 1;
    if (landed.current < expected.current) return;
    ignoreShakeUntil.current = Date.now() + SHAKE_COOLDOWN_MS;

    const result = pending.current;
    const t = turnRef.current;
    const patch: Partial<GameTurn> = { shown: true, rolls: t.rolls + 1 };
    let feedback = Haptics.NotificationFeedbackType.Success;

    if (game.id === 'monopoly') {
      patch.streak = isDouble(result) ? t.streak + 1 : 0;
      if (patch.streak >= JAIL_DOUBLES) feedback = Haptics.NotificationFeedbackType.Warning;
    }
    if (game.id === 'farkle' && isFarkle(result.filter((_, i) => !lockedRef.current[i]))) {
      patch.farkle = true;
      feedback = Haptics.NotificationFeedbackType.Error;
    }

    patchTurn(patch);
    changePhase('idle');
    Haptics.notificationAsync(feedback).catch(() => {});
  }

  function roll() {
    if (phaseRef.current !== 'idle' || !prepare()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    land(false);
  }

  function newTurn() {
    if (phaseRef.current !== 'idle') return;
    setHeld(none());
    setLocked(none());
    turnRef.current = NEW_TURN;
    setTurnState(NEW_TURN);
    Haptics.selectionAsync().catch(() => {});
  }

  /** Farkle: el jugador se queda con lo que lleva y acaba su turno. */
  function stand() {
    const t = turnRef.current;
    if (phaseRef.current !== 'idle' || t.farkle || t.stood !== null) return;
    const picked = valuesRef.current.filter((_, i) => heldRef.current[i]);
    if (!farkleKeepable(picked)) return;
    patchTurn({ stood: t.banked + farkleScore(picked) });
    setLocked(lockedRef.current.map((l, i) => l || heldRef.current[i]));
    setHeld(none());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  function toggle(index: number) {
    if (!hold || phaseRef.current !== 'idle' || !turnRef.current.shown || lockedRef.current[index]) return;
    if (turnOver) return;
    const next = heldRef.current.slice();
    next[index] = !next[index];
    setHeld(next);
    Haptics.selectionAsync().catch(() => {});
  }

  // Agitar el teléfono: los dados sueltos vuelan mientras dure la agitación y caen al dejar de agitar.
  function startShake() {
    if (phaseRef.current !== 'idle' || Date.now() < ignoreShakeUntil.current) return;
    if (!prepare()) return;
    changePhase('shaking');
    playSoundLoop();
  }
  function stopShake() {
    if (phaseRef.current === 'shaking') land(true);
  }
  useShake(startShake, stopShake);

  const rolling = phase !== 'idle';
  const picked = values.filter((_, i) => held[i]);
  const keepable = farkleKeepable(picked);
  const allHeld = held.every(Boolean);
  const left = YAHTZEE_ROLLS - turn.rolls;

  // Texto y estado del botón principal, según el juego y el momento del turno.
  let label: string = t.roll;
  let enabled = true;
  if (rolling) {
    label = phase === 'shaking' ? t.shaking : t.rolling;
    enabled = false;
  } else if (turnOver) {
    label = t.table.newTurn;
  } else if (game.id === 'yahtzee' && turn.rolls > 0) {
    enabled = !allHeld;
    label = allHeld ? t.table.releaseDie : t.table.rerollLeft(left);
  } else if (game.id === 'farkle' && turn.rolls > 0) {
    const free = count - locked.filter(Boolean).length - picked.length;
    enabled = keepable;
    label = !keepable ? t.table.pickDice : free === 0 ? t.table.rerollAll(count) : t.table.rerollFree(free);
  }

  // Botón secundario: terminar el turno antes de tiempo (Yahtzee) o plantarse (Farkle).
  const showSecondary = !rolling && !turnOver && turn.shown && (game.id === 'yahtzee' || game.id === 'farkle');
  const secondaryEnabled = game.id === 'farkle' ? keepable : true;

  return (
    <LinearGradient
      colors={[Palette.bgTop, Palette.bgMid, Palette.bgBottom]}
      style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.table.backLabel}
          style={styles.backButton}>
          <Text style={styles.backText}>{t.table.back}</Text>
        </Pressable>
        <View style={styles.topRight}>
          <Text style={[styles.modeText, { color: game.accent }]}>{t.games[game.id].name.toUpperCase()}</Text>
          <Pressable
            onPress={toggleMuted}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={muted ? t.muteOff : t.muteOn}
            style={styles.soundButton}>
            <Text style={styles.soundIcon}>{muted ? '🔇' : '🔊'}</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.table}>
        <View style={styles.felt} />
        <HoldDice
          values={values}
          rollKeys={rollKeys}
          held={held}
          locked={locked}
          shaking={phase === 'shaking'}
          interactive={hold && !rolling && turn.shown && !turnOver}
          accent={game.accent}
          onToggle={toggle}
          onLanded={handleLanded}
        />
      </View>

      <View style={styles.panel} accessibilityLiveRegion="polite">
        <GamePanel game={game} values={values} held={held} turn={turn} rolling={rolling} rollKey={rollKey} />
      </View>

      <View style={styles.actions}>
        {showSecondary && (
          <Pressable
            onPress={game.id === 'farkle' ? stand : newTurn}
            disabled={!secondaryEnabled}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.secondary,
              { borderColor: game.accent },
              !secondaryEnabled && { opacity: 0.4 },
              pressed && { transform: [{ scale: 0.97 }] },
            ]}>
            <Text style={styles.secondaryText}>{game.id === 'farkle' ? t.table.stand : t.table.finish}</Text>
          </Pressable>
        )}
        <Pressable
          onPress={turnOver ? newTurn : roll}
          disabled={!enabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.97 }] }]}>
          <LinearGradient
            colors={rolling ? ['#6b6240', '#524a2f'] : enabled ? [Palette.gold, Palette.goldDark] : ['#4b5a55', '#3a4642']}
            style={StyleSheet.absoluteFill}
          />
          <Text style={[styles.ctaText, !enabled && !rolling && { color: Palette.textMuted }]}>{label}</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backButton: { paddingVertical: 8 },
  backText: { color: Palette.text, fontSize: 16, fontWeight: '600' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modeText: { fontSize: 13, fontWeight: '800', letterSpacing: 1.5 },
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
  table: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  felt: {
    position: 'absolute',
    width: '120%',
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
  },
  panel: { minHeight: 150, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  actions: { flexDirection: 'row', gap: 12 },
  secondary: {
    flex: 1,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    backgroundColor: Palette.card,
  },
  secondaryText: { color: Palette.text, fontSize: 16, fontWeight: '800' },
  cta: {
    flex: 1.7,
    height: 62,
    borderRadius: 31,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { color: '#2b1d00', fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
});
