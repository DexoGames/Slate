import type { Film, Fx, GameState, Option } from "../engine/types";

/**
 * Arguments. Each one puts two people on opposite sides, and usually offers a
 * way to meet in the middle, which spends one of the film's few compromises.
 */
export interface MomentDef {
  id: string;
  title: string;
  text: (c: Cast) => string;
  when?: (f: Film, g: GameState) => boolean;
  options: (c: Cast) => Option[];
}

export interface Cast {
  film: Film;
  director: string;
  lead: string;
  costar: string;
  /** a slice of the budget, $M */
  pay: (pct: number) => number;
}

const o = (label: string, fx: Fx): Option => ({ label, fx });
const half = (label: string, fx: Fx): Option => ({ label, fx: { ...fx, halfway: true } });

const lead = (m: string) => (f: Film) => f.lead?.manner === m;
const boss = (m: string) => (f: Film) => f.director?.manner === m;

/** things that come up while you're shooting */
export const ON_SET: MomentDef[] = [
  {
    id: "lines",
    title: "New lines",
    text: (c) => `${c.lead} has rewritten their part overnight. ${c.director} wants the old script back.`,
    options: (c) => [
      o(`Back ${c.lead}`, { lead: 1, director: -1, crowd: 4 }),
      o(`Back ${c.director}`, { director: 1, lead: -1, art: 4 }),
      half("Use half the new lines", { crowd: 2, art: 2 }),
    ],
  },
  {
    id: "length",
    title: "It's running long",
    text: (c) => `${c.director} wants a three-hour film. The bank wants people home for dinner.`,
    options: (c) => [
      o(`Back ${c.director}`, { director: 1, bank: -3, art: 5, crowd: -3 }),
      o("Keep it short", { director: -1, bank: 2, crowd: 4 }),
      half("Two hours twenty", { art: 2, crowd: 1 }),
    ],
  },
  {
    id: "product",
    title: "A fizzy drink deal",
    text: (c) => `A drinks company will pay $${c.pay(0.14)}M if ${c.lead} takes one long, slow sip.`,
    options: (c) => [
      o("Take the money", { cash: c.pay(0.14), art: -5, artists: -2 }),
      o("Turn it down", { artists: 1, bank: -2 }),
      half("Put a can in the background", { cash: c.pay(0.07), art: -1 }),
    ],
  },
  {
    id: "billing",
    title: "Whose name comes first?",
    text: (c) => `${c.costar} has seen the poster. ${c.costar} is not first on the poster.`,
    when: (f) => !!f.costar,
    options: (c) => [
      o(`${c.lead} stays on top`, { lead: 1, costar: -2 }),
      o(`Move ${c.costar} up`, { costar: 1, lead: -2 }),
      half("Same size, side by side", { tension: 1 }),
    ],
  },
  {
    id: "tired",
    title: "Nobody has slept",
    text: () => "The crew has worked sixteen hours. The light is perfect right now.",
    options: (c) => [
      o("Send them home", { artists: 2, takes: -1, tension: -2 }),
      o("Keep shooting", { artists: -3, takes: 1, tension: 1 }),
      o("Pay everyone double", { cash: -c.pay(0.06), takes: 1 }),
    ],
  },
  {
    id: "love",
    title: "They're in love",
    text: (c) => `${c.lead} and ${c.costar} are together. The papers would love to know.`,
    when: (f) => !!f.costar,
    options: () => [
      o("Tell the papers", { crowd: 4, lead: -1, costar: -1, artists: -2 }),
      o("Keep the secret", { lead: 1, costar: 1, bank: -1 }),
    ],
  },
  {
    id: "kid",
    title: "The bank's nephew",
    text: () => "The bank would be ever so grateful if a certain nephew got a small speaking part.",
    options: (c) => [
      o("Give him a scene", { bank: 5, art: -4, director: -1 }),
      o("Politely, no", { bank: -4, director: 1 }),
      half(`Let ${c.director} cut him later`, { bank: 2, art: -1 }),
    ],
  },
  {
    id: "stunt",
    title: "Doing it for real",
    text: (c) => `${c.lead} wants to do the stunt themselves. The insurance people have gone very quiet.`,
    options: () => [
      o("Let them do it", { crowd: 5, lead: 1, tension: 2 }),
      o("Use the stunt double", { lead: -1, tension: -1 }),
      half("Do it at half speed", { crowd: 2, tension: 1 }),
    ],
  },
  {
    id: "music",
    title: "The music",
    text: (c) => `${c.director} wants one cello. The bank has the number of a pop star.`,
    options: () => [
      o("One cello", { art: 4, crowd: -2, director: 1 }),
      o("The pop star", { crowd: 4, art: -4, bank: 2 }),
      half("The pop star, with a cello", { crowd: 1, art: 1 }),
    ],
  },
  {
    id: "colour",
    title: "Black and white",
    text: (c) => `${c.director} would now like the film to be in black and white.`,
    when: (f) => f.director?.style !== "crowd",
    options: () => [
      o("Do it", { art: 7, crowd: -7, director: 1, bank: -2 }),
      o("Absolutely not", { director: -1, bank: 1 }),
      half("Just the flashbacks", { art: 3, crowd: -2 }),
    ],
  },
  {
    id: "diva",
    title: "The trailer",
    text: (c) => `${c.lead} won't come out until the trailer is bigger than ${c.director}'s.`,
    when: lead("diva"),
    options: (c) => [
      o("Get a bigger trailer", { cash: -c.pay(0.05), lead: 1, director: -1 }),
      o("Start without them", { lead: -2, takes: -1, director: 1 }),
      half("Give them both the same one", { cash: -c.pay(0.05), tension: -1 }),
    ],
  },
  {
    id: "method",
    title: "Still in character",
    text: (c) => `${c.lead} hasn't dropped the accent in five weeks. It's superb. Everyone hates it.`,
    when: lead("method"),
    options: () => [
      o("Let them carry on", { art: 5, tension: 2 }),
      o("Ask them to stop", { lead: -1, tension: -2 }),
      half("Accent off at lunch", { art: 2 }),
    ],
  },
  {
    id: "joker",
    title: "Making it up",
    text: (c) => `${c.lead} keeps adding jokes. The crew can't stop laughing. ${c.director} can.`,
    when: lead("joker"),
    options: () => [
      o("Keep the jokes", { crowd: 5, director: -1 }),
      o("Stick to the script", { art: 2, lead: -1 }),
      half("One take each way", { crowd: 2, takes: -1 }),
    ],
  },
  {
    id: "newcomer",
    title: "First-time nerves",
    text: (c) => `${c.lead} froze today. ${c.director} wants someone famous instead. It isn't too late.`,
    when: lead("newcomer"),
    options: (c) => [
      o(`Stand by ${c.lead}`, { lead: 2, director: -1, artists: 2 }),
      o("Bring in a coach", { cash: -c.pay(0.06), lead: 1, takes: 1 }),
      o("Let the bank have a word", { lead: -2, crowd: 2, artists: -2 }),
    ],
  },
  {
    id: "perfectionist",
    title: "Take forty-one",
    text: (c) => `${c.director} wants to shoot the door closing again. The door has closed forty times.`,
    when: boss("perfectionist"),
    options: (c) => [
      o("Let them have it", { cash: -c.pay(0.06), art: 5, director: 1 }),
      o("The door is fine", { director: -1, tension: -1 }),
      half("One more, then lunch", { art: 2, tension: 1 }),
    ],
  },
  {
    id: "tyrant",
    title: "Shouting",
    text: (c) => `${c.director} made the sound team cry. ${c.lead} wants an apology in front of everyone.`,
    when: boss("tyrant"),
    options: (c) => [
      o("Make them apologise", { director: -2, lead: 1, artists: 3, tension: -2 }),
      o("Say nothing", { artists: -4, tension: 1 }),
      half(`A quiet word with ${c.director}`, { director: -1, tension: -1 }),
    ],
  },
  {
    id: "dreamer",
    title: "A dream last night",
    text: (c) => `${c.director} dreamt a new scene. It has a horse in it. Nobody knows why.`,
    when: boss("dreamer"),
    options: (c) => [
      o("Find a horse", { cash: -c.pay(0.06), art: 6, crowd: -2, director: 1 }),
      o("No horse", { director: -1, bank: 1 }),
      half("A painting of a horse", { art: 2 }),
    ],
  },
  {
    id: "leak",
    title: "Photos have leaked",
    text: () => "Someone's posted pictures from the set. People have opinions about the costumes.",
    options: (c) => [
      o("Change the costumes", { cash: -c.pay(0.06), crowd: 4, director: -1 }),
      o("Ignore them", { director: 1, crowd: -2 }),
      half("Change the hats", { crowd: 1 }),
    ],
  },
  {
    id: "rival",
    title: "A better offer",
    text: (c) => `Another studio has offered ${c.lead} a big part. It starts on Monday.`,
    options: (c) => [
      o("Pay them to stay", { cash: -c.pay(0.1), lead: 1 }),
      o("Remind them of the contract", { lead: -2, tension: 1 }),
      half("Film their scenes first", { takes: -1, lead: 1 }),
    ],
  },
  {
    id: "writer",
    title: "The writer turns up",
    text: () => "The writer has read the new pages and is standing in the car park, holding the old ones.",
    options: () => [
      o("Put it back how it was", { art: 4, tension: 1, artists: 1 }),
      o("Call security", { artists: -3, crowd: 2 }),
      half("Give them one scene back", { art: 2, artists: 1 }),
    ],
  },
];

