import { saves } from "../account/saves";
import { unzip, zip } from "../account/zip";
import { stampIndex } from "../engine/film";
import type { GameState, Stamp } from "../engine/types";
import { load, remove, save } from "../lib/storage";

/** v9 is a new game with new rules. Nothing in an older save fits it, so older saves are ignored. */
const VERSION = 9;
const KEY = "studio";

/** The studio being run. It is always in this browser, whether or not anyone is signed in. */
interface File {
  version: number;
  state: GameState;
  /** how many times it has been saved, to tell which of two copies is further along */
  moves: number;
}

/** A studio as the account keeps it, under its seed. A closed one leaves `gone` behind, so other browsers drop it too. */
export type Shelved =
  | { gone: true; at: number }
  | { gone?: undefined; at: number; version: number; name: string; clock: Stamp; over: boolean; zip: string };

/** A studio that was started in another browser */
export interface Other {
  seed: number;
  name: string;
  clock: Stamp;
}

const SEASON = 1e6;
/** how far along a copy is: the season, then the moves made */
const at = (f: File) => stampIndex(f.state.clock) * SEASON + f.moves;

function read(): File | null {
  const file = load<File | null>(KEY, null);
  return file && file.version === VERSION ? { ...file, moves: file.moves ?? 0 } : null;
}

let now = read();
const shelf = () => saves.get<Shelved>("studios");
/** the studios in the account that this version can open, last played first */
const open = () =>
  Object.entries(shelf())
    .flatMap(([seed, e]) => (!e.gone && e.version === VERSION ? [{ seed: Number(seed), ...e }] : []))
    .sort((a, b) => b.t - a.t);

export const loadGame = () => now?.state ?? null;

export const otherStudios = (): Other[] => open().filter((e) => !e.over && e.seed !== now?.state.seed);

export function saveGame(state: GameState): void {
  if (state === now?.state) return; // only just loaded
  keep({ version: VERSION, state, moves: now?.state.seed === state.seed ? now.moves + 1 : 1 });
  void inTurn(() => shelve(now!));
}

function keep(file: File | null) {
  now = file;
  if (file) save(KEY, file);
  else remove(KEY);
}

/** Puts one of the account's studios in this browser. */
function keepShelved(state: GameState, e: { seed: number; at: number }) {
  keep({ version: VERSION, state, moves: e.at % SEASON });
  save("shelved", e.seed);
}

/* ---------- the account's copies ---------- */

// Zipping takes a moment, so these run one at a time and in order.
let last: Promise<unknown> = Promise.resolve();
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const p = last.then(job);
  last = p.catch(() => {}); // an old browser that can't zip still has the studio itself
  return p;
}

let writing = false;
function put(seed: number, entry: Shelved) {
  writing = true;
  saves.put("studios", String(seed), entry);
  writing = false;
}

async function shelve(file: File) {
  const { seed, studioName, clock, over } = file.state;
  if (now !== file && now?.state.seed === seed) return; // a newer copy is on its way
  const zipped = await zip(file.state);
  if ((shelf()[seed]?.at ?? -1) >= at(file)) return;
  put(seed, { at: at(file), version: VERSION, name: studioName, clock, over: !!over, zip: zipped });
  if (shelf()[seed]?.at === at(file)) save("shelved", seed);
}

/** Closes the studio being replaced, and any that had already finished. */
export function closeStudio(): void {
  const old = now;
  void inTurn(async () => {
    if (old) put(old.state.seed, { gone: true, at: Math.max(at(old), shelf()[old.state.seed]?.at ?? 0) });
    for (const e of open()) if (e.over) put(e.seed, { gone: true, at: e.at });
  });
}

/** What the account changed: only the lists, the studio here, or which studio is here */
export type Change = "lists" | "studio" | "swap";
const watchers = new Set<(change: Change) => void>();
export function watchStudios(fn: (change: Change) => void): () => void {
  watchers.add(fn);
  return () => { watchers.delete(fn); };
}

/** Opens a studio from the account. False if the one here isn't safely put away yet. */
export const openStudio = (seed: number) =>
  inTurn(async () => {
    if (now) await shelve(now);
    if (now && !((shelf()[now.state.seed]?.at ?? -1) >= at(now))) return false;
    const e = open().find((x) => x.seed === seed);
    if (!e) return false;
    keepShelved(await unzip<GameState>(e.zip), e);
    return true;
  }).catch(() => false);

/** Brings the studio here and the account's copies back in line. Whichever copy is further along wins. */
async function settle() {
  const mine = now;
  const seed = mine?.state.seed;
  const theirs = seed === undefined ? undefined : shelf()[seed];
  if (mine) {
    const ahead = theirs ? at(mine) - theirs.at : 0;
    // It was shelved and now it isn't: somebody else has signed in, and it's safe in its owner's account.
    const cleared = !theirs && load<number | null>("shelved", null) === seed;
    if (ahead > 0 || (!theirs && !cleared)) return shelve(mine);
    if (theirs && !theirs.gone && (ahead === 0 || theirs.version !== VERSION)) return;
  }
  const all = open();
  const next = all.find((e) => e.seed === seed) ?? all.find((e) => !e.over) ?? all[0];
  if (!mine && !next) return;
  const state = next ? await unzip<GameState>(next.zip) : null;
  if (now !== mine) return; // they carried on playing: the next save sorts it out
  if (next && state) keepShelved(state, next);
  else keep(null);
  for (const fn of [...watchers]) fn(next?.seed === seed ? "studio" : "swap");
}

/* ---------- best studios ---------- */

export interface Best {
  studio: string;
  years: number;
  total: number;
  grade: string;
  rank: number;
}

export const loadBest = () => Object.values(saves.get<Best>("best")).sort((x, y) => y.total - x.total).slice(0, 5);

/** One line in the records for each game, however many browsers saw it end. */
export function addBest(seed: number, b: Best): void {
  if (!saves.get("best")[seed]) saves.put("best", String(seed), b);
}

/** Brings over the list from before there were accounts, when lines weren't saved under a seed. */
function moveOld() {
  const old = load<Best[]>("best", []);
  const end = now?.state;
  const counted = end?.over && load<number>("counted", -1) === end.seed ? end : null;
  const mine = counted ? old.findIndex((b) => b.studio === counted.studioName && b.total === counted.over!.score.total) : -1;
  old.forEach((b, i) => saves.put("best", i === mine ? String(counted!.seed) : saves.mine(`old${i}`), b));
  if (Object.keys(saves.get("best")).length < old.length) return; // no room: try again next time
  remove("best");
  remove("counted");
}

moveOld();
saves.onChange(() => {
  if (writing) return;
  void inTurn(settle);
  for (const fn of [...watchers]) fn("lists");
});
void inTurn(settle);
void saves.start();
