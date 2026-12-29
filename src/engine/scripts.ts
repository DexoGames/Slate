import {
  ACTION_NOUNS, CHARACTER_NAMES, GENRE_LOGLINES, HORROR_NOUNS, PRESTIGE_WORDS,
  TITLE_ADJS, TITLE_NOUNS, TITLE_PLACES, TITLE_SUFFIXES,
} from "../data/names";
import { SCENES, type Lean } from "../data/scenes";
import { chance, clamp, int, makeId, next, normal, pick, range, type Rng } from "./rng";
import { GENRES, GENRE_LIST, T } from "./tuning";
import type { Film, Genre, Kind, Scene, Script } from "./types";

export interface Ids {
  nextId: number;
}

export const round1 = (n: number) => Math.round(n * 10) / 10;

export function makeTitle(rng: Rng, genre: Genre): string {
  const base = (): string => {
    if (chance(rng, 0.18)) return pick(rng, CHARACTER_NAMES[genre]);
    if (genre === "action") {
      const noun = pick(rng, ACTION_NOUNS);
      return chance(rng, 0.5) ? noun : `${pick(rng, TITLE_ADJS)} ${noun}`;
    }
    if (genre === "horror") {
      const noun = pick(rng, HORROR_NOUNS);
      return chance(rng, 0.5) ? `The ${noun}` : `${noun} ${pick(rng, ["House", "Season", "Hollow", "Road"])}`;
    }
    const r = next(rng);
    if (r < 0.35) return `The ${pick(rng, TITLE_ADJS)} ${pick(rng, TITLE_NOUNS)}`;
    if (r < 0.65) return `The ${pick(rng, TITLE_NOUNS)} of ${pick(rng, TITLE_PLACES)}`;
    return pick(rng, PRESTIGE_WORDS);
  };
  const title = base();
  return chance(rng, 0.1) ? `${title} ${pick(rng, TITLE_SUFFIXES)}` : title;
}

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function makeLogline(rng: Rng, genre: Genre): string {
  const g = GENRE_LOGLINES[genre];
  return `${upper(pick(rng, g.protagonists))} ${pick(rng, g.goals)}.`;
}

/** a scene of this kind and lean, with values to match */
export function makeScene(rng: Rng, ids: Ids, kind: Kind, lean: Lean, used: Set<string>, lift = 0): Scene {
  const pool = SCENES[kind].filter(([name, l]) => l === lean && !used.has(name));
  const [name] = pool.length > 0 ? pick(rng, pool) : pick(rng, SCENES[kind].filter(([, l]) => l === lean));
  used.add(name);
  const v = (a: number, b: number) => clamp(Math.round(range(rng, a - 0.5, b + 0.5) + lift), 0, 10);
  const id = makeId(rng, ids.nextId++, "s");
  switch (lean) {
    case "c":
      return { id, name, kind, crowd: v(6, 9), art: v(1, 4), hard: chance(rng, 0.45) ? 2 : 1 };
    case "a":
      return { id, name, kind, crowd: v(1, 4), art: v(6, 9), hard: chance(rng, 0.6) ? 2 : 1 };
    case "b":
      return { id, name, kind, crowd: v(6, 8), art: v(6, 8), hard: 3 };
    default:
      return { id, name, kind, crowd: v(4, 5), art: v(4, 5), hard: 1 };
  }
}

function rollLean(rng: Rng, genre: Genre): Lean {
  const [c, a, b] = GENRES[genre].lean;
  const r = next(rng);
  return r < c ? "c" : r < c + a ? "a" : r < c + a + b ? "b" : "n";
}

export function makeScript(rng: Rng, ids: Ids, genre: Genre = pick(rng, GENRE_LIST)): Script {
  const info = GENRES[genre];
  const used = new Set<string>();
  const lift = clamp(normal(rng, 0, 0.55), -1, 1);
  const scenes: Scene[] = [];
  for (let i = 0; i < T.scenesPerScript; i++) {
    // half from the genre's own kinds, the rest a mix, so every script has choices
    const kind = i < 4 || chance(rng, 0.25) ? pick(rng, info.kinds) : pick(rng, info.also);
    const lean = i === 0 ? "c" : i === 1 ? "a" : i === 2 ? "b" : rollLean(rng, genre);
    scenes.push(makeScene(rng, ids, kind, lean, used, lift));
  }
  const hook = Math.round(clamp(normal(rng, 48, 15), 12, 90));
  return {
    id: makeId(rng, ids.nextId++, "script"),
    title: makeTitle(rng, genre),
    logline: makeLogline(rng, genre),
    genre,
    scenes,
    hook,
    price: round1(clamp(0.5 + (hook / 100) * 1.8 + lift * 0.9, 0.3, 4)),
    rewrites: 0,
  };
}

