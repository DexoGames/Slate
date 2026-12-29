import { BLOW_UPS, LETTERS, ON_SET, type Cast, type MomentDef } from "../data/moments";
import { RIVAL_STUDIOS } from "../data/names";
import { KINDS } from "../data/scenes";
import { TAGLINES } from "../data/taglines";
import {
  answerTo, budgetFor, carriedBy, choices, dealOn, kept, netProfit, performer, releaseCost, retakeTension, rollTake,
  sameStamp, pitchOf, posterPitches, scores, stampAt, stampIndex, takePower, takings, tensionMax,
} from "./film";
import { actorFee, bondWith, chemistry, dealFee, feeFor, makeActor, makeDirector, pairId, refreshPeople, talkChance, willWork } from "./people";
import { chance, clamp, int, lognormalMeanOne, makeId, makeRng, normal, pick, range, type Rng } from "./rng";
import { makeOwnScript, makeScript, makeSequel, makeTitle, rewrite, round1, type Idea } from "./scripts";
import { ASKS, GENRES, GENRE_LIST, SETTLED, T, UPGRADES } from "./tuning";
import type {
  Actor, Agreed, Answer, Ask, AskId, Campaign, Deal, Director, Ending, Film, Fx, GameState, Kind, Line, Mode, Moment, Owed, PosterId,
  Result, RivalFilm, Role, Route, Score, Shot, Size, Stamp, UpgradeId, Verdict,
} from "./types";

export type Action =
  | { type: "buy"; scriptId: string }
  | { type: "write"; idea: Idea }
  | { type: "sequel"; filmId: string }
  | { type: "rewrite"; filmId: string; toward: "crowd" | "critics" }
  | { type: "drop"; filmId: string }
  | { type: "sign"; filmId: string; directorId: string; answers: Answer[] }
  | { type: "cast"; filmId: string; slot: "lead" | "costar"; actorId: string | null; deal: Deal; answers?: Answer[] }
  | { type: "talk"; filmId: string; actorId: string }
  | { type: "size"; filmId: string; size: Size }
  | { type: "shoot"; filmId: string }
  | { type: "roll"; filmId: string; sceneId: string; actorId?: string }
  | { type: "retake"; filmId: string }
  | { type: "keep"; filmId: string }
  | { type: "overtime"; filmId: string }
  | { type: "choose"; filmId: string; option: number }
  | { type: "test"; filmId: string }
  | { type: "reshoot"; filmId: string; shotId: string }
  | { type: "cut"; filmId: string; shotId: string }
  | { type: "ending"; filmId: string; ending: Ending }
  | { type: "poster"; filmId: string; poster: PosterId }
  | { type: "break"; filmId: string; personId: string; askId: AskId }
  | { type: "breakNext"; personId: string }
  | { type: "release"; filmId: string; route: Route; campaign: Campaign; date: Stamp }
  | { type: "letter"; option: number }
  | { type: "loan" }
  | { type: "upgrade"; id: UpgradeId }
  | { type: "season" }
  | { type: "next" }; // on from a premiere or a year

// ---------------------------------------------------------------- questions the screens ask too

export const credit = (g: GameState) => round1(T.credit.base + T.credit.perTrust * g.bank);
export const canPay = (g: GameState, amount: number) => amount <= 0 || g.cash - amount >= -credit(g);
export const slots = (g: GameState) => T.slots + (g.upgrades.includes("stage") ? 1 : 0);
export const working = (g: GameState) => g.films.filter((f) => f.stage === "develop" || f.stage === "shoot" || f.stage === "edit");
export const hasSlot = (g: GameState) => working(g).length < slots(g);
export const overhead = (g: GameState) =>
  round1(T.overhead * (1 + T.overheadGrowth * g.clock.year) + T.overheadPerFilm * working(g).length);
export const targets = (g: GameState) => {
  const i = Math.min(g.clock.year, T.bankTarget.length - 1);
  return { profit: Math.max(T.bankTarget[i], Math.round(g.lastProfit * T.again)), critics: T.criticsTarget[i] };
};

/** already on another set this season */
export function isBusy(g: GameState, personId: string, filmId?: string): boolean {
  return g.films.some(
    (f) =>
      f.id !== filmId &&
      (f.stage === "shoot" || (f.stage === "edit" && f.wrapped !== null && sameStamp(f.wrapped, g.clock))) &&
      [f.director?.id, f.lead?.id, f.costar?.id].includes(personId),
  );
}

