import { beforeEach, expect, test, vi } from "vitest";
import { newGame, reducer } from "../engine/game";
import type { GameState } from "../engine/types";

/** The accounts: what merge_save and load_saves do in the database. */
type Docs = Record<string, Record<string, { t: number }>>;
let accounts: Record<string, Docs> = {};
let online = true;
const page = vi.hoisted(() => ({ user: null as string | null, tell: [] as ((u: { id: string } | null) => void)[] }));
const rpc = async (name: string, args: { doc_name: string; entries: Docs[string] }) => {
  if (!online || !page.user) throw Error("offline");
  const mine = (accounts[page.user] ??= {});
  if (name === "load_saves") return structuredClone(mine);
  const doc = (mine[args.doc_name] ??= {});
  for (const [k, e] of Object.entries(args.entries)) if (!doc[k] || e.t > doc[k].t) doc[k] = structuredClone(e);
};
vi.mock("../account/dexo-account.js", () => ({ configured: true, rpc: (...a: Parameters<typeof rpc>) => rpc(...a), onUser: (f: (u: { id: string } | null) => void) => { page.tell.push(f); f(page.user ? { id: page.user } : null); } }));

type Browser = Map<string, string>;
const settle = () => new Promise((ok) => setTimeout(ok, 60));

/** Opens the page in a browser, which keeps whatever it had. */
async function visit(browser: Browser, user: string | null) {
  vi.resetModules();
  page.user = user;
  page.tell = [];
  const looks: (() => void)[] = [];
  vi.stubGlobal("localStorage", { getItem: (k: string) => browser.get(k) ?? null, setItem: (k: string, v: string) => void browser.set(k, v), removeItem: (k: string) => void browser.delete(k) });
  const doc = { hidden: false, addEventListener: (_: string, f: () => void) => looks.push(f) };
  vi.stubGlobal("document", doc);
  const p = await import("./persistence");
  await settle();
  const look = async (hidden: boolean) => { doc.hidden = hidden; looks.forEach((f) => f()); await settle(); };
  return {
    ...p,
    signIn: async (id: string) => { page.user = id; page.tell.forEach((f) => f({ id })); await settle(); },
    /** Leaves the tab, which sends everything up. */
    leave: async () => { await settle(); await look(true); },
  };
}

const game = (seed: number, name: string) => newGame(seed, name, { kind: "campaign", years: 5 });
const later = (g: GameState, seasons: number): GameState => ({ ...g, clock: { year: Math.floor(seasons / 4), season: (seasons % 4) as 0 } });
const ended = (g: GameState, total: number): GameState => ({ ...g, over: { reason: "done", score: { total, money: 1, art: 1, grade: "B" } as NonNullable<GameState["over"]>["score"] } });
const line = (studio: string, total: number) => ({ studio, years: 5, total, grade: "B", rank: 2 });

beforeEach(() => { accounts = {}; online = true; });

test("signed out, a studio is saved and loaded as it always was", async () => {
  const b: Browser = new Map([["slate:studio", JSON.stringify({ version: 9, state: game(1, "Old") })]]);
  const p = await visit(b, null);
  expect(p.loadGame()).toEqual(game(1, "Old"));
  const next = reducer(p.loadGame()!, { type: "buy", scriptId: p.loadGame()!.scripts[0].id });
  p.saveGame(next);
  expect(JSON.parse(b.get("slate:studio")!)).toMatchObject({ version: 9, state: JSON.parse(JSON.stringify(next)) });
  expect(accounts).toEqual({});
});

test("nothing is lost when the browser won't store anything", async () => {
  const p = await visit(new Map(), null);
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw Error("full"); }, removeItem: () => {} });
  const g = game(1, "Memory");
  p.saveGame(g);
  await settle();
  expect(p.loadGame()).toBe(g);
});

test("signing in brings the studio and best list to another browser, exactly", async () => {
  const g = later(game(1, "Home"), 3);
  const a = await visit(new Map(), null);
  a.saveGame(g);
  a.addBest(9, line("Home", 40));
  await a.signIn("me");
  await a.leave();
  const b = await visit(new Map(), "me");
  expect(JSON.stringify(b.loadGame())).toBe(JSON.stringify(g));
  expect(b.loadBest()).toMatchObject([line("Home", 40)]);
});

