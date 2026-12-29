import { useState } from "react";
import { ENDING_LABELS, forecast, kept, posterPitches, releaseCost, rivalsIn, scores, shotArt, shotCrowd, stampAt, stampIndex, trendOf } from "../engine/film";
import {
  breakEffect, canPay, cantKeep, promiseAgainst, promiseText, reshootCost, testCost, type Action,
} from "../engine/game";
import { GENRES, QUALITY_LABELS, T } from "../engine/tuning";
import { KIND_LABELS } from "../data/scenes";
import type { Agreed, Campaign, Ending, Film, GameState, PosterId, Route, Stamp } from "../engine/types";
import {
  IconArtists, IconCalendar, IconCritics, IconCrowd, IconHeart, IconLock, IconPen, IconPoster, IconRefresh, IconScissors, IconScreen, IconTicket, IconTrophy, IconWord,
} from "../icons";
import { cx } from "../lib/cx";
import { SEASONS, money, moneySigned, signed } from "../lib/format";
import { Portrait } from "../ui/Face";
import { Arrows, Bars, Button, Chance, Choice, Duo, Effects, Halves, KindIcon, Lines, Range, Sheet, Title, genreColour } from "../ui/Parts";
import { PosterArt } from "../ui/PosterArt";
import "./edit.css";

const ROUTES: Record<Route, { label: string; Icon: typeof IconPen; for: typeof IconPen | null }> = {
  wide: { label: "Cinemas", Icon: IconTicket, for: IconCrowd },
  festival: { label: "Festivals", Icon: IconTrophy, for: IconCritics },
  streaming: { label: "Streaming", Icon: IconScreen, for: null },
};
const LOUD: Campaign[] = ["quiet", "normal", "loud"];
const ENDS: Record<Ending, typeof IconPen> = { happy: IconHeart, writer: IconPen, open: IconWord };
const ALL_ENDS: Ending[] = ["happy", "writer", "open"];

/** why something is off the table, and what it would cost to do it anyway */
function Held({ g, f, d, act }: { g: GameState; f: Film; d: Agreed; act: (a: Action) => void }) {
  const [sure, setSure] = useState(false);
  const contract = d.answer !== 2;
  const stuck = cantKeep(g, f) === d;
  const e = breakEffect(g, d.personId);
  return (
    <div className={cx("held", contract && "held-contract")}>
      <Portrait name={d.name} mood={sure ? -2 : 1} />
      <span className="held-text">
        <b>{contract ? <IconLock size={15} /> : <IconWord size={15} />} {contract ? "Contract" : "Your word"}</b>
        {promiseText(d.ask.id, d.answer)}
      </span>
      {(!contract || stuck) && !sure && <Button onClick={() => setSure(true)}>Break it</Button>}
      {sure && (
        <div className="held-sure">
          {stuck ? <Effects fx={{ bank: T.breach.bank, artists: T.breach.artists, person: -2 }} names={{ person: d.name }} /> : (
            <Effects fx={{ artists: e.artists, person: -2 }} names={{ person: d.name }}>
              <span className="fact bet" title={`${Math.round(e.leak * 100)}% chance it gets out`}><Chance p={e.leak} /> Gets out <IconArtists size={16} /><Arrows v={e.leakArtists} /></span>
            </Effects>
          )}
          <span className="held-buttons">
            <Button onClick={() => setSure(false)}>Keep it</Button>
            <Button tone="main" onClick={() => act({ type: "break", filmId: f.id, personId: d.personId, askId: d.ask.id })}>Break it</Button>
          </span>
        </div>
      )}
    </div>
  );
}

const STEPS = [
  { name: "Cut", Icon: IconScissors }, { name: "Ending", Icon: IconPen }, { name: "Poster", Icon: IconPoster }, { name: "Where", Icon: IconTicket }, { name: "When", Icon: IconCalendar },
] as const;

