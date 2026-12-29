import { FIRST_NAMES, LAST_NAMES } from "../data/names";
import { KINDS } from "../data/scenes";
import { chance, clamp, int, makeId, normal, pick, range, type Rng } from "./rng";
import { round1, type Ids } from "./scripts";
import { T } from "./tuning";
import type { Actor, ActorManner, AskId, Deal, Director, DirectorManner, GameState, Style } from "./types";

function makeName(rng: Rng, taken: Set<string>): string {
  for (let i = 0; i < 60; i++) {
    const name = `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`;
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
  }
  return `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)} Jr.`;
}

const step = (n: number) => clamp(Math.round(n), 1, 5);

export function makeDirector(rng: Rng, ids: Ids, taken: Set<string>, skill = step(normal(rng, 2.9, 1.15))): Director {
  const style: Style = pick(rng, ["crowd", "both", "art"]);
  const manner = pick(rng, ["perfectionist", "speedy", "tyrant", "dreamer", "calm"] as DirectorManner[]);
  // artists ask for control, crowd-pleasers for money and stars
  const pool: AskId[] =
    style === "art"
      ? ["final-cut", "no-test", "true-ending", "festival", "no-notes", "my-star", "poster", "next"]
      : style === "crowd"
        ? ["big-budget", "my-star", "final-cut", "no-notes", "next"]
        : ["final-cut", "big-budget", "my-star", "true-ending", "no-test", "poster", "next"];
  const asks: AskId[] = [];
  const count = skill >= 5 ? 3 : skill >= 3 ? 2 : 1;
  while (asks.length < count) {
    const a = pick(rng, pool);
    if (!asks.includes(a)) asks.push(a);
  }
  return {
    id: makeId(rng, ids.nextId++, "d"),
    name: makeName(rng, taken),
    skill,
    style,
    best: pick(rng, KINDS),
    manner,
    fee: round1([0, 0.4, 0.9, 1.8, 3.4, 6][skill] * range(rng, 0.85, 1.2)),
    asks,
    needs: skill >= 5 ? 58 : skill === 4 ? 42 : 0,
  };
}

export function makeActor(rng: Rng, ids: Ids, taken: Set<string>, young = false): Actor {
  // being good and being famous are different things
  const skill = young ? int(rng, 1, 3) : step(normal(rng, 2.8, 1.1));
  const draw = young ? 1 : step(normal(rng, 2.6, 1.2));
  const manner: ActorManner = young
    ? "newcomer"
    : pick(rng, draw >= 4 ? ["diva", "diva", "pro", "charmer", "method"] : ["pro", "joker", "method", "charmer", "diva", "newcomer"]);
  const best = [pick(rng, KINDS)];
  while (best.length < 2) {
    const k = pick(rng, KINDS);
    if (!best.includes(k)) best.push(k);
  }
  // the famous and the difficult want things
  const asks: AskId[] = [];
  const wants = (draw >= 4 ? 1 : 0) + (manner === "diva" ? 1 : 0) + (skill >= 4 && chance(rng, 0.5) ? 1 : 0);
  while (asks.length < Math.min(2, wants)) {
    const a = pick(rng, manner === "diva" ? (["poster", "scenes", "survive"] as const) : (["scenes", "next", "survive", "poster"] as const));
    if (!asks.includes(a)) asks.push(a);
  }
  return {
    id: makeId(rng, ids.nextId++, "a"),
    name: makeName(rng, taken),
    skill,
    draw,
    best,
    asks,
    fee: actorFee(skill, draw, rng),
    manner,
    needs: skill >= 5 ? 52 : skill === 4 && draw <= 2 ? 38 : 0,
  };
}

/** fame costs far more than talent */
export function actorFee(skill: number, draw: number, rng: Rng): number {
  return round1(([0, 0.2, 0.7, 2, 5, 10.5][draw] + skill * 0.25) * range(rng, 0.88, 1.15));
}

// ---------------------------------------------------------------- what they charge you

export const bondWith = (g: GameState, id: string) => g.bonds[id] ?? 0;

export function willWork(g: GameState, p: { id: string; needs: number }): boolean {
  if (bondWith(g, p.id) <= -3) return false;
  return g.artists >= p.needs || bondWith(g, p.id) >= 2;
}

function feeFactor(g: GameState, id: string): number {
  const [far, near] = T.feeAt;
  return (far + (near - far) * (g.artists / 100)) * (1 - T.bondFee * bondWith(g, id)) * (1 + T.feeGrowth * g.clock.year);
}

export function feeFor(g: GameState, p: { id: string; fee: number }): number {
  return round1(p.fee * feeFactor(g, p.id));
}

/** what an actor costs up front under each kind of deal */
export function dealFee(g: GameState, a: Actor, deal: Deal, talk?: boolean): number {
  const full = feeFor(g, a) * (talk === false ? 1 + T.talk.up : 1);
  if (deal === "share") return round1(full * T.shareFee);
  if (deal === "talked" && talk) return round1(full * (1 - T.talk.off));
  return round1(full);
}

export function talkChance(g: GameState, a: Actor): number {
  return clamp(T.talk.base + g.artists * T.talk.perTrust - 0.05 * (a.draw - 3) + T.talk.perBond * bondWith(g, a.id), 0.05, 0.95);
}

/** do these two have something? Fixed for each pair, seen once they've worked together */
export function chemistry(seed: number, a: Actor, b: Actor): "spark" | "fine" | "clash" {
  if (a.manner === "charmer" || b.manner === "charmer") return "spark";
  const key = [a.id, b.id].sort().join();
  let h = seed ^ 0x9e3779b9;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = ((h >>> 0) % 1000) / 1000;
  return r < 0.28 ? "spark" : r < 0.72 ? "fine" : "clash";
}

export const pairId = (a: string, b: string) => [a, b].sort().join("+");

/** new faces each year; some of the old ones leave */
export function refreshPeople(rng: Rng, g: GameState): Pick<GameState, "directors" | "actors" | "nextId"> {
  const ids = { nextId: g.nextId };
  const busy = new Set(g.films.filter((f) => f.stage !== "out").flatMap((f) => [f.director?.id, f.lead?.id, f.costar?.id]));
  const promised = new Set(g.films.filter((f) => f.stage === "develop").flatMap((f) => f.deals.map((d) => d.ask.actorId)));
  const taken = new Set([...g.directors, ...g.actors].map((p) => p.name));
  const keep = (p: { id: string }) => busy.has(p.id) || (g.bonds[p.id] ?? 0) > 0 || g.owed.some((o) => o.personId === p.id) || promised.has(p.id) || chance(rng, 0.68);
  const directors = g.directors.filter(keep);
  const actors = g.actors.filter(keep);
  while (directors.length < 9) directors.push(makeDirector(rng, ids, taken));
  while (actors.length < 14) actors.push(makeActor(rng, ids, taken, chance(rng, 0.3)));
  return { directors: directors.slice(-14), actors: actors.slice(-20), nextId: ids.nextId };
}
