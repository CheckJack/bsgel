import type { PerformanceGoalStatusValue } from "@/lib/performance/constants";

export function goalProgressPercent(current: number, target: number) {
  if (!Number.isFinite(current) || !Number.isFinite(target) || target <= 0) {
    return 0;
  }
  return Math.round((current / target) * 1000) / 10;
}

/**
 * Derive status from progress + timeline when no manual override is set.
 */
export function computeGoalStatus(opts: {
  current: number;
  target: number;
  startDate: Date;
  endDate: Date;
  now?: Date;
}): PerformanceGoalStatusValue {
  const now = opts.now || new Date();
  const target = opts.target;
  const current = opts.current;
  const pct = target > 0 ? current / target : 0;

  if (pct >= 1) return "COMPLETED";

  const start = opts.startDate.getTime();
  const end = opts.endDate.getTime();
  const t = now.getTime();

  if (t > end) return "MISSED";

  const span = Math.max(end - start, 1);
  const elapsed = Math.min(Math.max(t - start, 0), span);
  const expected = elapsed / span;

  // Behind expected pace by more than 15 percentage points → at risk
  if (pct + 0.15 < expected) return "AT_RISK";
  return "ON_TRACK";
}

export function resolveGoalStatus(opts: {
  current: number;
  target: number;
  startDate: Date;
  endDate: Date;
  statusOverride?: PerformanceGoalStatusValue | null;
}): PerformanceGoalStatusValue {
  if (opts.statusOverride) return opts.statusOverride;
  return computeGoalStatus(opts);
}
