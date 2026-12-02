export type PreviewHabitStatus = "FULL" | "MVE" | "MISSED";

export type PreviewRootCause =
  | "FRICTION"
  | "ENERGY_COLLISION"
  | "GOAL_CONFLICT";

export type PreviewPatchStatus = "OPEN" | "APPLIED" | "VERIFIED";

export type PreviewHabitKey = "strength" | "deepWork" | "reading";

export interface PreviewHabitDefinition {
  id: PreviewHabitKey;
  priorDays: readonly [
    PreviewHabitStatus,
    PreviewHabitStatus,
    PreviewHabitStatus,
    PreviewHabitStatus,
    PreviewHabitStatus,
    PreviewHabitStatus,
  ];
  initialToday: PreviewHabitStatus;
  weeklyTarget: number;
  isPrimaryInvariant?: boolean | undefined;
  invariantMin?: number | undefined;
  krCode: string;
  initialCause: PreviewRootCause;
  initialPatchStatus: PreviewPatchStatus;
}

export const PREVIEW_HABIT_DEFINITIONS: readonly PreviewHabitDefinition[] = [
  {
    id: "strength",
    // 2 completions Mon–Sat + FULL today => 3 / 4 = 75% (anchor minimum 2 satisfied)
    priorDays: ["FULL", "MISSED", "MISSED", "MVE", "MISSED", "MISSED"],
    initialToday: "FULL",
    weeklyTarget: 4,
    isPrimaryInvariant: true,
    invariantMin: 2,
    krCode: "KR 1.1",
    initialCause: "ENERGY_COLLISION",
    initialPatchStatus: "OPEN",
  },
  {
    id: "deepWork",
    // 3 completions Mon–Sat + FULL today => 4 / 5 = 80%
    priorDays: ["FULL", "MISSED", "MVE", "MISSED", "FULL", "MISSED"],
    initialToday: "FULL",
    weeklyTarget: 5,
    krCode: "KR 2.1",
    initialCause: "GOAL_CONFLICT",
    initialPatchStatus: "OPEN",
  },
  {
    id: "reading",
    // 2 completions Mon–Sat + MISSED today => 2 / 4 = 50% (< 70%, shows Law 5 debugger immediately;
    // toggling Today to MVE or FULL lifts it to 3 / 4 = 75% >= 70%)
    priorDays: ["FULL", "MISSED", "MISSED", "MVE", "MISSED", "MISSED"],
    initialToday: "MISSED",
    weeklyTarget: 4,
    krCode: "KR 2.2",
    initialCause: "FRICTION",
    initialPatchStatus: "OPEN",
  },
] as const;

export const TOUGH_WEEK_TODAY_OVERRIDE: Record<
  PreviewHabitKey,
  PreviewHabitStatus
> = {
  strength: "MVE",
  deepWork: "MISSED",
  reading: "MISSED",
};

export const WORKOUT_BLOCK = {
  startMin: 18 * 60,
  endMin: 19 * 60,
  label: "18:00–19:00",
} as const;

export const DEEP_WORK_SCENARIOS = {
  conflict: {
    startMin: 19 * 60 + 5,
    endMin: 20 * 60 + 20,
    label: "19:05–20:20",
  },
  aligned: {
    startMin: 19 * 60 + 30,
    endMin: 20 * 60 + 45,
    label: "19:30–20:45",
  },
} as const;

export function isHabitCompleted(status: PreviewHabitStatus): boolean {
  return status === "FULL" || status === "MVE";
}

export function countCompletedDays(
  days: readonly PreviewHabitStatus[],
): number {
  let completed = 0;
  for (const status of days) {
    if (isHabitCompleted(status)) {
      completed += 1;
    }
  }
  return completed;
}

/** Compute clamped 0..100% weekly habit completion rate counting both FULL and MVE. */
export function computeHabitRatePct(
  days: readonly PreviewHabitStatus[],
  weeklyTarget: number,
): number {
  if (weeklyTarget <= 0) {
    return 0;
  }
  const completed = countCompletedDays(days);
  return Math.min(100, Math.round((completed / weeklyTarget) * 100));
}

/** Count trailing consecutive FULL or MVE days ending on the latest day. */
export function computeHabitStreak(
  days: readonly PreviewHabitStatus[],
): number {
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    const day = days[i];
    if (day && isHabitCompleted(day)) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

/** Law 5: any habit below 70% triggers a mandatory cause + system patch in the weekly review. */
export function isBelowRule70(ratePct: number): boolean {
  return ratePct < 70;
}

export interface OrthogonalityCheckResult {
  violated: boolean;
  gapMinutes: number;
  reason: "overlap" | "buffer" | "ok";
}

/**
 * Law 3: A HIGH-energy DEEP_WORK block requires >= 15 minutes of recovery buffer
 * after a HIGH-energy PHYSICAL block and must not overlap.
 */
export function computeOrthogonalityViolation(
  workoutEndMin: number,
  deepWorkStartMin: number,
): OrthogonalityCheckResult {
  const gapMinutes = deepWorkStartMin - workoutEndMin;
  if (gapMinutes < 0) {
    return { violated: true, gapMinutes, reason: "overlap" };
  }
  if (gapMinutes < 15) {
    return { violated: true, gapMinutes, reason: "buffer" };
  }
  return { violated: false, gapMinutes, reason: "ok" };
}

/** Advance a System-Patch through OPEN -> APPLIED -> VERIFIED -> OPEN. */
export function nextPatchStatus(
  status: PreviewPatchStatus,
): PreviewPatchStatus {
  if (status === "OPEN") {
    return "APPLIED";
  }
  if (status === "APPLIED") {
    return "VERIFIED";
  }
  return "OPEN";
}
