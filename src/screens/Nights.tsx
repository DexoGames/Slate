import { useEffect, useState } from "react";
import { label, league, rankOf, scoreNow, type Action } from "../engine/game";
import type { Film, GameState, Verdict } from "../engine/types";
import { IconArtists, IconBank, IconCheck, IconClose, IconCoin, IconCritics, IconCrowd, IconDown, IconTicket, IconTrophy, IconUp } from "../icons";
import { cx } from "../lib/cx";
import { money, moneySigned, signed } from "../lib/format";
import { Arrows, Button, Duo, Lines, Title, Tug, genreColour } from "../ui/Parts";
import { PosterArt } from "../ui/PosterArt";
import "./nights.css";

const VERDICTS: Record<Verdict, string> = { smash: "A smash", hit: "A hit", even: "Broke even", flop: "A flop", bomb: "A disaster" };

function headline(f: Film): string {
  const r = f.result!;
  if (r.caught && r.profit > 0) return "That strange poster is on every bedroom wall.";
  const good = r.critics >= 65;
  const loved = r.crowd >= 65;
  if (good && loved) return r.profit > 0 ? "Everyone loves it. Everyone. It's a bit frightening." : "Everyone who saw it loved it. Both of them.";
  if (good) return r.profit > 0 ? "Critics adore it, and people are pretending they do." : "Critics wept. The cinema was mostly critics.";
  if (loved) return r.profit > 0 ? "Critics hated it. Nobody asked them." : "People liked it. They just didn't go.";
  if (r.profit > 0) return "Nobody can explain why it made money.";
  return r.crowd < 40 && r.critics < 40 ? "It has been compared to weather." : "It came out. That's the best anyone can say.";
}

/** opening night, one thing at a time */
export function Premiere({ g, f, act }: { g: GameState; f: Film; act: (a: Action) => void }) {
  const r = f.result!;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= 3) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 700 : 900);
    return () => clearTimeout(t);
  }, [shown]);
  const sum = (xs: { value: number }[]) => xs.reduce((n, x) => n + x.value, 0);
  return (
    <main className="night" style={genreColour(f.genre)} onClick={() => setShown(3)}>
      <div className="night-in">
        <div className="night-poster"><PosterArt film={f} /></div>
        <div className="night-main">
          <span className="night-label">Opening night</span>
          <h1><Title genre={f.genre}>{f.title}</Title></h1>
          <div className={cx("reveal", shown >= 1 && "in")}><Duo crowd={r.crowd} critics={r.critics} /></div>
          <div className={cx("reveal night-verdict", shown >= 2 && "in", r.profit < 0 && "bad")}>
            <h2>{VERDICTS[r.verdict]}</h2><b>{moneySigned(r.profit)}</b>
          </div>
          <div className={cx("reveal", shown >= 3 && "in")}>
            <p className="night-line">{headline(f)}</p>
            <div className="night-trust">
              {([["money", IconBank, sum(r.bank)], ["art", IconArtists, sum(r.artists)]] as const).map(([side, I, n]) => (
                <span key={side} className={cx("night-by", side)}><I size={26} /><b>{signed(n)}</b></span>
              ))}
            </div>
            <details className="night-why">
              <summary>Why?</summary>
              <h3><IconCrowd size={18} /> Crowds</h3><Lines lines={r.why.crowd} side="money" first />
              <h3><IconCritics size={18} /> Critics</h3><Lines lines={r.why.critics} side="art" first />
              <h3><IconCoin size={18} /> Money</h3><Lines lines={r.why.money} side="plain" cash />
              <h3><IconBank size={18} /> Bank</h3><Lines lines={r.bank} side="money" />
              <h3><IconArtists size={18} /> Artists</h3><Lines lines={r.artists} side="art" />
            </details>
            <Button tone="main" big wide onClick={() => act({ type: "next" })}>{g.premieres.length > 1 ? "Next film" : "Carry on"}</Button>
          </div>
        </div>
      </div>
    </main>
  );
}

const upper = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const REMEMBERED: Record<string, string> = { masterpiece: "a masterpiece", classic: "a classic", cult: "a cult favourite" };

