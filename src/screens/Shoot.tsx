import { useEffect, useRef, useState } from "react";
import { carriedBy, choices, kept, performer, retakeTension, scenesOwed, takeOdds, takePower, tensionMax } from "../engine/film";
import { canPay, overtimeCost, type Action } from "../engine/game";
import { QUALITY_LABELS, T } from "../engine/tuning";
import { DAY_TEXT, KIND_LABELS } from "../data/scenes";
import type { Film, GameState, Scene } from "../engine/types";
import { IconBank, IconCamera, IconClap, IconFlame, IconHeart, IconRefresh, IconSun } from "../icons";
import { cx } from "../lib/cx";
import { money, surname } from "../lib/format";
import { Bars, Button, KindIcon, Row, genreColour } from "../ui/Parts";
import { Portrait, type Mood } from "../ui/Face";
import { Decide } from "./Decide";
import "./shoot.css";

export function Odds({ odds, words }: { odds: readonly number[]; words?: boolean }) {
  return (
    <span className="odds" role="img" aria-label={odds.map((o, i) => `${QUALITY_LABELS[i]} ${Math.round(o * 100)}%`).join(", ")}>
      {odds.map((o, i) => o > 0.004 && <i key={i} className={`q${i}`} style={{ flexGrow: o }}>{words && o > 0.2 && QUALITY_LABELS[i]}</i>)}
    </span>
  );
}

/** the five days, coloured by how each one went */
export function Reel({ f }: { f: Film }) {
  return (
    <div className="reel" role="img" aria-label={`${f.shots.length} of ${T.days} scenes shot`}>
      {Array.from({ length: T.days }, (_, i) => {
        const s = f.shots[i];
        return <span key={i} className={cx(s && `q${s.quality}`, i === f.shots.length && "now")}>{s ? <KindIcon kind={s.scene.kind} size={24} /> : i === f.shots.length && <IconCamera size={22} />}</span>;
      })}
    </div>
  );
}

