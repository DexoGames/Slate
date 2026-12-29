import { useState } from "react";
import { AccountButton } from "../account/AccountButton";
import type { GameState, Mode } from "../engine/types";
import { when } from "../lib/format";
import { loadBest, type Other } from "../state/persistence";
import { Button, Choice, Sheet } from "../ui/Parts";
import { PosterArt } from "../ui/PosterArt";
import { cx } from "../lib/cx";
import { HowTo } from "./HowTo";
import "./title.css";

const NAMES = ["Kestrel Pictures", "Big Lamp", "Sunday Films", "Second Take", "Paper Moon Films", "Tall Order", "Northlight", "Odd Socks Pictures"];

/** posters it takes to fill the graphic: two rows of three, then four across once there are twelve */
const WALL = { least: 6, four: 12, most: 16 };

export function TitleScreen({ game, others, onContinue, onOpen, onBegin }: {
  game: GameState | null; others: Other[]; onContinue: () => void; onOpen: (seed: number) => void; onBegin: (name: string, mode: Mode) => void;
}) {
  const [fresh, setFresh] = useState(false);
  const [help, setHelp] = useState(false);
  const [name, setName] = useState(() => NAMES[Math.floor(Math.random() * NAMES.length)]);
  const [length, setLength] = useState(5);
  const best = loadBest();
  const going = !!game && !game.over;
  const posters = going ? game.films.filter((f) => f.result).reverse().slice(0, WALL.most) : [];
  const wall = posters.length >= WALL.least;
  return (
    <main className={cx("front", wall && "walled")}>
      <AccountButton />
      {wall && (
        <div className="wall" aria-hidden>
          <div className={cx("wall-in", posters.length >= WALL.four && "wall-many")}>
            {posters.map((f) => <PosterArt key={f.id} film={f} />)}
          </div>
        </div>
      )}
      <section className="front-top">
        <div className="front-in">
          <span className="clap" aria-hidden><i /><i /><i /><i /><i /></span>
          <h1>Slate</h1>
          <p>Run a film studio</p>
        </div>
      </section>
      <section className="front-low">
        <div className="front-in">
          <div className="front-buttons">
            {game && (
              <button type="button" className="front-go" onClick={onContinue}>
                <b>{going ? "Continue" : "Last studio"}</b>
                <span>{game.studioName}<i>{going ? when(game.clock) : "Finished"}</i></span>
              </button>
            )}
            {others.map((o) => (
              <button key={o.seed} type="button" className="front-go front-other" onClick={() => onOpen(o.seed)}>
                <span>{o.name}<i>{when(o.clock)}</i></span>
              </button>
            ))}
            <Button tone={going ? "plain" : "main"} big wide onClick={() => setFresh(true)}>New studio</Button>
            <Button tone="quiet" onClick={() => setHelp(true)}>How to play</Button>
          </div>
          {best.length > 0 && (
            <div className="front-best">
              <h2>Best studios</h2>
              <ol>
                {best.slice(0, 3).map((b, i) => (
                  <li key={i}><span className="best-name">{b.studio}</span><span>{b.years} years</span><b>{b.total}</b></li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </section>
      {help && <HowTo onClose={() => setHelp(false)} />}
      {fresh && (
        <Sheet
          title="New studio"
          onClose={() => setFresh(false)}
          foot={
            <Button tone="main" big wide disabled={!name.trim()} onClick={() => onBegin(name.trim(), length ? { kind: "campaign", years: length } : { kind: "endless" })}>
              Open the studio
            </Button>
          }
        >
          <label className="field">
            <span>Name</span>
            <input value={name} maxLength={26} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          </label>
          <div className="field">
            <span>How long?</span>
            <Choice label="Length" value={length} onPick={setLength} options={[{ value: 5, label: "5 years" }, { value: 10, label: "10 years" }, { value: 0, label: "Endless" }]} />
          </div>
          {going && <p className="note">This replaces {game.studioName}.</p>}
        </Sheet>
      )}
    </main>
  );
}
