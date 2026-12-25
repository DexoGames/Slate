import { useEffect, useState } from "react";

export function CountUp({
  target,
  duration,
  format,
  className,
}: {
  target: number;
  duration: number;
  format: (n: number) => string | number;
  className: string;
}) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf: number;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setValue(target * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return <span className={className}>{format(value)}</span>;
}
