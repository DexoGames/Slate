import { rankOf, scoreNow } from "../game";
import { BOTS, play } from "./bots";

/** `npm run sim`: how each kind of player gets on */
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const n = Number(process.env.GAMES ?? 60);
for (const years of (process.env.YEARS ?? "5,10").split(",").map(Number)) {
  console.log(`\n${years} years`.padEnd(12), "out:bank out:art win% score sd money art  profit films crowd crit loss% cash bank arts route(w/f/s)");
  for (const [name, bot] of Object.entries(BOTS)) {
    const runs = Array.from({ length: n }, (_, i) => play(i + 1, bot, years));
    const g = runs.map((r) => r.end);
    const films = g.flatMap((x) => x.films.filter((f) => f.result));
    const s = g.map((x) => scoreNow(x, true));
    const lost = (why: string) => Math.round((100 * g.filter((x) => x.over?.reason === why).length) / n);
    const t = s.map((x) => x.total);
    const route = (r: string) => Math.round((100 * films.filter((f) => f.route === r).length) / films.length);
    console.log(
      name.padEnd(11), `${lost("bank")}%`.padStart(7), `${lost("artists")}%`.padStart(7),
      `${Math.round((100 * g.filter((x) => x.over?.won && rankOf(x) === 1).length) / n)}%`.padStart(5),
      mean(t).toFixed(0).padStart(5), Math.sqrt(mean(t.map((x) => (x - mean(t)) ** 2))).toFixed(0).padStart(3),
      mean(s.map((x) => x.money)).toFixed(1).padStart(5), mean(s.map((x) => x.art)).toFixed(1).padStart(4),
      mean(g.map((x) => x.totalProfit)).toFixed(0).padStart(6), (films.length / n).toFixed(1).padStart(5),
      mean(films.map((f) => f.result!.crowd)).toFixed(0).padStart(5), mean(films.map((f) => f.result!.critics)).toFixed(0).padStart(5),
      `${Math.round((100 * films.filter((f) => f.result!.profit < 0).length) / films.length)}%`.padStart(5),
      mean(g.map((x) => x.cash)).toFixed(0).padStart(5), mean(g.map((x) => x.bank)).toFixed(0).padStart(4), mean(g.map((x) => x.artists)).toFixed(0).padStart(4),
      `  ${route("wide")}/${route("festival")}/${route("streaming")}`,
    );
  }
}