export function Edit({ g, f, act, back }: { g: GameState; f: Film; act: (a: Action) => void; back: () => void }) {
  const [step, setStep] = useState(0);
  const [why, setWhy] = useState(false);
  const [route, setRoute] = useState<Route>(() => (promiseAgainst(f, { route: "wide" }) ? "festival" : "wide"));
  const [campaign, setCampaign] = useState<Campaign>("normal");
  const dates = [1, 2, 3, 4].map((k) => stampAt(stampIndex(g.clock) + k));
  const dateOk = (d: Stamp, r: Route) => (r !== "festival" || T.festival.seasons.includes(d.season)) && !promiseAgainst(f, { season: d.season });
  const [when, setWhen] = useState(() => dates.findIndex((d) => dateOk(d, route)));
  const date = dates[Math.max(0, when)];
  const plan = { route, campaign, date };
  const s = scores(f, f.tested);
  const spend = releaseCost(f, plan);
  const endHeld = promiseAgainst(f, { ending: f.ending });
  const posterHeld = f.poster ? promiseAgainst(f, { poster: f.poster }) : null;
  const pickRoute = (r: Route) => {
    setRoute(r);
    if (!dateOk(date, r)) setWhen(dates.findIndex((d) => dateOk(d, r)));
  };
  const go = (n: number) => { setStep(n); window.scrollTo(0, 0); };
  const block: Record<number, string | null> = {
    0: null, 1: endHeld ? "Break it or keep it" : null, 2: !f.poster ? "Pick one" : posterHeld ? "Break it or keep it" : null, 3: null,
    4: endHeld ? "Check the ending" : !f.poster || posterHeld ? "Pick a poster" : !dateOk(date, route) ? "Pick a season" : !canPay(g, spend) ? "Too expensive" : null,
  };
  const stop = block[step];
  const look = step >= 2 ? forecast(g, f, plan) : null;
  return (
    <main className="page-in edit desk" style={genreColour(f.genre)}>
      <div className="desk-main">
      <nav className="steps" aria-label="Finishing the film">
        {STEPS.map(({ name, Icon }, i) => (
          <button key={name} type="button" className={cx(i === step && "on", i < step && "past")} aria-current={i === step ? "step" : undefined} onClick={() => go(i)}><Icon size={22} /><span>{name}</span></button>
        ))}
      </nav>
      {step === 0 && <Cut g={g} f={f} act={act} />}
      {step === 1 && <EndingStep g={g} f={f} act={act} />}
      {step === 2 && <PosterStep g={g} f={f} act={act} />}
      {step === 3 && <WhereStep g={g} f={f} act={act} route={route} setRoute={pickRoute} campaign={campaign} setCampaign={setCampaign} risky={forecast(g, f, plan).crowd < T.loudBar} />}
      {step === 4 && <WhenStep g={g} f={f} act={act} route={route} dates={dates} when={when} setWhen={setWhen} ok={dateOk} />}

      </div>

      <div className="desk-side">
      <div className="side-rest">
      <div className="side-poster"><PosterArt film={f} /></div>
      <button type="button" className="preview" onClick={() => setWhy(true)} aria-label="See what makes these scores">
        <Duo crowd={s.crowd} critics={s.critics} blur={f.tested ? undefined : 8} />
      </button>
      </div>
      <div className="dock">
        <div className="dock-in">
          {look ? (
            <div className="dock-look"><b className={cx(look.mid < 0 && "minus")}>{moneySigned(look.mid)}</b><Range low={look.low} mid={look.mid} high={look.high} /></div>
          ) : <Halves n={f.compromises} />}
          <Button tone="main" big disabled={!!stop} onClick={() => { if (step < 4) return go(step + 1); act({ type: "release", filmId: f.id, ...plan }); back(); }}>{stop ?? (step < 4 ? "Next" : "Release it")}</Button>
        </div>
      </div>

      </div>

      {why && (
        <Sheet title="Why?" onClose={() => setWhy(false)}>
          <Duo crowd={s.crowd} critics={s.critics} blur={f.tested ? undefined : 8} />
          <div className="why"><Lines lines={s.why.crowd} side="money" first /><Lines lines={s.why.critics} side="art" first /></div>
        </Sheet>
      )}
    </main>
  );
}

type StepProps = { g: GameState; f: Film; act: (a: Action) => void };

