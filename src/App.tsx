import { useCallback, useEffect, useState } from "react";
import { count } from "./account/dexo-count.js";
import { canEdit, type Action } from "./engine/game";
import type { Film, GameState } from "./engine/types";
import { IconHelp, IconLeft } from "./icons";
import { money, when } from "./lib/format";
import { cx } from "./lib/cx";
import { Edit } from "./screens/Edit";
import { Find } from "./screens/Find";
import { HowTo } from "./screens/HowTo";
import { Over, Premiere, Year } from "./screens/Nights";
import { Plan } from "./screens/Plan";
import { Reel, Shoot } from "./screens/Shoot";
import { Studio } from "./screens/Studio";
import { TitleScreen } from "./screens/Title";
import { lengthOf, useGame } from "./state/useGame";
import { Title, Tug, genreColour } from "./ui/Parts";
import "./app.css";

type View = { at: "title" } | { at: "studio" } | { at: "find" } | { at: "film"; id: string };

export function App() {
  const [view, setView] = useState<View>({ at: "title" });
  const { game, others, act, begin, open } = useGame(useCallback(() => setView({ at: "title" }), []));
  const go = useCallback((v: View) => { setView(v); window.scrollTo(0, 0); }, []);
  const stage = view.at === "film" ? game?.films.find((f) => f.id === view.id)?.stage : undefined;
  useEffect(() => { window.scrollTo(0, 0); }, [game?.screen, game?.premieres[0], stage]);

  if (!game || view.at === "title") {
    return <TitleScreen game={game} others={others} onContinue={() => { if (game && !game.over) count("continue", "studio", lengthOf(game.mode)); go({ at: "studio" }); }} onOpen={(seed) => void open(seed).then((ok) => ok && go({ at: "studio" }))} onBegin={(name, mode) => { begin(name, mode); go({ at: "studio" }); }} />;
  }
  if (game.screen === "premiere") {
    const f = game.films.find((x) => x.id === game.premieres[0])!;
    return <Premiere key={f.id} g={game} f={f} act={act} />;
  }
  if (game.screen === "year") return <Year g={game} act={act} />;
  if (game.screen === "over") return <Over g={game} onNew={() => go({ at: "title" })} />;
  return <Playing g={game} act={act} view={view} go={go} />;
}

function Playing({ g, act, view, go }: { g: GameState; act: (a: Action) => void; view: View; go: (v: View) => void }) {
  const [help, setHelp] = useState(false);
  const studio = () => go({ at: "studio" });
  const f = view.at === "film" ? g.films.find((x) => x.id === view.id) : undefined;
  const title = f ? f.title : view.at === "find" ? "Find a film" : null;
  return (
    <>
      <header className="hud">
        <div className="hud-in">
          {title ? (
            <>
              <button type="button" className="hud-back" onClick={studio} aria-label="Back to the studio"><IconLeft size={20} /></button>
              {f ? <span className="hud-title" style={genreColour(f.genre)}><Title genre={f.genre}>{title}</Title></span> : <h1 className="hud-title">{title}</h1>}
            </>
          ) : (
            <>
              <button type="button" className="hud-logo" onClick={() => go({ at: "title" })}>Slate</button>
              <span className="hud-when">{when(g.clock)}</span>
            </>
          )}
          <b className={cx("hud-cash", g.cash < 0 && "minus")}>{money(g.cash)}</b>
          <button type="button" className="hud-help" onClick={() => setHelp(true)} aria-label="How to play"><IconHelp size={20} /></button>
          <Tug bank={g.bank} artists={g.artists} />
        </div>
      </header>
      {g.notice && <div className={cx("notice", g.notice.tone)} role="status" key={g.notice.text}>{g.notice.text}</div>}
      {f?.stage === "develop" ? <Plan g={g} f={f} act={act} back={studio} />
        : f?.stage === "shoot" ? <Shoot g={g} f={f} act={act} />
        : f?.stage === "edit" && canEdit(g, f) ? <Edit g={g} f={f} act={act} back={studio} />
        : f?.stage === "edit" ? <Wrapped f={f} back={studio} />
        : view.at === "find" ? <Find g={g} act={act} back={studio} />
        : <Studio g={g} act={act} open={(id) => go({ at: "film", id })} find={() => go({ at: "find" })} />}
      {help && <HowTo onClose={() => setHelp(false)} />}
    </>
  );
}

function Wrapped({ f, back }: { f: Film; back: () => void }) {
  return (
    <main className="wrapped" style={genreColour(f.genre)}>
      <span className="clap" aria-hidden><i /><i /><i /><i /><i /></span>
      <h1>That's a wrap</h1>
      <span className="wrapped-reel"><Reel f={f} /></span>
      <p>Cut it next season.</p>
      <button type="button" className="btn btn-main btn-big" onClick={back}>Back to the studio</button>
    </main>
  );
}
