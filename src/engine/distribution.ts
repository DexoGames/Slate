import { GENRE_NORMS, TUNING } from "./tuning";
import type { Director, Film, FranchiseIP, GenreTrends, RivalStudio } from "./types";
import { clamp } from "./rng";
import {
  acclaimBases,
  computeSpread,
  legsMultiple,
  openingTerms,
  theatricalTake,
  windfallNet,
} from "./release";
import { computeLatent } from "./quality";
import { computeHype } from "./publicity";
import { legacySeedValue } from "./legacy";
import { filmVision } from "./vision";

/**
 * Analytic outcome estimate for the forecast bars. No Monte Carlo, no RNG —
 * five-number summaries (2.5% / 25% / 50% / 75% / 97.5%) derived from the same
 * μ/σ the release roll uses, so previews are stable while the player toggles
 * decisions. NOTE: callers should pass a PERCEIVED director (perception.ts) —
 * the forecast is the industry's read, not the truth.
 */

const Z_TAIL = 1.96; // 2.5% / 97.5%
const Z_QUART = 0.674; // 25% / 75%

export interface AxisEstimate {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
}

export interface OutcomeEstimate {
  money: AxisEstimate; // $M profit (lognormal → visibly right-skewed)
  crowd: AxisEstimate;
  critic: AxisEstimate;
  legacy: AxisEstimate; // seed potential band; zeroed when compromised
  vision: number;
  eligible: boolean;
}

function normalFive(mu: number, sigma: number, cap: number): AxisEstimate {
  const p = (z: number) => Math.round(clamp(mu + z * sigma, 0, cap));
  return {
    min: p(-Z_TAIL),
    q1: p(-Z_QUART),
    median: p(0),
    q3: p(Z_QUART),
    max: p(Z_TAIL),
  };
}

export function estimateOutcomes(
  film: Film,
  director: Director,
  rivals: RivalStudio[],
  trends?: GenreTrends,
  franchise?: FranchiseIP,
  brandFx: { opening: number; critic: number } = { opening: 1, critic: 0 },
): OutcomeEstimate {
  const t = TUNING;
  // the shoot's swing is hidden until a test screening reveals it (§5); until
  // then the forecast shows the PLANNED film and a wider band for the unknown
  const revealed = film.deRisking.testScreeningHeld;
  const latent = film.latent ?? computeLatent(film, director, { applyShoot: revealed });
  const { E, A, X } = latent;
  const spread = computeSpread(film, director, franchise);
  // an unrevealed shoot (post, untested) widens the forecast — the reason to test
  const shootUnknown = !!film.shoot && !revealed && !film.latent;
  const sigmaAcclaim = spread.sigmaAcclaim + (shootUnknown ? t.shoot.forecastSigma : 0);
  const sigmaMoney = spread.sigmaMoney + (shootUnknown ? t.shoot.forecastSigma : 0);
  const strategy = film.release?.strategy ?? "wide";
  const season = film.release?.season.season ?? 2;
  // unscheduled films are previewed at a standard-posture campaign
  const hype =
    film.hype ||
    computeHype(
      film,
      film.release?.posture ?? "standard",
      film.marketing || film.budget * 0.4,
      franchise,
    );

  // ----- acclaim
  const bases = acclaimBases(film, director, { E, A, X }, season, strategy, brandFx.critic);
  const crowdBase = clamp(bases.crowd, 0, spread.ceiling);
  const criticBase = clamp(bases.critic, 0, spread.ceiling);
  const crowd = normalFive(crowdBase, sigmaAcclaim * t.crowdRoll.sigmaScale, spread.ceiling);
  const critic = normalFive(criticBase, sigmaAcclaim, spread.ceiling);

  // ----- money: lognormal five-number summary of net profit
  let money: AxisEstimate;
  const costs = film.budget + film.marketing + film.overruns + film.talentCost;
  if (strategy === "streaming") {
    const profit = Math.round(windfallNet(film.budget * t.streamingSaleMult - costs).net);
    money = { min: profit, q1: profit, median: profit, q3: profit, max: profit };
  } else {
    const norm = GENRE_NORMS[film.genre];
    const baseOpening = openingTerms(
      film, rivals, trends, franchise, season, hype, brandFx.opening,
    ).opening;
    const legsFactor = legsMultiple(film, crowdBase, hype, franchise, strategy);

    // profit as a function of the opening noise factor — the same terms
    // rollRelease uses, applying the factor only to opening and recomputing
    // legs/streaming/ancillary downstream
    const moneyAt = (factor: number): number => {
      let opening = baseOpening * factor;
      if (strategy === "platform") opening = Math.min(opening, norm.opening * t.platformOpeningCap);
      const { gross, backendPay } = theatricalTake(film, opening * (1 + legsFactor), crowdBase);
      return windfallNet(gross - backendPay - costs).net;
    };
    const sigmaFactor = sigmaMoney / t.moneySigmaDiv;
    // mean-1 lognormal (release.ts): median sits at e^{−σ²/2}, so the displayed
    // median is the TRUE median and the film no longer beats its own forecast.
    const at = (z: number) =>
      Math.round(moneyAt(Math.exp(z * sigmaFactor - (sigmaFactor * sigmaFactor) / 2)));
    money = {
      min: at(-Z_TAIL),
      q1: at(-Z_QUART),
      median: at(0),
      q3: at(Z_QUART),
      max: at(Z_TAIL),
    };
  }

  // ----- legacy potential (seed band; the final roll adds fixed noise on top)
  const vp = filmVision(film);
  const eligible = vp >= t.vpEligibleAt;
  const seedEst = legacySeedValue(
    film, director, { E, A, critic: criticBase, crowd: crowdBase }, franchise,
  );
  const legacy: AxisEstimate = eligible
    ? normalFive(seedEst, t.legacyFinalSigma, 100)
    : { min: 0, q1: 0, median: 0, q3: 0, max: 0 };

  return { money, crowd, critic, legacy, vision: vp, eligible };
}
