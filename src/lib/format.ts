/** money in millions: 1234 -> "$1.23B", 87.5 -> "$88M", 4.25 -> "$4.3M", 0.3 -> "$300K" */
export function money(m: number): string {
  const sign = m < 0 ? "−" : "";
  const abs = Math.abs(m);
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(2)}B`;
  if (abs >= 20) return `${sign}$${Math.round(abs)}M`;
  if (abs >= 1) return `${sign}$${Number(abs.toFixed(1))}M`;
  if (abs < 0.05) return "$0";
  return `${sign}$${Math.round(abs * 10) * 100}K`;
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");
export const moneySigned = (n: number) => (n > 0 ? `+${money(n)}` : money(n));

export const SEASONS = ["Winter", "Spring", "Summer", "Autumn"] as const;

export const when = (s: { year: number; season: number }) => `${SEASONS[s.season]}, year ${s.year + 1}`;

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const surname = (n: string) => n.split(" ").slice(1).join(" ") || n;
