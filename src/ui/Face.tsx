import { cx } from "../lib/cx";
import "./face.css";

const HAIR = [
  "M14 40C10 14 30 4 50 4S90 14 86 40L80 34C70 26 34 24 22 34Z",
  "M12 70C6 20 26 4 50 4S94 20 88 70L80 72 78 34C64 28 40 38 22 32L20 72Z",
  "M18 34C14 22 24 10 36 14 40 2 60 2 64 12 78 8 88 22 82 36 68 26 34 26 18 34Z",
  "M20 30C22 12 34 6 50 6S78 12 80 30C64 22 38 22 20 30Z",
  "M10 46C8 16 34 2 60 6 84 8 92 24 88 44 80 26 56 34 34 22 28 32 20 36 18 48Z",
];
const COLOURS = ["#7fc4b4", "#f5a04a", "#9d86e0", "#f58bb0", "#45b5c4", "#cf9558", "#8fb866", "#e0705a", "#e3bd55"];

/** −2 furious, −1 cross, 0 waiting to see, 1 pleased, 2 delighted */
export type Mood = -2 | -1 | 0 | 1 | 2;
export const moodOf = (n: number) => Math.max(-2, Math.min(2, Math.round(n))) as Mood;

const MOUTH: Record<Mood, string> = {
  [-2]: "M35 82C40 70 60 70 65 82L59 85C56 78 44 78 41 85Z",
  [-1]: "M37 81C42 73 58 73 63 81L58 83C55 78 45 78 42 83Z",
  0: "M40 76H60V80H40Z",
  1: "M36 73L41 71C45 77 55 77 59 71L64 73C59 83 41 83 36 73Z",
  2: "M33 70H67C65 85 35 85 33 70Z",
};

const hash = (name: string) => {
  let h = 7;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};
export const faceColour = (name: string) => COLOURS[hash(name) % COLOURS.length];

/** one flat face, a little different for every name */
export function Face({ name, mood = 0, x = 0, y = 0, s = 1, dim }: { name: string; mood?: Mood; x?: number; y?: number; s?: number; dim?: boolean }) {
  const h = hash(name);
  const extra = (h >> 4) % 4;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className={cx("face", dim && "dim")}>
      <path className="face-skin" d="M20 34C20 14 34 10 50 10S80 14 80 34V56C80 76 66 90 50 90S20 76 20 56ZM36 84H64V104C82 108 98 114 104 130H-4C2 114 18 108 36 104Z" />
      <path className="face-dark" d={HAIR[h % HAIR.length]} />
      <path className="face-dark" d={extra === 1 ? "M24 46H46V60H24ZM54 46H76V60H54ZM44 50H56V54H44Z" : "M30 48H44V54H30ZM56 48H70V54H56Z"} />
      {mood < 0 && <path className="face-dark" d={mood === -2 ? "M26 36 46 43 45 47 25 41ZM74 36 54 43 55 47 75 41Z" : "M28 39 45 42 44 46 27 43ZM72 39 55 42 56 46 73 43Z"} />}
      {extra === 2 && <path className="face-dark" d="M34 68C40 62 60 62 66 68L64 70H36Z" />}
      <path className="face-dark" d={MOUTH[mood]} />
    </g>
  );
}

/** a face on its own block of colour: always the same for the same person */
export function Portrait({ name, mood, size, className, label }: { name: string; mood?: Mood; size?: number; className?: string; label?: string }) {
  return (
    <span className={cx("portrait", className)} style={{ background: faceColour(name), ...(size ? { width: size, height: size } : {}) }} role="img" aria-label={label ?? name}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMin slice" aria-hidden><Face name={name} mood={mood} /></svg>
    </span>
  );
}
