import { useEffect, useRef, useState } from "react";
import { cx } from "../../lib/cx";
import styles from "./Ticker.module.css";

/**
 * A number that counts between values instead of jumping, with a brief
 * green/red flash for direction. Spending should never be a silent swap.
 */
export function Ticker({
  value,
  format,
}: {
  value: number;
  format: (n: number) => string;
}) {
  const [shown, setShown] = useState(value);
  const [pulse, setPulse] = useState<"up" | "down" | null>(null);
  // the number on screen, so an interrupted count carries on from it
  const current = useRef(value);
  const pulseTimer = useRef<number>();

  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const show = (n: number) => {
      current.current = n;
      setShown(n);
    };
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      show(value);
      return;
    }
    setPulse(value > from ? "up" : "down");
    window.clearTimeout(pulseTimer.current);
    pulseTimer.current = window.setTimeout(() => setPulse(null), 700);
    const start = performance.now();
    let raf: number;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 500);
      show(from + (value - from) * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={cx(pulse === "up" && styles.up, pulse === "down" && styles.down)}>
      {format(shown)}
    </span>
  );
}
