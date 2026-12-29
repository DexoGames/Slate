import { useMemo, useState } from "react";
import { canPay, canSequel } from "../engine/game";
import type { Action } from "../engine/game";
import { ideaBoard, isBorrowed } from "../engine/scripts";
import { GENRES, GENRE_LIST, T } from "../engine/tuning";
import type { GameState, Genre, Scene, Script } from "../engine/types";
import { IconCamera, IconFlame, IconLeft, IconPen, IconTicket } from "../icons";
import { cx } from "../lib/cx";
import { money } from "../lib/format";
import { Bars, Button, Chance, Effects, KindIcon, Row, Sheet, Title, genreColour } from "../ui/Parts";
import { PosterArt } from "../ui/PosterArt";
import "./find.css";

/** how easily it sells itself, in tickets out of four */
const hookOf = (h: number) => (h >= 68 ? 4 : h >= 50 ? 3 : h >= 34 ? 2 : 1);

export function SceneRow({ s }: { s: Scene }) {
  return (
    <li className="scene-row">
      <KindIcon kind={s.kind} size={22} />
      <span>{s.name}</span>
      <Bars crowd={s.crowd} art={s.art} />
    </li>
  );
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const top5 = (s: Script, key: "crowd" | "art") => avg(s.scenes.map((x) => x[key]).sort((a, b) => b - a).slice(0, 5));

function ScriptCard({ s, onPick }: { s: Script; onPick: () => void }) {
  return (
    <button type="button" className="script" style={genreColour(s.genre)} onClick={onPick}>
      <span className="script-art">
        <KindIcon kind={GENRES[s.genre].kinds[0]} size={120} />
        <b className="script-price">{money(s.price)}</b>
        {s.hot && <span className="script-hot" title="Another studio wants it"><IconFlame size={18} /><span className="sr">Another studio wants it</span></span>}
      </span>
      <span className="script-body">
        <span className="script-genre">{GENRES[s.genre].label}</span>
        <Title genre={s.genre}>{s.title}</Title>
        <span className="script-line">{s.logline}</span>
        <Bars crowd={top5(s, "crowd")} art={top5(s, "art")} />
        <span className="script-foot">
          <Row Icon={IconTicket} n={hookOf(s.hook)} of={4} label={`Sells itself: ${hookOf(s.hook)} out of 4`} />
          <span className="script-cost" title="Roughly what it costs to make"><IconCamera size={16} /> {money(GENRES[s.genre].cost)}</span>
        </span>
      </span>
    </button>
  );
}

export function Find({ g, act, back }: { g: GameState; act: (a: Action) => void; back: () => void }) {
  const [look, setLook] = useState<Script | null>(null);
  const [own, setOwn] = useState(false);
  const again = g.films.filter((f) => canSequel(g, f));
  const wrote = g.wroteIn === g.clock.year;
  return (
    <main className="page-in find">
      <div className="scripts">
        {g.scripts.map((s) => <ScriptCard key={s.id} s={s} onPick={() => setLook(s)} />)}
      </div>
      <section className="other-ways">
        <button type="button" className="way" disabled={wrote} onClick={() => setOwn(true)}>
          <span className="way-art"><IconPen size={26} /></span>
          <span><b>Dream one up</b><small>{wrote ? "Again next year" : money(T.own.price)}</small></span>
        </button>
        {again.map((f) => (
          <button key={f.id} type="button" className="way" onClick={() => { act({ type: "sequel", filmId: f.id }); back(); }}>
            <PosterArt film={f} className="way-art" />
            <span><b>Make another</b><Effects fx={{ crowd: 4, artists: T.sequel }} /></span>
          </button>
        ))}
      </section>
      {look && (
        <Sheet
          wide
          title={look.title}
          head={<h2 style={genreColour(look.genre)} className="look-title"><Title genre={look.genre}>{look.title}</Title></h2>}
          onClose={() => setLook(null)}
          foot={<Button tone="main" big wide disabled={!canPay(g, look.price)} onClick={() => { act({ type: "buy", scriptId: look.id }); back(); }}>Buy, {money(look.price)}</Button>}
        >
          <ul className="scene-list">{look.scenes.map((s) => <SceneRow key={s.id} s={s} />)}</ul>
        </Sheet>
      )}
      {own && <Commission g={g} onClose={() => setOwn(false)} onDone={(a) => { act(a); back(); }} />}
    </main>
  );
}

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const STEPS = ["What kind?", "Who's it about?", "What happens?", "Three scenes", "Call it"] as const;

/** dream up a film, one question at a time */
function Commission({ g, onClose, onDone }: { g: GameState; onClose: () => void; onDone: (a: Action) => void }) {
  const [step, setStep] = useState(0);
  const [genre, setGenre] = useState<Genre>("drama");
  const board = useMemo(() => ideaBoard(g.seed, g.clock.year, genre), [g.seed, g.clock.year, genre]);
  const [hero, setHero] = useState(0);
  const [problem, setProblem] = useState(0);
  const [title, setTitle] = useState(0);
  const [scenes, setScenes] = useState<string[]>([]);
  const change = (x: Genre) => { if (x !== genre) { setHero(0); setProblem(0); setTitle(0); setScenes([]); } setGenre(x); setStep(1); };
  const toggle = (id: string) => setScenes((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < T.own.scenes ? [...s, id] : s));
  const odd = (x: string) => isBorrowed(genre, x);
  const last = step === STEPS.length - 1;
  return (
    <Sheet
      title={STEPS[step]}
      onClose={onClose}
      foot={
        <div className="commission-foot">
          {step > 0 ? <Button big onClick={() => setStep(step - 1)} aria-label="Back"><IconLeft size={18} /></Button> : <span />}
          <span className="dots" aria-label={`Step ${step + 1} of ${STEPS.length}`}>{STEPS.map((x, i) => <i key={x} className={cx(i <= step && "on")} />)}</span>
          {last ? (
            <Button tone="main" big disabled={!canPay(g, T.own.price)} onClick={() => onDone({ type: "write", idea: { genre, hero: board.heroes[hero], problem: board.problems[problem], title: board.titles[title], scenes: board.scenes.filter((s) => scenes.includes(s.id)) } })}>Order it, {money(T.own.price)}</Button>
          ) : (
            <Button tone="main" big disabled={step === 3 && scenes.length !== T.own.scenes} onClick={() => setStep(step + 1)}>Next</Button>
          )}
        </div>
      }
    >
      <div className="commission" style={genreColour(genre)}>
        {step === 0 && (
          <div className="kinds">
            {GENRE_LIST.map((x) => (
              <button key={x} type="button" className={cx(x === genre && "on")} style={genreColour(x)} onClick={() => change(x)}>
                <KindIcon kind={GENRES[x].kinds[0]} size={30} /><b>{GENRES[x].label}</b>
              </button>
            ))}
          </div>
        )}
        {step === 1 && <Pick items={board.heroes} odd={odd} value={hero} onPick={(i) => { setHero(i); setStep(2); }} />}
        {step === 2 && <Pick items={board.problems} odd={odd} value={problem} onPick={(i) => { setProblem(i); setStep(3); }} />}
        {step === 3 && (
          <ul className="scene-list picks-scenes">
            {board.scenes.map((s) => (
              <li key={s.id}>
                <button type="button" aria-pressed={scenes.includes(s.id)} className={cx("scene-row", scenes.includes(s.id) && "on")} onClick={() => toggle(s.id)}>
                  <KindIcon kind={s.kind} size={22} /><span>{s.name}</span><Bars crowd={s.crowd} art={s.art} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {last && (
          <>
            <Pick items={board.titles} value={title} onPick={setTitle} big={genre} />
            <p className="pitch-line">{upper(board.heroes[hero])} {board.problems[problem]}.</p>
          </>
        )}
      </div>
    </Sheet>
  );
}

function Pick({ items, value, onPick, odd, big }: { items: string[]; value: number; onPick: (i: number) => void; odd?: (x: string) => boolean; big?: Genre }) {
  return (
    <div className="picks" role="radiogroup">
      {items.map((x, i) => (
        <button key={x + i} type="button" role="radio" aria-checked={i === value} className={cx(i === value && "on")} onClick={() => onPick(i)}>
          {big ? <Title genre={big}>{x}</Title> : <span>{upper(x)}</span>}
          {odd?.(x) && <span className="fact bet" title="Strange. Might really catch on"><span className="sr">Strange. Might catch on</span><Chance p={0.3} /></span>}
        </button>
      ))}
    </div>
  );
}
