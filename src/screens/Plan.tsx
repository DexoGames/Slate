import { useState, type ReactNode } from "react";
import { budgetFor } from "../engine/film";
import {
  answerWorth, asksOf, bankWantsNote, canPay, cantSign, directorCost, isBusy, owedNow, pointsNeeded, shootBlock, shootCost, shortfall, wordWorth,
  type Action,
} from "../engine/game";
import { bondWith, chemistry, dealFee, feeFor, pairId, talkChance, willWork } from "../engine/people";
import { ACTOR_MANNERS, ASKS, DIRECTOR_MANNERS, SETTLED, SIZE_LABELS, STYLE_LABELS, T } from "../engine/tuning";
import { KIND_LABELS } from "../data/scenes";
import type { Actor, Answer, Ask, AskId, Deal, Director, Film, GameState, Role, Size } from "../engine/types";
import {
  IconArtists, IconBank, IconBolt, IconCamera, IconClap, IconClose, IconCoin, IconCritics, IconCrowd, IconHalf, IconHeart, IconLeft, IconLock, IconPen, IconPoster,
  IconScissors, IconTrophy, IconWord,
} from "../icons";
import { cx } from "../lib/cx";
import { money, surname } from "../lib/format";
import { Button, Chance, Choice, Halves, KindIcon, Row, Sheet, genreColour } from "../ui/Parts";
import { Portrait, moodOf } from "../ui/Face";
import { PosterArt } from "../ui/PosterArt";
import { SceneRow } from "./Find";
import "./plan.css";

const isDirector = (p: Director | Actor): p is Director => "style" in p;
const share = (deal: Deal, a: Actor) => (deal === "share" ? Math.round(a.draw * T.share * 100) : 0);

export const ASK_ICONS: Record<AskId, typeof IconPen> = {
  "final-cut": IconScissors, "no-test": IconCrowd, "true-ending": IconPen, festival: IconTrophy, "big-budget": IconCoin, "my-star": IconArtists,
  "no-notes": IconBank, poster: IconPoster, next: IconClap, scenes: IconCamera, survive: IconHeart,
};
const ANSWER_ICONS = [IconClose, IconHalf, IconWord, IconLock] as const;

/** what you agreed: what it's about, and how binding it is */
export function DealMark({ ask, answer }: { ask: Ask; answer: Answer }) {
  const A = ASK_ICONS[ask.id];
  const B = answer === 2 ? IconWord : IconLock;
  const say = answer === 1 ? ASKS[ask.id].half : ASKS[ask.id].yes;
  return <span className={cx("deal", answer === 2 && "word")} title={say}><span className="sr">{say}</span><A size={17} /><B size={12} /></span>;
}

export function Plan({ g, f, act, back }: { g: GameState; f: Film; act: (a: Action) => void; back: () => void }) {
  const [open, setOpen] = useState<Role | "script" | null>(null);
  const block = shootBlock(g, f);
  const cost = shootCost(g, f);
  const promised = owedNow(g, f).find((o) => !o.contract);
  const note = f.lead && f.director && bankWantsNote(g, f);
  const slot = (role: Role) => <Slot g={g} f={f} role={role} onOpen={() => setOpen(role)} />;
  return (
    <main className="page-in plan desk" style={genreColour(f.genre)}>
      <div className="desk-main">
      <div className="crew">
        {slot("director")}
        {slot("lead")}
        {f.lead && f.costar && <Chem g={g} a={f.lead} b={f.costar} />}
        {slot("costar")}
      </div>

      <button type="button" className="script-slot" onClick={() => setOpen("script")}>
        <b>Script</b>
        <span>{f.script.scenes.map((s) => <KindIcon key={s.id} kind={s.kind} size={24} />)}</span>
        {f.script.rewrites < 2 && <IconPen size={18} />}
      </button>
      <ul className="scene-list script-full">{f.script.scenes.map((s) => <SceneRow key={s.id} s={s} />)}</ul>

      </div>
      <div className="desk-side">
      <div className="side-rest">
      <div className="side-poster"><PosterArt film={f} /></div>
      <section>
        <h2>Budget {note && <span className="fact money" title="The bank will want a say"><span className="sr">The bank will want a say</span><IconBank size={16} /><IconWord size={14} /></span>}</h2>
        <Choice<Size>
          label="Budget"
          value={f.size}
          onPick={(size) => act({ type: "size", filmId: f.id, size })}
          options={(["small", "medium", "big"] as Size[]).map((size, i) => ({
            value: size, label: money(budgetFor({ ...f, size })), note: <><IconClap size={13} /> {T.takes[size]}</>,
            art: <Row Icon={IconCoin} n={i + 1} of={i + 1} label={SIZE_LABELS[size]} size={20} />,
            off: size === "small" && f.deals.some((d) => d.ask.id === "big-budget" && d.answer === 3),
          }))}
        />
      </section>

      <button type="button" className="drop" onClick={() => { act({ type: "drop", filmId: f.id }); back(); }}>Give up on this film</button>
      </div>

      <div className="dock">
        <div className="dock-in">
          <div className="dock-sum"><b>−{money(cost)}</b>{block && <span className="warn">{block}</span>}</div>
          {promised && block?.startsWith("You promised") && f.director && f.lead ? (
            <Button big onClick={() => act({ type: "breakNext", personId: promised.personId })}>Break it</Button>
          ) : (
            <Button tone="main" big disabled={!!block} onClick={() => act({ type: "shoot", filmId: f.id })}><IconCamera size={20} /> Shoot</Button>
          )}
        </div>
      </div>

      </div>

      {open === "script" && <ScriptSheet g={g} f={f} act={act} onClose={() => setOpen(null)} />}
      {open && open !== "script" && <Hire key={open} g={g} f={f} role={open} act={act} onClose={() => setOpen(null)} />}
    </main>
  );
}

