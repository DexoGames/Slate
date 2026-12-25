import { beforeEach, describe, expect, it } from "vitest";
import { runCampaign } from "../engine/sim/bots";
import { SAVE_VERSION } from "../engine/newGame";
import type { GameState } from "../engine/types";
import { gameReducer } from "./gameReducer";
import { loadGame, saveGame } from "./persistence";

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
} as Storage;

/** a mid-campaign studio stripped back to what a given save version held */
function oldSave(version: number): Record<string, any> {
  const s: any = JSON.parse(JSON.stringify(runCampaign(1017, "nurture", 3)));
  Object.assign(s, { gameOver: null, mode: { kind: "campaign", lengthYears: 10 }, screen: "dashboard" });
  // keys the current game no longer writes, present in every earlier save
  s.version = version;
  s.hintsSeen = [];
  for (const f of Object.values<any>(s.films)) f.greenlitAt = { year: 1, season: 0 };

  const films = Object.values<any>(s.films);
  const people = [...s.market.directors, ...s.market.writers, ...s.market.actors];
  if (version < 8) {
    for (const p of people) delete p.experience;
    for (const sc of s.market.scripts) delete sc.budgetTarget;
    for (const f of films) {
      delete f.script.budgetTarget;
      delete f.shoot;
      for (const c of f.cast) delete c.experience;
    }
  }
  if (version < 7) {
    delete s.studio.pairChemistry;
    delete s.studio.chemistryReads;
    for (const p of people) delete p.growth;
    for (const f of films) {
      delete f.customTitle;
      for (const c of f.cast) delete c.passion;
      if (f.result) {
        delete f.result.grossProfit;
        delete f.result.windfallCut;
      }
    }
  }
  if (version < 6) delete s.studio.promises;
  if (version < 5) {
    delete s.studio.contracts;
    for (const f of films) {
      delete f.hype;
      delete f.crowdPenalty;
      if (f.release) delete f.release.posture;
    }
  }
  if (version < 4) {
    delete s.studio.franchises;
    delete s.market.ips;
  }
  if (version < 3) {
    delete s.trends;
    for (const a of s.market.actors) {
      delete a.range;
      delete a.fanbase;
      delete a.scandalRisk;
    }
    for (const f of films) {
      delete f.castChemistry;
      for (const c of f.cast) {
        delete c.range;
        delete c.fanbase;
      }
    }
  }
  if (version < 2) delete s.studio.familiarity;
  return s;
}

function playOn(game: GameState, seasons: number): GameState {
  let g = game;
  for (let i = 0; i < seasons && !g.gameOver; i++) {
    for (const e of g.pendingEvents) {
      g = gameReducer(g, { type: "RESOLVE_EVENT", filmId: e.filmId, eventId: e.eventId, choice: "protect" });
    }
    g = gameReducer(g, { type: "ADVANCE_SEASON" });
  }
  return g;
}

describe("old saves", () => {
  beforeEach(() => store.clear());

  for (let version = 1; version <= SAVE_VERSION; version++) {
    it(`loads a v${version} save and plays on`, () => {
      const old = oldSave(version);
      store.set("slate:save", JSON.stringify({ version, state: old }));
      const loaded = loadGame()!;
      expect(Object.keys(loaded.films)).toEqual(Object.keys(old.films));
      const later = playOn(loaded, 12);
      expect(later.clock.year).toBeGreaterThan(loaded.clock.year);
      expect(Number.isFinite(later.studio.cash)).toBe(true);
      saveGame(later);
      expect(loadGame()).toEqual(JSON.parse(JSON.stringify(later)));
    });
  }
});
