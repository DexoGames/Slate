import type { ActorManner, AskId, Campaign, DirectorManner, Ending, Genre, Kind, Size, Style, UpgradeId } from "./types";

/** Every balance number in the game. Change one, then run `npm run sim`. */
export const T = {
  years: 10,
  start: { cash: 42, bank: 60, artists: 55 },
  slots: 2,
  /** the studio costs this much more to run each year */
  overheadGrowth: 0.22,
  overhead: 1.2, // $M a season
  overheadPerFilm: 0.3,

  // ---------------------------------------------------------- the shoot
  days: 5,
  scenesPerScript: 8,
  hand: 4,
  takes: { small: 8, medium: 9, big: 11 } as Record<Size, number>,
  /** a take is this much skill against how hard the scene is, plus luck */
  roll: {
    actor: 1,
    director: 0.7,
    match: 1.8, // the actor is good at this kind
    directorMatch: 1,
    day: 1.5, // today suits it
    spark: 1,
    bond: 0.3, // each step of how much they like you
    hard: 1.2,
    sigma: 2.4,
    good: 2.2,
    great: 6.2,
    magic: 10.6,
  },
  quality: [0.55, 1, 1.35, 1.75] as const,
  tensionMax: 4,
  tensionAfter: 1,
  overtime: { takes: 2, budgetPct: 0.07, tension: 1 },
  /** situations turn up after these days */
  momentDays: [1, 3] as readonly number[],
  manner: { perfectionist: 0.8, speedy: -0.5, tyrant: 0.7, method: 0.7, speedyTakes: 2, calmTension: 2 },

  // ---------------------------------------------------------- the scores
  base: 14,
  /** past this, every point is harder won */
  soft: { from: 66, rate: 0.5 },
  perPoint: 5, // an average scene value of 8 is 40 more
  variety: 7, // four or more kinds: crowds
  theme: 7, // three or more of one kind: critics
  genreMiss: -10, // fewer than two scenes of the genre's own kinds: crowds
  style: { crowd: [5, -5], both: [0, 0], art: [-5, 5] } as Record<Style, readonly [number, number]>,
  /** compromises: this many are free, then every one costs both scores */
  freeCompromises: 2,
  mush: -5,
  /** a film made with none at all */
  pure: 4,
  wish: 3, // critics, when the director's favourite scene is in
  ending: { happy: [6, -7], writer: [-3, 5], open: [0, 0] } as Record<Ending, readonly [number, number]>,
  openSwing: 8, // either way, both scores
  minScenes: 3,
  reaction: 1.2,
  maxReshoots: 2,
  maxOvertime: 2,
  testPct: 0.04,
  reshootPct: 0.1,

  // ---------------------------------------------------------- money
  sizeCost: { small: 0.5, medium: 1, big: 1.8 } as Record<Size, number>,
  sizeReach: { small: 0.6, medium: 1.05, big: 1.75 } as Record<Size, number>,
  campaignCost: { quiet: 0.1, normal: 0.28, loud: 0.6 } as Record<Campaign, number>, // of the budget
  campaignReach: { quiet: 0.72, normal: 1, loud: 1.26 } as Record<Campaign, number>,
  /** going loud on a film crowds don't like backfires below this */
  loudBar: 60,
  loudMiss: 0.75,
  season: [0.92, 0.98, 1.22, 1] as const,
  clash: { small: 0.05, medium: 0.12, big: 0.22 } as Record<Size, number>,
  clashSameGenre: 0.15,
  /** two or more scenes of what people want this year, or of what they're sick of */
  trend: { hot: 1.18, cold: 0.86 },
  poster: {
    /** the director's idea: quiet, unless it catches on */
    director: { reach: 0.8, catches: 1.4, chance: 0.22, critics: 3 },
    lead: { base: 0.94, perDraw: 0.05 },
    costar: { base: 0.96, perDraw: 0.05 },
    /** a big face who is barely in the film */
    cameoLegs: 0.76,
    marketing: { reach: 1.12, lieLegs: 0.76 },
  },
  /** how the lead talks about the film, if they love you or can't stand you */
  press: { love: 1.08, hate: 0.86 },
  share: 0.03, // of profit, for each point of an actor's draw
  heat: { base: 0.38, scale: 1.4 }, // from draw
  legs: { base: 0.35, pow: 1.9 }, // from the crowd score
  luck: 0.22,
  /** festivals only happen in spring and autumn */
  festival: { fee: 0.8, base: 0.8, pow: 2.3, sizePow: 0.45, seasons: [1, 3] as readonly number[] },
  streaming: { base: 0.54, draw: 0.62 }, // of what you've spent, more for famous names

  // ---------------------------------------------------------- trust
  credit: { base: 6, perTrust: 0.4 },
  /** what the bank expects each year, $M */
  /** after a good year the bank wants at least this much of it again */
  again: 0.75,
  /** the first year is judged more kindly */
  firstYear: 0.4,
  bankTarget: [3, 8, 14, 21, 28, 36, 44, 52, 60, 70] as const,
  /** the critics' score one film a year should reach */
  criticsTarget: [52, 57, 62, 65, 68, 70, 72, 74, 76, 78] as const,
  yearHit: 8,
  yearMissBank: -10,
  yearMissArtists: -10,
  bankPerRatio: 11,
  bankMin: -8,
  bankMax: 9,
  inTheRed: -4,
  /** breaking your word to a director */
  broken: { bond: -2, perFame: -0.8, leak: { base: 0.25, perFame: 0.09, perBond: -0.1, artists: -3, perFameArtists: -1.6 }, forgiven: 70 },
  /** a contract you truly can't keep */
  breach: { artists: -8, bank: -4, bond: -3, fee: 0.5 },
  noNotes: -3,
  noteDone: 3,
  noteIgnored: -5,
  askNo: -1,
  deal: {
    halfway: 1,
    /** your word is worth less while people are talking about the last time you broke it */
    promise: [2, 1, 0] as const,
    contract: 3,
    /** what someone needs, for one, two or three requests */
    needs: [0, 2, 3, 5] as const,
    /** each point short costs this much more, up to the most they'll swallow */
    short: 0.22,
    mostShort: 2,
    /** seasons people go on talking */
    memory: 8,
  },
  wishKept: 2,
  wishLost: -3,
  cutScene: -2,
  happyForced: -3,
  sequel: -5,
  streamingSale: -4,
  festivalOut: 2,
  reviewsPer: 6,
  reviewsMin: -5,
  reviewsMax: 7,
  criticsPivot: 58, // each 5 points above or below moves artists' trust by one
  /** trust is harder to gain the more you have: the gain is scaled by this at 0 and at 100 */
  gain: [1.45, 0.1] as const,
  loan: { cash: 15, bank: -12 },
  talk: { off: 0.3, up: 0.1, base: 0.35, perTrust: 0.003, perBond: 0.12 },
  shareFee: 0.45,
  bondFee: 0.06,
  /** everyone charges a famous studio more: this much extra each year */
  feeGrowth: 0.07,
  /** what people charge you, from artists who avoid you to artists who love you */
  feeAt: [1.35, 0.8] as const,

  // ---------------------------------------------------------- after
  awards: { trust: 5, rerelease: 0.12, art: 1.5 },
  drift: 6,
  settleYears: 3,
  labels: { masterpiece: 80, classic: 69, cult: 58 },
  library: { masterpiece: 4, classic: 2.2, cult: 0.8 },
  artPoints: { masterpiece: 8, classic: 5, cult: 2 },
  sequelFrom: { ratio: 0.6, crowd: 60 },
  score: { moneyPar: 520, artPar: 135 },
  own: { price: 0.5, scenes: 3 },
} as const;

