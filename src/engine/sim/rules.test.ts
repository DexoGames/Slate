import { describe, expect, it } from "vitest";
import { forecast, kept, posterPitches, scores, stampAt, stampIndex, takeOdds, takePower } from "../film";
import { answerWorth, credit, newGame, pointsNeeded, promiseAgainst, reducer, shootBlock, trustAfter, type Action } from "../game";
import { willWork } from "../people";
import { SETTLED, T } from "../tuning";
import type { Answer, Film, GameState } from "../types";
import { BOTS, play } from "./bots";

const start = (seed = 3) => newGame(seed, "Test", { kind: "campaign", years: 5 });

/** a film ready for the cutting room */
function toEdit(seed: number, answers: (n: number) => Answer[]): { g: GameState; f: () => Film; go: (a: Action) => boolean } {
  let g = start(seed);
  const go = (a: Action) => {
    const n = reducer(g, a);
    const ok = n !== g;
    g = n;
    return ok;
  };
  go({ type: "buy", scriptId: g.scripts[0].id });
  const id = g.films[0].id;
  const d = g.directors.find((x) => willWork(g, x) && !x.asks.includes("my-star"))!;
  go({ type: "sign", filmId: id, directorId: d.id, answers: answers(d.asks.length).map((a, i) => (a === 2 && SETTLED.includes(d.asks[i]) ? 3 : a)) });
  const a = g.actors.filter((x) => willWork(g, x) && x.asks.length === 0).sort((x, y) => x.fee - y.fee);
  go({ type: "cast", filmId: id, slot: "lead", actorId: a[0].id, deal: "fee" });
  go({ type: "size", filmId: id, size: "medium" });
  expect(go({ type: "shoot", filmId: id })).toBe(true);
  const f = () => g.films.find((x) => x.id === id)!;
  for (let i = 0; i < 40 && f().stage === "shoot"; i++) {
    if (f().moment) {
      const n = f().moment!.options.findIndex((_, k) => reducer(g, { type: "choose", filmId: id, option: k }) !== g);
      go({ type: "choose", filmId: id, option: n });
    } else if (f().rolling) go({ type: "keep", filmId: id });
    else go({ type: "roll", filmId: id, sceneId: f().table[0] });
  }
  expect(f().stage).toBe("edit");
  while (g.letter) go({ type: "letter", option: 0 });
  go({ type: "season" });
  while (g.screen !== "studio") go({ type: "next" });
  while (g.letter) for (let k = 0; k < 3; k++) go({ type: "letter", option: k });
  return { get g() { return g; }, f, go } as { g: GameState; f: () => Film; go: (a: Action) => boolean };
}

