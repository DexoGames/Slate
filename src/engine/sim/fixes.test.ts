import { describe, expect, it } from "vitest";
import { PRODUCTION_EVENTS } from "../../data/events";
import { gameReducer } from "../../state/gameReducer";
import { estimateOutcomes } from "../distribution";
import { estimateCommitments } from "../economy";
import { resolveEpilogue } from "../legacy";
import { demandsFor, makeCastSlot } from "../negotiation";
import { newGame } from "../newGame";
import { rollRelease } from "../release";
import { makeRng } from "../rng";
import { yourPeople } from "../roster";
import { advanceSeason } from "../season";
import { TUNING } from "../tuning";
import type { CastSlot, Film, GameState, PendingEvent } from "../types";
import { director, film } from "./fixtures";

const game = () => newGame(9, { kind: "campaign", lengthYears: 10 });

function withFilm(g: GameState, f: Film): GameState {
  return { ...g, films: { [f.id]: f }, studio: { ...g.studio, filmIds: [f.id] } };
}

const slot = (g: GameState, i: number, role: CastSlot["role"]) =>
  makeCastSlot(g.market.actors[i], film(), role, 0);

describe("legacy points", () => {
  it("are not credited again for a verdict that landed during the campaign", () => {
    const locked = film({
      stage: "released",
      result: { crowdScore: 70, criticScore: 80 } as Film["result"],
      legacy: { eligible: true, seed: 90, signalBand: [75, 100], events: [], locked: true, finalScore: 90, releasedYear: 1 },
    });
    const g = withFilm(game(), locked);
    const out = resolveEpilogue(makeRng(1), g);
    expect(out.state.studio.legacyPoints).toBe(g.studio.legacyPoints);
    expect(out.entries).toHaveLength(1);
  });
});

describe("production events", () => {
  it("reach a one-season shoot", () => {
    const shooting = film({ stage: "production", stageSeasonsLeft: 1, shootingDays: 30 });
    let seen = 0;
    for (let i = 0; i < 20; i++) {
      const g = withFilm(game(), shooting);
      seen += advanceSeason({ ...g, rngState: i * 7919 }).pendingEvents.length;
    }
    expect(seen).toBeGreaterThan(0);
  });

  const resolve = (eventId: string, choice: "trust" | "protect") => {
    const base = game();
    const f = film({ stage: "production", cast: [slot(base, 0, "lead")] });
    const pending = { filmId: f.id, eventId, title: eventId } as PendingEvent;
    const g = { ...withFilm(base, f), pendingEvents: [pending] };
    return {
      lead: f.cast[0].actorId,
      after: gameReducer(g, { type: "RESOLVE_EVENT", filmId: f.id, eventId, choice }),
    };
  };

  it("take the lead's penalty off the lead", () => {
    for (const [id, choice] of [["feud", "trust"], ["method", "protect"]] as const) {
      const { lead, after } = resolve(id, choice);
      const def = PRODUCTION_EVENTS.find((e) => e.id === id)!;
      expect(after.studio.relationships[lead]).toBe(def[choice].leadRelationship);
      expect(after.studio.relationships.d1).toBeUndefined();
    }
  });

  it("narrow the roll where the choice says so", () => {
    expect(resolve("leak", "protect").after.films.f1.eventSigma).toBeLessThan(0);
    expect(resolve("more-days", "protect").after.films.f1.eventSigma).toBeLessThan(0);
  });
});

describe("casting", () => {
  it("quotes a contracted actor at the locked rate", () => {
    const base = game();
    const actor = base.market.actors[0];
    const g = { ...base, studio: { ...base.studio, contracts: { [actor.id]: { salary: 0.4, filmsLeft: 1 } } } };
    expect(makeCastSlot(actor, film(), "lead", 0, { state: g, overpay: true }).deal.salary).toBe(0.4);
  });

  it("counts granted craft costs before the greenlight", () => {
    const base = game();
    const demand = { id: "x", kind: "craft-demand" as const, weight: 2 as const, label: "", detail: "", effects: { cost: 6 } };
    const f = film({ stage: "development", demands: [{ demand, granted: true }] });
    const plain = film({ stage: "development" });
    expect(estimateCommitments(base, f).stillToPay - estimateCommitments(base, plain).stillToPay).toBe(6);
  });

  it("does not call a new studio's strangers its people", () => {
    const g = game();
    expect(yourPeople(g)).toEqual([]);
    expect(demandsFor(g, film(), g.market.directors[0])).toBeDefined();
  });
});

describe("forecast", () => {
  it("applies the same bonuses and penalties as the release roll", () => {
    const d = director({ traits: ["festival-darling"] });
    const f = film({ release: { season: { year: 2, season: 3 }, strategy: "wide", posture: "standard" } });
    const fx = { opening: 0.92, critic: 4 };
    const roll = rollRelease(makeRng(3), f, d, [], undefined, undefined, fx);
    const estimate = estimateOutcomes(f, d, [], undefined, undefined, fx);
    expect(estimate.critic.median).toBe(roll.breakdown.find((b) => b.label === "Critic score")!.base);
  });
});

describe("contract holdouts", () => {
  it("fire on the deal's last film, after the contract is used up", () => {
    const base = game();
    const actor = { ...base.market.actors[0], salary: 10 };
    const cast = [{ ...slot(base, 0, "lead"), deal: { salary: 4, backendPoints: 0, locked: true } }];
    const g = withFilm(
      { ...base, market: { ...base.market, actors: [actor, ...base.market.actors.slice(1)] } },
      film({ stage: "production", stageSeasonsLeft: 2, cast }),
    );
    const fired = Array.from({ length: 40 }, (_, i) => advanceSeason({ ...g, rngState: i * 101 }))
      .some((after) => after.pendingEvents.some((e) => e.eventId === "holdout"));
    expect(fired).toBe(true);
  });

  it("can happen: the market quote moves even under contract", () => {
    const base = game();
    const actor = { ...base.market.actors[0], heat: 50, salary: 10 };
    let g: GameState = {
      ...base,
      clock: { year: 1, season: 3 },
      market: { ...base.market, actors: [actor, ...base.market.actors.slice(1)] },
      studio: { ...base.studio, contracts: { [actor.id]: { salary: 9, filmsLeft: 1 } } },
    };
    let quote = actor.salary;
    for (let i = 0; i < 60 && quote === actor.salary; i++) {
      quote = advanceSeason({ ...g, rngState: i * 101 }).market.actors.find((a) => a.id === actor.id)?.salary ?? quote;
    }
    expect(quote).toBeGreaterThanOrEqual(9 * TUNING.contracts.holdoutRatio);
  });
});
