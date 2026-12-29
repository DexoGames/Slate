import type { CSSProperties } from "react";
import { cx } from "../lib/cx";
import "./face.css";

/** −2 furious, −1 cross, 0 waiting to see, 1 pleased, 2 delighted */
export type Mood = -2 | -1 | 0 | 1 | 2;
export const moodOf = (n: number) => Math.max(-2, Math.min(2, Math.round(n))) as Mood;

const INK = "#1c1613";
const BACKS = ["#8dbbae", "#a497cd", "#e29bb0", "#72b1bd", "#9cb57d", "#d8bd6c", "#e5a262"];

/** [hair, eyebrows]: brows are a shade darker so they still read when tiny */
const BLACK = [INK, INK], UMBER = ["#3f2a20", "#2a1a13"], BROWN = ["#5a3a28", "#432a1d"], RED = ["#a5492c", "#7d3219"], FAIR = ["#cf9a45", "#87591f"], GREY = ["#8d847b", "#453e38"];
const PALE = [RED, BLACK, GREY, BROWN, FAIR, UMBER, BROWN, BLACK], DEEP = [BLACK, UMBER, BLACK, GREY, BLACK, UMBER, BLACK];

/** skin, the hair that goes with it, and how many of the backs stand out behind it */
const SKINS = [
  { skin: "#f0c9a6", hairs: PALE, backs: 7, light: true },
  { skin: "#a56f48", hairs: DEEP, backs: 7 },
  { skin: "#ecb990", hairs: PALE, backs: 6, light: true },
  { skin: "#c98d5e", hairs: DEEP, backs: 5 },
  { skin: "#e0ad7f", hairs: DEEP, backs: 5 },
  { skin: "#f3d0b0", hairs: PALE, backs: 7, light: true },
  { skin: "#8f5f40", hairs: DEEP, backs: 7 },
];

/** half-widths from the middle: temple, cheek, flat of the chin, its roundness, then how low and how square */
const HEADS = [
  [23, 20, 1, 9, 85, 0.35],
  [23, 26, 0, 17, 79, 0.5],
  [24, 25, 12, 11, 82, 0.95],
  [18, 18, 3, 11, 87, 0.55],
  [25, 24, 2, 14, 80, 0.45],
  [21, 25, 9, 14, 83, 0.75],
  [21, 22, 3, 6, 86, 0.3],
  [20, 20, 8, 10, 85, 0.85],
  [22, 23, 1, 13, 84, 0.6],
] as const;

type Hair = "crop" | "sweep" | "flat" | "balding" | "bald" | "afro" | "bun" | "long" | "bob" | "parted";
const SHORT: Hair[] = ["crop", "sweep", "flat", "crop", "balding", "bald", "afro", "sweep", "parted"];
const ANY: Hair[] = ["long", "bun", "bob", "afro", "parted", "crop", "long", "bun", "bob", "sweep"];

/** first names that might turn up with a beard, a moustache or not much hair */
const BRISTLY = new Set(
  ("James David Michael Daniel Robert Thomas William Andrew Samuel Benjamin Henry Jack George Charlie Adam Peter Paul Mark Stephen Alan Kevin Brian Nathan Aaron " +
    "Carlos Diego Mateo Javier Hassan Omar Yusuf Karim Wei Jian Haruki Kenji Kwame Kofi Tunde Chidi Femi Dmitri Sergei Lars Sven Raj Arjun Vikram Sanjay " +
    "Antonio Luca Marco Paolo Sean Liam Declan Rory Miles Desmond Julian Theo Elliot August Weston Reuben Graham Marcus Callum Dean Malcolm Beau Trevor Idris Ansel " +
    "Rafael Warren Kingsley Emeric Dashiell Cyrus Barrett Gideon Tobias Preston Oscar").split(" "),
);

const hash = (name: string) => {
  let h = 7;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  // stir it, so people who share a name don't share a face
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
};

