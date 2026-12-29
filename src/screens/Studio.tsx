import { useState, type ReactNode } from "react";
import { stampAt, stampIndex } from "../engine/film";
import {
  canEdit, canPay, credit, hasSlot, label, league, overhead, scoreNow, slots, targets, working, type Action,
} from "../engine/game";
import { SEASONS, money, moneySigned, surname } from "../lib/format";
import { cx } from "../lib/cx";
import { IconArtists, IconBank, IconCamera, IconCheck, IconLetter, IconLock, IconPen, IconRight, IconScissors, IconTrophy, IconWord } from "../icons";
import { T, UPGRADES } from "../engine/tuning";
import { KIND_LABELS } from "../data/scenes";
import type { Film, GameState, UpgradeId } from "../engine/types";
import { Arrows, Button, KindIcon, genreColour } from "../ui/Parts";
import { Portrait } from "../ui/Face";
import { PosterArt } from "../ui/PosterArt";
import { Decide } from "./Decide";
import "./studio.css";

type Props = { g: GameState; act: (a: Action) => void; open: (id: string) => void; find: () => void };

const step = (g: GameState, f: Film): { Icon: typeof IconPen; text: string; ready: boolean } => {
  if (f.stage === "develop") return { Icon: IconPen, text: !f.director ? "Find a director" : !f.lead ? "Find a lead" : "Ready to shoot", ready: true };
  if (f.stage === "shoot") return { Icon: IconCamera, text: f.moment ? "Trouble on set" : `Day ${Math.min(f.day, T.days)}`, ready: true };
  return canEdit(g, f) ? { Icon: IconScissors, text: "Ready to cut", ready: true } : { Icon: IconScissors, text: "Next season", ready: false };
};

export function Studio({ g, act, open, find }: Props) {
  const [tab, setTab] = useState<"now" | "films" | "town">("now");
  const tabs = (
    <nav className="tabs" aria-label="Studio">
      {([["now", "Studio"], ["films", "Films"], ["town", "Town"]] as const).map(([id, text]) => (
        <button key={id} type="button" className={cx(tab === id && "on")} aria-current={tab === id} onClick={() => setTab(id)}>{text}</button>
      ))}
    </nav>
  );
  return (
    <main className="page-in studio">
      {tab === "now" ? <Now g={g} act={act} open={open} find={find} tabs={tabs} /> : tab === "films" ? <>{tabs}<Films g={g} /></> : <Town g={g} act={act} tabs={tabs} />}
    </main>
  );
}

/** what one side wants this year, filling up */
function Goal({ side, Icon, label, now, goal, part }: { side: "money" | "art"; Icon: typeof IconPen; label: string; now: string; goal: string; part: number }) {
  const done = part >= 1;
  return (
    <div className={cx("goal", side, done && "done")}>
      <i style={{ width: `${Math.max(0, Math.min(1, part)) * 100}%` }} />
      <span className="goal-head"><Icon size={20} /> {label} {done && <IconCheck size={18} />}</span>
      <span className="goal-nums"><b>{now}</b><span>of {goal}</span></span>
    </div>
  );
}

function Now({ g, act, open, find, tabs }: Props & { tabs: ReactNode }) {
  const [letter, setLetter] = useState(false);
  const t = targets(g);
  const live = working(g);
  const empty = slots(g) - live.length;
  const shooting = g.films.some((f) => f.stage === "shoot");
  const urgent = live.some((f) => step(g, f).ready);
  const ahead = [1, 2, 3, 4].map((k) => stampAt(stampIndex(g.clock) + k));
  const dated = g.films.filter((f) => f.stage === "dated");
  const person = g.letter?.personId ? [...g.actors, ...g.directors].find((p) => p.id === g.letter!.personId)?.name : undefined;
  return (
    <div className="desk now">
      <div className="desk-main">
        {tabs}
        {g.letter && <button type="button" className="mail" onClick={() => setLetter(true)}><IconLetter size={26} /><b>{g.letter.title}</b><IconRight size={18} /></button>}
        <section className="works">
          {live.map((f) => {
            const s = step(g, f);
            return (
              <button key={f.id} type="button" className={cx("work", s.ready && "ready")} style={genreColour(f.genre)} onClick={() => open(f.id)} disabled={!s.ready}>
                <PosterArt film={f} />
                <span className="work-info">
                  <span className="work-faces">
                    {[f.director, f.lead, f.costar].map((p) => p && <Portrait key={p.id} name={p.name} size={38} mood={f.moment ? -1 : 0} />)}
                  </span>
                  <span className="work-step"><s.Icon size={18} />{s.text}</span>
                </span>
              </button>
            );
          })}
          {Array.from({ length: empty }, (_, i) => (
            <button key={i} type="button" className={cx("work work-empty", i > 0 && "work-spare")} onClick={find} aria-label="Find a film"><i>+</i>{i === 0 && <b>Find a film</b>}</button>
          ))}
        </section>
      </div>
      <div className="desk-side">
        <div className="side-rest">
        <section className="goals">
          <Goal side="money" Icon={IconBank} label="Bank" now={money(g.yearProfit)} goal={money(t.profit)} part={g.yearProfit / t.profit} />
          <Goal side="art" Icon={IconArtists} label="Artists" now={`${g.yearCritics || 0}`} goal={`${t.critics}`} part={g.yearCritics / t.critics} />
        </section>
        <div className="mood facts">
          <span className="fact good" title="What people want this year"><KindIcon kind={g.hot} size={18} /> {KIND_LABELS[g.hot]} <Arrows v={1} /></span>
          <span className="fact bad" title="What people are sick of"><KindIcon kind={g.cold} size={18} /> {KIND_LABELS[g.cold]} <Arrows v={-1} /></span>
        </div>
        {dated.length > 0 && (
          <section className="ahead-box">
            <h2>Coming up</h2>
            <ul className="ahead">
              {ahead.map((d) => (
                <li key={d.season}>
                  <span>{SEASONS[d.season]}</span>
                  {dated.filter((f) => stampIndex(f.date!) === stampIndex(d)).map((f) => <PosterArt key={f.id} film={f} />)}
                </li>
              ))}
            </ul>
          </section>
        )}
        {g.owed.length > 0 && (
          <div className="owed-box">
            {g.owed.map((o) => (
              <div key={o.personId} className={cx("owed", o.contract && "owed-contract")}>
                <Portrait name={o.name} size={52} />
                <span><b>{o.contract ? <IconLock size={15} /> : <IconWord size={15} />} {surname(o.name)}</b>{o.within > 1 ? "In your next two films" : "In your next film"}</span>
              </div>
            ))}
          </div>
        )}
        {g.news.length > 0 && <ul className="news">{g.news.slice(0, 3).map((n, i) => <li key={i} className={n.tone}>{n.text}</li>)}</ul>}
        </div>
        <div className="dock">
          <div className="dock-in">
            <span className="dock-sum"><b>−{money(overhead(g))}</b></span>
            {g.letter && !shooting ? (
              <Button tone="cream" big onClick={() => setLetter(true)}><IconLetter size={20} /> Open the letter</Button>
            ) : (
              <Button tone={urgent || hasSlot(g) ? "plain" : "main"} big disabled={shooting} onClick={() => act({ type: "season" })}>
                {shooting ? "Finish shooting" : <>On to {SEASONS[(g.clock.season + 1) % 4].toLowerCase()} <IconRight size={16} /></>}
              </Button>
            )}
          </div>
        </div>
      </div>
      {letter && g.letter && (
        <div className="sheet-back letter-back" onClick={(e) => e.target === e.currentTarget && setLetter(false)}>
          <Decide g={g} m={g.letter} names={{ person }} label="A letter" onPick={(option) => { act({ type: "letter", option }); setLetter(false); }} />
        </div>
      )}
    </div>
  );
}

