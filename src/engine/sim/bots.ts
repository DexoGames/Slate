import { dealOn, drawOf, forecast, kept, posterPitches, shotArt, shotCrowd, stampAt, stampIndex, takeOdds, takePower } from "../film";
import {
  answerWorth, canEdit, canPay, canSequel, cantKeep, cantSign, credit, hasSlot, isBusy, newGame, optionCost, owedNow, pointsNeeded,
  promiseAgainst, apply, shootBlock, shootCost, type Action,
} from "../game";
import { willWork } from "../people";
import { next, type Rng } from "../rng";
import { SETTLED, T, UPGRADES } from "../tuning";
import type { Actor, Agreed, Answer, AskId, Campaign, Director, Ending, Film, Fx, GameState, Role, Route, Scene, Size } from "../types";

/**
 * Pretend players. Each wants something different, and plays reasonably well
 * at getting it. They keep the rules honest: see balance.test.ts.
 */
export interface Bot {
  /** how much a point of crowd, a point of critics, and a point of trust are worth */
  crowd: number;
  art: number;
  sizes: Size[];
  /** halfway whenever it's offered */
  halfway?: boolean;
  /** never compromises */
  proud?: boolean;
  routes?: Route[];
  sequels?: boolean;
  random?: boolean;
  /** how often a choice is just a guess */
  guess?: number;
  /** leans towards whichever side trusts it least */
  juggles?: boolean;
}

export const BOTS: Record<string, Bot> = {
  money: { crowd: 1, art: 0, sizes: ["medium", "big", "small"], sequels: true },
  art: { crowd: 0, art: 1, sizes: ["small", "medium"], proud: true },
  halfway: { crowd: 0.5, art: 0.5, sizes: ["medium", "small"], halfway: true },
  juggler: { crowd: 0.5, art: 0.5, sizes: ["medium", "big", "small"], juggles: true, sequels: true },
  big: { crowd: 0.5, art: 0.5, sizes: ["big", "medium"], juggles: true, sequels: true },
  streamer: { crowd: 0.5, art: 0.5, sizes: ["big", "medium"], routes: ["streaming"] },
  tiny: { crowd: 0.5, art: 0.5, sizes: ["small"], juggles: true },
  casual: { crowd: 0.5, art: 0.5, sizes: ["medium", "small"], juggles: true, guess: 0.3 },
  random: { crowd: 0.5, art: 0.5, sizes: ["small", "medium", "big"], random: true },
};

export interface Run {
  end: GameState;
  turns: number;
  actions: Record<string, number>;
}