/** strange ideas: probably wrong, possibly the thing everyone remembers */
ON_SET.push(
  {
    id: "creature",
    title: "The creature",
    text: (c) => `${c.director} has designed the creature. It looks like a sad armchair. Marketing wanted teeth.`,
    when: (f) => f.genre === "scifi" || f.genre === "horror" || f.genre === "family",
    options: (c) => [
      o("Use the sad armchair", { director: 1, art: 4, bet: { what: "The creature", chance: 0.35, win: 16, lose: -6 } }),
      o("Give it teeth", { director: -1, crowd: 3, art: -2 }),
      half("A sad armchair, with teeth", { cash: -c.pay(0.05), bet: { what: "The creature", chance: 0.2, win: 10, lose: -2 } }),
    ],
  },
  {
    id: "bigger",
    title: "A bigger part",
    text: (c) => `${c.costar} thinks this is really their film. ${c.lead} thinks ${c.costar} should think less.`,
    when: (f) => !!f.costar,
    options: () => [
      o("Give them more to do", { costar: 1, lead: -2, crowd: 3 }),
      o("It isn't their film", { costar: -2, lead: 1 }),
      half("One more close-up", { tension: 1 }),
    ],
  },
  {
    id: "accent",
    title: "The voice",
    text: (c) => `${c.lead} has arrived with a voice nobody asked for. ${c.director} adores it.`,
    options: () => [
      o("Let them do the voice", { lead: 1, bet: { what: "The voice", chance: 0.4, win: 13, lose: -8 } }),
      o("Lose the voice", { lead: -1, bank: 1 }),
      half("Only when they're angry", { bet: { what: "The voice", chance: 0.3, win: 6, lose: -2 } }),
    ],
  },
  {
    id: "unknown",
    title: "The scene with no words",
    text: (c) => `${c.director} wants eleven minutes without a word in the middle. The bank has read this twice.`,
    when: (f) => f.director?.style !== "crowd",
    options: () => [
      o("Eleven minutes", { director: 1, bank: -3, art: 6, bet: { what: "The silent scene", chance: 0.3, win: 12, lose: -7 } }),
      o("No minutes", { director: -1, bank: 2 }),
      half("Four minutes", { art: 3, crowd: -1 }),
    ],
  },
  {
    id: "song",
    title: "The song",
    text: (c) => `${c.lead}'s cousin has written a song for the film. It's called “Film Song”.`,
    options: () => [
      o("Put it in", { lead: 1, art: -2, bet: { what: "The song", chance: 0.33, win: 15, lose: -5 } }),
      o("Leave it out", { lead: -1, art: 1 }),
      half("Over the credits", { bet: { what: "The song", chance: 0.33, win: 5, lose: 0 } }),
    ],
  },
);