const ROLE = { director: "Director", lead: "Lead", costar: "Co-star" } as const;

function Slot({ g, f, role, onOpen }: { g: GameState; f: Film; role: Role; onOpen: () => void }) {
  const p = f[role];
  const deals = f.deals.filter((d) => d.role === role && d.answer > 0);
  const how = role === "lead" ? f.leadDeal : f.costarDeal;
  const cost = !p ? 0 : role === "director" ? directorCost(g, f) : dealFee(g, p as Actor, how, f.talks[p.id]) * (1 + (f.extra[p.id] ?? 0));
  return (
    <button type="button" className={cx("crew-slot", `crew-${role}`, !p && "empty")} onClick={onOpen}>
      {p ? <Portrait name={p.name} mood={moodOf(1 - (f.extra[p.id] ? 1 : 0))} /> : <span className="crew-blank"><i>+</i></span>}
      <small>{ROLE[role]}</small>
      {p && (
        <>
          <b>{surname(p.name)}</b>
          <span className="crew-cost">{money(cost)}{!isDirector(p) && share(how, p) > 0 && ` + ${share(how, p)}%`}</span>
          {deals.length > 0 && <span className="deals">{deals.map((d) => <DealMark key={d.ask.id} ask={d.ask} answer={d.answer} />)}</span>}
        </>
      )}
    </button>
  );
}

/** how the two of them get on, if anyone knows */
function Chem({ g, a, b }: { g: GameState; a: Actor; b: Actor }) {
  const known = g.pairs.includes(pairId(a.id, b.id)) || a.manner === "charmer" || b.manner === "charmer";
  const c = chemistry(g.seed, a, b);
  const text = !known ? "You'll find out on set if they get on" : c === "spark" ? "Wonderful together" : c === "clash" ? "They can't stand each other" : "They get on fine";
  return (
    <span className={cx("chem", known && c)} title={text} role="img" aria-label={text}>
      {!known ? "?" : c === "spark" ? <IconHeart size={18} /> : c === "clash" ? <IconBolt size={18} /> : "="}
    </span>
  );
}

function ScriptSheet({ g, f, act, onClose }: { g: GameState; f: Film; act: (a: Action) => void; onClose: () => void }) {
  const left = 2 - f.script.rewrites;
  const off = left < 1 || !canPay(g, 0.4);
  return (
    <Sheet
      wide
      title="Script"
      onClose={onClose}
      foot={
        <div className="rewrite">
          <span className="rewrite-left"><b>Rewrite for</b><span><Row Icon={IconPen} n={left} of={2} label={`${left} rewrites left`} size={16} /> {money(0.4)}</span></span>
          <Button tone="money" big disabled={off} onClick={() => act({ type: "rewrite", filmId: f.id, toward: "crowd" })}><IconCrowd size={20} /> Crowds</Button>
          <Button tone="art" big disabled={off} onClick={() => act({ type: "rewrite", filmId: f.id, toward: "critics" })}><IconCritics size={20} /> Critics</Button>
        </div>
      }
    >
      <ul className="scene-list">{f.script.scenes.map((s) => <SceneRow key={s.id} s={s} />)}</ul>
    </Sheet>
  );
}

/** skill and fame, or skill and which way they lean */
function Stats({ p, size = 14 }: { p: Director | Actor; size?: number }) {
  return (
    <span className="stats">
      <Row className="art" Icon={IconCritics} n={p.skill} of={5} label={`Skill ${p.skill} of 5`} size={size} />
      {isDirector(p) ? (
        <span className="leans" title={STYLE_LABELS[p.style]}><span className="sr">{STYLE_LABELS[p.style]}</span>{p.style !== "art" && <span className="m"><IconCrowd size={size + 2} /></span>}{p.style !== "crowd" && <span className="a"><IconArtists size={size + 2} /></span>}</span>
      ) : (
        <Row className="money" Icon={IconCrowd} n={p.draw} of={5} label={`Fame ${p.draw} of 5`} size={size} />
      )}
    </span>
  );
}

