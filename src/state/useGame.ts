import { useCallback, useEffect, useState } from "react";
import { newGame, rankOf, reducer, type Action } from "../engine/game";
import type { GameState, Mode } from "../engine/types";
import { load, save } from "../lib/storage";
import { addBest, loadGame, saveGame } from "./persistence";

export type Do = (a: Action) => void;

export function useGame() {
  const [game, setGame] = useState<GameState | null>(loadGame);

  useEffect(() => {
    if (!game) return;
    saveGame(game);
    // one line in the records, the first time a game ends
    if (!game.over || game.mode.kind !== "campaign" || load<number>("counted", -1) === game.seed) return;
    save("counted", game.seed);
    addBest({ studio: game.studioName, years: game.mode.years, total: game.over.score.total, grade: game.over.score.grade, rank: rankOf(game) });
  }, [game]);

  const act = useCallback<Do>((a) => setGame((g) => (g ? reducer(g, a) : g)), []);
  const begin = useCallback((name: string, mode: Mode) => setGame(newGame(Math.floor(Math.random() * 2 ** 31), name, mode)), []);

  return { game, act, begin };
}
