import { useCallback, useEffect, useRef, useState } from 'react';

import type { GameId } from '@/lib/games';
import { MIN_MATCH_PLAYERS, Match, newMatch } from '@/lib/match';
import { loadMatch, saveMatch } from '@/lib/storage';

type Loaded = { key: string; match: Match };

export type MatchControl = {
  /** La partida en curso, o `null` si juega una sola persona (la mesa funciona libre). */
  match: Match | null;
  /** Ya se leyó lo guardado: hasta entonces la mesa no debe enseñar nada. */
  ready: boolean;
  /** Aplica una jugada (un reductor de `src/lib/match.ts`), la guarda y devuelve la partida resultante. */
  apply: (reducer: (match: Match) => Match) => Match | null;
  /** La partida de ahora mismo, también desde funciones creadas antes (el agitado y los aterrizajes). */
  latest: () => Match | null;
  /** Empieza otra partida con los mismos jugadores. */
  restart: () => void;
};

/**
 * Partida de un juego para estos jugadores. Si hay una guardada de los mismos jugadores se retoma; si no
 * (o si cambió la lista), empieza una nueva. Con menos de `MIN_MATCH_PLAYERS` no hay partida.
 * Las funciones son estables y leen una referencia, porque las llaman callbacks que el agitado crea una vez.
 */
export function useMatch(game: GameId, players: string[]): MatchControl {
  const key = `${game}\u0001${players.join('\u0000')}`;
  const solo = players.length < MIN_MATCH_PLAYERS;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const matchRef = useRef<Match | null>(null);

  useEffect(() => {
    if (solo) {
      matchRef.current = null;
      return;
    }
    let cancelled = false;
    loadMatch(game, players).then((saved) => {
      if (cancelled) return;
      const match = saved ?? newMatch(game, players);
      matchRef.current = match;
      setLoaded({ key, match });
    });
    return () => {
      cancelled = true;
    };
    // `players` entra por `key`: la lista cambia de identidad en cada render aunque no cambie su contenido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, key, solo]);

  const apply = useCallback((reducer: (match: Match) => Match) => {
    const prev = matchRef.current;
    if (!prev) return null;
    const next = reducer(prev);
    if (next === prev) return prev;
    matchRef.current = next;
    setLoaded((l) => (l ? { ...l, match: next } : l));
    saveMatch(next);
    return next;
  }, []);

  const latest = useCallback(() => matchRef.current, []);

  const restart = useCallback(() => {
    const prev = matchRef.current;
    if (!prev) return;
    const next = newMatch(prev.game, prev.players);
    matchRef.current = next;
    setLoaded((l) => (l ? { ...l, match: next } : l));
    saveMatch(next);
  }, []);

  const current = !solo && loaded?.key === key ? loaded.match : null;
  return { match: current, ready: solo || current !== null, apply, latest, restart };
}
