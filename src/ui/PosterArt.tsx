import { GENRES } from "../engine/tuning";
import type { Film, Kind, PosterId } from "../engine/types";
import { cx } from "../lib/cx";
import { surname } from "../lib/format";
import { Face } from "./Face";
import { KindIcon, Title, genreColour } from "./Parts";
import "./poster.css";

/** four ways for a director to make a poster that doesn't tell you anything */
function Odd({ kind, n }: { kind: Kind; n: number }) {
  const count = n === 2 ? 12 : 1;
  return (
    <span className="odd">
      {Array.from({ length: count }, (_, i) => <span key={i}><KindIcon kind={kind} size={100} /></span>)}
    </span>
  );
}

/**
 * The poster, as whoever won the argument would have it. Before anyone has,
 * it's just the title and the kind of film it is.
 */
export function PosterArt({ film, as, sell, className }: { film: Film; as?: PosterId | null; sell?: Kind; className?: string }) {
  const id = as === undefined ? film.poster : as;
  const kind = sell ?? GENRES[film.genre].kinds[0];
  let n = 0;
  for (const c of film.title) n = (n + c.charCodeAt(0)) % 4;
  const star = id === "costar" ? film.costar : id === "lead" ? film.lead : null;
  return (
    <div className={cx("poster", id && `poster-${id}`, id === "director" && `odd-${n}`, className)} style={genreColour(film.genre)}>
      <div className="poster-art">
        {id === "director" ? (
          <Odd kind={kind} n={n} />
        ) : star ? (
          <svg viewBox="0 -4 100 116" preserveAspectRatio="xMidYMax meet" aria-hidden><Face name={star.name} halo /></svg>
        ) : id === "everyone" && film.lead ? (
          <svg viewBox="0 0 150 146" preserveAspectRatio="xMidYMax slice" aria-hidden>
            <Face name={film.director?.name ?? "x"} x={75} y={11} s={0.78} dim />
            <Face name={film.costar?.name ?? film.title} x={-3} y={11} s={0.78} dim />
            <Face name={film.lead.name} x={25} y={44} />
          </svg>
        ) : (
          <span className="poster-kind"><KindIcon kind={kind} size={100} /></span>
        )}
      </div>
      <div className="poster-words">
        {star && <span className="poster-name">{surname(star.name)}</span>}
        <Title genre={film.genre}>{film.title}</Title>
        {id && <span className="poster-tag">{film.tagline}</span>}
      </div>
    </div>
  );
}
