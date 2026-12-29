import { canPay, optionCost } from "../engine/game";
import type { GameState, Moment } from "../engine/types";
import { Portrait, moodOf } from "../ui/Face";
import { Effects, type Names } from "../ui/Parts";
import "./decide.css";

/** an argument or a letter: who it's about, what they want, and your answers */
export function Decide({ g, m, names = {}, compromises, onPick, label }: { g: GameState; m: Moment; names?: Names; compromises?: number; onPick: (i: number) => void; label: string }) {
  const people = (["lead", "costar", "director", "person"] as const).filter((k) => names[k] && m.text.includes(names[k]!));
  const temper = (k: (typeof people)[number]) => Math.min(0, ...m.options.map((o) => o.fx[k] ?? 0));
  return (
    <section className="decide" aria-label={label}>
      <div className="decide-what">
      {people.length > 0 && <div className="decide-faces">{people.map((k) => <Portrait key={k} name={names[k]!} mood={moodOf(temper(k))} />)}</div>}
      <h2>{m.title}</h2>
      <p>{m.text}</p>
      </div>
      <div className="decide-options">
        {m.options.map((o, i) => (
          <button key={o.label} type="button" disabled={!canPay(g, optionCost(o))} onClick={() => onPick(i)}>
            <b>{o.label}</b>
            <Effects fx={o.fx} names={names} compromises={compromises} />
          </button>
        ))}
      </div>
    </section>
  );
}