function Cut({ g, f, act }: StepProps) {
  const noTest = promiseAgainst(f, { test: true });
  const noReshoot = promiseAgainst(f, { reshoot: true });
  const noCut = f.shots.filter((s) => !s.cut).map((s) => ({ id: s.scene.id, d: promiseAgainst(f, { cut: s.scene.id }) }));
  const held = [...new Set([...noCut.map((x) => x.d), noTest, noReshoot].filter((d): d is Agreed => !!d))];
  const few = kept(f).length <= T.minScenes;
  const rc = reshootCost(g, f);
  const canReshoot = !noReshoot && f.reshoots < T.maxReshoots && canPay(g, rc);
  return (
    <>
      <ul className="strip">
        {f.shots.map((s) => {
          const locked = !s.cut && (few || !!noCut.find((x) => x.id === s.scene.id)?.d);
          return (
            <li key={s.scene.id} className={cx(s.cut && "gone")}>
              <span className={cx("strip-q", `q${s.quality}`)} title={QUALITY_LABELS[s.quality]}><KindIcon kind={s.scene.kind} size={28} /></span>
              <span className="strip-main">
                <b>{s.scene.name}</b>
                <Bars crowd={shotCrowd(s, f.tested) / 1.9} art={shotArt(s) / 1.9} />
              </span>
              <span className="strip-marks">
                {s.scene.id === f.wish && <Portrait name={f.director!.name} mood={s.cut ? -2 : 2} size={32} label={`${f.director!.name}'s favourite`} />}
                {f.tested && s.reaction !== 0 && <span className={cx("fact", s.reaction > 0 ? "good" : "bad")} title={s.reaction > 0 ? "Crowds love it" : "Crowds are bored"}><span className="sr">{s.reaction > 0 ? "Crowds love it" : "Crowds are bored"}</span><IconCrowd size={16} /><Arrows v={s.reaction} /></span>}
              </span>
              <span className="strip-do">
                <button type="button" disabled={locked} onClick={() => act({ type: "cut", filmId: f.id, shotId: s.scene.id })}><IconScissors size={17} /> {s.cut ? "Put back" : "Cut"}</button>
                {!s.cut && s.quality < 3 && f.reshoots < T.maxReshoots && <button type="button" disabled={!canReshoot} onClick={() => act({ type: "reshoot", filmId: f.id, shotId: s.scene.id })}><IconRefresh size={17} /> {rc > 0 ? money(rc) : "Free"}</button>}
              </span>
            </li>
          );
        })}
        {!f.tested && !noTest && (
          <li className="strip-test">
            <button type="button" className="test" disabled={!canPay(g, testCost(f))} onClick={() => act({ type: "test", filmId: f.id })}>
              <IconCrowd size={34} /><span><b>Test it on people</b>See which scenes they like</span><strong>{money(testCost(f))}</strong>
            </button>
          </li>
        )}
      </ul>
      {held.map((d) => <Held key={d.personId + d.ask.id} g={g} f={f} d={d} act={act} />)}
    </>
  );
}

function EndingStep({ g, f, act }: StepProps) {
  const held = [...new Set(ALL_ENDS.map((e) => promiseAgainst(f, { ending: e })).filter((d): d is Agreed => !!d))];
  return (
    <>
      <div className="endings">
        {ALL_ENDS.map((e) => {
          const [c, a] = T.ending[e];
          const Icon = ENDS[e];
          return (
            <button key={e} type="button" disabled={!!promiseAgainst(f, { ending: e })} aria-pressed={f.ending === e} className={cx(f.ending === e && "on")} onClick={() => act({ type: "ending", filmId: f.id, ending: e })}>
              <span className="ending-art"><Icon size={46} /></span>
              <span className="ending-info">
                <b>{ENDING_LABELS[e]}</b>
                {e === "open" ? (
                  <span className="facts"><span className="fact bet" title={`Both scores ${signed(T.openSwing)} or ${signed(-T.openSwing)}`}><Chance p={0.5} /><IconCrowd size={16} /><IconCritics size={16} /><Arrows v={T.openSwing} /><i className="or" /><Arrows v={-T.openSwing} /></span></span>
                ) : <Effects fx={{ crowd: c, art: a }} />}
              </span>
            </button>
          );
        })}
      </div>
      {held.map((d) => <Held key={d.personId} g={g} f={f} d={d} act={act} />)}
    </>
  );
}

function PosterStep({ g, f, act }: StepProps) {
  const pitches = posterPitches(g, f);
  const names = { director: f.director?.name, lead: f.lead?.name, costar: f.costar?.name };
  const held = [...new Set(pitches.map((p) => promiseAgainst(f, { poster: p.id })).filter((d): d is Agreed => !!d))];
  const sell = (id: PosterId) => (id === "marketing" ? g.hot : undefined);
  const on = pitches.find((p) => p.id === f.poster);
  const reach = on ? Math.round((on.reach - 1) * 100) : 0;
  return (
    <>
      <ul className="pitches">
        {pitches.map((p) => (
          <li key={p.id}>
            <button type="button" disabled={!!promiseAgainst(f, { poster: p.id })} aria-pressed={f.poster === p.id} aria-label={p.title} className={cx(f.poster === p.id && "on")} onClick={() => act({ type: "poster", filmId: f.id, poster: p.id })}>
              <PosterArt film={f} as={p.id} sell={sell(p.id)} />
            </button>
          </li>
        ))}
      </ul>
      {on ? (
        <div className="pitch" key={on.id}>
          <h2>{on.title}</h2>
          <p>{on.text}</p>
          <Effects fx={{ ...on.fx, art: on.critics || undefined }} names={names} compromises={f.compromises}>
            {Math.abs(reach) >= 2 && <span className={cx("fact", reach > 0 ? "good" : "bad")} title={`Opening ${signed(reach)}%`}><IconTicket size={16} /><b>{signed(reach)}%</b></span>}
            {on.catches && <span className="fact bet" title={`${Math.round(on.catches.chance * 100)}% chance it catches on`}><Chance p={on.catches.chance} /><IconTicket size={16} /><b>{signed(Math.round((on.catches.reach - 1) * 100))}%</b></span>}
            {on.legs < 1 && <span className="fact bad">People will feel lied to</span>}
          </Effects>
        </div>
      ) : <h2 className="pitch-ask">Whose poster?</h2>}
      {held.map((d) => <Held key={d.personId} g={g} f={f} d={d} act={act} />)}
    </>
  );
}

