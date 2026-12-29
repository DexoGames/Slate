import type { GameState } from "../engine/types";
import { load, save } from "../lib/storage";

/** v9 is a new game with new rules. Nothing in an older save fits it, so older saves are ignored. */
const VERSION = 9;
const KEY = "studio";

export function loadGame(): GameState | null {
  const file = load<{ version: number; state: GameState } | null>(KEY, null);
  return file && file.version === VERSION ? file.state : null;
}

export function saveGame(state: GameState): void {
  save(KEY, { version: VERSION, state });
}

export interface Best {
  studio: string;
  years: number;
  total: number;
  grade: string;
  rank: number;
}

export const loadBest = () => load<Best[]>("best", []);

export function addBest(b: Best): void {
  save("best", [...loadBest(), b].sort((x, y) => y.total - x.total).slice(0, 5));
}