/** when the set boils over */
export const BLOW_UPS: MomentDef[] = [
  {
    id: "walkout",
    title: "They've walked off",
    text: (c) => `${c.lead} says it's them or ${c.director}. The whole crew is watching you.`,
    options: (c) => [
      o(`Back ${c.lead}`, { lead: 1, director: -2, art: -5 }),
      o(`Back ${c.director}`, { director: 1, lead: -2, crowd: -5 }),
      o("Shut down for a week", { cash: -c.pay(0.14), director: 1 }),
      half("Make them have dinner", { takes: -1 }),
    ],
  },
  {
    id: "strike",
    title: "The crew sits down",
    text: (c) => `Too many takes. The crew won't move until you or ${c.director} says sorry.`,
    options: (c) => [
      o("You say sorry", { bank: -4, artists: 2 }),
      o(`${c.director} says sorry`, { director: -2, artists: 1 }),
      o("Pay them more", { cash: -c.pay(0.14) }),
      half("Drop a scene they hate", { art: -3 }),
    ],
  },
  {
    id: "bankvisit",
    title: "The bank visits the set",
    text: (c) => `They arrived during the shouting. They'd like to see ${c.director} replaced.`,
    options: (c) => [
      o(`Stand by ${c.director}`, { bank: -7, director: 2 }),
      o("Let the bank run a day", { bank: 3, director: -2, art: -5 }),
      half("Let them watch, quietly", { bank: -2, director: -1 }),
    ],
  },
];

