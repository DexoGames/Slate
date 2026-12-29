import { useCallback, useEffect, useState } from "react";
import { newGame, rankOf, reducer, type Action } from "../engine/game";
import type { GameState, Mode } from "../engine/types";
import { addBest, closeStudio, loadGame, openStudio, otherStudios, saveGame, watchStudios } from "./persistence";

export type Do = (a: Action) => void;

/** `onSwap`: the studio here was closed in another browser, or a different person signed in. */
export function useGame(onSwap: () => void) {
  const [game, setGame] = useState<GameState | null>(loadGame);
  const [others, setOthers] = useState(otherStudios);

  useEffect(() => {
    if (!game) return;
    saveGame(game);
    // one line in the records when a game ends
    if (!game.over || game.mode.kind !== "campaign") return;
    addBest(game.seed, { studio: game.studioName, years: game.mode.years, total: game.over.score.total, grade: game.over.score.grade, rank: rankOf(game) });
  }, [game]);

  useEffect(() => watchStudios((change) => {
    setOthers(otherStudios());
    if (change !== "lists") setGame(loadGame());
    if (change === "swap") onSwap();
  }), [onSwap]);

  const act = useCallback<Do>((a) => setGame((g) => (g ? reducer(g, a) : g)), []);
  const begin = useCallback((name: string, mode: Mode) => {
    closeStudio();
    setGame(newGame(Math.floor(Math.random() * 2 ** 31), name, mode));
  }, []);
  /** Opens one of the others. The studio here joins them. */
  const open = useCallback(async (seed: number) => {
    const ok = await openStudio(seed);
    if (ok) { setGame(loadGame()); setOthers(otherStudios()); }
    return ok;
  }, []);

  return { game, others, act, begin, open };
}
