import { prestigeTier, productionSlots } from "./score";
import { GENRE_NORMS, TUNING } from "./tuning";
import type { DeRiskingState, Director, Film, GameState, Posture } from "./types";

/**
 * The credit facility. Debt is just the red side of the cash number: any spend
 * is legal while it stays above -creditLimit, and the drawn amount accrues
 * interest each season. Bankruptcy fires only when the seasonal tick itself
 * pushes past the limit.
 */
export function creditLimit(state: GameState): number {
  const c = TUNING.credit;
  const tier = prestigeTier(state.studio.legacyPoints);
  const hasScheduled = state.studio.filmIds.some(
    (id) => state.films[id]?.stage === "scheduled",
  );
  return c.base + c.perTier * (tier - 1) + (hasScheduled ? c.scheduledCollateral : 0);
}

export function creditLeft(state: GameState): number {
  return Math.round((state.studio.cash + creditLimit(state)) * 10) / 10;
}

export function canAfford(state: GameState, cost: number): boolean {
  return state.studio.cash - cost >= -creditLimit(state);
}

export function interestDue(state: GameState): number {
  if (state.studio.cash >= 0) return 0;
  return Math.round(Math.abs(state.studio.cash) * TUNING.credit.interest * 10) / 10;
}

// ---------------------------------------------------------------------------
// Commitments: what a film has cost and what it will still cost, so the
// all-in number is on screen BEFORE money is spent.

export interface Commitments {
  /** already out the door: script + fees + salaries + overruns */
  committed: number;
  /** projected remaining spend to get the film released */
  stillToPay: number;
  allIn: number;
  /** cash after paying the rest (negative = credit usage) */
  cashAfter: number;
}

/** projected production budget for a film that hasn't set one yet */
export function projectedBudget(film: Film): number {
  const norm = GENRE_NORMS[film.genre].budget;
  const floor = film.demands.find(
    (d) => d.granted && d.demand.kind === "budget-floor",
  )?.demand.budgetFloor;
  return Math.max(film.budget || norm, floor ?? 0);
}

/** granted craft demands with price tags land on the production bill */
export function demandCosts(film: Film): number {
  return film.demands.reduce((s, d) => s + (d.granted ? d.demand.effects?.cost ?? 0 : 0), 0);
}

/** everything paid when a release date is locked */
export function releaseCost(
  film: Film,
  dr: DeRiskingState,
  posture: Posture,
  marketing: number,
): number {
  const t = TUNING;
  let cost = marketing * t.hype.postureCost[posture];
  if (dr.testScreeningHeld) cost += t.testScreeningCost;
  if (dr.notesImplemented === "minor") cost += t.notesCost.minor;
  if (dr.notesImplemented === "major") cost += t.notesCost.major;
  if (dr.studioReshoots) cost += Math.round(film.budget * t.reshootsBudgetPct * 10) / 10;
  if (dr.focusMarketing) cost += Math.round(marketing * t.focusMarketingPct * 10) / 10;
  return Math.round(cost * 10) / 10;
}

export function overheadDue(legacyPoints: number): number {
  return (
    TUNING.overheadPerSeason +
    (productionSlots(legacyPoints) - 1) * TUNING.overheadPerExtraSlot +
    (prestigeTier(legacyPoints) - 1) * TUNING.overheadPerTier
  );
}

/** loyalty pays: people cut their rate for studios they trust */
export function directorFee(state: GameState, director: Director): number {
  const fam = state.studio.familiarity[director.id] ?? 0;
  return fam > TUNING.contracts.troupeFamiliarity
    ? Math.round(director.salary * 0.95 * 10) / 10
    : director.salary;
}

export function estimateCommitments(
  state: GameState,
  film: Film,
  overrides?: { budget?: number; marketing?: number; extraTalent?: number },
): Commitments {
  const spent = film.stage === "development" ? 0 : film.budget;
  const released = film.stage === "scheduled" || film.stage === "released";
  const committed =
    Math.round((film.talentCost + film.overruns + spent + (released ? film.marketing : 0)) * 10) / 10;
  const budget = overrides?.budget ?? projectedBudget(film);
  const marketing = overrides?.marketing ?? Math.round(budget * 0.4);

  let stillToPay = overrides?.extraTalent ?? 0;
  switch (film.stage) {
    case "development":
      stillToPay += budget + demandCosts(film) + marketing;
      break;
    case "production":
    case "post":
      stillToPay += marketing;
      break;
    default:
      break; // scheduled/released: everything is spent
  }
  stillToPay = Math.round(stillToPay * 10) / 10;

  return {
    committed,
    stillToPay,
    allIn: Math.round((committed + stillToPay) * 10) / 10,
    cashAfter: Math.round((state.studio.cash - stillToPay) * 10) / 10,
  };
}

/** rough all-in cost of a script before it's even optioned (for market cards) */
export function scriptAllIn(genre: Film["genre"], askingPrice: number): number {
  const norm = GENRE_NORMS[genre];
  // price + typical director/cast fees (~30% of budget) + budget + marketing
  return Math.round(askingPrice + norm.budget * (1 + 0.3 + 0.4));
}