export function Shoot({ g, f, act }: { g: GameState; f: Film; act: (a: Action) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const max = tensionMax(f);
  const names = { director: f.director?.name, lead: f.lead?.name, costar: f.costar?.name };
  const pick = picked && f.table.includes(picked) ? f.script.scenes.find((s) => s.id === picked)! : null;
  const noteDone = f.note ? f.shots.filter((s) => s.scene.kind === f.note!.kind).length : 0;
  const owes = f.deals.filter((d) => d.ask.id === "scenes" && d.answer > 0);
  const daysLeft = T.days - f.shots.length;
  const spare = f.takesLeft - daysLeft;
  const overtime = () => act({ type: "overtime", filmId: f.id });
  const canOver = canPay(g, overtimeCost(f)) && f.overtime < T.maxOvertime;
  /** everyone on set gets crosser as it gets tense */
  const mood: Mood = f.tension === 0 ? 1 : f.tension < max / 2 ? 0 : f.tension < max - 1 ? -1 : -2;
  const idle = !f.moment && !f.rolling;
  // on a phone the buttons come up over the cards, so bring the one you picked back into view
  const hand = useRef<HTMLUListElement>(null);
  useEffect(() => hand.current?.querySelector(".scene.on")?.scrollIntoView({ block: "nearest" }), [picked]);

  return (
    <main className="page-in shoot desk" style={genreColour(f.genre)}>
      <div className="desk-main">
        <Reel f={f} />
        {f.moment ? (
          <Decide g={g} m={f.moment} names={names} compromises={f.compromises} label="On set" onPick={(option) => act({ type: "choose", filmId: f.id, option })} />
        ) : f.rolling ? (
          <Take g={g} f={f} act={act} />
        ) : (
          <>
            <div className="today">
              <span className="today-now" title={DAY_TEXT[f.today]}><IconSun size={24} /><KindIcon kind={f.today} size={28} /><b>{KIND_LABELS[f.today]}</b></span>
              <span className="tomorrow" title={`Tomorrow suits ${KIND_LABELS[f.tomorrow].toLowerCase()}`}><span>Tomorrow</span><KindIcon kind={f.tomorrow} size={20} /></span>
            </div>
            {f.takesLeft < 1 ? (
              <div className="no-takes">
                <h2>Out of takes</h2>
                <p>You have {kept(f).length} of the 3 scenes you need.</p>
                <Button tone="main" big disabled={!canOver} onClick={overtime}><IconClap size={20} /> +{T.overtime.takes} for {money(overtimeCost(f))}</Button>
              </div>
            ) : (
              <ul className="hand" ref={hand}>
                {f.table.map((id) => {
                  const s = f.script.scenes.find((x) => x.id === id)!;
                  return <SceneCard key={id} g={g} f={f} s={s} on={pick?.id === id} onPick={() => setPicked(pick?.id === id ? null : id)} />;
                })}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="desk-side">
        <div className="side-rest">
        <div className="set-faces">
          {[f.director, f.lead, f.costar].map((p) => p && <Portrait key={p.id} name={p.name} mood={mood} />)}
        </div>
        <div className="setbar-row">
          <span className={cx("takes", spare <= 0 && "low")} role="img" aria-label={`${f.takesLeft} takes left`} title={`${f.takesLeft} takes left`}>
            <IconClap size={20} />
            {Array.from({ length: f.takesLeft }, (_, i) => <i key={i} className={cx(i >= daysLeft && "spare")} />)}
          </span>
          <Row className={cx("tension", f.tension >= max - 1 && "hot")} Icon={IconFlame} n={f.tension} of={max} size={19} label={`Tension ${f.tension} of ${max}`} />
        </div>
        {idle && (f.note || owes.length > 0) && (
          <div className="asked">
            {f.note && (
              <span className="money" title="The bank wants these">
                <IconBank size={24} />
                {Array.from({ length: f.note.count }, (_, i) => <i key={i} className={cx(i < noteDone && "done")}><KindIcon kind={f.note!.kind} size={18} /></i>)}
              </span>
            )}
            {owes.map((d) => {
              const have = carriedBy(f, d.role === "lead" ? f.lead! : f.costar!);
              return (
                <span key={d.personId} className="art" title={`${d.name} is owed scenes`}>
                  <Portrait name={d.name} size={34} />
                  {Array.from({ length: d.answer === 1 ? 1 : 2 }, (_, i) => <i key={i} className={cx(i < have && "done")}><IconCamera size={18} /></i>)}
                </span>
              );
            })}
          </div>
        )}
        {idle && f.takesLeft > 0 && spare <= 0 && f.overtime < T.maxOvertime && (
          <button type="button" className="overtime" disabled={!canOver} onClick={overtime}>
            <b>Overtime</b> <span className="facts"><span className="fact good"><IconClap size={16} /><b>+{T.overtime.takes}</b></span><span className="fact bad"><b>−{money(overtimeCost(f))}</b></span><span className="fact bad"><IconFlame size={16} /><b>+1</b></span></span>
          </button>
        )}
        </div>
        {idle && f.takesLeft > 0 && (pick ? (
          <div className="dock dock-shoot">
            <div className="dock-in">
              {choices(f).map((a) => (
                <button key={a.id} type="button" className="shoot-with" onClick={() => { setPicked(null); act({ type: "roll", filmId: f.id, sceneId: pick.id, actorId: a.id }); }}>
                  <Portrait name={a.name} mood={a.best.includes(pick.kind) ? 2 : 0} />
                  <span><b>Shoot with {surname(a.name)}</b><Odds odds={takeOdds(takePower(g, f, pick, false, a))} words /></span>
                </button>
              ))}
              {scenesOwed(f).length > 0 && choices(f).length === 1 && f.costar && <span className="fact art">In the contract</span>}
            </div>
          </div>
        ) : <p className="pick-one">Pick a scene</p>)}
      </div>
    </main>
  );
}

function SceneCard({ g, f, s, on, onPick }: { g: GameState; f: Film; s: Scene; on: boolean; onPick: () => void }) {
  const suits = f.today === s.kind;
  return (
    <li>
      <button type="button" className={cx("scene", on && "on", suits && "suits")} aria-pressed={on} onClick={onPick}>
        <span className="scene-top">
          <KindIcon kind={s.kind} size={36} />
          {suits && <IconSun size={20} />}
          {s.id === f.wish && <span className="wish" title={`${f.director!.name}'s favourite`}><Portrait name={f.director!.name} mood={2} size={32} /><IconHeart size={16} /></span>}
        </span>
        <b className="scene-title">{s.name}</b>
        <Bars crowd={s.crowd} art={s.art} />
        <Odds odds={takeOdds(takePower(g, f, s, false, performer(f, s)))} />
      </button>
    </li>
  );
}

const SAID = [
  ["It just lies there.", "Someone coughed, and it was the best bit.", "Everyone agrees not to talk about it."],
  ["That works.", "Good. Nobody's crying, but good.", "It does what it says on the page."],
  ["The crew went quiet.", "That's the one for the trailer.", "Even the sound team looked up."],
  ["Nobody breathed.", "You'll be telling people about this one.", "The director is crying. In a good way."],
] as const;

function Take({ g, f, act }: { g: GameState; f: Film; act: (a: Action) => void }) {
  const r = f.rolling!;
  const actor = f.lead!.id === r.actorId ? f.lead! : f.costar!;
  const tension = retakeTension(actor, r.takes);
  const boils = f.tension + tension >= tensionMax(f);
  const q = T.quality[r.quality];
  return (
    <section className={cx("take", `q${r.quality}`)} key={`${r.scene.id}-${r.takes}`}>
      <div className="take-what">
      <div className="take-top">
        <Portrait name={actor.name} mood={([-1, 0, 1, 2] as Mood[])[r.quality]} />
        <span className="take-n"><b>{r.scene.name}</b>Take {r.takes}</span>
      </div>
      <h2>{QUALITY_LABELS[r.quality]}</h2>
      <p>{SAID[r.quality][(r.scene.name.length + r.takes) % 3]}</p>
      </div>
      <div className="take-do">
      <Bars crowd={(r.scene.crowd * q) / 1.75} art={(r.scene.art * q) / 1.75} />
      <div className="take-buttons">
        <Button tone="cream" big onClick={() => act({ type: "keep", filmId: f.id })}>Keep it</Button>
        {r.quality < 3 && <Button big disabled={f.takesLeft < 1} onClick={() => act({ type: "retake", filmId: f.id })}><IconRefresh size={18} /> Go again</Button>}
      </div>
      {r.quality < 3 && f.takesLeft > 0 && (
        <div className="take-again">
          <Odds odds={takeOdds(takePower(g, f, r.scene, true, actor))} words />
          <span className="facts">
            <span className="fact bad"><IconClap size={16} /><b>−1</b></span>
            {tension > 0 && <span className="fact bad"><IconFlame size={16} /><b>+{tension}</b></span>}
            {boils && <span className="fact bad">Someone will snap</span>}
          </span>
        </div>
      )}
      </div>
    </section>
  );
}
