import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ComponentType, type ReactNode } from "react";
import { GENRES } from "../engine/tuning";
import type { Fx, Genre, Kind, Line } from "../engine/types";
import {
  IconAction, IconArtists, IconBank, IconClap, IconClose, IconCritics, IconCrowd, IconDown, IconDrama, IconFlame, IconHalf, IconHeart, IconLaughs,
  IconPoster, IconSpectacle, IconSuspense, IconUp,
} from "../icons";
import { cx } from "../lib/cx";
import { money, signed, surname } from "../lib/format";
import { Portrait, moodOf } from "./Face";
import "./parts.css";

type Icon = ComponentType<{ size?: number }>;

export const KIND_ICONS: Record<Kind, Icon> = {
  action: IconAction, laughs: IconLaughs, heart: IconHeart, suspense: IconSuspense, spectacle: IconSpectacle, drama: IconDrama,
};

export function KindIcon({ kind, size = 18 }: { kind: Kind; size?: number }) {
  const I = KIND_ICONS[kind];
  return <I size={size} />;
}

export function Button({
  tone = "plain", big, wide, className, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "main" | "plain" | "cream" | "money" | "art" | "quiet"; big?: boolean; wide?: boolean }) {
  return <button type="button" className={cx("btn", `btn-${tone}`, big && "btn-big", wide && "btn-wide", className)} {...rest} />;
}

/** a film title in its genre's own lettering */
export function Title({ genre, children, className }: { genre: Genre; children: string; className?: string }) {
  return <span className={cx("title", `t-${genre}`, children.length > 20 && "t-long", className)}>{children}</span>;
}

export const genreColour = (g: Genre) => ({ ["--g" as string]: `var(--g-${g})` });

export function GenreTag({ genre }: { genre: Genre }) {
  return <span className="genre-tag" style={genreColour(genre)}>{GENRES[genre].label}</span>;
}