export function Year({ g, act }: { g: GameState; act: (a: Action) => void }) {
  const r = g.report!;
  const hitMoney = r.profit >= r.target;
  const hitArt = r.bestCritics >= r.criticsTarget;
  const moved = r.rankBefore - r.rank;
  const rows = league(g);
  return (
    <main className="page-in year desk">
      <div className="desk-main">
      <h1>Year {r.year + 1}</h1>
      <div className="year-goals">
        {([["money", IconBank, "Bank", money(r.profit), money(r.target), hitMoney, r.bank], ["art", IconArtists, "Artists", `${r.bestCritics || 0}`, `${r.criticsTarget}`, hitArt, r.artists]] as const).map(([side, I, name, now, goal, hit, by]) => (
          <div key={side} className={cx(side, hit ? "won" : "lost")}>
            <span className="goal-head"><I size={20} /> {name} {hit ? <IconCheck size={18} /> : <IconClose size={16} />}</span>
            <span className="goal-nums"><b>{now}</b><span>of {goal}</span></span>
            <span className="year-by">{signed(by)}</span>
          </div>
        ))}
      </div>
      <div className="year-news">
      <section>
        <h2>Awards</h2>
        <ul className="awards">
          {r.awards.map((a) => <li key={a.name} className={cx(a.yours && "yours")}><IconTrophy size={20} /><span><b>{a.name}</b>{a.winner}<i>{a.yours ? "Yours" : a.studio}</i></span></li>)}
          {r.awards.length === 0 && <li><span>No prizes this year</span></li>}
        </ul>
      </section>
      {(r.aged.length > 0 || r.library > 0) && (
        <section>
          <h2>Your old films</h2>
          <ul className="aged">
            {r.aged.map((a) => <li key={a.title} className={a.up ? "up" : "down"}>{a.up ? <IconUp size={13} /> : <IconDown size={13} />}<b>{a.title}</b>{a.label === "forgotten" ? "Forgotten" : upper(REMEMBERED[a.label].replace(/^a /, ""))}</li>)}
            {r.library > 0 && <li><IconTicket size={18} /><b>Still selling</b>{moneySigned(r.library)}</li>}
          </ul>
        </section>
      )}
      </div>
      </div>
      <div className="desk-side">
      <div className="side-rest">
      <Tug bank={g.bank} artists={g.artists} />
      <section>
        <h2>Studios</h2>
        <ol className="ladder" aria-label={`Number ${r.rank} of ${rows.length}`}>
          {rows.map((x, i) => <li key={x.name} className={cx(x.you && "you")} style={{ ["--h" as string]: 118 - i * 15 }} title={x.name}><b>{i + 1}</b>{x.you && moved !== 0 && <Arrows v={moved} />}</li>)}
        </ol>
      </section>
      </div>
      <div className="dock"><div className="dock-in"><span className="dock-note" /><Button tone="main" big onClick={() => act({ type: "next" })}>{g.over ? "See how it ends" : `Start year ${r.year + 2}`}</Button></div></div>
      </div>
    </main>
  );
}

const ENDS = {
  bank: { title: "The bank pulled out", text: "They've changed the locks. Someone from accounts is sitting in your chair." },
  artists: { title: "Nobody will work with you", text: "The phones have stopped. Even the understudies are busy." },
  done: { title: "That's a wrap", text: "" },
} as const;

export function Over({ g, onNew }: { g: GameState; onNew: () => void }) {
  const o = g.over!;
  const end = ENDS[o.reason];
  const films = g.films.filter((f) => f.result).sort((a, b) => b.result!.standing - a.result!.standing);
  const s = o.score ?? scoreNow(g, true);
  const rank = rankOf(g);
  return (
    <main className={cx("over", `over-${o.reason}`)}>
      <div className={cx("over-in", films.length > 0 && "over-two")}>
        <div className="over-what">
        <span className="night-label">{g.studioName}</span>
        <h1>{end.title}</h1>
        <p>{end.text || (rank === 1 ? "The biggest studio in town" : `Number ${rank} of ${league(g).length} studios`)}</p>
        <div className="sum">
          <div className="money"><b>{s.money}</b><span>Money</span></div><i>×</i>
          <div className="art"><b>{s.art}</b><span>Art</span></div><i>=</i>
          <div className="sum-total"><b>{s.total}</b><span>{s.grade}</span></div>
        </div>
          <Button tone="main" big wide onClick={onNew}>Back to the start</Button>
        </div>
        {films.length > 0 && (
          <section>
            <h2>Your best films</h2>
            <ul className="over-films">
              {films.slice(0, 4).map((f) => {
                const l = label(f.result!.standing);
                return <li key={f.id}><PosterArt film={f} /><span>{l ? REMEMBERED[l].replace(/^a /, "") : "forgotten"}</span><b className={cx(f.result!.profit < 0 && "minus")}>{moneySigned(f.result!.profit)}</b></li>;
              })}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
