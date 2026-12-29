/**
 * Everything the game knows, as plain data. The engine is pure: no React, and
 * all luck comes from the seed carried in GameState, so a save always replays
 * the same way. Money is in millions of dollars.
 */

export type Genre =
  | "drama" | "comedy" | "thriller" | "horror" | "action" | "scifi"
  | "romance" | "crime" | "family" | "war" | "musical";

/** the six kinds of scene. Actors and directors are each good at some of them. */
export type Kind = "action" | "laughs" | "heart" | "suspense" | "spectacle" | "drama";

export interface Scene {
  id: string;
  name: string;
  kind: Kind;
  /** 0–10: how much audiences enjoy it */
  crowd: number;
  /** 0–10: how much critics admire it */
  art: number;
  /** 1 easy, 2 tricky, 3 hard to pull off */
  hard: 1 | 2 | 3;
}

export interface Script {
  id: string;
  title: string;
  logline: string;
  genre: Genre;
  scenes: Scene[];
  /** 0–100: how easily the idea sells tickets on its own */
  hook: number;
  price: number;
  rewrites: number;
  /** a rival is about to buy it */
  hot?: boolean;
  /** the film this follows */
  /** written by you */
  own?: boolean;
  sequelTo?: string;
  part?: number;
}

export type Style = "crowd" | "both" | "art";

/** how someone is to work with */
export type DirectorManner = "perfectionist" | "speedy" | "tyrant" | "dreamer" | "calm";
export type ActorManner = "pro" | "diva" | "joker" | "method" | "newcomer" | "charmer";

/** something a director wants in return for signing. Yes, halfway or no. */
export type AskId =
  | "final-cut" | "no-test" | "true-ending" | "festival" | "big-budget" | "my-star" | "no-notes"
  | "poster" | "next" | "scenes" | "survive";

export interface Ask {
  id: AskId;
  /** for my-star: who */
  actorId?: string;
  actorName?: string;
}

/**
 * 0 no.
 * 1 meet halfway: less of what they asked for, in the contract.
 * 2 promise: all of it, on your word. You can break it, and they'll remember.
 * 3 contract: all of it, in writing. The game holds you to it.
 */
export type Answer = 0 | 1 | 2 | 3;

export type Role = "director" | "lead" | "costar";

/** something you agreed with one person, on one film */
export interface Agreed {
  personId: string;
  name: string;
  role: Role;
  ask: Ask;
  answer: Answer;
  broken: boolean;
}

/** a part or a chair owed in a film you haven't started yet */
export interface Owed {
  personId: string;
  name: string;
  director: boolean;
  contract: boolean;
  /** it has to be one of this many films */
  within: number;
}

/** how an actor is paid */
export type Deal = "fee" | "share" | "talked";

export interface Director {
  id: string;
  name: string;
  skill: number; // 1–5
  style: Style;
  best: Kind;
  manner: DirectorManner;
  fee: number;
  asks: AskId[];
  /** the least artists' trust they will work with */
  needs: number;
}

export interface Actor {
  id: string;
  name: string;
  skill: number; // 1–5
  /** 1–5: how many tickets the name sells */
  draw: number;
  best: Kind[];
  asks: AskId[];
  fee: number;
  manner: ActorManner;
  needs: number;
}

export type Size = "small" | "medium" | "big";
export type Quality = 0 | 1 | 2 | 3; // flat, good, great, magic

export interface Shot {
  scene: Scene;
  quality: Quality;
  takes: number;
  /** who carried it */
  actorId: string;
  /** hidden until a test screening: how the audience really feels, −2..+2 */
  reaction: number;
  cut: boolean;
}

export type Ending = "happy" | "writer" | "open";
export type Route = "wide" | "festival" | "streaming";
export type Campaign = "quiet" | "normal" | "loud";

export interface Stamp {
  year: number;
  season: 0 | 1 | 2 | 3; // winter, spring, summer, autumn
}

/** what a choice does. The buttons are labelled from this, so they never lie. */
export interface Fx {
  cash?: number;
  bank?: number;
  artists?: number;
  /** how these people feel about you */
  director?: number;
  lead?: number;
  costar?: number;
  person?: number;
  // the film
  tension?: number;
  takes?: number;
  crowd?: number;
  art?: number;
  /** one more compromise */
  halfway?: boolean;
  /** how an old film is remembered */
  standing?: number;
  /** a strange idea that might just catch on */
  bet?: Bet;
}

export interface Bet {
  what: string;
  chance: number;
  /** what it does to the crowd score if people take to it, and if they don't */
  win: number;
  lose: number;
}

export interface Option {
  label: string;
  fx: Fx;
}

export interface Pitch {
  id: PosterId;
  by: string;
  title: string;
  text: string;
  /** multiplies who turns up in the first week */
  reach: number;
  /** multiplies how long it lasts */
  legs: number;
  critics: number;
  /** the reach if it catches on, and how likely that is */
  catches?: { reach: number; chance: number };
  fx: Fx;
}

/** a decision about people: on set, or in a letter between seasons */
export interface Moment {
  id: string;
  title: string;
  text: string;
  filmId?: string;
  personId?: string;
  /** both sides, then the halfway option when there is one */
  options: Option[];
}

