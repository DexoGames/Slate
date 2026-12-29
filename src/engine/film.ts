import { chemistry, bondWith } from "./people";
import { clamp, normal, type Rng } from "./rng";
import { round1 } from "./scripts";
import { GENRES, T } from "./tuning";
import { KIND_LABELS } from "../data/scenes";
import type {
  Actor, Agreed, Answer, AskId, Campaign, Ending, Film, GameState, Kind, Line, Pitch, Quality, Role, Route, Scene, Shot, Stamp,
} from "./types";

// ---------------------------------------------------------------- small helpers

export const stampIndex = (s: Stamp) => s.year * 4 + s.season;
export const stampAt = (i: number): Stamp => ({ year: Math.floor(i / 4), season: (((i % 4) + 4) % 4) as Stamp["season"] });
export const sameStamp = (a: Stamp, b: Stamp) => stampIndex(a) === stampIndex(b);

/** the agreement still standing on this, if there is one */
export const dealOn = (film: Pick<Film, "deals">, id: AskId, role?: Role): Agreed | undefined =>
  film.deals.find((d) => d.ask.id === id && d.answer > 0 && !d.broken && (!role || d.role === role));
/** 0 nothing agreed, 1 halfway, 2 or 3 all of it */
export const answerTo = (film: Pick<Film, "deals">, id: AskId): Answer => dealOn(film, id)?.answer ?? 0;

export function budgetFor(film: Pick<Film, "genre" | "size" | "deals">): number {
  const base = GENRES[film.genre].cost * T.sizeCost[film.size];
  const extra = answerTo(film, "big-budget") === 1 ? 1.1 : 1;
  return round1(base * extra);
}

export function tensionMax(film: Film): number {
  return T.tensionMax + (film.director?.manner === "calm" ? T.manner.calmTension : 0);
}

// ---------------------------------------------------------------- a take

/** whoever suits the scene carries it; the lead by default */
export function performer(film: Film, scene: Scene): Actor {
  const lead = film.lead!;
  const co = film.costar;
  if (!co) return lead;
  const score = (a: Actor) => a.skill + (a.best.includes(scene.kind) ? T.roll.match : 0);
  // a contract for screen time comes first once the days are running out
  const owed = scenesOwed(film);
  const left = T.days - film.shots.length;
  if (owed.length > 0 && owed.reduce((n, o) => n + o.missing, 0) >= left) return owed[0].actor;
  return score(co) > score(lead) ? co : lead;
}

/** who was signed for more scenes than they've had, in writing */
export function scenesOwed(film: Film): { actor: Actor; missing: number }[] {
  return film.deals.flatMap((d) => {
    if (d.ask.id !== "scenes" || d.broken || (d.answer !== 3 && d.answer !== 1)) return [];
    const actor = d.role === "lead" ? film.lead : film.costar;
    if (!actor) return [];
    const missing = (d.answer === 1 ? 1 : 2) - carriedBy(film, actor);
    return missing > 0 ? [{ actor, missing }] : [];
  });
}

/** the people you could put in front of the camera today */
export function choices(film: Film): Actor[] {
  if (!film.costar) return [film.lead!];
  const owed = scenesOwed(film);
  const forced = owed.reduce((n, o) => n + o.missing, 0) >= T.days - film.shots.length;
  return forced && owed.length > 0 ? owed.map((o) => o.actor) : [film.lead!, film.costar];
}

export function takePower(g: GameState, film: Film, scene: Scene, retake: boolean, actor: Actor = performer(film, scene)): number {
  const r = T.roll;
  const m = T.manner;
  const d = film.director!;
  let s = actor.skill * r.actor + d.skill * r.director - scene.hard * r.hard;
  if (actor.best.includes(scene.kind)) s += r.match;
  if (d.best === scene.kind) s += r.directorMatch;
  if (film.today === scene.kind) s += r.day;
  if (film.costar && chemistry(g.seed, film.lead!, film.costar) === "spark") s += r.spark;
  s += r.bond * (bondWith(g, actor.id) + bondWith(g, d.id));
  if (d.manner === "perfectionist" && retake) s += m.perfectionist;
  if (d.manner === "speedy") s += m.speedy;
  if (d.manner === "tyrant") s += m.tyrant;
  if (actor.manner === "method") s += m.method;
  return s;
}

function cdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}

/** the real chances, shown on the card before you roll */
export function takeOdds(power: number): [number, number, number, number] {
  const r = T.roll;
  const above = (line: number) => 1 - cdf((line - power) / r.sigma);
  const good = above(r.good);
  const great = above(r.great);
  const magic = above(r.magic);
  return [1 - good, good - great, great - magic, magic];
}

export function rollTake(rng: Rng, power: number): Quality {
  const r = T.roll;
  const v = power + normal(rng, 0, r.sigma);
  return v >= r.magic ? 3 : v >= r.great ? 2 : v >= r.good ? 1 : 0;
}

export function retakeTension(actor: Actor, takesSoFar: number): number {
  if (actor.manner === "pro") return takesSoFar >= 2 ? 1 : 0;
  return actor.manner === "diva" ? 2 : 1;
}

// ---------------------------------------------------------------- the scores

export const kept = (film: Film) => film.shots.filter((s) => !s.cut);

export const shotCrowd = (s: Shot, known: boolean) => Math.max(0, s.scene.crowd + (known ? s.reaction : 0)) * T.quality[s.quality];
export const shotArt = (s: Shot) => s.scene.art * T.quality[s.quality];

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sceneScore = (xs: number[]) => (xs.length ? Math.round(T.base + mean(xs) * T.perPoint) : 0);
const total = (lines: Line[]) => Math.round(clamp(lines.reduce((s, l) => s + l.value, 0), 1, 99));

/**
 * What the film is worth to each side, as a list of reasons. `known` says
 * whether hidden audience reactions count: yes for the real thing, and for the
 * preview only once you have held a test screening.
 */
export function scores(film: Film, known: boolean) {
  const shots = kept(film);
  const info = GENRES[film.genre];
  const count = (k: Kind) => shots.filter((s) => s.scene.kind === k).length;
  const kinds = new Set(shots.map((s) => s.scene.kind)).size;
  const mostOfOne = Math.max(0, ...shots.map((s) => count(s.scene.kind)));
  const d = film.director;
  const style = d ? T.style[d.style] : [0, 0];
  const ending = T.ending[film.ending];
  const crowd: Line[] = [{ label: "The scenes", value: sceneScore(shots.map((s) => shotCrowd(s, known))) }];
  const critics: Line[] = [{ label: "The scenes", value: sceneScore(shots.map(shotArt)) }];
  const add = (list: Line[], label: string, value: number) => value !== 0 && list.push({ label, value: Math.round(value) });

  if (shots.length > 0) {
    if (kinds >= 4) add(crowd, "Something for everyone", T.variety);
    if (mostOfOne >= 3) add(critics, "It knows what it is", T.theme);
    if (info.kinds.reduce((n, k) => n + count(k), 0) < 2) add(crowd, `Not much of a ${info.label.toLowerCase()}`, T.genreMiss);
  }
  if (d) {
    add(crowd, `${d.name}'s style`, style[0] + (d.manner === "dreamer" ? -3 : 0));
    add(critics, `${d.name}'s style`, style[1] + (d.manner === "dreamer" ? 4 : 0));
  }
  if (shots.some((s) => s.scene.id === film.wish)) add(critics, "The director's favourite scene", T.wish);
  if (film.ending !== "open") {
    const label = film.ending === "happy" ? "Happy ending" : "The writer's ending";
    add(crowd, label, ending[0]);
    add(critics, label, ending[1]);
  }
  for (const m of film.mods) {
    add(crowd, m.label, m.crowd);
    add(critics, m.label, m.art);
  }
  const over = film.compromises - T.freeCompromises;
  if (over > 0) {
    add(crowd, "Too many compromises", over * T.mush);
    add(critics, "Too many compromises", over * T.mush);
  } else if (film.compromises === 0 && film.stage !== "develop") {
    add(crowd, "A film that knows its mind", T.pure);
    add(critics, "A film that knows its mind", T.pure);
  }
  for (const list of [crowd, critics]) {
    const sum = list.reduce((n, l) => n + l.value, 0);
    if (sum > T.soft.from) add(list, "Already hard to beat", -(sum - T.soft.from) * (1 - T.soft.rate));
  }
  return { crowd: total(crowd), critics: total(critics), why: { crowd, critics } };
}

