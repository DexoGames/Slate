import { describe, expect, it } from "vitest";
import { scoreNow } from "../game";
import { BOTS, play } from "./bots";

/**
 * What the balance has to do, checked by pretend players. If a change to
 * tuning.ts breaks one of these, the game has lost its pull between money and art.
 */
const GAMES = 40;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const results = new Map<string, { score: number; won: number; lostBank: number; lostArtists: number; quarters: number }>();
const run = (name: string) => {
  const seen = results.get(name);
  if (seen) return seen;
  const ends = Array.from({ length: GAMES }, (_, i) => play(i + 1, BOTS[name], 5).end);
  const share = (f: (g: (typeof ends)[number]) => boolean) => ends.filter(f).length / GAMES;
  const r = {
    score: mean(ends.map((g) => scoreNow(g, true).total)),
    won: share((g) => !!g.over?.won),
    lostBank: share((g) => g.over?.reason === "bank"),
    lostArtists: share((g) => g.over?.reason === "artists"),
    quarters: mean(ends.map((g) => g.clock.year * 4 + g.clock.season)),
  };
  results.set(name, r);
  return r;
};

describe("balance", () => {
  it("only chasing money loses the artists", () => expect(run("money").lostArtists).toBeGreaterThan(0.6));
  it("only chasing art loses the bank", () => expect(run("art").lostBank).toBeGreaterThan(0.6));
  it("playing both sides is the way to win", () => {
    const both = run("juggler");
    expect(both.score).toBeGreaterThan(run("money").score * 3);
    expect(both.score).toBeGreaterThan(run("art").score * 3);
    expect(both.won).toBeGreaterThan(0.5);
    expect(both.won).toBeLessThan(0.92);
  });
  it("meeting everyone halfway every time makes mush", () => expect(run("halfway").score).toBeLessThan(run("juggler").score / 3));
  it("selling everything to streaming isn't a plan", () => expect(run("streamer").score).toBeLessThan(run("juggler").score / 3));
  it("small and big films are both worth making", () => {
    const ratio = run("tiny").score / run("big").score;
    expect(ratio).toBeGreaterThan(0.55);
    expect(ratio).toBeLessThan(1.8);
  });
  it("a casual player has a real chance, and guessing does not", () => {
    expect(run("casual").won).toBeGreaterThan(0.2);
    expect(run("casual").won).toBeLessThan(run("juggler").won);
    expect(run("random").won).toBeLessThan(0.05);
  });
  it("even a bad studio lasts a couple of years", () => expect(run("random").quarters).toBeGreaterThan(7));
});