/** whose poster you went with */
export type PosterId = "director" | "lead" | "costar" | "marketing" | "everyone";

export type Stage = "develop" | "shoot" | "edit" | "dated" | "out";

export interface Film {
  id: string;
  title: string;
  genre: Genre;
  script: Script;
  stage: Stage;
  director: Director | null;
  /** what you agreed with everyone */
  deals: Agreed[];
  /** what each person charges on top for not getting their way, as a share of their fee */
  extra: Record<string, number>;
  lead: Actor | null;
  costar: Actor | null;
  leadDeal: Deal;
  costarDeal: Deal;
  /** people you tried to talk down, and whether it worked */
  talks: Record<string, boolean>;
  size: Size;
  /** everything spent so far */
  spent: number;
  budget: number;

  // ---- the shoot
  /** scenes you can shoot today */
  table: string[];
  /** script pages still to come up */
  deck: string[];
  day: number;
  /** the kind of scene today suits */
  today: Kind;
  tomorrow: Kind;
  takesLeft: number;
  tension: number;
  shots: Shot[];
  /** the scene on camera now, not yet kept */
  rolling: Shot | null;
  moment: Moment | null;
  moments: string[];
  overtime: number;
  /** times you met someone halfway. The first two are free. */
  compromises: number;
  /** what decisions on set did to the scores */
  mods: { label: string; crowd: number; art: number }[];
  /** the scene the director most wants in the film */
  wish: string;
  /** the kind of scene the bank wants two of, if it put money in */
  note: { kind: Kind; count: number } | null;

  // ---- the cut
  tested: boolean;
  reshoots: number;
  ending: Ending;

  // ---- the release
  date: Stamp | null;
  route: Route;
  campaign: Campaign;
  poster: PosterId | null;
  /** fixed once the date is set */
  pitch: Pitch | null;
  tagline: string;
  /** gambles that only pay off, or don't, on opening night */
  bets: Bet[];
  /** the season it wrapped, so the cut starts the season after */
  wrapped: Stamp | null;
  result?: Result;
}

export interface Line {
  label: string;
  value: number;
}

export type Verdict = "smash" | "hit" | "even" | "flop" | "bomb";

export interface Result {
  crowd: number;
  critics: number;
  takings: number;
  cost: number;
  profit: number;
  verdict: Verdict;
  /** what made each score, for the breakdown */
  why: { crowd: Line[]; critics: Line[]; money: Line[] };
  bank: Line[];
  artists: Line[];
  /** how it is remembered, 0–100; drifts for three years, then settles */
  standing: number;
  settled: boolean;
  awards: string[];
  /** the strange poster became a thing */
  caught: boolean;
  released: Stamp;
}

export interface RivalFilm {
  studio: string;
  title: string;
  genre: Genre;
  size: Size;
  date: Stamp;
  crowd: number;
  critics: number;
}

export interface Rival {
  name: string;
  money: number;
  art: number;
  /** what each good year adds */
  pace: readonly [number, number];
}

export type UpgradeId = "stage" | "suite" | "school" | "archive";

export type NewsKind = "good" | "bad" | "plain";
export interface News {
  text: string;
  tone: NewsKind;
}


export interface YearReport {
  year: number;
  profit: number;
  target: number;
  bestCritics: number;
  criticsTarget: number;
  bank: number;
  artists: number;
  awards: { name: string; winner: string; studio: string; yours: boolean }[];
  library: number;
  aged: { title: string; label: string; up: boolean }[];
  rank: number;
  rankBefore: number;
}

export type Mode =
  | { kind: "campaign"; years: number }
  | { kind: "endless" };

export interface Score {
  money: number; // 0–10
  art: number; // 0–10
  total: number; // money × art
  grade: string;
}

export type Screen = "studio" | "premiere" | "year" | "over";

export interface GameState {
  seed: number;
  rng: number;
  nextId: number;
  mode: Mode;
  studioName: string;
  clock: Stamp;
  cash: number;
  /** 0–100 each. Either one at 0 ends the game. */
  bank: number;
  artists: number;
  scripts: Script[];
  directors: Director[];
  actors: Actor[];
  films: Film[];
  rivals: Rival[];
  calendar: RivalFilm[];
  /** what people want to see this year, and what they are sick of */
  hot: Kind;
  cold: Kind;
  /** you get one idea of your own each year */
  wroteIn: number;
  upgrades: UpgradeId[];
  /** how people you have worked with feel about you, -3 to 3 */
  bonds: Record<string, number>;
  /** actor pairs whose chemistry you have seen */
  pairs: string[];
  owed: Owed[];
  /** when people last heard you'd broken your word */
  gossip: number[];
  /** the result of something you just did, shown once */
  notice: News | null;
  letter: Moment | null;
  lettersSeen: string[];
  /** what this year has brought in so far */
  yearProfit: number;
  lastProfit: number;
  yearCritics: number;
  totalProfit: number;
  /** films out this season, still to be shown */
  premieres: string[];
  report: YearReport | null;
  rank: number;
  screen: Screen;
  news: News[];
  over: null | { reason: "bank" | "artists" | "done"; won?: boolean; score: Score };
}