describe("rules", () => {
  it("replays the same way from the same seed", () => {
    expect(play(5, BOTS.juggler, 5).end).toEqual(play(5, BOTS.juggler, 5).end);
  });

  it("never changes the state it was given", () => {
    const g = start();
    const copy = structuredClone(g);
    reducer(g, { type: "buy", scriptId: g.scripts[0].id });
    expect(g).toEqual(copy);
  });

  it("keeps every number sensible however it's played", () => {
    for (const bot of ["random", "juggler", "money", "art"]) {
      for (let seed = 1; seed <= 6; seed++) {
        play(seed, BOTS[bot], 5, (g) => {
          expect(Number.isFinite(g.cash)).toBe(true);
          expect(g.bank).toBeGreaterThanOrEqual(0);
          expect(g.artists).toBeLessThanOrEqual(100);
          expect(g.scripts.length).toBeLessThanOrEqual(4);
          for (const f of g.films) expect(f.tension).toBeGreaterThanOrEqual(0);
        });
      }
    }
  });

  it("shows the real odds of a take", () => {
    const g = start();
    const script = g.scripts[0];
    const f = { ...reducer(g, { type: "buy", scriptId: script.id }).films[0], director: g.directors[3], lead: g.actors[4] } as Film;
    for (const s of script.scenes) {
      const odds = takeOdds(takePower(g, f, s, false));
      expect(odds.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
      odds.forEach((o) => expect(o).toBeGreaterThanOrEqual(0));
    }
  });

  it("won't sign a director for less than they need", () => {
    let g = start();
    g = reducer(g, { type: "buy", scriptId: g.scripts[0].id });
    const d = g.directors.find((x) => willWork(g, x) && pointsNeeded(g, x) > T.deal.mostShort)!;
    const no = d.asks.map(() => 0 as Answer);
    expect(reducer(g, { type: "sign", filmId: g.films[0].id, directorId: d.id, answers: no })).toBe(g);
  });

  it("holds you to a promise until you break it, and breaking it costs you", () => {
    for (let seed = 1; seed < 30; seed++) {
      const t = toEdit(seed, (n) => Array(n).fill(2) as Answer[]);
      const d = t.f().deals.find((a) => a.ask.id === "final-cut");
      if (!d) continue;
      const shot = t.f().shots[0].scene.id;
      expect(t.go({ type: "cut", filmId: t.f().id, shotId: shot })).toBe(false);
      const before = { trust: t.g.artists, bond: t.g.bonds[d.personId] };
      expect(t.go({ type: "break", filmId: t.f().id, personId: d.personId, askId: "final-cut" })).toBe(true);
      expect(t.g.artists).toBeLessThan(before.trust);
      expect(t.g.bonds[d.personId]).toBeLessThan(before.bond);
      expect(t.g.notice).not.toBeNull();
      expect(t.go({ type: "cut", filmId: t.f().id, shotId: shot })).toBe(true);
      return;
    }
    throw new Error("no director asked for final cut");
  });

  it("never lets you out of a contract you could keep", () => {
    for (let seed = 1; seed < 30; seed++) {
      const t = toEdit(seed, (n) => Array(n).fill(3) as Answer[]);
      const d = t.f().deals.find((a) => a.ask.id === "final-cut");
      if (!d) continue;
      expect(t.go({ type: "break", filmId: t.f().id, personId: d.personId, askId: "final-cut" })).toBe(false);
      expect(t.go({ type: "cut", filmId: t.f().id, shotId: t.f().shots[0].scene.id })).toBe(false);
      return;
    }
    throw new Error("no director asked for final cut");
  });

  it("won't put the same poster in two contracts", () => {
    let g = start();
    g = reducer(g, { type: "buy", scriptId: g.scripts[0].id });
    const [a, b] = g.actors.filter((x) => x.needs === 0);
    a.asks = ["poster"];
    b.asks = ["poster"];
    const filmId = g.films[0].id;
    g = reducer(g, { type: "cast", filmId, slot: "lead", actorId: a.id, deal: "fee", answers: [3] });
    expect(g.films[0].lead?.id).toBe(a.id);
    expect(reducer(g, { type: "cast", filmId, slot: "costar", actorId: b.id, deal: "fee", answers: [3] })).toBe(g);
    // a promise is only words, so the game lets you make one you can't keep
    expect(reducer(g, { type: "cast", filmId, slot: "costar", actorId: b.id, deal: "fee", answers: [2] })).not.toBe(g);
  });

  it("makes your next film wait for someone it was signed to", () => {
    const g = start();
    const d = g.directors.find((x) => x.needs === 0)!;
    g.owed = [{ personId: d.id, name: d.name, director: true, contract: true, within: 1 }];
    let n = reducer(g, { type: "buy", scriptId: g.scripts[0].id });
    const filmId = n.films[0].id;
    const other = n.directors.find((x) => x.id !== d.id && x.needs === 0 && !x.asks.includes("my-star"))!;
    n = reducer(n, { type: "sign", filmId, directorId: other.id, answers: other.asks.map(() => (2 as Answer)).map((x, i) => (["big-budget", "no-notes"].includes(other.asks[i]) ? 3 : x)) });
    n = reducer(n, { type: "cast", filmId, slot: "lead", actorId: n.actors.find((x) => x.needs === 0 && x.asks.length === 0)!.id, deal: "fee" });
    expect(shootBlock(n, n.films[0])).toContain(d.name);
    expect(reducer(n, { type: "breakNext", personId: d.id })).toBe(n);
  });

  it("is worth less to promise once people hear you broke one", () => {
    const g = start();
    const now = stampIndex(g.clock);
    expect(answerWorth(g, 2)).toBe(2);
    expect(answerWorth({ ...g, gossip: [now] }, 2)).toBe(1);
    expect(answerWorth({ ...g, gossip: [now, now] }, 2)).toBe(0);
    expect(answerWorth({ ...g, gossip: [now, now] }, 3)).toBe(3);
  });

  it("charges both scores once you've met too many people halfway", () => {
    const t = toEdit(4, (n) => Array(n).fill(2) as Answer[]);
    const some = { ...t.f(), compromises: T.freeCompromises };
    const many = { ...t.f(), compromises: T.freeCompromises + 2 };
    expect(scores(many, true).crowd).toBeLessThan(scores(some, true).crowd);
    expect(scores(many, true).critics).toBeLessThan(scores(some, true).critics);
  });

  it("offers a poster from each side, and the forecast follows the choice", () => {
    const t = toEdit(6, (n) => Array(n).fill(2) as Answer[]);
    const pitches = posterPitches(t.g, t.f());
    expect(new Set(pitches.map((p) => p.id)).size).toBe(pitches.length);
    const plan = { route: "wide" as const, campaign: "normal" as const, date: stampAt(stampIndex(t.g.clock) + 1) };
    const with_ = (id: Film["poster"]) => forecast(t.g, { ...t.f(), poster: id }, plan);
    expect(with_("director").mid).toBeLessThan(with_("everyone").mid + 0.01);
    expect(with_("director").high).toBeGreaterThan(with_("director").mid);
    expect(t.go({ type: "release", filmId: t.f().id, ...plan })).toBe(false); // no poster chosen yet
  });

  it("won't release a film with fewer than three scenes", () => {
    for (let seed = 1; seed <= 10; seed++) {
      for (const f of play(seed, BOTS.random, 5).end.films) if (f.result) expect(kept(f).length).toBeGreaterThanOrEqual(T.minScenes);
    }
  });

  it("makes trust harder to win the more of it you have", () => {
    expect(trustAfter(20, 10) - 20).toBeGreaterThan(trustAfter(80, 10) - 80);
    expect(trustAfter(80, -10)).toBe(70);
  });

  it("never lends more than the bank's limit", () => {
    const g = { ...start(), cash: 0 };
    g.scripts = [{ ...g.scripts[0], price: credit(g) + 1 }];
    expect(reducer(g, { type: "buy", scriptId: g.scripts[0].id })).toBe(g);
  });

  it("only blocks what was promised", () => {
    const f = { ...start().films[0], deals: [{ ask: { id: "festival" }, answer: 1, broken: false }], shots: [] } as unknown as Film;
    expect(promiseAgainst(f, { season: 2 })?.ask.id).toBe("festival");
    expect(promiseAgainst(f, { season: 3, route: "wide" })).toBeNull();
  });
});