function WhereStep({ g, f, act, route, setRoute, campaign, setCampaign, risky }: StepProps & { route: Route; setRoute: (r: Route) => void; campaign: Campaign; setCampaign: (c: Campaign) => void; risky: boolean }) {
  const held = promiseAgainst(f, { route: "wide" });
  const trend = trendOf(g, f);
  return (
    <>
      <div className="routes">
        {(["wide", "festival", "streaming"] as Route[]).map((r) => {
          const { label, Icon, for: For } = ROUTES[r];
          return (
            <button key={r} type="button" aria-pressed={route === r} disabled={!!promiseAgainst(f, { route: r })} className={cx(route === r && "on")} onClick={() => setRoute(r)}>
              <Icon size={38} /><b>{label}</b>
              {For ? <span className={cx("fact", r === "wide" ? "money" : "art")} title={r === "wide" ? "Crowds decide" : "Critics decide"}><For size={18} /></span> : <span className="fact bad" title="Safe money, but artists hate it"><IconArtists size={16} /><Arrows v={T.streamingSale} /></span>}
            </button>
          );
        })}
      </div>
      {held && <Held g={g} f={f} d={held} act={act} />}
      {route === "wide" && (
        <section>
          <h2>How loudly?</h2>
          <Choice<Campaign> label="How loudly" value={campaign} onPick={setCampaign} options={LOUD.map((c, i) => ({
            value: c, label: money(releaseCost(f, { route, campaign: c })), art: <span className="volume" role="img" aria-label={c}>{[0, 1, 2].map((n) => <i key={n} className={cx(n <= i && "on")} />)}</span>,
          }))} />
          {campaign === "loud" && risky && <p className="fact bad risky"><IconCrowd size={16} /> They don't like it enough to shout</p>}
        </section>
      )}
      {trend && (
        <section className="facts">
          <span className={cx("fact", trend === "hot" ? "good" : "bad")}><KindIcon kind={trend === "hot" ? g.hot : g.cold} size={16} /> {trend === "hot" ? "Everyone wants" : "Everyone's sick of"} {KIND_LABELS[trend === "hot" ? g.hot : g.cold].toLowerCase()} <Arrows v={trend === "hot" ? 5 : -5} /></span>
        </section>
      )}
    </>
  );
}

function WhenStep({ g, f, act, route, dates, when, setWhen, ok }: StepProps & { route: Route; dates: Stamp[]; when: number; setWhen: (i: number) => void; ok: (d: Stamp, r: Route) => boolean }) {
  const held = promiseAgainst(f, { season: 0 });
  return (
    <>
      <ul className="dates">
        {dates.map((d, i) => (
          <li key={i}>
            <button type="button" disabled={!ok(d, route)} aria-pressed={i === when} className={cx(i === when && ok(d, route) && "on")} onClick={() => setWhen(i)}>
              <span className="date-head"><b>{SEASONS[d.season]}</b>{d.season === 2 && route === "wide" && <span className="fact money" title="Biggest crowds"><IconCrowd size={16} /><Arrows v={5} /></span>}</span>
              <span className="date-rivals">
                {rivalsIn(g, d).map((r) => (
                  <span key={r.title} style={genreColour(r.genre)} className={cx(`rival-${r.size}`, r.genre === f.genre && "same")} title={`${r.title}, ${r.studio}`}>
                    <i><KindIcon kind={GENRES[r.genre].kinds[0]} size={20} /></i><Title genre={r.genre}>{r.title}</Title>
                  </span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {held && <Held g={g} f={f} d={held} act={act} />}
    </>
  );
}
