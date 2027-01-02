import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { INITIAL_INDEX } from '@/components/dice-layout';
import { GamePanel } from '@/components/game-panels';
import { HoldDice } from '@/components/hold-dice';
import { PlayerStrip } from '@/components/player-strip';
import { ScoreSheet } from '@/components/score-sheet';
import { useDiceSound } from '@/hooks/use-dice-sound';
import { MatchControl, useMatch } from '@/hooks/use-match';
import { usePlayers } from '@/hooks/use-players';
import { useScreenAwake } from '@/hooks/use-screen-awake';
import { useSettings } from '@/hooks/use-settings';
import { SHAKE_COOLDOWN_MS, useShake } from '@/hooks/use-shake';
import { recordOutcomes } from '@/hooks/use-stats';
import { useStrings } from '@/i18n';
import { notify, selection, thump } from '@/lib/haptics';
import { rollDie } from '@/lib/dice3d';
import { endFarkleTurn, isFinished, passTurn, resolveNames, scoreYahtzee, YahtzeeCategory } from '@/lib/match';
import { outcomeOfDie } from '@/lib/stats';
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
import { ScreenBackground } from '@/components/screen-background';
import { themed, usePalette } from '@/hooks/use-theme';

type Phase = 'idle' | 'shaking' | 'landing';

export default function GameScreen() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const t = useStrings();
  const game = gameById(id) ?? GAMES[0];
  const { names } = usePlayers();
  const players = names ? resolveNames(names, t.players.defaultName) : null;
  const control = useMatch(game.id, players ?? []);

  // Hasta saber quién juega y cómo va la partida no se enseña la mesa: evita un parpadeo sin franja de jugadores.
  if (!players || !control.ready) {
    return <ScreenBackground style={styles.screen} />;
  }
  // `key` reinicia la mesa si se cambia de juego sin salir de la pantalla.
  return <GameTable key={game.id} game={game} control={control} />;
}