type Look = ReturnType<typeof makeLook>;
function makeLook(name: string) {
  let h = hash(name);
  const take = <V,>(of: readonly V[], n = of.length) => {
    const v = of[h % n]!;
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
    return v;
  };
  const bristly = BRISTLY.has(name.split(" ")[0]!);
  const tone = take(SKINS);
  const head = take(HEADS);
  const hair = take(bristly ? SHORT : ANY);
  const extra = take(bristly ? (["", "beard", "glasses", "tache", "", "beard", ""] as const) : (["", "glasses", "pearls", "", "pearls", ""] as const));
  const [colour, brow] = take(tone.hairs);
  const back = take(BACKS, tone.backs);
  return { skin: tone.skin, light: !!tone.light, head, hair, extra, colour: colour!, brow: brow!, back };
}
const looks = new Map<string, Look>();
const lookOf = (name: string) => {
  let l = looks.get(name);
  if (!l) looks.set(name, (l = makeLook(name)));
  return l;
};
export const faceColour = (name: string) => lookOf(name).back;

/** everything below is drawn around x = 0 */
const headPath = ([t, c, j, r, b, k]: Look["head"]) => {
  const y = 59 + (b - 59) * k;
  return `M0 18C${t * 0.72} 18 ${t} 25 ${t} 38C${t} 47 ${c} 48 ${c} 59C${c} ${y} ${j + r} ${b} ${j} ${b}H${-j}C${-j - r} ${b} ${-c} ${y} ${-c} 59C${-c} 48 ${-t} 47 ${-t} 38C${-t} 25 ${-t * 0.72} 18 0 18Z`;
};
const beardPath = ([, c0, j, r, b0, k]: Look["head"]) => {
  const c = c0 + 0.5, b = b0 + 0.5, y = 59 + (b - 59) * k;
  return `M${c} 59C${c} ${y} ${j + r + 0.5} ${b} ${j} ${b}H${-j}C${-j - r - 0.5} ${b} ${-c} ${y} ${-c} 59Q0 65 ${c} 59Z`;
};
/** over the top of the head, from one side at `y` to the other */
const over = (w: number, y: number, top: number) => `M${-w} ${y}V36C${-w} 21 ${-w * 0.7} ${top} 0 ${top}S${w} 21 ${w} 36V${y}`;

function hairPaths(hair: Hair, [t, c]: Look["head"]): [back: string, front: string] {
  const w = t + 2.2, m = Math.max(t, c * 0.95) + 6.5, i = t - 2.5;
  const mane = (y: number) => `M${-m} ${y}V38C${-m} 16 ${-m * 0.55} 7 0 7S${m} 16 ${m} 38V${y}Z`;
  const swept = `C${t * 0.55} 37 ${-t * 0.1} 32 ${-t * 0.38} 23C${-t * 0.45} 31 ${-t * 0.75} 36 ${-t - 1} 42Z`;
  const brim = (y: number) => `C${t - 1} 37 ${t * 0.55} ${y} 0 ${y}S${-t + 1} 37 ${-w} 46Z`;
  const r = t + 9;
  switch (hair) {
    case "crop": return ["", `${over(w, 46, 13)}H${i}C${i} 34 ${i - 3} 29 ${i - 8} 29H${8 - i}C${3 - i} 29 ${-i} 36 ${-i} 46Z`];
    case "flat": return ["", `M${-w} 46V16C${-w} 11 ${3 - w} 9 ${7 - w} 8.5L${w - 5} 5C${w} 5 ${w + 2} 8 ${w + 1.5} 13L${w} 30V46H${i}V33Q${i} 29 ${i - 4} 29H${4 - i}Q${-i} 29 ${-i} 33V46Z`];
    case "sweep": return ["", `${over(w, 42, 13)}${swept.replace(`${-t - 1} 42Z`, `${-w} 42Z`)}`];
    case "balding": return ["", [1, -1].map((s) => `M${s * (t + 1.6)} 47V38C${s * (t + 1.6)} 34 ${s * (t + 0.8)} 32 ${s * (t - 0.6)} 30C${s * (t - 1)} 36 ${s * i} 39 ${s * i} 47Z`).join("")];
    case "afro": return [`M${-r} 34A${r} ${r} 0 1 1 ${r} 34A${r} ${r} 0 1 1 ${-r} 34Z`, `${over(w, 46, 14)}${brim(28)}`];
    case "bun": return ["M-9 9A9 9 0 1 1 9 9A9 9 0 1 1 -9 9Z", `${over(w, 46, 13)}${brim(26)}`];
    case "long": return [mane(85), `${over(t + 1, 42, 14)}C${t * 0.6} 36 1.5 29 0 20C-1.5 29 ${-t * 0.6} 36 ${-t - 1} 42Z`];
    case "parted": return [mane(68), `${over(t + 1, 42, 14)}${swept}`];
    case "bob": return [mane(73), `${over(t + 1, 37, 14)}Z`];
    default: return ["", ""];
  }
}