/** the actor a director insists on: always the same one while the actor is around */
export function starFor(g: GameState, d: Director): Actor | undefined {
  const rank = (id: string) => {
    let h = g.seed;
    for (const c of d.id + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  };
  return [...g.actors].filter((a) => willWork(g, a)).sort((a, b) => rank(a.id) - rank(b.id))[0];
}

export function asksOf(g: GameState, d: Person): Ask[] {
  return d.asks.map((id) => {
    if (id !== "my-star" || !("style" in d)) return { id };
    const star = starFor(g, d);
    return { id, actorId: star?.id, actorName: star?.name };
  });
}

type Person = Director | Actor;

/** what your word counts for at the moment */
export function wordWorth(g: GameState): number {
  const now = stampIndex(g.clock);
  const talk = g.gossip.filter((t) => now - t < T.deal.memory).length;
  return T.deal.promise[Math.min(talk, T.deal.promise.length - 1)];
}

export function answerWorth(g: GameState, a: Answer): number {
  return a === 3 ? T.deal.contract : a === 2 ? wordWorth(g) : a === 1 ? T.deal.halfway : 0;
}

/** how much of what they asked for they need before they'll sign */
export function pointsNeeded(g: GameState, p: Person): number {
  return Math.max(0, T.deal.needs[p.asks.length] - (bondWith(g, p.id) >= 2 ? 1 : 0));
}

/** how far short these answers are, and what that adds to the fee. Null if they'd walk away. */
export function shortfall(g: GameState, p: Person, answers: Answer[]): { points: number; extra: number } | null {
  const points = Math.max(0, pointsNeeded(g, p) - answers.reduce<number>((n, a) => n + answerWorth(g, a), 0));
  return points > T.deal.mostShort ? null : { points, extra: points * T.deal.short };
}

/** why you can't put this in writing: two people can't both be promised the same thing */
export function cantSign(g: GameState, f: Film, role: Role, personId: string, ask: AskId, answer: Answer): string | null {
  if (answer !== 3 && answer !== 1) return null;
  const others = f.deals.filter((d) => d.role !== role && d.personId !== personId && (d.answer === 3 || d.answer === 1));
  const has = (id: AskId, full?: boolean) => others.find((d) => d.ask.id === id && (!full || d.answer === 3));
  if (ask === "poster") {
    const o = others.find((d) => d.ask.id === "poster" && (d.answer === 3 || answer === 3));
    if (o) return `The poster is in ${o.name}'s contract`;
  }
  const clash = ask === "survive" ? has("true-ending") : ask === "true-ending" ? has("survive") : undefined;
  if (clash && (answer === 3 || clash.answer === 3)) return `The ending is in ${clash.name}'s contract`;
  if (ask === "next") {
    const same = g.owed.filter((o) => o.contract && o.personId !== personId && o.director === (role === "director"));
    const here = others.filter((d) => d.ask.id === "next" && (d.role === "director") === (role === "director"));
    const names = [...same.map((o) => o.name), ...here.map((d) => d.name)];
    if (names.length >= (role === "director" ? 1 : 2)) return `Your next film is already in ${names[0]}'s contract`;
  }
  return null;
}

/** people you owe a place in the very next film, who could take it */
export function owedNow(g: GameState, f: Film): Owed[] {
  return g.owed.filter((o) => {
    if (o.within > 1) return false;
    if ([f.director, f.lead, f.costar].some((x) => x?.id === o.personId)) return false;
    const p = [...g.directors, ...g.actors].find((x) => x.id === o.personId);
    return !!p && willWork(g, p) && !isBusy(g, p.id, f.id);
  });
}

/** why you can't start shooting yet, or null */
export function shootBlock(g: GameState, f: Film): string | null {
  if (!f.director) return "You need a director";
  if (!f.lead) return "You need a lead";
  const star = dealOn(f, "my-star")?.ask;
  if (star?.actorId) {
    const all = answerTo(f, "my-star") > 1;
    if (all && f.lead.id !== star.actorId) return `${star.actorName} has to be the lead: it's in ${f.director.name}'s contract`;
    if (f.lead.id !== star.actorId && f.costar?.id !== star.actorId) return `${star.actorName} has to be in it: it's in ${f.director.name}'s contract`;
  }
  const next = owedNow(g, f).sort((a, b) => Number(b.contract) - Number(a.contract))[0];
  if (next) return next.contract ? `${next.name} is signed for this film` : `You promised ${next.name} a place in this film`;
  if (answerTo(f, "big-budget") > 1 && f.size === "small") return "You promised a proper budget";
  for (const p of [f.director, f.lead, f.costar]) if (p && isBusy(g, p.id, f.id)) return `${p.name} is on another set until next season`;
  if (!canPay(g, shootCost(g, f))) return "You can't afford this";
  return null;
}

export function castCost(g: GameState, f: Film): number {
  const one = (a: Actor | null, deal: Deal) => (a ? dealFee(g, a, deal, f.talks[a.id]) * (1 + (f.extra[a.id] ?? 0)) : 0);
  return round1(one(f.lead, f.leadDeal) + one(f.costar, f.costarDeal));
}
export const directorCost = (g: GameState, f: Film) => (f.director ? round1(feeFor(g, f.director) * (1 + (f.extra[f.director.id] ?? 0))) : 0);
export const shootCost = (g: GameState, f: Film) => round1(budgetFor(f) + castCost(g, f) + directorCost(g, f));

/** the bank asks for something when it is the bank's money, or a lot of anyone's */
export function bankWantsNote(g: GameState, f: Film): boolean {
  return f.size === "big" || g.cash - shootCost(g, f) < 0;
}

export const cutsAllowed = (f: Film) => (answerTo(f, "final-cut") > 1 ? 0 : answerTo(f, "final-cut") === 1 ? 1 : 99);
export const testCost = (f: Film) => round1(Math.max(0.2, f.budget * T.testPct));
export const reshootCost = (g: GameState, f: Film) =>
  f.reshoots === 0 && g.upgrades.includes("suite") ? 0 : round1(Math.max(0.3, f.budget * T.reshootPct));
export const overtimeCost = (f: Film) => round1(Math.max(0.2, f.budget * T.overtime.budgetPct));
export const canEdit = (g: GameState, f: Film) => f.stage === "edit" && (!f.wrapped || stampIndex(g.clock) > stampIndex(f.wrapped));

interface Plan {
  route?: Route;
  season?: number;
  ending?: Ending;
  test?: boolean;
  reshoot?: boolean;
  /** cutting this scene */
  cut?: string;
  poster?: PosterId;
}

/** the agreement standing in the way of this, if any */
export function promiseAgainst(f: Film, what: Plan): Agreed | null {
  const on = (id: AskId, test: (d: Agreed, all: boolean) => boolean) =>
    f.deals.find((d) => d.ask.id === id && d.answer > 0 && !d.broken && test(d, d.answer > 1));
  const found =
    (what.cut !== undefined &&
      (on("final-cut", () => f.shots.filter((s) => s.cut).length >= cutsAllowed(f)) ??
        on("scenes", (d, all) => {
          const shot = f.shots.find((s) => s.scene.id === what.cut);
          return shot?.actorId === d.personId && kept(f).filter((s) => s.actorId === d.personId).length <= (all ? 2 : 1);
        }))) ||
    (what.test && on("no-test", (_, all) => all)) ||
    (what.reshoot && on("no-test", () => true)) ||
    (what.ending &&
      (on("true-ending", (_, all) => (all ? what.ending !== "writer" : what.ending === "happy")) ??
        on("survive", (_, all) => (all ? what.ending !== "happy" : what.ending === "writer")))) ||
    (what.route && on("festival", (_, all) => all && what.route !== "festival")) ||
    (what.season !== undefined && on("festival", (_, all) => !all && what.season !== 3)) ||
    (what.poster && on("poster", (d, all) => (all ? what.poster !== d.role : what.poster !== d.role && what.poster !== "everyone")));
  return found || null;
}

export const promiseText = (id: AskId, answer: Answer) => (answer > 1 ? ASKS[id].yes : ASKS[id].half);

/** how famous someone is, 1 to 5 */
const fame = (p: Person | undefined) => (!p ? 2 : "draw" in p ? Math.max(p.draw, p.skill - 1) : p.skill);

/** what breaking your word to someone would do: some of it certain, some of it only if it gets out */
export function breakEffect(g: GameState, personId: string) {
  const n = fame([...g.directors, ...g.actors].find((x) => x.id === personId));
  const b = T.broken;
  return {
    bond: b.bond,
    artists: Math.round(b.perFame * n),
    leak: clamp(b.leak.base + b.leak.perFame * n + b.leak.perBond * bondWith(g, personId), 0.1, 0.95),
    leakArtists: Math.round(b.leak.artists + b.leak.perFameArtists * n),
  };
}

/** nothing you're allowed to do with this film is affordable, so the contract can't be kept */
export function cantKeep(g: GameState, f: Film): Agreed | null {
  if (!canEdit(g, f)) return null;
  const d = f.deals.find((x) => x.ask.id === "festival" && x.answer === 3 && !x.broken);
  return d && !canPay(g, releaseCost(f, { route: "festival", campaign: "quiet" })) ? d : null;
}

export function castOf(f: Film): Cast {
  return {
    film: f,
    director: f.director?.name ?? "the director",
    lead: f.lead?.name ?? "the lead",
    costar: f.costar?.name ?? "the co-star",
    pay: (pct) => round1(Math.max(0.2, f.budget * pct)),
  };
}

export function optionCost(o: { fx: Fx }): number {
  return Math.max(0, -(o.fx.cash ?? 0));
}

export const canSequel = (g: GameState, f: Film) =>
  !!f.result && f.result.verdict !== "flop" && f.result.verdict !== "bomb" && f.result.crowd >= T.sequelFrom.crowd &&
  !g.films.some((x) => x.script.sequelTo === f.id);

export function label(standing: number): "masterpiece" | "classic" | "cult" | null {
  const l = T.labels;
  return standing >= l.masterpiece ? "masterpiece" : standing >= l.classic ? "classic" : standing >= l.cult ? "cult" : null;
}

// ---------------------------------------------------------------- score

function grade(total: number): string {
  if (total >= 80) return "Legendary";
  if (total >= 58) return "One of the greats";
  if (total >= 38) return "A proper studio";
  if (total >= 20) return "Getting there";
  if (total >= 8) return "Small but trying";
  return "Forgotten";
}

export const artPoints = (g: GameState) =>
  g.films.reduce((s, f) => {
    if (!f.result) return s;
    const l = label(f.result.standing);
    return s + (l ? T.artPoints[l] : 0) + f.result.awards.length * T.awards.art;
  }, 0);

/** money times art, so neither is worth much alone */
export function scoreOf(money: number, art: number, years: number): Score {
  const scale = Math.max(1, years) / 10;
  const m = round1(clamp((money / (T.score.moneyPar * scale ** 1.5)) * 10, 0, 10));
  const a = round1(clamp((art / (T.score.artPar * scale)) * 10, 0, 10));
  const total = Math.round(m * a);
  return { money: m, art: a, total, grade: grade(total) };
}

const elapsed = (g: GameState) => g.clock.year + g.clock.season / 4;
export const scoreNow = (g: GameState, atEnd = false) =>
  scoreOf(g.totalProfit, artPoints(g), atEnd && g.mode.kind === "campaign" ? g.mode.years : Math.max(1, elapsed(g)));

export function league(g: GameState) {
  const mine = { name: g.studioName, money: g.totalProfit, art: artPoints(g), you: true };
  const rows = [mine, ...g.rivals.map((r) => ({ name: r.name, money: r.money, art: r.art, you: false }))];
  return rows
    .map((r) => ({ ...r, points: Math.round((Math.max(0, r.money) + 4) * (r.art + 2)) }))
    .sort((a, b) => b.points - a.points);
}
export const rankOf = (g: GameState) => league(g).findIndex((r) => r.you) + 1;

// ---------------------------------------------------------------- a new studio

export function newGame(seed: number, studioName: string, mode: Mode): GameState {
  const rng = makeRng(seed);
  const ids = { nextId: 1 };
  const taken = new Set<string>();
  const directors = [1, 2, 2, 3, 3, 3, 4, 4, 5].map((s) => makeDirector(rng, ids, taken, s));
  const actors = Array.from({ length: 14 }, (_, i) => makeActor(rng, ids, taken, i < 3));
  const names = shuffle(rng, [...RIVAL_STUDIOS]).slice(0, 5);
  const paces: [number, number][] = [[26, 1.6], [8, 5], [16, 3.4], [12, 2.2], [5, 2.5]];
  const g: GameState = {
    seed, rng: 0, nextId: 0, mode, studioName,
    clock: { year: 0, season: 0 },
    cash: T.start.cash, bank: T.start.bank, artists: T.start.artists,
    scripts: Array.from({ length: 4 }, (_, i) => makeScript(rng, ids, pick(rng, i < 2 ? (["drama", "romance", "horror", "comedy"] as const) : GENRE_LIST))),
    directors, actors, films: [],
    rivals: names.map((name, i) => ({ name, pace: paces[i], money: round1(paces[i][0] * 1.2), art: round1(paces[i][1] * 1.2) })),
    calendar: [],
    hot: pick(rng, KINDS), cold: "drama", wroteIn: -1,
    upgrades: [], bonds: {}, pairs: [], owed: [], gossip: [], notice: null, letter: null, lettersSeen: [],
    yearProfit: 0, lastProfit: 0, yearCritics: 0, totalProfit: 0,
    premieres: [], report: null, rank: 6, screen: "studio", news: [], over: null,
  };
  g.cold = pick(rng, KINDS.filter((k) => k !== g.hot));
  g.nextId = ids.nextId;
  for (let i = 1; i <= 4; i++) addRivals(rng, g, stampAt(i));
  g.rank = rankOf(g);
  g.rng = rng.state;
  return g;
}

function addRivals(rng: Rng, g: GameState, date: Stamp) {
  const n = date.season === 2 ? int(rng, 2, 3) : int(rng, 0, 2);
  for (let i = 0; i < n; i++) {
    const r = pick(rng, g.rivals);
    const genre = pick(rng, GENRE_LIST);
    const arty = r.pace[1] / (r.pace[0] + r.pace[1] * 3);
    const film: RivalFilm = {
      studio: r.name, title: makeTitle(rng, genre), genre, date,
      size: date.season === 2 ? pick(rng, ["medium", "big"] as const) : pick(rng, ["small", "medium", "big"] as const),
      crowd: Math.round(clamp(normal(rng, 66 - arty * 30, 10), 20, 95)),
      critics: Math.round(clamp(normal(rng, 48 + arty * 55, 10), 15, 94)),
    };
    g.calendar.push(film);
  }
}

// ---------------------------------------------------------------- changing things

/** trust comes slower the more you have, and goes just as fast */
export function trustAfter(now: number, change: number): number {
  const [low, high] = T.gain;
  return clamp(Math.round((change > 0 ? now + change * (low + (high - low) * (now / 100)) : now + change) * 10) / 10);
}

const addBond = (g: GameState, id: string, by: number) => {
  g.bonds[id] = clamp((g.bonds[id] ?? 0) + by, -3, 3);
};

/** you broke your word. How bad it gets depends on who, and on who finds out. */
function breakWord(rng: Rng, g: GameState, personId: string, name: string) {
  const e = breakEffect(g, personId);
  g.artists = trustAfter(g.artists, e.artists);
  if (chance(rng, e.leak)) {
    g.artists = trustAfter(g.artists, e.leakArtists);
    g.gossip = [...g.gossip, stampIndex(g.clock)].slice(-6);
    g.notice = { text: `${name} told everyone. Your word is worth less for a while`, tone: "bad" };
  } else g.notice = { text: `${name} is hurt, but kept it quiet`, tone: "plain" };
  addBond(g, personId, e.bond);
}

/** a contract that truly couldn't be kept */
function breach(g: GameState, d: { personId: string; name: string }) {
  const p = [...g.directors, ...g.actors].find((x) => x.id === d.personId);
  const b = T.breach;
  const fine = round1((p?.fee ?? 1) * b.fee);
  g.cash = round1(g.cash - fine);
  g.yearProfit = round1(g.yearProfit - fine);
  g.totalProfit = round1(g.totalProfit - fine);
  g.artists = trustAfter(g.artists, b.artists);
  g.bank = trustAfter(g.bank, b.bank);
  g.gossip = [...g.gossip, stampIndex(g.clock)].slice(-6);
  addBond(g, d.personId, b.bond);
  g.notice = { text: `You broke ${d.name}'s contract. The lawyers took $${fine}M`, tone: "bad" };
}

function agree(f: Film, role: Role, p: Person, asks: Ask[], answers: Answer[]) {
  f.deals = [
    ...f.deals.filter((d) => d.role !== role && d.personId !== p.id),
    ...asks.map((ask, i) => ({ personId: p.id, name: p.name, role, ask, answer: answers[i], broken: false })),
  ];
}

/** can these answers be given to this person, for this part? */
function dealOk(g: GameState, f: Film, role: Role, p: Person, answers: Answer[]): boolean {
  return (
    answers.length === p.asks.length &&
    answers.every((a, i) => !(a === 2 && SETTLED.includes(p.asks[i])) && !cantSign(g, f, role, p.id, p.asks[i], a)) &&
    shortfall(g, p, answers) !== null
  );
}

function applyFx(g: GameState, fx: Fx, film: Film | undefined, personId: string | undefined, what: string) {
  if (fx.cash) {
    g.cash = round1(g.cash + fx.cash);
    if (film && film.stage !== "out" && fx.cash < 0) film.spent = round1(film.spent - fx.cash);
    else {
      g.yearProfit = round1(g.yearProfit + fx.cash);
      g.totalProfit = round1(g.totalProfit + fx.cash);
    }
  }
  g.bank = trustAfter(g.bank, (fx.bank ?? 0));
  g.artists = trustAfter(g.artists, (fx.artists ?? 0));
  if (personId && fx.person) addBond(g, personId, fx.person);
  if (!film) return;
  if (fx.director && film.director) addBond(g, film.director.id, fx.director);
  if (fx.lead && film.lead) addBond(g, film.lead.id, fx.lead);
  if (fx.costar && film.costar) addBond(g, film.costar.id, fx.costar);
  if (fx.tension) film.tension = Math.max(0, film.tension + fx.tension);
  if (fx.takes) film.takesLeft = Math.max(0, film.takesLeft + fx.takes);
  if (fx.halfway) film.compromises += 1;
  if (fx.crowd || fx.art) film.mods.push({ label: what, crowd: fx.crowd ?? 0, art: fx.art ?? 0 });
  if (fx.bet) film.bets.push(fx.bet);
  if (fx.standing && film.result) film.result.standing = clamp(film.result.standing + fx.standing);
}

function startMoment(rng: Rng, g: GameState, f: Film, pool: MomentDef[]) {
  const fits = pool.filter((m) => (!m.when || m.when(f, g)) && !f.moments.includes(m.id));
  if (fits.length === 0) return;
  const fresh = fits.filter((m) => !g.lettersSeen.includes(m.id));
  // things about these particular people come up first
  const own = fresh.filter((m) => m.when);
  const def = pick(rng, own.length > 0 && chance(rng, 0.6) ? own : fresh.length > 0 ? fresh : fits);
  const c = castOf(f);
  f.moment = { id: def.id, title: def.title, text: def.text(c), filmId: f.id, options: def.options(c) };
  f.moments.push(def.id);
  g.lettersSeen = [...g.lettersSeen, def.id].slice(-16);
}

function boil(rng: Rng, g: GameState, f: Film) {
  if (f.moment || f.tension < tensionMax(f)) return;
  f.tension = T.tensionAfter;
  startMoment(rng, g, f, BLOW_UPS);
}

function rollScene(rng: Rng, g: GameState, f: Film, sceneId: string, retake: boolean, actorId?: string) {
  const scene = f.script.scenes.find((s) => s.id === sceneId)!;
  const old = f.rolling;
  const wanted = old?.actorId ?? actorId;
  const actor = choices(f).find((a) => a.id === wanted) ?? performer(f, scene);
  const quality = rollTake(rng, takePower(g, f, scene, retake, actor));
  f.takesLeft -= 1;
  if (retake) f.tension += retakeTension(actor, old?.takes ?? 1);
  f.rolling = {
    scene, quality, takes: (old?.takes ?? 0) + 1, actorId: actor.id, cut: false,
    reaction: old?.reaction ?? clamp(Math.round(normal(rng, 0, T.reaction)), -2, 2),
  };
}

function keepScene(rng: Rng, g: GameState, f: Film) {
  const shot = f.rolling!;
  f.rolling = null;
  f.shots.push(shot);
  const actor = f.lead!.id === shot.actorId ? f.lead! : f.costar!;
  if (shot.quality >= 2 && actor.manner === "joker") f.tension = Math.max(0, f.tension - 1);
  if (f.costar && chemistry(g.seed, f.lead!, f.costar) === "clash" && f.day % 2 === 1) f.tension += 1;
  if (actor.manner === "method" || f.director!.manner === "tyrant") f.tension += f.day % 2;
  f.table = f.table.filter((id) => id !== shot.scene.id);
  if (f.deck.length > 0) f.table.push(f.deck.shift()!);
  f.day += 1;
  f.today = f.tomorrow;
  f.tomorrow = pickDay(rng, f);
  boil(rng, g, f);
  if (!f.moment && T.momentDays.includes(f.day - 1)) startMoment(rng, g, f, ON_SET);
  maybeWrap(g, f);
}

/** days mostly suit something still in the script */
function pickDay(rng: Rng, f: Film): Kind {
  const left = [...f.table, ...f.deck].map((id) => f.script.scenes.find((s) => s.id === id)!.kind);
  return left.length > 0 && chance(rng, 0.75) ? pick(rng, left) : pick(rng, KINDS);
}

function maybeWrap(g: GameState, f: Film) {
  if (f.stage !== "shoot" || f.moment || f.rolling) return;
  if (f.shots.length < T.days && f.takesLeft > 0) return;
  // an extra take is always found for a film that would be too short to release
  if (f.shots.length < T.minScenes) {
    f.takesLeft = Math.max(f.takesLeft, 1);
    return;
  }
  f.stage = "edit";
  f.wrapped = { ...g.clock };
  // the days ran out before someone got what their contract says
  for (const d of f.deals) {
    if (d.ask.id !== "scenes" || d.broken || d.answer === 0 || d.answer === 2) continue;
    if (carriedBy(f, d.role === "lead" ? f.lead! : f.costar!) >= (d.answer === 1 ? 1 : 2)) continue;
    d.broken = true;
    breach(g, d);
  }
  if (f.costar) {
    const id = pairId(f.lead!.id, f.costar.id);
    if (!g.pairs.includes(id)) g.pairs.push(id);
  }
}

function newFilm(rng: Rng, g: GameState, script: Film["script"]): Film {
  return {
    id: makeId(rng, g.nextId++, "f"), title: script.title, genre: script.genre, script, stage: "develop",
    director: null, deals: [], extra: {}, lead: null, costar: null, leadDeal: "fee", costarDeal: "fee", talks: {},
    size: "medium", spent: 0, budget: 0, table: [], deck: [], day: 1, today: "drama", tomorrow: "drama",
    takesLeft: 0, tension: 0, shots: [], rolling: null, moment: null, moments: [], overtime: 0, compromises: 0,
    mods: [], wish: "", note: null, tested: false, reshoots: 0, ending: "open", date: null, route: "wide",
    campaign: "normal", wrapped: null,
    poster: null, pitch: null, bets: [], tagline: pick(rng, TAGLINES[GENRES[script.genre].kinds[0]]),
  };
}

function shuffle<X>(rng: Rng, xs: X[]): X[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(rng, 0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function startShoot(rng: Rng, g: GameState, f: Film) {
  const cost = shootCost(g, f);
  const wantsNote = bankWantsNote(g, f);
  f.budget = budgetFor(f);
  g.cash = round1(g.cash - cost);
  f.spent = round1(f.spent + cost);
  for (const p of [f.director!, f.lead!, f.costar]) if (p && g.bonds[p.id] === undefined) g.bonds[p.id] = 0;
  // places owed in this film are paid, and new ones start counting from the next
  const here = [f.director!.id, f.lead!.id, f.costar?.id];
  g.owed = g.owed
    .filter((o) => !here.includes(o.personId))
    .map((o) => ({ ...o, within: Math.max(1, o.within - 1) }));
  for (const d of f.deals) {
    if (d.answer === 0) g.artists = trustAfter(g.artists, T.askNo);
    if (d.answer === 1) f.compromises += 1;
    if (d.ask.id === "next" && d.answer > 0) {
      g.owed.push({ personId: d.personId, name: d.name, director: d.role === "director", contract: d.answer !== 2, within: d.answer === 1 ? 2 : 1 });
    }
  }
  const order = shuffle(rng, f.script.scenes);
  // the scene the director dreams about is one of the best for critics, and turns up early
  const wish = [...order].sort((a, b) => b.art - a.art)[int(rng, 0, 1)];
  f.wish = wish.id;
  const rest = order.filter((s) => s.id !== wish.id);
  rest.splice(int(rng, 0, T.hand + 1), 0, wish);
  f.table = rest.slice(0, T.hand).map((s) => s.id);
  f.deck = rest.slice(T.hand).map((s) => s.id);
  f.takesLeft = T.takes[f.size] + (f.director!.manner === "speedy" ? T.manner.speedyTakes : 0);
  f.ending = answerTo(f, "true-ending") > 1 ? "writer" : answerTo(f, "survive") > 1 ? "happy" : "open";
  if (wantsNote) {
    const out = answerTo(f, "no-notes");
    if (out > 1) g.bank = trustAfter(g.bank, T.noNotes);
    else {
      // the bank likes what's popular, if the script has any of it
      const kinds = f.script.scenes.map((s) => s.kind);
      const can = KINDS.filter((k) => kinds.filter((x) => x === k).length >= 2);
      const kind = can.includes(g.hot) ? g.hot : pick(rng, can.length > 0 ? can : kinds);
      f.note = { kind, count: out === 1 ? 1 : 2 };
    }
  }
  f.stage = "shoot";
  f.today = pickDay(rng, f);
  f.tomorrow = pickDay(rng, f);
}

// ---------------------------------------------------------------- opening night

export function verdictOf(profit: number, cost: number): Verdict {
  const r = profit / Math.max(1, cost);
  return r >= 1.5 ? "smash" : r >= 0.25 ? "hit" : r >= -0.12 ? "even" : r >= -0.5 ? "flop" : "bomb";
}

function openFilm(rng: Rng, g: GameState, f: Film) {
  const swing = f.ending === "open" ? (chance(rng, 0.5) ? T.openSwing : -T.openSwing) : 0;
  const s = scores(f, true);
  const why = { crowd: s.why.crowd, critics: s.why.critics, money: [] as Line[] };
  if (swing) {
    why.crowd.push({ label: swing > 0 ? "They loved arguing about the ending" : "The ending annoyed people", value: swing });
    why.critics.push({ label: swing > 0 ? "A brave ending" : "An unfinished ending", value: swing });
  }
  let bets = 0;
  for (const b of f.bets) {
    const won = chance(rng, b.chance);
    const value = won ? b.win : b.lose;
    bets += value;
    if (value) why.crowd.push({ label: won ? `${b.what}: people adore it` : `${b.what}: people didn't get it`, value });
  }
  const pitch = pitchOf(g, f);
  const caught = !!pitch?.catches && chance(rng, pitch.catches.chance);
  if (pitch?.critics) why.critics.push({ label: "The poster", value: pitch.critics });
  const crowd = Math.round(clamp(s.crowd + swing + bets, 1, 99));
  const critics = Math.round(clamp(s.critics + swing + (pitch?.critics ?? 0) + normal(rng, 0, 2), 1, 99));
  const plan = { route: f.route, campaign: f.campaign, date: g.clock };
  const luck = f.route === "streaming" ? 1 : lognormalMeanOne(rng, T.luck);
  const income = round1(takings(g, f, plan, crowd, critics, caught) * luck);
  const profit = netProfit(f, income, f.spent);
  why.money.push({ label: f.route === "streaming" ? "Sold to streaming" : "Tickets", value: income });
  why.money.push({ label: "What it cost", value: -f.spent });
  const shared = round1(income - f.spent - profit);
  if (shared > 0) why.money.push({ label: "The cast's share", value: -shared });

  const ratio = profit / Math.max(3, f.spent);
  const bank: Line[] = [{ label: profit >= 0 ? "It made money" : "It lost money", value: Math.round(clamp(ratio * T.bankPerRatio, T.bankMin, T.bankMax)) }];
  if (f.note) {
    const n = kept(f).filter((x) => x.scene.kind === f.note!.kind).length;
    bank.push(n >= f.note.count ? { label: "You took their note", value: T.noteDone } : { label: "You ignored their note", value: T.noteIgnored });
  }
  const artists: Line[] = [{ label: critics >= T.criticsPivot ? "Good reviews" : "Bad reviews", value: Math.round(clamp((critics - T.criticsPivot) / T.reviewsPer, T.reviewsMin, T.reviewsMax)) }];
  const wishIn = kept(f).some((x) => x.scene.id === f.wish);
  artists.push(wishIn ? { label: "The director got their scene", value: T.wishKept } : { label: "The director's scene is gone", value: T.wishLost });
  const cuts = f.shots.length - kept(f).length;
  if (cuts > 0) artists.push({ label: cuts === 1 ? "A scene was cut" : `${cuts} scenes were cut`, value: cuts * T.cutScene });
  if (f.ending === "happy" && f.director!.style === "art") artists.push({ label: "A forced happy ending", value: T.happyForced });
  if (f.script.sequelTo) artists.push({ label: "Another sequel", value: T.sequel });
  if (f.route === "streaming") artists.push({ label: "Sold to streaming", value: T.streamingSale });
  if (f.route === "festival") artists.push({ label: "It went to festivals", value: T.festivalOut });

  const result: Result = {
    crowd, critics, takings: income, cost: f.spent, profit, verdict: verdictOf(profit, f.spent), why, bank, artists,
    standing: Math.round(critics * 0.65 + crowd * 0.35 - (f.route === "streaming" ? 6 : 0)),
    settled: false, awards: [], caught, released: { ...g.clock },
  };
  f.result = result;
  f.stage = "out";
  g.cash = round1(g.cash + income - Math.max(0, shared));
  g.yearProfit = round1(g.yearProfit + profit);
  g.totalProfit = round1(g.totalProfit + profit);
  g.yearCritics = Math.max(g.yearCritics, critics);
  g.bank = trustAfter(g.bank, bank.reduce((a, l) => a + l.value, 0));

  // a promise about screen time that didn't happen
  for (const d of f.deals) {
    if (d.ask.id === "scenes" && d.answer === 2 && !d.broken && carriedBy(f, d.role === "lead" ? f.lead! : f.costar!) < 2) {
      d.broken = true;
      breakWord(rng, g, d.personId, d.name);
    }
    // a wonderful film heals a broken promise; a bad one makes it a story
    if (!d.broken || d.answer !== 2) continue;
    if (critics >= T.broken.forgiven) addBond(g, d.personId, 2);
    else if (critics < 50) result.artists.push({ label: `${d.name} is blaming you`, value: -2 });
  }

  g.artists = trustAfter(g.artists, artists.reduce((a, l) => a + l.value, 0));

  // how it leaves everyone feeling
  addBond(g, f.director!.id, (wishIn ? 1 : -1) + (critics >= 70 ? 1 : 0));
  for (const a of [f.lead!, f.costar]) {
    if (!a) continue;
    if (crowd >= 65 || critics >= 65) addBond(g, a.id, 1);
    if (crowd < 45 && critics < 45) addBond(g, a.id, -1);
    growActor(rng, g, a, result);
  }
}

function growActor(rng: Rng, g: GameState, was: Actor, r: Result) {
  const a = g.actors.find((x) => x.id === was.id);
  if (!a) return;
  const pace = (a.manner === "newcomer" ? 0.8 : 0.25) * (g.upgrades.includes("school") ? 2 : 1);
  if (a.skill < 5 && r.critics >= 55 && chance(rng, pace)) a.skill += 1;
  if (a.draw < 5 && (r.verdict === "smash" || (r.crowd >= 68 && chance(rng, 0.5)))) a.draw += 1;
  else if (a.draw > 1 && r.verdict === "bomb" && chance(rng, 0.6)) a.draw -= 1;
  a.fee = actorFee(a.skill, a.draw, rng);
}

// ---------------------------------------------------------------- the turn of the season

function nextSeason(rng: Rng, g: GameState) {
  g.news = [];
  g.clock = stampAt(stampIndex(g.clock) + 1);
  const cost = overhead(g);
  g.cash = round1(g.cash - cost);
  g.yearProfit = round1(g.yearProfit - cost);
  g.totalProfit = round1(g.totalProfit - cost);
  if (g.cash < 0) {
    g.bank = trustAfter(g.bank, T.inTheRed);
    g.news.push({ text: "You're in the red. The bank is not enjoying it", tone: "bad" });
  }
  for (const f of g.films) if (f.stage === "dated" && f.date && sameStamp(f.date, g.clock)) {
    openFilm(rng, g, f);
    g.premieres.push(f.id);
  }
  // a rival takes the script everyone's talking about
  const hot = g.scripts.find((s) => s.hot);
  if (hot) {
    g.scripts = g.scripts.filter((s) => s !== hot);
    g.news.push({ text: `${pick(rng, g.rivals).name} bought “${hot.title}”`, tone: "bad" });
  }
  if (g.scripts.length > 2) g.scripts = g.scripts.slice(1);
  const ids = { nextId: g.nextId };
  while (g.scripts.length < 4) g.scripts.push(makeScript(rng, ids));
  g.nextId = ids.nextId;
  const best = [...g.scripts].sort((a, b) => scriptWorth(b) - scriptWorth(a))[0];
  if (chance(rng, 0.7)) best.hot = true;
  addRivals(rng, g, stampAt(stampIndex(g.clock) + 4));
  if (g.clock.season === 0) endYear(rng, g);
  else if (chance(rng, 0.6)) sendLetter(rng, g);
  g.screen = g.premieres.length > 0 ? "premiere" : g.report ? "year" : "studio";
  checkOver(g);
}

const scriptWorth = (s: Film["script"]) => s.hook / 12 + s.scenes.reduce((n, x) => n + x.crowd + x.art, 0) / s.scenes.length;

function sendLetter(rng: Rng, g: GameState) {
  for (const def of shuffle(rng, LETTERS)) {
    if (g.lettersSeen.includes(`l-${def.id}`)) continue;
    const made = def.make(g, (xs) => pick(rng, xs));
    if (!made) continue;
    g.letter = { id: def.id, title: def.title, ...made };
    g.lettersSeen = [...g.lettersSeen, `l-${def.id}`].slice(-16);
    return;
  }
}

function endYear(rng: Rng, g: GameState) {
  const year = g.clock.year - 1;
  const i = Math.min(year, T.bankTarget.length - 1);
  const target = Math.max(T.bankTarget[i], Math.round(g.lastProfit * T.again));
  const kind = year === 0 ? T.firstYear : 1;
  const criticsTarget = T.criticsTarget[i];
  const bank = g.yearProfit >= target ? T.yearHit : Math.round(kind * T.yearMissBank * clamp((target - g.yearProfit) / target, 0.4, 1));
  const artists = g.yearCritics >= criticsTarget ? T.yearHit : Math.round(kind * T.yearMissArtists * clamp((criticsTarget - g.yearCritics) / 15, 0.4, 1));

  // awards, judged against everyone who released something
  const mine = g.films.filter((f) => f.result && f.result.released.year === year);
  const theirs = g.calendar.filter((r) => r.date.year === year);
  const awards: { name: string; winner: string; studio: string; yours: boolean }[] = [];
  const give = (name: string, score: (x: { crowd: number; critics: number }) => number) => {
    const m = [...mine].sort((a, b) => score(b.result!) - score(a.result!))[0];
    const r = [...theirs].sort((a, b) => score(b) - score(a))[0];
    if (m && (!r || score(m.result!) >= score(r)) && score(m.result!) >= 55) {
      m.result!.awards.push(name);
      awards.push({ name, winner: m.title, studio: g.studioName, yours: true });
      g.artists = trustAfter(g.artists, T.awards.trust);
      const more = round1(m.result!.takings * T.awards.rerelease);
      g.cash = round1(g.cash + more);
      g.totalProfit = round1(g.totalProfit + more);
    } else if (r) awards.push({ name, winner: r.title, studio: r.studio, yours: false });
  };
  give("Best film", (x) => x.critics);
  give("Audience award", (x) => x.crowd);
  give("Film of the year", (x) => Math.min(x.crowd, x.critics) * 1.12);

  // old films settle into what they'll be remembered as
  const aged: { title: string; label: string; up: boolean }[] = [];
  let library = 0;
  for (const f of g.films) {
    const r = f.result;
    if (!r) continue;
    if (!r.settled && r.released.year < year + 1) {
      const before = label(r.standing);
      const lean = clamp((r.critics - r.crowd) / 12, -2, 3);
      r.standing = Math.round(clamp(r.standing + normal(rng, lean, T.drift), 1, 99));
      const after = label(r.standing);
      if (after !== before) aged.push({ title: f.title, label: after ?? "forgotten", up: (after ? T.labels[after] : 0) > (before ? T.labels[before] : 0) });
      if (g.clock.year - r.released.year >= T.settleYears) r.settled = true;
    }
    const l = label(r.standing);
    if (l) library += T.library[l] * (g.upgrades.includes("archive") ? 2 : 1);
  }
  library = round1(library);
  g.cash = round1(g.cash + library);
  g.totalProfit = round1(g.totalProfit + library);
  g.bank = trustAfter(g.bank, bank);
  g.artists = trustAfter(g.artists, artists);
  for (const r of g.rivals) {
    r.money = round1(r.money + r.pace[0] * range(rng, 0.4, 1.5) * (1 + year * 0.08));
    r.art = round1(r.art + r.pace[1] * range(rng, 0.4, 1.5));
  }
  const rank = rankOf(g);
  g.report = { year, profit: g.yearProfit, target, bestCritics: g.yearCritics, criticsTarget, bank, artists, awards, library, aged, rank, rankBefore: g.rank };
  g.rank = rank;
  g.lastProfit = g.yearProfit;
  g.yearProfit = library;
  g.yearCritics = 0;
  g.calendar = g.calendar.filter((r) => r.date.year >= g.clock.year);
  g.hot = pick(rng, KINDS.filter((k) => k !== g.hot));
  g.cold = pick(rng, KINDS.filter((k) => k !== g.hot));
  Object.assign(g, refreshPeople(rng, g));
}

function checkOver(g: GameState) {
  if (g.over) return;
  const lost = g.bank <= 0 ? "bank" : g.artists <= 0 ? "artists" : null;
  const done = g.mode.kind === "campaign" && g.clock.year >= g.mode.years;
  if (lost || done) g.over = { reason: lost ?? "done", won: !lost && rankOf(g) === 1, score: scoreNow(g, true) };
}

function onward(g: GameState) {
  if (g.screen === "premiere") g.premieres = g.premieres.slice(1);
  if (g.screen === "year") g.report = null;
  g.screen = g.premieres.length > 0 ? "premiere" : g.report ? "year" : g.over ? "over" : "studio";
}

// ---------------------------------------------------------------- the reducer

/** returns the same object when an action isn't allowed */
export function reducer(state: GameState, a: Action): GameState {
  const g: GameState = structuredClone(state);
  return apply(g, a) ? g : state;
}

/** changes g in place; false when it isn't allowed. The pretend players use this directly, for speed. */
export function apply(g: GameState, a: Action): boolean {
  const rng: Rng = { state: g.rng };
  const said = g.notice;
  g.notice = null;
  if (!act(rng, g, a)) {
    g.notice = said;
    return false;
  }
  g.rng = rng.state;
  if (g.screen === "studio") {
    checkOver(g);
    if (g.over) g.screen = "over";
  }
  return true;
}

function act(rng: Rng, g: GameState, a: Action): boolean {
  if (a.type === "next") {
    if (g.screen === "studio" || g.screen === "over") return false;
    onward(g);
    return true;
  }
  if (g.screen !== "studio") return false;
  const f = "filmId" in a ? g.films.find((x) => x.id === a.filmId) : undefined;
  if ("filmId" in a && !f) return false;
  const pay = (n: number, film?: Film) => {
    if (!canPay(g, n)) return false;
    g.cash = round1(g.cash - n);
    if (film) film.spent = round1(film.spent + n);
    return true;
  };
  switch (a.type) {
    case "buy": {
      const s = g.scripts.find((x) => x.id === a.scriptId);
      if (!s || !hasSlot(g) || !canPay(g, s.price)) return false;
      const film = newFilm(rng, g, { ...s, hot: undefined });
      pay(s.price, film);
      g.scripts = g.scripts.filter((x) => x !== s);
      g.films.push(film);
      return true;
    }
    case "write": {
      if (!hasSlot(g) || g.wroteIn === g.clock.year || a.idea.scenes.length !== T.own.scenes || !canPay(g, T.own.price)) return false;
      const film = newFilm(rng, g, makeOwnScript(rng, g, a.idea));
      pay(T.own.price, film);
      g.wroteIn = g.clock.year;
      g.films.push(film);
      return true;
    }
    case "sequel": {
      if (!hasSlot(g) || !canSequel(g, f!)) return false;
      const film = newFilm(rng, g, makeSequel(rng, g, f!));
      if (!pay(film.script.price, film)) return false;
      g.films.push(film);
      return true;
    }
    case "rewrite": {
      if (f!.stage !== "develop" || f!.script.rewrites >= 2 || !pay(0.4, f!)) return false;
      f!.script = rewrite(rng, g, f!.script, a.toward);
      return true;
    }
    case "drop": {
      if (f!.stage !== "develop") return false;
      g.films = g.films.filter((x) => x !== f);
      g.yearProfit = round1(g.yearProfit - f!.spent);
      g.totalProfit = round1(g.totalProfit - f!.spent);
      return true;
    }
    case "sign": {
      const d = g.directors.find((x) => x.id === a.directorId);
      if (f!.stage !== "develop" || !d || !willWork(g, d) || !dealOk(g, f!, "director", d, a.answers)) return false;
      if (f!.director) delete f!.extra[f!.director.id];
      f!.director = { ...d };
      f!.extra[d.id] = shortfall(g, d, a.answers)!.extra;
      agree(f!, "director", d, asksOf(g, d), a.answers);
      if (answerTo(f!, "big-budget") > 1 && f!.size === "small") f!.size = "medium";
      return true;
    }
    case "cast": {
      if (f!.stage !== "develop") return false;
      if (a.actorId === null) {
        f!.deals = f!.deals.filter((d) => d.role !== a.slot);
        if (a.slot === "lead") f!.lead = null;
        else f!.costar = null;
        return true;
      }
      const actor = g.actors.find((x) => x.id === a.actorId);
      if (!actor || !willWork(g, actor)) return false;
      if (a.deal === "talked" && !f!.talks[actor.id]) return false;
      const answers = a.answers ?? actor.asks.map(() => 0 as Answer);
      if (!dealOk(g, f!, a.slot, actor, answers)) return false;
      f!.extra[actor.id] = shortfall(g, actor, answers)!.extra;
      agree(f!, a.slot, actor, asksOf(g, actor), answers);
      if (a.slot === "lead") {
        if (f!.costar?.id === actor.id) f!.costar = null;
        f!.lead = { ...actor };
        f!.leadDeal = a.deal;
      } else {
        if (f!.lead?.id === actor.id) f!.lead = null;
        f!.costar = { ...actor };
        f!.costarDeal = a.deal;
      }
      return true;
    }
    case "talk": {
      const actor = g.actors.find((x) => x.id === a.actorId);
      if (f!.stage !== "develop" || !actor || f!.talks[actor.id] !== undefined) return false;
      f!.talks[actor.id] = chance(rng, talkChance(g, actor));
      return true;
    }
    case "size":
      if (f!.stage !== "develop" || (a.size === "small" && answerTo(f!, "big-budget") > 1)) return false;
      f!.size = a.size;
      return true;
    case "shoot":
      if (f!.stage !== "develop" || shootBlock(g, f!)) return false;
      startShoot(rng, g, f!);
      return true;
    case "roll":
      if (f!.stage !== "shoot" || f!.rolling || f!.moment || f!.takesLeft < 1 || !f!.table.includes(a.sceneId)) return false;
      rollScene(rng, g, f!, a.sceneId, false, a.actorId);
      return true;
    case "retake":
      if (f!.stage !== "shoot" || !f!.rolling || f!.moment || f!.takesLeft < 1) return false;
      rollScene(rng, g, f!, f!.rolling.scene.id, true);
      return true;
    case "keep":
      if (f!.stage !== "shoot" || !f!.rolling || f!.moment) return false;
      keepScene(rng, g, f!);
      return true;
    case "overtime":
      if (f!.stage !== "shoot" || f!.overtime >= T.maxOvertime || f!.moment || !pay(overtimeCost(f!), f!)) return false;
      f!.overtime += 1;
      f!.takesLeft += T.overtime.takes;
      f!.tension += T.overtime.tension;
      return true;
    case "choose": {
      const m: Moment | null = f!.moment;
      const o = m?.options[a.option];
      if (!m || !o || !canPay(g, optionCost(o))) return false;
      f!.moment = null;
      applyFx(g, o.fx, f!, undefined, m.title);
      if (!f!.rolling) maybeWrap(g, f!);
      return true;
    }
    case "test":
      if (!canEdit(g, f!) || f!.tested || promiseAgainst(f!, { test: true }) || !pay(testCost(f!), f!)) return false;
      f!.tested = true;
      return true;
    case "reshoot": {
      const s = f!.shots.find((x) => x.scene.id === a.shotId);
      if (!canEdit(g, f!) || !s || f!.reshoots >= T.maxReshoots || promiseAgainst(f!, { reshoot: true }) || !pay(reshootCost(g, f!), f!)) return false;
      f!.reshoots += 1;
      s.quality = rollTake(rng, takePower(g, { ...f!, today: s.scene.kind }, s.scene, true));
      s.takes += 1;
      return true;
    }
    case "cut": {
      const s: Shot | undefined = f!.shots.find((x) => x.scene.id === a.shotId);
      if (!canEdit(g, f!) || !s) return false;
      if (!s.cut && (kept(f!).length <= T.minScenes || promiseAgainst(f!, { cut: a.shotId }))) return false;
      s.cut = !s.cut;
      return true;
    }
    case "ending":
      if (!canEdit(g, f!) || promiseAgainst(f!, { ending: a.ending })) return false;
      f!.ending = a.ending;
      return true;
    case "poster":
      if (!canEdit(g, f!) || !posterPitches(g, f!).some((x) => x.id === a.poster)) return false;
      f!.poster = a.poster;
      return true;
    case "break": {
      const d = f!.deals.find((x) => x.ask.id === a.askId && x.personId === a.personId);
      if (!d || d.broken || !canEdit(g, f!)) return false;
      // a contract only gives way when it can't be kept
      if (d.answer === 2) breakWord(rng, g, d.personId, d.name);
      else if (cantKeep(g, f!) === d) breach(g, d);
      else return false;
      d.broken = true;
      return true;
    }
    case "breakNext": {
      const o = g.owed.find((x) => x.personId === a.personId && !x.contract);
      if (!o) return false;
      g.owed = g.owed.filter((x) => x !== o);
      breakWord(rng, g, o.personId, o.name);
      return true;
    }
    case "release": {
      const pitch = pitchOf(g, f!);
      if (!canEdit(g, f!) || !pitch) return false;
      const ahead = stampIndex(a.date) - stampIndex(g.clock);
      if (ahead < 1 || ahead > 4) return false;
      if (a.route === "festival" && !T.festival.seasons.includes(a.date.season)) return false;
      if (promiseAgainst(f!, { route: a.route, season: a.date.season, poster: f!.poster! }) || promiseAgainst(f!, { ending: f!.ending })) return false;
      if (!pay(releaseCost(f!, a), f!)) return false;
      applyFx(g, pitch.fx, f!, undefined, "The poster");
      Object.assign(f!, { route: a.route, campaign: a.campaign, date: { ...a.date }, pitch, stage: "dated" });
      return true;
    }
    case "letter": {
      const o = g.letter?.options[a.option];
      if (!g.letter || !o || !canPay(g, optionCost(o))) return false;
      const { filmId, personId, title } = g.letter;
      g.letter = null;
      applyFx(g, o.fx, g.films.find((x) => x.id === filmId), personId, title);
      return true;
    }
    case "loan":
      if (g.bank + T.loan.bank <= 0) return false;
      g.cash = round1(g.cash + T.loan.cash);
      g.bank = trustAfter(g.bank, T.loan.bank);
      return true;
    case "upgrade":
      if (g.upgrades.includes(a.id) || !pay(UPGRADES[a.id].cost)) return false;
      g.upgrades.push(a.id);
      return true;
    case "season":
      if (g.letter || g.films.some((x) => x.stage === "shoot")) return false;
      nextSeason(rng, g);
      return true;
  }
}