test("a different studio in each place: both are kept, and either can be opened", async () => {
  const a = await visit(new Map(), "me");
  a.saveGame(game(1, "Account"));
  await a.leave();
  const b = await visit(new Map(), null);
  b.saveGame(game(2, "Device"));
  await b.signIn("me");
  expect(b.loadGame()!.studioName).toBe("Device");
  expect(b.otherStudios().map((o) => o.name)).toEqual(["Account"]);
  expect(await b.openStudio(1)).toBe(true);
  expect(b.loadGame()!.studioName).toBe("Account");
  expect(b.otherStudios().map((o) => o.name)).toEqual(["Device"]);
});

test("the same studio in two places: the one further along wins, even if it was saved first", async () => {
  const one: Browser = new Map(), two: Browser = new Map();
  const a = await visit(one, "me");
  a.saveGame(game(1, "Same"));
  await a.leave();
  const b = await visit(two, "me");
  online = false;
  b.saveGame(later(b.loadGame()!, 6));
  await settle();
  online = true;
  const a2 = await visit(one, "me");
  a2.saveGame(later(a2.loadGame()!, 2)); // later on the clock, but less far on
  await a2.leave();
  const b2 = await visit(two, "me");
  expect(b2.loadGame()!.clock).toEqual({ year: 1, season: 2 });
  await b2.leave();
  const changes: string[] = [];
  const a3 = await visit(one, null);
  a3.watchStudios((c) => changes.push(c));
  await a3.signIn("me");
  expect(a3.loadGame()!.clock).toEqual({ year: 1, season: 2 });
  expect(changes).toContain("studio");
});

test("replacing a studio closes it everywhere, unless it had gone further somewhere else", async () => {
  const one: Browser = new Map(), two: Browser = new Map();
  const a = await visit(one, "me");
  a.saveGame(game(1, "First"));
  await a.leave();
  await visit(two, "me"); // now it is in both
  const a2 = await visit(one, "me");
  a2.closeStudio();
  a2.saveGame(game(2, "Second"));
  await a2.leave();
  const b2 = await visit(two, null);
  const changes: string[] = [];
  b2.watchStudios((c) => changes.push(c));
  await b2.signIn("me");
  expect(b2.loadGame()!.studioName).toBe("Second");
  expect(b2.otherStudios()).toEqual([]);
  expect(changes).toContain("swap");
  // now the browser that had it plays on offline while it is being replaced
  online = false;
  const b3 = await visit(two, "me");
  b3.saveGame(later(b3.loadGame()!, 4));
  await settle();
  online = true;
  const a3 = await visit(one, "me");
  a3.closeStudio();
  a3.saveGame(game(3, "Third"));
  await a3.leave();
  const b4 = await visit(two, "me");
  expect(b4.loadGame()!.studioName).toBe("Second");
  expect(b4.otherStudios().map((o) => o.name)).toEqual(["Third"]);
});

test("a second person signing in doesn't get the first one's studio", async () => {
  const b: Browser = new Map();
  const p = await visit(b, "one");
  p.saveGame(game(1, "Theirs"));
  p.addBest(5, line("Theirs", 10));
  await p.leave();
  const q = await visit(b, "two");
  expect(q.loadGame()).toBeNull();
  expect(q.loadBest()).toEqual([]);
  await q.leave();
  expect(accounts.two?.studios ?? {}).toEqual({});
  const home = await visit(new Map(), "one");
  expect(home.loadGame()!.studioName).toBe("Theirs");
});

test("best lists merge, old ones included, and a finished game counts once", async () => {
  const done = ended(game(7, "Done"), 55);
  const old = () => new Map([
    ["slate:studio", JSON.stringify({ version: 9, state: done })],
    ["slate:counted", "7"],
    ["slate:best", JSON.stringify([line("Older", 60), line("Done", 55)])],
  ]);
  const one = old();
  const a = await visit(one, null);
  a.addBest(7, line("Done", 55)); // what the page does when it loads a finished game
  expect(a.loadBest().map((b) => b.total)).toEqual([60, 55]);
  expect(one.has("slate:best") || one.has("slate:counted")).toBe(false);
  await a.signIn("me");
  await a.leave();
  const b = await visit(new Map([["slate:best", JSON.stringify([line("Away", 58)])]]), "me");
  b.addBest(7, line("Done", 55));
  expect(b.loadBest().map((x) => x.total)).toEqual([60, 58, 55]);
});