// ---------------------------------------------------------------- the money

/** 0–100: how many people know they want to see it before anyone has */
export function drawOf(film: Film): number {
  const lead = film.lead ? film.lead.draw * 11 : 0;
  const co = film.costar ? film.costar.draw * 4 : 0;
  return clamp(film.script.hook * 0.38 + lead + co, 0, 100);
}

/** has the film got what people are after this year? */
export function trendOf(g: GameState, film: Film): "hot" | "cold" | null {
  const n = (k: Kind) => kept(film).filter((s) => s.scene.kind === k).length;
  return n(g.hot) >= 2 ? "hot" : n(g.cold) >= 2 ? "cold" : null;
}

export const carriedBy = (film: Film, a: Actor) => kept(film).filter((s) => s.actorId === a.id).length;


const surname = (n: string) => n.split(" ").slice(1).join(" ") || n;

/** everyone has an idea for the poster. You pick whose. */
export function posterPitches(g: GameState, film: Film): Pitch[] {
  const p = T.poster;
  const d = film.director!;
  const lead = film.lead!;
  const co = film.costar;
  const pushy = co && (co.manner === "diva" || co.draw >= lead.draw || !!dealOn(film, "poster", "costar"));
  const sulk = pushy ? { costar: -1 } : {};
  const out: Pitch[] = [
    {
      id: "director", by: d.name, title: "The odd one",
      text: `${d.name}'s own design. It's beautiful, and nobody can tell what the film is.`,
      reach: p.director.reach, legs: 1, critics: p.director.critics,
      catches: { reach: p.director.catches, chance: p.director.chance },
      fx: { director: 1, ...(lead.draw >= 3 ? { lead: -1 } : {}), ...sulk },
    },
    {
      id: "lead", by: lead.name, title: `${surname(lead.name)}'s face`,
      text: `Just ${lead.name}, very large, looking slightly to the left.`,
      reach: p.lead.base + p.lead.perDraw * lead.draw, legs: 1, critics: 0,
      fx: { lead: 1, ...(d.style === "art" ? { director: -1 } : {}), ...sulk },
    },
  ];
  if (co && pushy) {
    const n = carriedBy(film, co);
    out.push({
      id: "costar", by: co.name, title: `${surname(co.name)}'s face`,
      text: n <= 1
        ? `${co.name} wants to be the big face. They're in ${n === 1 ? "one scene" : "none of the big scenes"}.`
        : `${co.name} wants to be the big face, and says so every morning.`,
      reach: p.costar.base + p.costar.perDraw * co.draw, legs: n <= 1 ? p.cameoLegs : 1, critics: 0,
      fx: { costar: 1, lead: -2 },
    });
  }
  const has = kept(film).filter((s) => s.scene.kind === g.hot).length;
  const what = KIND_LABELS[g.hot].toLowerCase();
  out.push({
    id: "marketing", by: "Marketing", title: `Sell the ${what}`,
    text: has >= 1 ? `People want ${what} this year, so show them ${what}.` : `People want ${what} this year. There isn't any in the film, but who's checking?`,
    reach: p.marketing.reach, legs: has >= 1 ? 1 : p.marketing.lieLegs, critics: has >= 1 ? 0 : -3,
    fx: { director: -1, bank: 2, ...sulk },
  });
  out.push({
    id: "everyone", by: "Everyone", title: "All of it at once",
    text: "Every face, every idea, one poster. Nobody loves it and nobody storms out.",
    reach: 1, legs: 1, critics: 0, fx: { halfway: true },
  });
  return out;
}

export function pitchOf(g: GameState, film: Film): Pitch | null {
  if (film.pitch) return film.pitch;
  return film.poster && film.director && film.lead ? posterPitches(g, film).find((x) => x.id === film.poster) ?? null : null;
}

/** what the lead says about you in interviews */
export function pressOf(g: GameState, film: Film): number {
  const b = film.lead ? bondWith(g, film.lead.id) : 0;
  return b >= 2 ? T.press.love : b <= -2 ? T.press.hate : 1;
}

export function rivalsIn(g: GameState, date: Stamp) {
  return g.calendar.filter((r) => sameStamp(r.date, date));
}