function PersonCard({ g, f, p, onPick }: { g: GameState; f: Film; p: Director | Actor; onPick: () => void }) {
  const will = willWork(g, p);
  const busy = isBusy(g, p.id, f.id);
  const best = isDirector(p) ? [p.best] : p.best;
  const bond = bondWith(g, p.id);
  const fits = (k: string) => f.script.scenes.some((s) => s.kind === k);
  const no = !will ? (bond <= -3 ? "Never again" : null) : busy ? "Busy" : null;
  return (
    <li>
      <button type="button" className="person" disabled={!will || busy} onClick={onPick}>
        <Portrait name={p.name} mood={moodOf(will ? bond : -2)} />
        <span className="person-info">
          <b>{p.name}</b>
          <Stats p={p} />
          <span className="person-best">{best.map((k) => <span key={k} className={cx(fits(k) && "fits")} title={KIND_LABELS[k]}><KindIcon kind={k} size={20} /></span>)}</span>
        </span>
        <span className="person-fee">
          {no ? <em>{no}</em> : !will ? <em className="needs" title={`Needs ${p.needs} trust from artists`}><IconLock size={13} /><IconArtists size={15} />{p.needs}</em> : money(feeFor(g, p))}
        </span>
      </button>
    </li>
  );
}

function Hire({ g, f, role, act, onClose }: { g: GameState; f: Film; role: Role; act: (a: Action) => void; onClose: () => void }) {
  const [pick, setPick] = useState<Director | Actor | null>(f[role]);
  const due = owedNow(g, f).filter((o) => o.director === (role === "director")).map((o) => o.personId);
  const other = role === "lead" ? f.costar?.id : role === "costar" ? f.lead?.id : undefined;
  const list: (Director | Actor)[] = [...(role === "director" ? g.directors : g.actors)].filter((p) => p.id !== other);
  const rank = (p: Director | Actor) => (due.includes(p.id) ? 100 : 0) + (willWork(g, p) ? 20 : 0) + (isBusy(g, p.id, f.id) ? -10 : 0) + p.skill + ("draw" in p ? p.draw : 0);
  list.sort((a, b) => rank(b) - rank(a));
  if (pick) return <Talks g={g} f={f} role={role} p={pick} act={act} onBack={() => setPick(null)} onDone={onClose} />;
  return (
    <Sheet title={ROLE[role]} onClose={onClose} wide>
      <ul className="persons">{list.map((p) => <PersonCard key={p.id} g={g} f={f} p={p} onPick={() => setPick(p)} />)}</ul>
    </Sheet>
  );
}

const ANSWERS: { value: Answer; label: string }[] = [
  { value: 0, label: "No" }, { value: 1, label: "Halfway" }, { value: 2, label: "Promise" }, { value: 3, label: "Contract" },
];

const Dots = ({ n }: { n: number }) => <span className="worth" aria-label={`${n} points`}>{Array.from({ length: Math.max(1, n) }, (_, i) => <i key={i} className={cx(i >= n && "none")} />)}</span>;

