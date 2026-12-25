import { TUNING } from "./tuning";
import type { DeRiskingState, Film, ReleaseStrategy, VisionEntry } from "./types";

/**
 * Vision Preservation is an append-only ledger: every hit has a name the UI
 * can show. The number is always derived from the entries, never stored.
 */
export function visionScore(ledger: VisionEntry[]): number {
  const total = ledger.reduce<number>((sum, e) => sum + e.delta, TUNING.vpStart);
  return Math.min(110, Math.max(0, total));
}

export function filmVision(film: Film): number {
  return Math.min(100, visionScore(film.visionLedger));
}

/** 0..1 scale factor applied to the legacy seed above the hard gate */
export function legacyGate(vp: number): number {
  if (vp < TUNING.vpEligibleAt) return 0;
  return (Math.min(100, vp) - TUNING.vpEligibleAt) / (100 - TUNING.vpEligibleAt);
}

/** the hits that locking a release date adds to the ledger */
export function releaseVisionHits(
  film: Film,
  dr: DeRiskingState,
  strategy: ReleaseStrategy,
): VisionEntry[] {
  const t = TUNING;
  const hits: VisionEntry[] = [];
  if (dr.notesImplemented === "minor") hits.push({ label: "Test-screening notes (minor)", delta: t.vpNotesMinor });
  if (dr.notesImplemented === "major") hits.push({ label: "Test-screening recut (major)", delta: t.vpNotesMajor });
  if (dr.studioReshoots) hits.push({ label: "Studio reshoots", delta: t.vpStudioReshoots });
  if (dr.focusMarketing) hits.push({ label: "Focus-grouped marketing", delta: t.vpFocusMarketing });
  if (strategy === "streaming") hits.push({ label: "Sold to streaming", delta: t.vpStreamingDump });

  // final cut honoured: granted, and the cut was never touched
  const finalCut = film.demands.some((d) => d.granted && d.demand.kind === "final-cut");
  if (finalCut && dr.notesImplemented === "none" && !dr.studioReshoots) {
    hits.push({ label: "Final cut honoured", delta: t.vpFinalCutHonoured });
  }
  return hits;
}

/** VP cost of the Nth rewrite pass (1-based) */
export function rewriteVisionDelta(passNo: number, byFixer: boolean): number {
  const idx = Math.min(passNo - 1, TUNING.vpRewrite.length - 1);
  return TUNING.vpRewrite[idx] + (byFixer ? TUNING.vpFixerExtra : 0);
}