export function play(seed: number, bot: Bot, years: number, watch?: (g: GameState, a: Action) => void): Run {
  const g = newGame(seed, "Test Pictures", { kind: "campaign", years });
  const rng: Rng = { state: (seed * 7 + 13) >>> 0 };
  const actions: Record<string, number> = {};
  const go = (a: Action): boolean => {
    const before = watch ? structuredClone(g) : g;
    if (!apply(g, a)) return false;
    watch?.(before, a);
    actions[a.type] = (actions[a.type] ?? 0) + 1;
    return true;
  };
  const r = () => next(rng);
  const film = (id: string) => g.films.find((f) => f.id === id)!;
  const wants = () => {
    if (!bot.juggles) return { crowd: bot.crowd, art: bot.art };
    // lean towards whoever is unhappiest, on top of an even split
    const lean = (g.artists - g.bank) / 100;
    return { crowd: 0.5 + lean * 0.6, art: 0.5 - lean * 0.6 };
  };
  const best = <X>(xs: X[], score: (x: X) => number): X | undefined => {
    if (bot.random || (bot.guess && r() < bot.guess)) return xs[Math.floor(r() * xs.length)];
    let top: X | undefined;
    let s = -Infinity;
    for (const x of xs) {
      const v = score(x);
      if (v > s) [top, s] = [x, v];
    }
    return top;
  };
  const worth = (fx: Fx, compromises: number) => {
    const w = wants();
    const people = (fx.director ?? 0) + (fx.lead ?? 0) + (fx.costar ?? 0) * 0.6 + (fx.person ?? 0);
    const low = (n: number) => (n < 30 ? 2.2 : 1);
    return (
      (fx.cash ?? 0) * 1.6 + (fx.bank ?? 0) * 0.9 * low(g.bank) * (0.5 + w.crowd) + (fx.artists ?? 0) * 0.9 * low(g.artists) * (0.5 + w.art) +
      (fx.crowd ?? 0) * w.crowd * 1.4 + (fx.art ?? 0) * w.art * 1.4 + people * 1.3 - (fx.tension ?? 0) * 0.8 + (fx.takes ?? 0) * 1.4 +
      (fx.bet ? (fx.bet.chance * fx.bet.win + (1 - fx.bet.chance) * fx.bet.lose) * w.crowd : 0) + (fx.standing ?? 0) * w.art * 0.4 -
      (fx.halfway ? (bot.proud ? 30 : bot.halfway ? -30 : compromises >= T.freeCompromises ? 11 : 1.5) : 0)
    );
  };

  for (let guard = 0; guard < 6000 && !g.over; guard++) {
    if (g.screen !== "studio") {
      go({ type: "next" });
      continue;
    }
    if (g.letter) {
      const opts = g.letter.options.map((o, i) => ({ o, i })).filter(({ o }) => canPay(g, optionCost(o)));
      go({ type: "letter", option: best(opts, ({ o }) => worth(o.fx, 0))!.i });
      continue;
    }
    for (const id of g.films.map((f) => f.id)) {
      if (film(id)?.stage === "develop") develop(id);
      if (film(id)?.stage === "shoot") shoot(id);
      if (film(id) && canEdit(g, film(id))) edit(id);
    }
    if (g.over || g.screen !== "studio") continue;
    if (hasSlot(g)) find();
    for (const u of ["suite", "school", "archive", "stage"] as const) if (g.cash > UPGRADES[u].cost + 22) go({ type: "upgrade", id: u });
    if (g.cash < 3 && g.bank > 45) go({ type: "loan" });
    go({ type: "season" });
  }
  return { end: g, turns: stampIndex(g.clock), actions };

  function sceneValue(s: Scene): number {
    const w = wants();
    return s.crowd * w.crowd + s.art * w.art;
  }

  function find() {
    if (bot.sequels) {
      const again = g.films.filter((f) => canSequel(g, f));
      if (again.length > 0 && g.artists > 35 && go({ type: "sequel", filmId: again[0].id })) return void develop(g.films[g.films.length - 1].id);
    }
    const w = wants();
    const s = best(g.scripts, (x) => {
      const top = x.scenes.map(sceneValue).sort((a, b) => b - a).slice(0, 5);
      return top.reduce((a, b) => a + b, 0) / 5 + (x.hook / 100) * 3 * w.crowd;
    });
    if (s && go({ type: "buy", scriptId: s.id })) develop(g.films[g.films.length - 1].id);
  }

  function develop(id: string) {
    const w = wants();
    const f = () => film(id);
    if (!bot.random && f().script.rewrites === 0) go({ type: "rewrite", filmId: id, toward: w.crowd >= w.art ? "crowd" : "critics" });
    if (!f().director) {
      const due = owedNow(g, f()).find((o) => o.director)?.personId;
      const d = best(g.directors.filter((x) => willWork(g, x) && !isBusy(g, x.id) && (!due || x.id === due)), (x) => {
        const lean = (T.style[x.style][0] * w.crowd + T.style[x.style][1] * w.art) * 0.5;
        return x.skill * 3 + lean - x.fee * 0.8 + (g.bonds[x.id] ?? 0) - pointsNeeded(g, x) * 0.6;
      });
      if (!d) return;
      if (!go({ type: "sign", filmId: id, directorId: d.id, answers: agree(id, "director", d) })) return;
    }
    const star = dealOn(f(), "my-star")?.ask.actorId;
    const next = owedNow(g, f());
    const kinds = f().script.scenes.map((s) => s.kind);
    const pickActor = (budget: number, not?: string) =>
      best(
        g.actors.filter((a) => willWork(g, a) && !isBusy(g, a.id) && a.id !== not && a.fee <= budget),
        (a) => a.skill * 1.7 + a.draw * 2.4 * (0.25 + w.crowd) + kinds.filter((k) => a.best.includes(k)).length * 0.7 - a.fee * 0.9 + (g.bonds[a.id] ?? 0) * 0.5,
      );
    const room = g.cash + credit(g) * 0.4;
    if (!f().lead) {
      const due = star ?? next.find((o) => !o.director)?.personId;
      const a = due ? g.actors.find((x) => x.id === due) : pickActor(room * 0.3);
      if (a) go({ type: "cast", filmId: id, slot: "lead", actorId: a.id, deal: a.draw >= 4 && !bot.random ? "share" : "fee", answers: agree(id, "lead", a) });
    }
    if (!f().costar && f().lead) {
      const due = owedNow(g, f()).find((o) => !o.director)?.personId;
      const a = due ? g.actors.find((x) => x.id === due) : pickActor(room * 0.12, f().lead!.id);
      if (a) go({ type: "cast", filmId: id, slot: "costar", actorId: a.id, deal: "fee", answers: agree(id, "costar", a) });
    }
    for (const size of bot.sizes) {
      if (!go({ type: "size", filmId: id, size }) && f().size !== size) continue;
      if (shootCost(g, f()) < room * 0.75) break;
    }
    if (shootCost(g, f()) > room && !shootBlock(g, f())) {
      go({ type: "cast", filmId: id, slot: "costar", actorId: null, deal: "fee" });
      if (shootCost(g, f()) > room + 4) return void go({ type: "drop", filmId: id });
    }
    for (const o of owedNow(g, f())) if (!o.contract) go({ type: "breakNext", personId: o.personId });
    if (go({ type: "shoot", filmId: id })) shoot(id);
    else if (shootBlock(g, f()) && !shootBlock(g, f())!.includes("until next season")) go({ type: "drop", filmId: id });
  }

  /** give up what costs this bot least, until they'll sign without charging extra */
  function agree(id: string, role: Role, p: Director | Actor): Answer[] {
    const w = wants();
    const cost: Record<AskId, number> = {
      "final-cut": 2, "no-test": 1, "true-ending": w.crowd * 4, festival: w.crowd * 8, "big-budget": 1, "my-star": 2, "no-notes": 2,
      poster: 1.5, next: 1.5, scenes: 0.5, survive: w.art * 5,
    };
    const answers = p.asks.map(() => 0 as Answer);
    const order = p.asks.map((_, i) => i).sort((a, b) => cost[p.asks[a]] - cost[p.asks[b]]);
    const sum = () => answers.reduce<number>((n, x) => n + answerWorth(g, x), 0);
    for (const i of order) {
      if (sum() >= pointsNeeded(g, p) && !bot.random) break;
      const tries: Answer[] = bot.random ? [Math.floor(r() * 4) as Answer] : bot.halfway ? [1] : cost[p.asks[i]] > 2.5 ? [2, 3] : [3, 2, 1];
      for (const t of tries) {
        if ((t === 2 && SETTLED.includes(p.asks[i])) || cantSign(g, film(id), role, p.id, p.asks[i], t)) continue;
        answers[i] = t;
        break;
      }
    }
    return answers;
  }

  /** go back on a promise when the bot would rather have its own way */
  function free(id: string, d: Agreed | null): boolean {
    if (!d || d.answer !== 2 || bot.proud || (bot.juggles && g.artists < 45)) return false;
    return go({ type: "break", filmId: id, personId: d.personId, askId: d.ask.id });
  }

  function shoot(id: string) {
    for (let i = 0; i < 60; i++) {
      const f = film(id);
      if (!f || f.stage !== "shoot") return;
      if (f.moment) {
        const opts = f.moment.options.map((o, k) => ({ o, k })).filter(({ o }) => canPay(g, optionCost(o)));
        go({ type: "choose", filmId: id, option: best(opts, ({ o }) => worth(o.fx, f.compromises))!.k });
        continue;
      }
      const daysLeft = T.days - f.shots.length;
      if (f.rolling) {
        const spare = f.takesLeft - (daysLeft - 1);
        const again = bot.random ? r() < 0.3 : spare > 0 && f.rolling.quality <= (f.tension >= 4 ? 0 : 1);
        if (again && go({ type: "retake", filmId: id })) continue;
        go({ type: "keep", filmId: id });
        continue;
      }
      if (f.takesLeft < 1 && !go({ type: "overtime", filmId: id })) return;
      const shot = f.shots.map((s) => s.scene.kind);
      const s = best(f.table.map((x) => f.script.scenes.find((y) => y.id === x)!), (x) => {
        const odds = takeOdds(takePower(g, f, x, false));
        const q = odds.reduce((a, p, k) => a + p * T.quality[k], 0);
        const note = f.note && f.note.kind === x.kind && shot.filter((k) => k === x.kind).length < f.note.count ? 1.2 : 0;
        return sceneValue(x) * q + note + (x.id === f.wish ? 1 : 0);
      });
      if (!s || !go({ type: "roll", filmId: id, sceneId: s.id })) return;
    }
  }

  function edit(id: string) {
    const f = () => film(id);
    const w = wants();
    if (bot.random) {
      if (r() < 0.5) go({ type: "test", filmId: id });
      const e = (["happy", "writer", "open"] as Ending[])[Math.floor(r() * 3)];
      go({ type: "ending", filmId: id, ending: e });
    } else {
      go({ type: "test", filmId: id });
      const value = (s: Film["shots"][number]) => shotCrowd(s, f().tested) * w.crowd + shotArt(s) * w.art;
      const ends: Ending[] = w.crowd > w.art + 0.15 ? ["happy", "writer"] : ["writer", "open"];
      if (promiseAgainst(f(), { ending: ends[0] })?.answer === 2) free(id, promiseAgainst(f(), { ending: ends[0] }));
      for (const e of ends) if (go({ type: "ending", filmId: id, ending: e })) break;
      if (f().ending === "open" && ends[0] === "writer") go({ type: "ending", filmId: id, ending: "writer" });
      const worst = [...f().shots].sort((a, b) => value(a) - value(b));
      if (worst[0].quality === 0) go({ type: "reshoot", filmId: id, shotId: worst[0].scene.id });
      const mean = kept(f()).reduce((s, x) => s + value(x), 0) / kept(f()).length;
      for (const s of [...f().shots].sort((a, b) => value(a) - value(b)).slice(0, 2)) {
        if (value(s) < mean * 0.62 && s.scene.id !== f().wish) go({ type: "cut", filmId: id, shotId: s.scene.id });
      }
    }
    // whatever's left has to agree with the contracts
    const wrong = promiseAgainst(f(), { ending: f().ending });
    if (wrong && !(["happy", "open", "writer"] as Ending[]).some((e) => go({ type: "ending", filmId: id, ending: e }))) {
      const d = f().deals.find((x) => x.answer === 2 && !x.broken && (x.ask.id === "survive" || x.ask.id === "true-ending"));
      if (d) go({ type: "break", filmId: id, personId: d.personId, askId: d.ask.id });
      for (const e of ["happy", "open", "writer"] as Ending[]) if (go({ type: "ending", filmId: id, ending: e })) break;
    }
    const allowed = posterPitches(g, f()).filter((x) => !promiseAgainst(f(), { poster: x.id }));
    if (allowed.length === 0) {
      const d = f().deals.find((x) => x.answer === 2 && !x.broken && x.ask.id === "poster");
      if (d) go({ type: "break", filmId: id, personId: d.personId, askId: "poster" });
    }
    const pitches = posterPitches(g, f()).filter((x) => !promiseAgainst(f(), { poster: x.id }));
    if (pitches.length === 0) return;
    const p = best(pitches, (x) => {
      const reach = x.reach * x.legs * (x.catches ? 1 + x.catches.chance * (x.catches.reach / x.reach - 1) : 1);
      return reach * 26 * (0.3 + w.crowd) + x.critics * w.art * 1.4 + worth(x.fx, f().compromises);
    })!;
    go({ type: "poster", filmId: id, poster: p.id });
    // choose the plan with the best forecast, leaning by taste
    const plans: { route: Route; campaign: Campaign; date: ReturnType<typeof stampAt> }[] = [];
    for (const route of bot.routes ?? (["wide", "festival", "streaming"] as Route[]))
      for (const campaign of ["quiet", "normal", "loud"] as Campaign[])
        for (let k = 1; k <= 4; k++) {
          const date = stampAt(stampIndex(g.clock) + k);
          if ((route !== "festival" || T.festival.seasons.includes(date.season)) && !promiseAgainst(f(), { route, season: date.season })) plans.push({ route, campaign, date });
        }
    const value = (x: (typeof plans)[number]) =>
      forecast(g, f(), x).mid + (x.route === "festival" ? 3 * w.art : x.route === "streaming" ? -6 * w.art - 1 : 0) - (stampIndex(x.date) - stampIndex(g.clock)) * 0.8;
    const sorted = bot.random ? plans.sort(() => r() - 0.5) : plans.sort((a, b) => value(b) - value(a));
    for (const x of sorted) if (go({ type: "release", filmId: id, ...x })) return;
    const stuck = cantKeep(g, f());
    if (stuck) go({ type: "break", filmId: id, personId: stuck.personId, askId: stuck.ask.id });
    if (bot.routes) for (const x of [1, 2, 3, 4]) if (go({ type: "release", filmId: id, route: "festival", campaign: "quiet", date: stampAt(stampIndex(g.clock) + x) })) return;
    void drawOf;
  }
}