function GameTable({ game, control }: { game: Game; control: MatchControl }) {
  const palette = usePalette();
  const styles = useStyles();
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const { match, apply, latest, restart } = control;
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
  // Quién está jugando el turno que se ve. En Farkle la partida ya pasó al siguiente al apuntar los puntos,
  // pero la mesa sigue enseñando el resultado de quien acaba de jugar hasta que se toca "Turno de …".
  const [actor, setActor] = useState(() => match?.current ?? 0);
  // Marcador abierto: para mirarlo ('view') o para apuntar una jugada de Generala ('pick').
  const [sheet, setSheetState] = useState<'view' | 'pick' | null>(null);

  const sheetRef = useRef<'view' | 'pick' | null>(null);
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
  const { settings } = useSettings();
  useScreenAwake(settings?.keepAwake === true);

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
  const setSheet = (next: 'view' | 'pick' | null) => {
    sheetRef.current = next;
    setSheetState(next);
  };

  // La partida acabó (última ronda de Farkle o hoja de Generala llena): solo queda empezar otra.
  const matchOver = match !== null && isFinished(match);

  // Al acabar una partida se enseña el marcador, con un respiro para ver antes la última tirada.
  useEffect(() => {
    if (!matchOver) return;
    const timer = setTimeout(() => {
      sheetRef.current = 'view';
      setSheetState('view');
    }, 700);
    return () => clearTimeout(timer);
  }, [matchOver]);

  const turnOver =
    (game.id === 'yahtzee' && turn.rolls >= YAHTZEE_ROLLS) ||
    (game.id === 'farkle' && (turn.farkle || turn.stood !== null));

  /**
   * ¿Se puede tirar ahora? En Yahtzee quedan tiros y algún dado suelto; en Farkle no se ha acabado el
   * turno y, desde la segunda tirada, hay retenidos dados que puntúan.
   */
  function canRoll(): boolean {
    const m = latest();
    if (m && isFinished(m)) return false;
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
    // Solo cuentan los dados que se acaban de tirar: los retenidos y los fijados conservan su valor de antes.
    recordOutcomes(
      result.flatMap((value, i) => (heldRef.current[i] || lockedRef.current[i] ? [] : (outcomeOfDie('d6', value) ?? []))),
    );
    const t = turnRef.current;
    const patch: Partial<GameTurn> = { shown: true, rolls: t.rolls + 1 };
    let feedback: 'success' | 'warning' | 'error' = 'success';

    if (game.id === 'monopoly') {
      patch.streak = isDouble(result) ? t.streak + 1 : 0;
      if (patch.streak >= JAIL_DOUBLES) feedback = 'warning';
    }
    if (game.id === 'farkle' && isFarkle(result.filter((_, i) => !lockedRef.current[i]))) {
      patch.farkle = true;
      feedback = 'error';
      apply((m) => endFarkleTurn(m, 0));
    }

    patchTurn(patch);
    changePhase('idle');
    notify(feedback);
  }

  function roll() {
    if (phaseRef.current !== 'idle' || !prepare()) return;
    thump('light');
    land(false);
  }

  function newTurn() {
    if (phaseRef.current !== 'idle') return;
    setHeld(none());
    setLocked(none());
    turnRef.current = NEW_TURN;
    setTurnState(NEW_TURN);
    const next = latest();
    if (next) setActor(next.current);
    selection();
  }

  /** Bienes raíces y Colonos: acaba el turno de quien jugó y le toca al siguiente. */
  function pass() {
    if (phaseRef.current !== 'idle') return;
    apply(passTurn);
    newTurn();
  }

  /** Generala: apunta la jugada elegida en el marcador y le toca al siguiente. */
  function score(category: YahtzeeCategory, points: number) {
    if (phaseRef.current !== 'idle') return;
    const next = apply((m) => scoreYahtzee(m, category, points));
    setSheet(next && isFinished(next) ? 'view' : null);
    newTurn();
  }

  function restartMatch() {
    if (phaseRef.current !== 'idle') return;
    restart();
    setSheet(null);
    newTurn();
  }

  /** Abre el marcador si los dados no están en el aire (al tocar la franja de jugadores). */
  function openScoreboard() {
    if (phaseRef.current === 'idle') setSheet('view');
  }

  /** Farkle: el jugador se queda con lo que lleva y acaba su turno. */
  function stand() {
    const t = turnRef.current;
    if (phaseRef.current !== 'idle' || t.farkle || t.stood !== null) return;
    const picked = valuesRef.current.filter((_, i) => heldRef.current[i]);
    if (!farkleKeepable(picked)) return;
    const points = t.banked + farkleScore(picked);
    apply((m) => endFarkleTurn(m, points));
    patchTurn({ stood: points });
    setLocked(lockedRef.current.map((l, i) => l || heldRef.current[i]));
    setHeld(none());
    notify('success');
  }

  function toggle(index: number) {
    if (!hold || phaseRef.current !== 'idle' || !turnRef.current.shown || lockedRef.current[index]) return;
    if (turnOver) return;
    const next = heldRef.current.slice();
    next[index] = !next[index];
    setHeld(next);
    selection();
  }

  // Agitar el teléfono: los dados sueltos vuelan mientras dure la agitación y caen al dejar de agitar.
  function startShake() {
    if (phaseRef.current !== 'idle' || sheetRef.current !== null || Date.now() < ignoreShakeUntil.current) return;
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
  let primary = roll;
  if (rolling) {
    label = phase === 'shaking' ? t.shaking : t.rolling;
    enabled = false;
  } else if (matchOver) {
    label = t.match.restart;
    primary = restartMatch;
  } else if (turnOver) {
    if (match && game.id === 'yahtzee') {
      label = t.match.scoreHand;
      primary = () => setSheet('pick');
    } else {
      label = match ? t.match.turnOf(match.players[match.current]) : t.table.newTurn;
      primary = newTurn;
    }
  } else if (game.id === 'yahtzee' && turn.rolls > 0) {
    enabled = !allHeld;
    label = allHeld ? t.table.releaseDie : t.table.rerollLeft(left);
  } else if (game.id === 'farkle' && turn.rolls > 0) {
    const free = count - locked.filter(Boolean).length - picked.length;
    enabled = keepable;
    label = !keepable ? t.table.pickDice : free === 0 ? t.table.rerollAll(count) : t.table.rerollFree(free);
  }

  // Botón secundario: terminar el turno antes de tiempo (Generala), plantarse (Farkle) o, en los juegos de
  // suma con varios jugadores, pasar el turno (en Bienes raíces no, mientras los dobles obliguen a tirar otra vez).
  let showSecondary = false;
  let secondaryLabel = '';
  let secondaryEnabled = true;
  let secondaryPress = newTurn;
  if (!rolling && !matchOver && turn.shown) {
    if (!turnOver && game.id === 'farkle') {
      showSecondary = true;
      secondaryLabel = t.table.stand;
      secondaryEnabled = keepable;
      secondaryPress = stand;
    } else if (!turnOver && game.id === 'yahtzee') {
      showSecondary = true;
      secondaryLabel = t.table.finish;
      secondaryPress = match ? () => setSheet('pick') : newTurn;
    } else if (match && (game.id === 'catan' || game.id === 'monopoly')) {
      // En Bienes raíces, con dobles hay que tirar otra vez (salvo el tercero, que manda a la cárcel).
      const again = game.id === 'monopoly' && isDouble(values) && turn.streak < JAIL_DOUBLES;
      if (!again) {
        showSecondary = true;
        secondaryLabel = t.match.passTo(match.players[(match.current + 1) % match.players.length]);
        secondaryPress = pass;
      }
    }
  }

  return (
    <ScreenBackground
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

      {match && <PlayerStrip match={match} actor={actor} accent={game.accent} onPress={openScoreboard} />}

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
        <GamePanel
          game={game}
          values={values}
          held={held}
          turn={turn}
          rolling={rolling}
          rollKey={rollKey}
          tracked={match !== null}
        />
      </View>

      <View style={styles.actions}>
        {showSecondary && (
          <Pressable
            onPress={secondaryPress}
            disabled={!secondaryEnabled}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.secondary,
              { borderColor: game.accent },
              !secondaryEnabled && { opacity: 0.4 },
              pressed && { transform: [{ scale: 0.97 }] },
            ]}>
            <Text style={styles.secondaryText} numberOfLines={1} adjustsFontSizeToFit>
              {secondaryLabel}
            </Text>
          </Pressable>
        )}
        <Pressable
          onPress={primary}
          disabled={!enabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.97 }] }]}>
          <LinearGradient
            colors={rolling ? palette.ctaBusy : enabled ? palette.cta : palette.ctaOff}
            style={StyleSheet.absoluteFill}
          />
          <Text
            style={[styles.ctaText, !enabled && !rolling && { color: palette.textMuted }]}
            numberOfLines={1}
            adjustsFontSizeToFit>
            {label}
          </Text>
        </Pressable>
      </View>

      {match && (
        <ScoreSheet
          visible={sheet !== null}
          match={match}
          actor={actor}
          accent={game.accent}
          pickValues={sheet === 'pick' ? values : null}
          onScore={score}
          onRestart={restartMatch}
          onClose={() => setSheet(null)}
        />
      )}
    </ScreenBackground>
  );
}

const useStyles = themed((palette) => StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backButton: { paddingVertical: 8 },
  backText: { color: palette.text, fontSize: 16, fontWeight: '600' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modeText: { fontSize: 13, fontWeight: '800', letterSpacing: 1.5 },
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
    backgroundColor: palette.card,
  },
  secondaryText: { color: palette.text, fontSize: 16, fontWeight: '800' },
  cta: {
    borderWidth: palette.ctaBorderWidth,
    borderColor: palette.ctaBorder,
    flex: 1.7,
    height: 62,
    borderRadius: 31,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { color: palette.ctaText, fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
}));