const REMEMBERED = { masterpiece: "Masterpiece", classic: "Classic", cult: "Cult favourite" } as const;

function Films({ g }: { g: GameState }) {
  const out = g.films.filter((f) => f.result).reverse();
  if (out.length === 0) return <p className="empty">Nothing out yet</p>;
  return (
    <ul className="shelf">
      {out.map((f) => {
        const r = f.result!;
        const l = label(r.standing);
        return (
          <li key={f.id}>
              <PosterArt film={f} />
              <span className="shelf-info">
                <span className={cx("shelf-profit", r.profit < 0 && "minus")}>{moneySigned(r.profit)}</span>
                <span className="shelf-scores"><b className="m">{r.crowd}</b><b className="a">{r.critics}</b></span>
                {l && <span className="shelf-label">{REMEMBERED[l]}</span>}
                {r.awards.length > 0 && <span className="shelf-award"><IconTrophy size={13} /> {r.awards.length}</span>}
              </span>
          </li>
        );
      })}
    </ul>
  );
}

function Town({ g, act, tabs }: { g: GameState; act: (a: Action) => void; tabs: ReactNode }) {
  const rows = league(g);
  const mostMoney = Math.max(...rows.map((r) => r.money), 1);
  const mostArt = Math.max(...rows.map((r) => r.art), 1);
  const s = scoreNow(g);
  const loanOk = g.bank + T.loan.bank > 0;
  return (
    <div className="desk town">
      <div className="desk-main">
      {tabs}
      <section>
        <h2>Studios</h2>
        <ol className="league">
          {rows.map((r, i) => (
            <li key={r.name} className={cx(r.you && "you")}>
              <span className="league-n">{i + 1}</span>
              <span className="league-name">{r.name}</span>
              <span className="league-bars" title={`${money(r.money)}, ${Math.round(r.art)} art`}><i className="money" style={{ width: `${(100 * Math.max(0, r.money)) / mostMoney}%` }} /><i className="art" style={{ width: `${(100 * r.art) / mostArt}%` }} /></span>
            </li>
          ))}
        </ol>
        <p className="score-now"><span className="money"><b>{s.money}</b>money</span> × <span className="art"><b>{s.art}</b>art</span> = <strong>{s.total}</strong></p>
      </section>
      </div>
      <div className="desk-side">
      <section>
        <h2>Build</h2>
        <ul className="ups">
          {(Object.keys(UPGRADES) as UpgradeId[]).map((id) => {
            const u = UPGRADES[id];
            const have = g.upgrades.includes(id);
            return (
              <li key={id} className={cx(have && "have")}>
                <span><b>{u.label}</b>{u.detail.replace(/\.$/, "")}</span>
                {have ? <IconCheck size={20} /> : <Button tone="cream" disabled={!canPay(g, u.cost)} onClick={() => act({ type: "upgrade", id })}>{money(u.cost)}</Button>}
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h2>The bank</h2>
        <div className="loan">
          <span>Overdraft<b>{money(credit(g))}</b></span>
          <Button tone="money" big disabled={!loanOk} onClick={() => act({ type: "loan" })}>Borrow {money(T.loan.cash)} <IconBank size={18} /><Arrows v={T.loan.bank} /></Button>
        </div>
      </section>
      </div>
    </div>
  );
}