/** the table. Their face tells you how it's going. */
function Talks({ g, f, role, p, act, onBack, onDone }: { g: GameState; f: Film; role: Role; p: Director | Actor; act: (a: Action) => void; onBack: () => void; onDone: () => void }) {
  const signed = f[role]?.id === p.id;
  const asks = asksOf(g, p);
  const [answers, setAnswers] = useState<Answer[]>(() => asks.map((a) => (signed ? f.deals.find((d) => d.personId === p.id && d.ask.id === a.id)?.answer ?? 0 : 0)));
  const actor = isDirector(p) ? null : p;
  const [deal, setDeal] = useState<Deal>(signed && role !== "director" ? (role === "lead" ? f.leadDeal : f.costarDeal) : "fee");
  const need = pointsNeeded(g, p);
  const have = answers.reduce<number>((n, a) => n + answerWorth(g, a), 0);
  const short = shortfall(g, p, answers);
  const talked = f.talks[p.id];
  const base = actor ? dealFee(g, actor, deal, talked) : feeFor(g, p);
  const cost = base * (1 + (short?.extra ?? 0));
  const manner = isDirector(p) ? DIRECTOR_MANNERS[p.manner] : ACTOR_MANNERS[p.manner];
  const halves = answers.filter((a) => a === 1).length;
  const others = f.compromises + f.deals.filter((d) => d.answer === 1 && d.personId !== p.id).length;
  const mood = !short ? -2 : short.points > 0 ? -1 : have > need || need === 0 ? 2 : 1;
  const best = isDirector(p) ? [p.best] : p.best;
  const sign = () => {
    act(role === "director" ? { type: "sign", filmId: f.id, directorId: p.id, answers } : { type: "cast", filmId: f.id, slot: role, actorId: p.id, deal, answers });
    onDone();
  };
  const price = (d: Deal, ok?: boolean): ReactNode => money(dealFee(g, actor!, d, ok));
  return (
    <Sheet
      wide={asks.length > 0}
      title={p.name}
      head={<button type="button" className="see-others" onClick={onBack}><IconLeft size={18} /> {ROLE[role]}</button>}
      onClose={onDone}
      foot={
        <div className="sign">
          <div className="dock-sum">
            <b className={cx(!short && "warn")}>{short ? money(cost) : "No deal"}{short && actor && deal === "share" && <i> + {share(deal, actor)}%</i>}</b>
            {short && short.points > 0 && <span className="warn">+{Math.round(short.extra * 100)}% for sulking</span>}
          </div>
          <Button tone="main" big disabled={!short} onClick={sign}>Sign</Button>
        </div>
      }
    >
      <div className={cx("talks", asks.length > 0 && "talks-asks")}>
      <div className="across">
        <Portrait name={p.name} mood={mood} />
        <div>
          <h3>{p.name}</h3>
          <Stats p={p} size={16} />
          <span className="person-best">{best.map((k) => <span key={k} className="fits" title={KIND_LABELS[k]}><KindIcon kind={k} size={20} /></span>)}</span>
          <p><b>{manner.label}:</b> {manner.detail.charAt(0).toLowerCase() + manner.detail.slice(1)}</p>
        </div>
      </div>

      {asks.length > 0 && (
        <>
          <div className="asks-box">
          <span className="needed" role="img" aria-label={`${have} of ${need} points`}>
            {Array.from({ length: Math.max(need, have) }, (_, i) => <i key={i} className={cx(i < have && "on", i >= need && "extra")} />)}
          </span>
          <ul className="asks">
            {asks.map((ask, i) => {
              const a = answers[i];
              const text = ASKS[ask.id];
              const Icon = ASK_ICONS[ask.id];
              const swap = (s: string) => (ask.actorName ? s.replace(/^They're/, `${ask.actorName} is`).replace(/^They play/, `${ask.actorName} plays`) : s);
              const stop = cantSign(g, f, role, p.id, ask.id, 3);
              return (
                <li key={ask.id}>
                  <span className="ask-head">
                    {ask.actorName ? <Portrait name={ask.actorName} size={34} /> : <span className="ask-icon"><Icon size={20} /></span>}
                    <b>{a === 1 ? swap(text.half) : swap(text.yes)}</b>
                  </span>
                  <Choice<Answer>
                    label={text.label}
                    value={a}
                    onPick={(v) => setAnswers(answers.map((x, j) => (j === i ? v : x)))}
                    options={ANSWERS.filter((o) => !(o.value === 2 && SETTLED.includes(ask.id))).map((o) => {
                      const I = ANSWER_ICONS[o.value];
                      return { ...o, art: <I size={20} />, note: <Dots n={o.value === 0 ? 0 : answerWorth(g, o.value)} />, off: !!cantSign(g, f, role, p.id, ask.id, o.value) };
                    })}
                  />
                  {stop && <span className="note">{stop}</span>}
                </li>
              );
            })}
          </ul>
          {(halves > 0 || wordWorth(g) < 2) && (
            <div className="table-notes">
              {halves > 0 && <Halves n={others + halves} />}
              {wordWorth(g) < 2 && <span className="fact bad"><IconWord size={16} /> Your word is worth less</span>}
            </div>
          )}
          </div>
        </>
      )}

      {actor && (
        <Choice<Deal>
          label="How they're paid"
          value={deal}
          onPick={(d) => {
            if (d === "talked" && talked === undefined) return act({ type: "talk", filmId: f.id, actorId: actor.id });
            setDeal(d);
          }}
          options={[
            { value: "fee", label: "Fee", note: price("fee", talked) },
            { value: "share", label: "Share", note: <>{price("share", talked)} + {share("share", actor)}%</> },
            talked === undefined
              ? { value: "talked", label: "Haggle", note: <><Chance p={talkChance(g, actor)} size={13} /> −30%</> }
              : talked ? { value: "talked", label: "Haggled", note: price("talked", true) } : { value: "talked", label: "Haggle", note: "Failed", off: true },
          ]}
        />
      )}
      {signed && role === "costar" && <Button tone="quiet" className="gap" onClick={() => { act({ type: "cast", filmId: f.id, slot: "costar", actorId: null, deal: "fee" }); onDone(); }}>Drop them</Button>}
      </div>
    </Sheet>
  );
}