export interface GenreInfo {
  label: string;
  /** a medium budget, $M */
  cost: number;
  /** the scenes people buy a ticket for */
  kinds: readonly Kind[];
  /** other kinds that turn up in the script */
  also: readonly Kind[];
  /** share of scenes that lean crowd, art, both; the rest are plain */
  lean: readonly [number, number, number];
}

export const GENRES: Record<Genre, GenreInfo> = {
  drama: { label: "Drama", cost: 9, kinds: ["drama", "heart"], also: ["suspense", "laughs"], lean: [0.2, 0.45, 0.2] },
  romance: { label: "Romance", cost: 9, kinds: ["heart", "laughs"], also: ["drama", "spectacle"], lean: [0.35, 0.25, 0.2] },
  horror: { label: "Horror", cost: 7, kinds: ["suspense", "spectacle"], also: ["action", "drama"], lean: [0.4, 0.25, 0.15] },
  comedy: { label: "Comedy", cost: 12, kinds: ["laughs", "heart"], also: ["action", "drama"], lean: [0.45, 0.2, 0.15] },
  crime: { label: "Crime", cost: 13, kinds: ["suspense", "drama"], also: ["action", "laughs"], lean: [0.25, 0.35, 0.2] },
  thriller: { label: "Thriller", cost: 14, kinds: ["suspense", "action"], also: ["drama", "heart"], lean: [0.35, 0.25, 0.2] },
  musical: { label: "Musical", cost: 19, kinds: ["spectacle", "heart"], also: ["laughs", "drama"], lean: [0.35, 0.25, 0.25] },
  war: { label: "War", cost: 20, kinds: ["action", "drama"], also: ["heart", "spectacle"], lean: [0.25, 0.35, 0.25] },
  family: { label: "Family", cost: 23, kinds: ["laughs", "spectacle"], also: ["heart", "action"], lean: [0.5, 0.15, 0.2] },
  scifi: { label: "Sci-fi", cost: 28, kinds: ["spectacle", "suspense"], also: ["drama", "action"], lean: [0.4, 0.25, 0.2] },
  action: { label: "Action", cost: 30, kinds: ["action", "spectacle"], also: ["laughs", "suspense"], lean: [0.55, 0.12, 0.18] },
};