/** skill or fame out of five */
export function Pips({ n, side }: { n: number; side: "money" | "art" }) {
  return (
    <span className={cx("pips", side)} role="img" aria-label={`${n} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <i key={i} className={cx(i <= n && "on")} />)}
    </span>
  );
}

/** the pair of numbers everything comes down to */
export function Duo({ crowd, critics, small, blur }: { crowd: number; critics: number; small?: boolean; blur?: number }) {
  return (
    <div className={cx("duo", small && "duo-small")}>
      <div className="duo-side money">
        <IconCrowd size={small ? 15 : 20} />
        <b>{blur ? `${Math.max(1, crowd - blur)}–${Math.min(99, crowd + blur)}` : crowd}</b>
        <span>Crowds</span>
      </div>
      <div className="duo-side art">
        <IconCritics size={small ? 15 : 20} />
        <b>{critics}</b>
        <span>Critics</span>
      </div>
    </div>
  );
}

/** how two numbers out of ten compare, without the numbers */
export function Bars({ crowd, art }: { crowd: number; art: number }) {
  return (
    <span className="bars" role="img" aria-label={`Crowds ${Math.round(crowd)}, critics ${Math.round(art)}`}>
      <span className="money"><IconCrowd size={13} /><i><b style={{ width: `${Math.min(100, crowd * 10)}%` }} /></i></span>
      <span className="art"><IconCritics size={13} /><i><b style={{ width: `${Math.min(100, art * 10)}%` }} /></i></span>
    </span>
  );
}

/** a row of one icon, some of them lit */
export function Row({ Icon, n, of, label, size = 16, className }: { Icon: Icon; n: number; of: number; label: string; size?: number; className?: string }) {
  return (
    <span className={cx("row", className)} role="img" aria-label={label}>
      {Array.from({ length: of }, (_, i) => <span key={i} className={cx(i < n && "on")}><Icon size={size} /></span>)}
    </span>
  );
}

/** remembers what just changed, long enough to notice it */
function useChange(v: number) {
  const last = useRef(v);
  const [by, setBy] = useState(0);
  useEffect(() => {
    if (v === last.current) return;
    setBy(v - last.current);
    last.current = v;
    const t = setTimeout(() => setBy(0), 1800);
    return () => clearTimeout(t);
  }, [v]);
  return by;
}

/** the bank and the artists, pulling from either end */
export function Tug({ bank, artists }: { bank: number; artists: number }) {
  const b = Math.round(bank);
  const a = Math.round(artists);
  const db = useChange(b);
  const da = useChange(a);
  return (
    <div className="tug">
      <div className={cx("tug-side money", b < 25 && "low")} role="img" aria-label={`Bank ${b} of 100`} title={`Bank ${b}`}>
        <IconBank size={20} />
        <span className="tug-bar"><i style={{ width: `${b}%` }} /></span>
        {db !== 0 && <span className="tug-by"><Arrows v={db} /></span>}
      </div>
      <div className={cx("tug-side art", a < 25 && "low")} role="img" aria-label={`Artists ${a} of 100`} title={`Artists ${a}`}>
        {da !== 0 && <span className="tug-by"><Arrows v={da} /></span>}
        <span className="tug-bar"><i style={{ width: `${a}%` }} /></span>
        <IconArtists size={20} />
      </div>
    </div>
  );
}

/** one, two or three arrows: a little, a fair bit, a lot */
export function Arrows({ v }: { v: number }) {
  const n = Math.abs(v) >= 7 ? 3 : Math.abs(v) >= 4 ? 2 : 1;
  const I = v > 0 ? IconUp : IconDown;
  return <span className="arrows">{Array.from({ length: n }, (_, i) => <I key={i} size={9} />)}</span>;
}

/** a slice of a circle: how likely it is */
export function Chance({ p, size = 18 }: { p: number; size?: number }) {
  const a = p * Math.PI * 2;
  const x = 12 + 10.5 * Math.sin(a);
  const y = 12 - 10.5 * Math.cos(a);
  return (
    <svg className="chance" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="10.5" fill="currentColor" opacity="0.3" />
      <path d={`M12 12V1.500A10.500 10.500 0 ${p > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`} fill="currentColor" />
    </svg>
  );
}

export type Names = { director?: string; lead?: string; costar?: string; person?: string };

const Fact = ({ tone, say, children }: { tone: string; say: string; children: ReactNode }) => (
  <span className={cx("fact", tone)} title={say}><span className="sr">{say}</span>{children}</span>
);

/** what a choice does, in pictures. The words are there for screen readers and on hover. */
export function Effects({ fx, names = {}, compromises, children }: { fx: Fx; names?: Names; compromises?: number; children?: ReactNode }) {
  const out: ReactNode[] = [];
  const arrow = (key: string, v: number | undefined, Icon: Icon, tone: string, name: string) =>
    v && out.push(<Fact key={key} tone={tone} say={`${name} ${signed(v)}`}><Icon size={16} /><Arrows v={v} /></Fact>);
  if (fx.cash) out.push(<Fact key="cash" tone={fx.cash > 0 ? "good" : "bad"} say="Cash"><b>{fx.cash > 0 ? "+" : "−"}{money(Math.abs(fx.cash))}</b></Fact>);
  arrow("crowd", fx.crowd, IconCrowd, "money", "Crowds");
  arrow("art", fx.art, IconCritics, "art", "Critics");
  arrow("bank", fx.bank, IconBank, "money", "Bank");
  arrow("artists", fx.artists, IconArtists, "art", "Artists");
  for (const k of ["director", "lead", "costar", "person"] as const) {
    const v = fx[k];
    if (v && names[k]) {
      const say = `${surname(names[k]!)} ${v >= 2 ? "is delighted" : v > 0 ? "is happy" : v <= -2 ? "is furious" : "is annoyed"}`;
      out.push(<span key={k} className={cx("fact fact-face", v > 0 ? "good" : "bad")} title={say}><Portrait name={names[k]!} mood={moodOf(v)} size={30} label={say} /></span>);
    }
  }
  if (fx.takes) out.push(<Fact key="takes" tone={fx.takes > 0 ? "good" : "bad"} say={`${signed(fx.takes)} takes`}><IconClap size={16} /><b>{signed(fx.takes)}</b></Fact>);
  if (fx.tension) out.push(<Fact key="tension" tone={fx.tension > 0 ? "bad" : "good"} say={fx.tension > 0 ? "Tenser set" : "Calmer set"}><IconFlame size={16} /><b>{signed(fx.tension)}</b></Fact>);
  if (fx.standing) out.push(<Fact key="standing" tone={fx.standing > 0 ? "good" : "bad"} say={fx.standing > 0 ? "Better remembered" : "Remembered less"}><IconPoster size={16} /><Arrows v={fx.standing} /></Fact>);
  if (fx.bet) {
    const { chance, win, lose } = fx.bet;
    out.push(
      <Fact key="bet" tone="bet" say={`${Math.round(chance * 100)}% chance it catches on: crowds ${signed(win)}${lose ? `, otherwise ${signed(lose)}` : ""}`}>
        <Chance p={chance} /><IconCrowd size={16} /><Arrows v={win} />{lose !== 0 && <><i className="or" /><Arrows v={lose} /></>}
      </Fact>,
    );
  }
  if (fx.halfway) {
    const over = compromises !== undefined && compromises >= 2;
    out.push(<Fact key="half" tone={over ? "bad" : "plain"} say={over ? "One compromise too many: both scores drop" : "Uses a compromise"}><IconHalf size={16} />{over && <><IconCrowd size={16} /><IconCritics size={16} /><Arrows v={-5} /></>}</Fact>);
  }
  if (out.length === 0 && !children) return null;
  return <span className="facts">{out}{children}</span>;
}

/** compromises made on a film. Two are free. */
export function Halves({ n }: { n: number }) {
  return (
    <span className={cx("halves", n > 2 && "too-many")} role="img" aria-label={`${n} compromises. Two are free`} title={`${n} compromises. Two are free`}>
      {Array.from({ length: Math.max(2, n) }, (_, i) => <span key={i} className={cx(i < n && "on")}><IconHalf size={20} /></span>)}
    </span>
  );
}

/** what a film might make: red below nothing, green above it */
export function Range({ low, mid, high }: { low: number; mid: number; high: number }) {
  const min = Math.min(low, 0);
  const span = Math.max(high, 0) - min || 1;
  const at = (v: number) => (100 * (v - min)) / span;
  return (
    <span className="range" role="img" aria-label={`Somewhere between ${money(low)} and ${money(high)}, probably ${money(mid)}`}>
      {low < 0 && <i className="lose" style={{ left: `${at(low)}%`, right: `${100 - at(Math.min(0, high))}%` }} />}
      {high > 0 && <i className="win" style={{ left: `${at(Math.max(0, low))}%`, right: `${100 - at(high)}%` }} />}
      <b style={{ left: `${at(mid)}%` }} />
    </span>
  );
}

export function Lines({ lines, side, cash, first }: { lines: Line[]; side: "money" | "art" | "plain"; cash?: boolean; first?: boolean }) {
  return (
    <ul className={cx("lines", side)}>
      {lines.map((l, i) => (
        <li key={i}>
          <span>{l.label}</span>
          <b className={cx(l.value < 0 && "minus")}>{cash ? money(l.value) : first && i === 0 ? l.value : signed(l.value)}</b>
        </li>
      ))}
    </ul>
  );
}

/** a panel over the page: from the bottom on a phone, in the middle on a computer */
export function Sheet({ title, head, onClose, children, foot, wide }: { wide?: boolean; title: string; head?: ReactNode; onClose?: () => void; children: ReactNode; foot?: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", esc);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = old;
    };
  }, [onClose]);
  return (
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={cx("sheet", wide && "sheet-wide")} role="dialog" aria-modal="true" aria-label={title}>
        <header className="sheet-head">
          {head ?? <h2>{title}</h2>}
          {onClose && <button type="button" className="sheet-close" onClick={onClose} aria-label="Close"><IconClose size={18} /></button>}
        </header>
        <div className="sheet-body">{children}</div>
        {foot && <footer className="sheet-foot">{foot}</footer>}
      </div>
    </div>
  );
}

/** pick one of a few */
export function Choice<V extends string | number>({ options, value, onPick, label }: {
  options: { value: V; label: string; note?: ReactNode; art?: ReactNode; off?: boolean }[]; value: V | null; onPick: (v: V) => void; label: string;
}) {
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} disabled={o.off} className={cx(o.value === value && "on")} onClick={() => onPick(o.value)}>
          {o.art && <span className="choice-art">{o.art}</span>}
          <b>{o.label}</b>
          {o.note && <span>{o.note}</span>}
        </button>
      ))}
    </div>
  );
}