/** swap the weakest scene for one that leans the way you ask */
export function rewrite(rng: Rng, ids: Ids, script: Script, toward: "crowd" | "critics"): Script {
  const value = (s: Scene) => (toward === "crowd" ? s.crowd : s.art);
  const weakest = script.scenes.reduce((a, b) => (value(b) < value(a) ? b : a));
  const used = new Set(script.scenes.map((s) => s.name));
  const kinds = GENRES[script.genre].kinds;
  const fresh = makeScene(rng, ids, pick(rng, kinds), toward === "crowd" ? "c" : "a", used);
  return {
    ...script,
    rewrites: script.rewrites + 1,
    scenes: script.scenes.map((s) => (s.id === weakest.id ? fresh : s)),
  };
}

export const NUMERALS = ["II", "III", "IV", "V", "VI", "VII", "VIII"];

export function makeSequel(rng: Rng, ids: Ids, film: Film): Script {
  const part = (film.script.part ?? 1) + 1;
  const root = film.title.replace(/ (II|III|IV|V|VI|VII|VIII)$/, "");
  const base = makeScript(rng, ids, film.genre);
  const crowd = film.result?.crowd ?? 60;
  return {
    ...base,
    title: `${root} ${NUMERALS[part - 2] ?? part}`,
    logline: `${upper(pick(rng, ["they're back", "it isn't over", "this time it's bigger", "nobody learned anything"]))}. ${base.logline}`,
    // a known name sells itself, a little less each time
    hook: Math.round(clamp(62 + crowd * 0.3 - (part - 2) * 14, 25, 92)),
    scenes: base.scenes.map((s) => ({ ...s, crowd: Math.min(10, s.crowd + 1), art: Math.max(0, s.art - 2) })),
    price: 1.5,
    sequelTo: film.id,
    part,
  };
}

// ---------------------------------------------------------------- your own idea

export interface Idea {
  genre: Genre;
  hero: string;
  problem: string;
  title: string;
  scenes: Scene[];
}

/** the ideas on the table this year: the same ones however often you look */
export function ideaBoard(seed: number, year: number, genre: Genre) {
  const rng: Rng = { state: (seed ^ (year * 7919) ^ (GENRE_LIST.indexOf(genre) * 104729)) >>> 0 };
  const own = GENRE_LOGLINES[genre];
  // some heroes and problems wander in from other kinds of film
  const mix = (key: "protagonists" | "goals") => {
    const a = pick(rng, own[key]);
    const others = GENRE_LIST.filter((g) => g !== genre);
    const out = [a];
    while (out.length < 4) {
      const from = out.length < 2 ? own[key] : GENRE_LOGLINES[pick(rng, others)][key];
      const x = pick(rng, from);
      if (!out.includes(x)) out.push(x);
    }
    return out;
  };
  const ids = { nextId: 0 };
  const used = new Set<string>();
  const info = GENRES[genre];
  const kinds = [...info.kinds, ...info.also, ...info.kinds];
  const scenes = kinds.map((k, i) => makeScene(rng, ids, k, (["c", "a", "b", "c", "b", "a"] as const)[i], used));
  return { heroes: mix("protagonists"), problems: mix("goals"), scenes, titles: Array.from({ length: 5 }, () => makeTitle(rng, genre)) };
}

/** from the genre's own shelf, or borrowed from another? */
export function isBorrowed(genre: Genre, line: string): boolean {
  const g = GENRE_LOGLINES[genre];
  return !g.protagonists.includes(line) && !g.goals.includes(line);
}

export function makeOwnScript(rng: Rng, ids: Ids, idea: Idea): Script {
  const base = makeScript(rng, ids, idea.genre);
  const odd = [idea.hero, idea.problem].filter((x) => isBorrowed(idea.genre, x)).length;
  const names = new Set(idea.scenes.map((s) => s.name));
  const rest = base.scenes.filter((s) => !names.has(s.name)).slice(0, T.scenesPerScript - idea.scenes.length);
  return {
    ...base,
    title: idea.title,
    logline: `${upper(idea.hero)} ${idea.problem}.`,
    scenes: [...idea.scenes.map((s) => ({ ...s, id: makeId(rng, ids.nextId++, "s") })), ...rest]
      // an odd mix is harder to sell and more interesting to watch
      .map((s) => ({ ...s, art: Math.min(10, s.art + (odd === 2 ? 1 : 0)) })),
    hook: Math.round(clamp(52 - odd * 7 + int(rng, -6, 6) + (odd > 0 && chance(rng, 0.25) ? 28 : 0), 10, 90)),
    price: T.own.price,
    own: true,
  };
}