export const GENRE_LIST = Object.keys(GENRES) as Genre[];

export const SIZE_LABELS: Record<Size, string> = { small: "Small", medium: "Medium", big: "Big" };
export const QUALITY_LABELS = ["Flat", "Good", "Great", "Magic"] as const;
export const STYLE_LABELS: Record<Style, string> = {
  crowd: "Crowd-pleaser",
  both: "All-rounder",
  art: "Artist",
};

/** what a yes and a halfway mean, in plain words */
export const ASKS: Record<AskId, { label: string; yes: string; half: string }> = {
  "final-cut": { label: "Final cut", yes: "You can't cut any scenes", half: "You can cut one scene" },
  "no-test": { label: "No test screening", yes: "No test screening", half: "Test it, but no reshoots" },
  "true-ending": { label: "The writer's ending", yes: "The writer's ending stays", half: "Anything but a happy ending" },
  festival: { label: "Open at festivals", yes: "It opens at festivals", half: "It comes out in autumn" },
  "big-budget": { label: "A proper budget", yes: "A medium budget or bigger", half: "10% extra on the budget" },
  "my-star": { label: "Cast my actor", yes: "They play the lead", half: "They're in it somewhere" },
  "no-notes": { label: "Keep the bank out", yes: "No notes from the bank", half: "The bank asks for less" },
  poster: { label: "The poster", yes: "The poster is theirs", half: "Everyone is on the poster" },
  next: { label: "Your next film", yes: "They're in your next film", half: "They're in one of your next two" },
  scenes: { label: "Enough to do", yes: "They carry two scenes", half: "They carry one scene" },
  survive: { label: "A nice ending", yes: "Their character gets a happy ending", half: "Not the sad ending" },
};

/** settled the day you sign, so there's nothing left to break */
export const SETTLED: readonly AskId[] = ["big-budget", "my-star", "no-notes"];

export const DIRECTOR_MANNERS: Record<DirectorManner, { label: string; detail: string }> = {
  perfectionist: { label: "Perfectionist", detail: "Second takes come out better" },
  speedy: { label: "Fast worker", detail: "Two extra takes, but rougher ones" },
  tyrant: { label: "Tyrant", detail: "Better takes, tenser set" },
  dreamer: { label: "Dreamer", detail: "Critics like them, crowds get lost" },
  calm: { label: "Calm", detail: "The set can take more tension" },
};

export const ACTOR_MANNERS: Record<ActorManner, { label: string; detail: string }> = {
  pro: { label: "Total pro", detail: "Never minds a second take" },
  diva: { label: "Diva", detail: "Hates second takes" },
  joker: { label: "Joker", detail: "Great takes calm the set" },
  method: { label: "Method actor", detail: "Better takes, tenser set" },
  newcomer: { label: "Newcomer", detail: "Learns fast" },
  charmer: { label: "Charmer", detail: "Clicks with everyone" },
};

export const UPGRADES: Record<UpgradeId, { label: string; detail: string; cost: number }> = {
  suite: { label: "Editing suite", detail: "One free reshoot on every film.", cost: 10 },
  school: { label: "Acting school", detail: "Your actors get better twice as fast.", cost: 10 },
  archive: { label: "Film archive", detail: "Old films people love earn double.", cost: 12 },
  stage: { label: "Third stage", detail: "Work on three films at once.", cost: 18 },
};