/** all the feeling is in the eyebrows: thick at the nose, thin at the ends */
const BROWS: Record<Mood, number[][]> = {
  [-2]: [[-20, -7], [-3, 2], [-4, 9], [-19, -3]],
  [-1]: [[-20, -4], [-4, -1], [-4, 7], [-19, 0]],
  0: [[-20, -2], [-5, -4], [-5, 4], [-19, 2]],
  1: [[-20, 2], [-16, -6], [-8, -7], [-3, 1], [-8, -0.5], [-15, 0]],
  2: [[-20.5, 0], [-17, -10], [-8, -11.5], [-2.5, -1], [-8, -5], [-15, -3.5]],
};
const browPath = (mood: Mood, y: number, k: number) =>
  [1, -1].map((s) => `M${BROWS[mood].map(([x, d]) => `${+(s * x! * k).toFixed(2)} ${y + d!}`).join("L")}Z`).join("");
/** the head sinks into the shoulders when they're cross */
const DROP: Record<Mood, number> = { [-2]: 5, [-1]: 2, 0: 0, 1: -1, 2: -3 };

/** one flat person, the same every time for the same name */
export function Face({ name, mood = 0, x = 0, y = 0, s = 1, dim, halo }: { name: string; mood?: Mood; x?: number; y?: number; s?: number; dim?: boolean; halo?: boolean }) {
  const l = lookOf(name);
  const [t, c] = l.head;
  const [back, front] = hairPaths(l.hair, l.head);
  const k = Math.min(1.1, Math.max(0.82, t / 22));
  const low = l.hair === "bob" ? 52 : l.hair === "long" || l.hair === "parted" || l.hair === "sweep" ? 51 : 48;
  const tilt: CSSProperties = { transform: `translateY(${DROP[mood]}px)` };
  const ear = Math.max(t, c) + 0.3;
  return (
    <g transform={`translate(${x + 50 * s} ${y}) scale(${s})`} className={cx("face", dim && "dim")} style={{ ["--skin" as string]: l.skin, ["--hair" as string]: l.colour, ["--brow" as string]: l.brow }}>
      {halo && <circle className={l.light ? "halo-dark" : "halo-light"} cy="50" r="46" />}
      <path className="face-shirt" d="M-42 113C-42 94 -28 88 -8 88H8C28 88 42 94 42 113V180H-42Z" />
      {back && <path className="face-hair face-head" style={tilt} d={back} />}
      <path className="face-skin" d="M-8 66H8V88.6C4 93 -4 93 -8 88.6Z" />
      <g className="face-head" style={tilt}>
        <path className="face-skin" d={headPath(l.head)} />
        {l.extra === "beard" && <path className="face-hair" d={beardPath(l.head)} />}
        {l.extra === "tache" && <path className="face-hair" d="M-13 69C-12 62 -3 62 0 64 3 62 12 62 13 69Z" />}
        {front && <path className="face-hair" d={front} />}
        <path className="face-brow" d={browPath(mood, low, k)} />
        {l.extra === "glasses" && <path className="face-specs" d={`M${-3 * k} ${low + 13.5}a${8 * k} 8 0 1 0 ${-16 * k} 0a${8 * k} 8 0 1 0 ${16 * k} 0H${3 * k}a${8 * k} 8 0 1 0 ${16 * k} 0a${8 * k} 8 0 1 0 ${-16 * k} 0`} />}
        {l.extra === "pearls" && <path className="face-shirt" d={[-ear, ear].map((e) => `M${e - 3} 64a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z`).join("")} />}
      </g>
    </g>
  );
}

/** a face on its own block of colour: always the same for the same person */
export function Portrait({ name, mood, size, className, label }: { name: string; mood?: Mood; size?: number; className?: string; label?: string }) {
  return (
    <span className={cx("portrait", className)} style={{ background: faceColour(name), ...(size ? { width: size, height: size } : {}) }} role="img" aria-label={label ?? name}>
      <svg viewBox="0 -4 100 100" preserveAspectRatio="xMidYMin slice" aria-hidden><Face name={name} mood={mood} /></svg>
    </span>
  );
}
