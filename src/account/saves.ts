import type { Best, Shelved } from "../state/persistence";
import { createSaves } from "./dexo-saves.js";

/**
 * Everything worth keeping, in this browser and in the player's account when
 * they're signed in. Both are saved under the seed of the game, so a studio
 * from another browser sits next to the one here, and a game is only counted once.
 */
export const saves = createSaves({
  app: "slate",
  docs: ["studios", "best"],
  rank: { studios: (e: Shelved) => e.at, best: (e: Best) => e.total },
});