/** the share of the crowd left after everyone else opening that season */
export function roomFor(g: GameState, film: Film, date: Stamp): number {
  const others = rivalsIn(g, date).map((r) => ({ size: r.size, genre: r.genre }));
  for (const f of g.films) {
    if (f.id !== film.id && f.stage === "dated" && f.date && sameStamp(f.date, date)) others.push({ size: f.size, genre: f.genre });
  }
  const clash = others.reduce((s, r) => s + T.clash[r.size] + (r.genre === film.genre ? T.clashSameGenre : 0), 0);
  return 1 / (1 + clash);
}

export interface Plan {
  route: Route;
  campaign: Campaign;
  date: Stamp;
}

export function releaseCost(film: Film, plan: Pick<Plan, "route" | "campaign">): number {
  if (plan.route === "streaming") return 0;
  if (plan.route === "festival") return round1(T.festival.fee + film.budget * T.campaignCost.quiet);
  return round1(film.budget * T.campaignCost[plan.campaign]);
}

/** what comes back to the studio, before luck */
export function takings(g: GameState, film: Film, plan: Plan, crowd: number, critics: number, caught = false): number {
  const cost = GENRES[film.genre].cost;
  if (plan.route === "streaming") return film.spent * (T.streaming.base + (T.streaming.draw * drawOf(film)) / 100);
  if (plan.route === "festival") {
    const f = T.festival;
    return cost ** 0.75 * 1.9 * T.sizeCost[film.size] ** f.sizePow * f.base * ((critics * 0.8 + crowd * 0.2) / 60) ** f.pow;
  }
  const poster = pitchOf(g, film);
  const reach = poster ? (caught && poster.catches ? poster.catches.reach : poster.reach) : 1;
  const trend = trendOf(g, film);
  const heat = T.heat.base + (drawOf(film) / 100) * T.heat.scale;
  const legs = T.legs.base + (crowd / 60) ** T.legs.pow;
  const loudMiss = plan.campaign === "loud" && crowd < T.loudBar ? T.loudMiss : 1;
  return (
    cost * T.sizeReach[film.size] * heat * legs * loudMiss * T.campaignReach[plan.campaign] *
    T.season[plan.date.season] * roomFor(g, film, plan.date) *
    reach * (poster?.legs ?? 1) * (trend ? T.trend[trend] : 1) * pressOf(g, film)
  );
}

/** percent of profit promised to the cast */
export function profitShare(film: Film): number {
  const share = (a: Actor | null, deal: string) => (a && deal === "share" ? a.draw * T.share : 0);
  return share(film.lead, film.leadDeal) + share(film.costar, film.costarDeal);
}

export function netProfit(film: Film, income: number, cost: number): number {
  const p = income - cost;
  return round1(p > 0 ? p * (1 - profitShare(film)) : p);
}

/** low, likely, high profit: what the release screen shows */
export function forecast(g: GameState, film: Film, plan: Plan) {
  const s = scores(film, film.tested);
  const pitch = pitchOf(g, film);
  const extra = { up: film.bets.reduce((n, b) => n + Math.max(0, b.win), 0), down: film.bets.reduce((n, b) => n + Math.min(0, b.lose), 0) };
  const cost = film.spent + releaseCost(film, plan);
  const blur = film.tested ? 2 : 8;
  const at = (dCrowd: number, dCritics: number, luck: number, caught = false) =>
    netProfit(
      film,
      takings(g, film, plan, clamp(s.crowd + dCrowd, 1, 99), clamp(s.critics + dCritics + (pitch?.critics ?? 0), 1, 99), caught) *
        (plan.route === "streaming" ? 1 : luck),
      cost,
    );
  const swing = film.ending === "open" ? T.openSwing : 0;
  const e = Math.exp(T.luck);
  return {
    low: at(-blur - swing + extra.down, -2 - swing, 1 / e),
    mid: at(0, 0, 1),
    high: at(blur + swing + extra.up, 2 + swing, e, true),
    cost,
    crowd: s.crowd,
    critics: s.critics,
  };
}

export const ENDING_LABELS: Record<Ending, string> = {
  happy: "Happy ending",
  writer: "The writer's ending",
  open: "Leave it open",
};