export interface LetterDef {
  id: string;
  title: string;
  /** false when it can't be sent right now */
  make: (g: GameState, pick: <X>(xs: X[]) => X) => { text: string; filmId?: string; personId?: string; options: Option[] } | false;
}

const out = (g: GameState) => g.films.filter((f) => f.stage === "out" && f.result);
const known = (g: GameState) => g.actors.filter((a) => g.bonds[a.id] !== undefined);

/** what lands on your desk between seasons */
export const LETTERS: LetterDef[] = [
  {
    id: "toys",
    title: "Plastic figures",
    make: (g, pick) => {
      const films = out(g).filter((f) => f.result!.crowd >= 60);
      if (!films.length) return false;
      const f = pick(films);
      return {
        filmId: f.id,
        text: `A toy company wants to make “${f.title}” figures, with a button that says the sad line.`,
        options: [o("Sell the rights", { cash: 4, artists: -5, standing: -4 }), o("Not for sale", { artists: 3, bank: -3 })],
      };
    },
  },
  {
    id: "restore",
    title: "An old reel",
    make: (g, pick) => {
      const films = out(g).filter((f) => f.result!.critics >= 55);
      if (!films.length) return false;
      const f = pick(films);
      return {
        filmId: f.id,
        text: `The only good copy of “${f.title}” is falling apart. Saving it costs $1.5M.`,
        options: [o("Save it", { cash: -1.5, artists: 2, standing: 7 }), o("Let it go", { standing: -7 })],
      };
    },
  },
  {
    id: "recut",
    title: "The aeroplane version",
    make: (g, pick) => {
      const films = out(g);
      if (!films.length) return false;
      const f = pick(films);
      return {
        filmId: f.id,
        text: `An airline will show “${f.title}” if you take out everything sad. That leaves 41 minutes.`,
        options: [o("Cut it for them", { cash: 3, artists: -4, standing: -3 }), o("Leave it alone", { artists: 2 })],
      };
    },
  },
  {
    id: "friend",
    title: "A favour",
    make: (g, pick) => {
      const people = known(g);
      if (!people.length) return false;
      const a = pick(people);
      return {
        personId: a.id,
        text: `${a.name} is in trouble and needs $1.5M, quietly. They'd never forget it.`,
        options: [o("Send the money", { cash: -1.5, person: 2 }), o("Say you can't", { person: -1 }), o("Tell the papers", { cash: 1, person: -3, artists: -4 })],
      };
    },
  },
  {
    id: "interview",
    title: "A big interview",
    make: () => ({
      text: "“So,” the magazine asks, “are films art, or are they business?”",
      options: [o("Art", { artists: 4, bank: -4 }), o("Business", { bank: 4, artists: -4 }), o("Can you repeat the question?", { artists: -1, bank: -1, cash: 0.5 })],
    }),
  },
  {
    id: "golf",
    title: "Golf with the bank",
    make: () => ({
      text: "The bank invites you to golf. It's the same day as a tiny film festival you promised to open.",
      options: [o("Play golf", { bank: 5, artists: -3 }), o("Open the festival", { artists: 5, bank: -3 })],
    }),
  },
  {
    id: "school",
    title: "Film students",
    make: () => ({
      text: "A film school needs $2M or it closes. The bank thinks that sounds like their problem.",
      options: [o("Pay for it", { cash: -2, artists: 6, bank: -2 }), o("Send old cameras", { artists: 1 }), o("Buy the building", { cash: 2, artists: -5, bank: 2 })],
    }),
  },
  {
    id: "tax",
    title: "A clever accountant",
    make: () => ({
      text: "Your accountant could find $3M if nobody asks which island it came from.",
      options: [o("Don't ask", { cash: 3, bank: -4 }), o("Do it properly", { bank: 3, cash: -0.5 })],
    }),
  },
  {
    id: "critic",
    title: "Lunch with a critic",
    make: () => ({
      text: "The most feared critic in town would like lunch. At the most expensive place in town.",
      options: [o("Pay for lunch", { cash: -0.5, artists: 2 }), o("Send a sandwich", { artists: -3, bank: 1 }), o("Argue with them", { artists: 3, bank: -3 })],
    }),
  },
  {
    id: "strike",
    title: "The writers are striking",
    make: () => ({
      text: "Writers are marching outside. They've written very good signs.",
      options: [o("Join them", { artists: 6, bank: -6 }), o("Hire cheap ones", { artists: -8, cash: 2, bank: 3 }), o("Bring out coffee", { artists: 2, bank: -1, cash: -0.3 })],
    }),
  },
  {
    id: "party",
    title: "The party",
    make: () => ({
      text: "It's your turn to throw the big party. People will talk about it either way.",
      options: [o("Go all out", { cash: -2, artists: 3, bank: 3 }), o("Crisps and squash", { bank: 1, artists: -3 })],
    }),
  },
  {
    id: "theme",
    title: "A theme park",
    make: (g, pick) => {
      const films = out(g).filter((f) => f.result!.takings >= 30);
      if (!films.length) return false;
      const f = pick(films);
      return {
        filmId: f.id,
        text: `Someone wants to build a “${f.title}” ride. You'd sit in a boat and it would happen to you.`,
        options: [o("Build it", { cash: 7, artists: -6, bank: 3 }), o("It isn't a ride", { artists: 4, bank: -4 })],
      };
    },
  },
  {
    id: "apology",
    title: "Bad blood",
    make: (g, pick) => {
      const people = [...g.actors, ...g.directors].filter((p) => (g.bonds[p.id] ?? 0) < 0);
      if (!people.length) return false;
      const p = pick(people);
      return {
        personId: p.id,
        text: `${p.name} is telling everyone what working with you is like. It's quite a long story.`,
        options: [o("Say sorry in public", { person: 3, bank: -2 }), o("Tell your side", { person: -1, artists: -2, bank: 1 }), o("Send flowers", { person: 1, cash: -0.2 })],
      };
    },
  },
  {
    id: "remaster",
    title: "In colour, in 3D",
    make: (g, pick) => {
      const films = out(g).filter((f) => f.result!.standing >= 60);
      if (!films.length) return false;
      const f = pick(films);
      return {
        filmId: f.id,
        text: `The bank wants “${f.title}” back in cinemas, in 3D. Nothing in it moves towards the camera.`,
        options: [o("Do it", { cash: 5, bank: 3, artists: -5, standing: -5 }), o("Leave it alone", { artists: 3, bank: -4 })],
      };
    },
  },
];
