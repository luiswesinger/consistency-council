import {
  type DayOfWeek,
  type ExportBundle,
  ExportBundleSchema,
  type IsoDate,
  type IsoWeekId,
  type LegacyPrototypeExport,
  LegacyPrototypeExportSchema,
  type SystemPatchItem,
  type SystemSpec,
  type TimeHhmm,
  type WeeklyBlock,
  type WeeklyReviewRecord,
  type WeeklySummary,
} from "@coherence/contracts";
import { ApiClientError } from "../../lib/api-client.js";

export const DEFAULT_TRACKING_TIMEZONE = "Europe/Berlin";
export const CAL_START_MIN = 7 * 60;
export const CAL_END_MIN = 22 * 60 + 30;
export const PX_PER_HOUR = 44;

export const WEEKDAY_CODES: readonly DayOfWeek[] = [
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN",
] as const;

const MS_PER_DAY = 86_400_000;

function formatUtcIsoDate(dt: Date): IsoDate {
  const year = String(dt.getUTCFullYear()).padStart(4, "0");
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseIsoDateParts(isoDate: IsoDate): {
  year: number;
  month: number;
  day: number;
} {
  const parts = isoDate.split("-").map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return { year, month, day };
}

function formatInTimezone(tz: string, instant: Date): IsoDate {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(instant);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  if (!year || !month || !day) {
    throw new RangeError(`Cannot format instant in timezone '${tz}'.`);
  }
  return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export function resolveLocalTodayIso(
  timeZone?: string | undefined,
  now?: Date | undefined,
): IsoDate {
  const instant = now && !Number.isNaN(now.getTime()) ? now : new Date();
  const candidate =
    typeof timeZone === "string" && timeZone.trim().length > 0
      ? timeZone.trim()
      : DEFAULT_TRACKING_TIMEZONE;

  try {
    return formatInTimezone(candidate, instant);
  } catch {
    try {
      return formatInTimezone(DEFAULT_TRACKING_TIMEZONE, instant);
    } catch {
      const y = String(instant.getFullYear()).padStart(4, "0");
      const m = String(instant.getMonth() + 1).padStart(2, "0");
      const d = String(instant.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }
}

export function shiftIsoDate(isoDate: IsoDate, deltaDays: number): IsoDate {
  const { year, month, day } = parseIsoDateParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day + Math.trunc(deltaDays)));
  return formatUtcIsoDate(dt);
}

export function formatHumanIsoDate(
  isoDate: IsoDate,
  localeTag: string,
): string {
  const { year, month, day } = parseIsoDateParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.toLocaleDateString(localeTag, {
    timeZone: "UTC",
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}

export function currentIsoWeekId(isoDate: IsoDate): IsoWeekId {
  const { year, month, day } = parseIsoDateParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const isoDay = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - isoDay);
  const isoYear = dt.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const dayOfYear =
    Math.floor((dt.getTime() - yearStart.getTime()) / MS_PER_DAY) + 1;
  const isoWeek = Math.ceil(dayOfYear / 7);
  return `${String(isoYear).padStart(4, "0")}-W${String(isoWeek).padStart(2, "0")}`;
}

export function getIsoWeekDates(weekId: IsoWeekId): IsoDate[] {
  const match = /^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/.exec(weekId);
  if (!match) {
    return [];
  }
  const isoYear = Number(match[1]);
  const isoWeek = Number(match[2]);
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4IsoDay = jan4.getUTCDay() || 7;
  const monday = new Date(
    Date.UTC(isoYear, 0, 4 - (jan4IsoDay - 1) + (isoWeek - 1) * 7),
  );
  const mondayIso = formatUtcIsoDate(monday);
  return Array.from({ length: 7 }, (_, i) => shiftIsoDate(mondayIso, i));
}

export function shiftIsoWeekId(
  weekId: IsoWeekId,
  deltaWeeks: number,
): IsoWeekId {
  const dates = getIsoWeekDates(weekId);
  const monday = dates[0];
  if (!monday) {
    return weekId;
  }
  return currentIsoWeekId(shiftIsoDate(monday, Math.trunc(deltaWeeks) * 7));
}

export function compareKrId(a: string, b: string): number {
  const cleanA = a.replace(/^KR\s+/i, "");
  const cleanB = b.replace(/^KR\s+/i, "");
  const partsA = cleanA.split(".").map((n) => Number.parseInt(n, 10));
  const partsB = cleanB.split(".").map((n) => Number.parseInt(n, 10));
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i += 1) {
    const numA = partsA[i] ?? 0;
    const numB = partsB[i] ?? 0;
    if (Number.isNaN(numA) || Number.isNaN(numB)) {
      return a.localeCompare(b);
    }
    if (numA !== numB) {
      return numA - numB;
    }
  }
  return a.localeCompare(b);
}

export function timeToMin(hhmm: string): number {
  const parts = hhmm.split(":");
  const hours = Number(parts[0] ?? 0);
  const mins = Number(parts[1] ?? 0);
  return hours * 60 + mins;
}

export function minToTime(totalMin: number): TimeHhmm {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function snap15(mins: number): number {
  return Math.round(mins / 15) * 15;
}

export function computeDraggedStartMin(
  pointerClientY: number,
  colTopPx: number,
  grabOffsetPx: number,
  durationMin: number,
): number {
  const blockTopRelY = pointerClientY - colTopPx - grabOffsetPx;
  const rawMin = CAL_START_MIN + (blockTopRelY / PX_PER_HOUR) * 60;
  const snapped = snap15(rawMin);
  const maxStart = Math.max(CAL_START_MIN, CAL_END_MIN - durationMin);
  return Math.max(CAL_START_MIN, Math.min(maxStart, snapped));
}

export type ScheduleIssue =
  | { kind: "min_duration"; conflictBlockId: string }
  | { kind: "overlap"; conflictBlockId: string }
  | { kind: "law3_orthogonality"; conflictBlockId: string };

export function validateSchedulePlacement(
  allBlocks: readonly WeeklyBlock[],
  candidate: WeeklyBlock,
): ScheduleIssue | null {
  const candDuration =
    timeToMin(candidate.end_time) - timeToMin(candidate.start_time);
  if (candDuration < 15) {
    return { kind: "min_duration", conflictBlockId: candidate.id };
  }

  const sameDay = [
    ...allBlocks.filter(
      (b) => b.day === candidate.day && b.id !== candidate.id,
    ),
    candidate,
  ].sort((a, b) => timeToMin(a.start_time) - timeToMin(b.start_time));

  for (let i = 1; i < sameDay.length; i += 1) {
    const prev = sameDay[i - 1];
    const curr = sameDay[i];
    if (!prev || !curr) continue;
    const prevEnd = timeToMin(prev.end_time);
    const currStart = timeToMin(curr.start_time);

    if (currStart < prevEnd) {
      const otherId = prev.id === candidate.id ? curr.id : prev.id;
      return { kind: "overlap", conflictBlockId: otherId };
    }

    if (
      prev.category === "PHYSICAL" &&
      prev.energy_level === "HIGH" &&
      curr.category === "DEEP_WORK" &&
      curr.energy_level === "HIGH" &&
      currStart - prevEnd < 15
    ) {
      const otherId = prev.id === candidate.id ? curr.id : prev.id;
      return { kind: "law3_orthogonality", conflictBlockId: otherId };
    }
  }

  return null;
}

export type ScheduleAdvisory =
  | {
      kind: "ultradian_gap";
      day: DayOfWeek;
      firstBlockId: string;
      secondBlockId: string;
      gapMin: number;
    }
  | {
      kind: "weekly_load_exceeded";
      scheduledHours: number;
      budgetHours: number;
    }
  | {
      kind: "late_evening_high";
      day: DayOfWeek;
      blockId: string;
      startTime: TimeHhmm;
    };

function isHighCognitive(block: WeeklyBlock): boolean {
  return (
    block.energy_level === "HIGH" &&
    (block.category === "DEEP_WORK" || block.category === "ACADEMIC")
  );
}

export function computeScheduleAdvisories(
  spec: SystemSpec,
): ScheduleAdvisory[] {
  const advisories: ScheduleAdvisory[] = [];
  const byDay = new Map<DayOfWeek, WeeklyBlock[]>();
  let totalMin = 0;

  for (const blk of spec.weekly_schedule) {
    totalMin += Math.max(
      0,
      timeToMin(blk.end_time) - timeToMin(blk.start_time),
    );
    const list = byDay.get(blk.day) ?? [];
    list.push(blk);
    byDay.set(blk.day, list);

    if (blk.energy_level === "HIGH" && timeToMin(blk.start_time) >= 21 * 60) {
      advisories.push({
        kind: "late_evening_high",
        day: blk.day,
        blockId: blk.id,
        startTime: blk.start_time,
      });
    }
  }

  for (const [day, blocks] of byDay.entries()) {
    const ordered = [...blocks].sort(
      (a, b) => timeToMin(a.start_time) - timeToMin(b.start_time),
    );
    for (let i = 1; i < ordered.length; i += 1) {
      const prev = ordered[i - 1];
      const curr = ordered[i];
      if (!prev || !curr) continue;
      const gap = timeToMin(curr.start_time) - timeToMin(prev.end_time);
      if (
        isHighCognitive(prev) &&
        isHighCognitive(curr) &&
        gap >= 0 &&
        gap < 15
      ) {
        advisories.push({
          kind: "ultradian_gap",
          day,
          firstBlockId: prev.id,
          secondBlockId: curr.id,
          gapMin: gap,
        });
      }
    }
  }

  const budgetHours =
    spec.system_state.weekly_load_hours ??
    spec.system_state.academic_load_hours_per_week;
  if (budgetHours !== undefined && budgetHours > 0) {
    const scheduledHours = Math.round((totalMin / 60) * 10) / 10;
    if (scheduledHours > budgetHours) {
      advisories.push({
        kind: "weekly_load_exceeded",
        scheduledHours,
        budgetHours,
      });
    }
  }

  return advisories;
}

export function findKrDependencies(
  spec: SystemSpec,
  krId: string,
): {
  habitIds: string[];
  blockIds: string[];
  isLastKrInObjective: boolean;
} {
  const habitIds = spec.atomic_habits
    .filter((h) => h.parent_kr === krId)
    .map((h) => h.id);
  const blockIds = spec.weekly_schedule
    .filter((b) => b.parent_kr === krId)
    .map((b) => b.id);
  const ownerObj = spec.objectives.find((o) =>
    o.key_results.some((kr) => kr.id === krId),
  );
  const isLastKrInObjective = ownerObj
    ? ownerObj.key_results.length <= 1
    : false;

  return { habitIds, blockIds, isLastKrInObjective };
}

export function findHabitDependencies(
  spec: SystemSpec,
  habitId: string,
): {
  isPrimaryInvariant: boolean;
  isLastHabit: boolean;
} {
  return {
    isPrimaryInvariant:
      spec.system_state.primary_invariant?.habit_id === habitId,
    isLastHabit: spec.atomic_habits.length <= 1,
  };
}

export function nextAvailableId(
  existingIds: readonly string[],
  prefix: string,
  pad = 2,
): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped}(\\d+)$`);
  let maxNum = 0;
  for (const id of existingIds) {
    const match = pattern.exec(id);
    if (match?.[1]) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(pad, "0")}`;
}

export function nextAvailableKrId(
  existingKrIds: readonly string[],
  objectiveId: string,
): string {
  const objNumMatch = /^O(\d+)$/.exec(objectiveId);
  const objNum = objNumMatch?.[1] ?? "1";
  const prefix = `KR ${objNum}.`;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped}(\\d+)$`);
  let maxMinor = 0;
  for (const id of existingKrIds) {
    const match = pattern.exec(id);
    if (match?.[1]) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxMinor) {
        maxMinor = n;
      }
    }
  }
  return `${prefix}${maxMinor + 1}`;
}

export function computeMveSharePct(
  fullCount: number,
  mveCount: number,
): number | null {
  const total = fullCount + mveCount;
  if (total <= 0) {
    return null;
  }
  return Math.round((mveCount / total) * 100);
}

export interface PatchEmpiricalDelta {
  baselineRatePct: number | null;
  nextWeekId: IsoWeekId;
  nextRatePct: number | null;
  deltaPct: number | null;
}

function findHabitRateInWeek(
  weekId: IsoWeekId,
  habitId: string,
  reviews: readonly WeeklyReviewRecord[],
  currentSummary?: WeeklySummary | undefined,
): number | null {
  if (currentSummary && currentSummary.weekId === weekId) {
    const matched = currentSummary.habitRates.find(
      (h) => h.habitId === habitId,
    );
    if (matched) {
      return matched.ratePct;
    }
  }
  const rev = reviews.find((r) => r.weekId === weekId);
  const matched = rev?.payload.habitRates.find((h) => h.habitId === habitId);
  return matched ? matched.ratePct : null;
}

export function computePatchEmpiricalDelta(
  patch: SystemPatchItem,
  reviews: readonly WeeklyReviewRecord[],
  currentSummary?: WeeklySummary | undefined,
): PatchEmpiricalDelta {
  const nextWeekId = shiftIsoWeekId(patch.weekId, 1);
  const baselineRatePct = findHabitRateInWeek(
    patch.weekId,
    patch.habitId,
    reviews,
    currentSummary,
  );
  const nextRatePct = findHabitRateInWeek(
    nextWeekId,
    patch.habitId,
    reviews,
    currentSummary,
  );
  const deltaPct =
    baselineRatePct !== null && nextRatePct !== null
      ? Math.round((nextRatePct - baselineRatePct) * 10) / 10
      : null;

  return {
    baselineRatePct,
    nextWeekId,
    nextRatePct,
    deltaPct,
  };
}

export type ParsedImportResult =
  | {
      ok: true;
      bundle: ExportBundle | LegacyPrototypeExport;
      summary: {
        kind: "v2" | "legacy";
        cycleId: string;
        dailyLogsCount: number;
        antiGoalLogsCount: number;
        weeklyReviewsCount: number;
        systemPatchesCount: number;
      };
    }
  | {
      ok: false;
      error: string;
    };

export function parseImportJsonText(rawText: string): ParsedImportResult {
  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawText);
  } catch {
    return { ok: false, error: "Invalid JSON syntax." };
  }

  const v2 = ExportBundleSchema.safeParse(rawJson);
  if (v2.success) {
    return {
      ok: true,
      bundle: v2.data,
      summary: {
        kind: "v2",
        cycleId: v2.data.spec.system_state.cycle_id,
        dailyLogsCount: v2.data.dailyLogs.length,
        antiGoalLogsCount: v2.data.antiGoalLogs.length,
        weeklyReviewsCount: v2.data.weeklyReviews.length,
        systemPatchesCount: v2.data.systemPatches.length,
      },
    };
  }

  const legacy = LegacyPrototypeExportSchema.safeParse(rawJson);
  if (legacy.success) {
    return {
      ok: true,
      bundle: legacy.data,
      summary: {
        kind: "legacy",
        cycleId: legacy.data.spec.system_state.cycle_id,
        dailyLogsCount: legacy.data.daily_logs.length,
        antiGoalLogsCount: legacy.data.anti_goal_logs.length,
        weeklyReviewsCount: legacy.data.weekly_reviews.length,
        systemPatchesCount: legacy.data.system_patches.length,
      },
    };
  }

  const firstIssue = v2.error.issues[0];
  const issueDetail = firstIssue
    ? `${firstIssue.path.join(".") || "root"}: ${firstIssue.message}`
    : "Schema validation failed.";
  return { ok: false, error: issueDetail };
}

export function buildTodayDraftKey(logDate: IsoDate, habitId: string): string {
  return `${logDate}:${habitId}`;
}

export function formatApiError(err: unknown, fallback: string): string {
  if (!(err instanceof ApiClientError)) {
    return err instanceof Error ? err.message : fallback;
  }

  if (Array.isArray(err.details) && err.details.length > 0) {
    const lines = err.details
      .slice(0, 3)
      .map((item) => {
        if (item && typeof item === "object" && "message" in item) {
          const msg = (item as { message?: unknown }).message;
          const path =
            "path" in item && Array.isArray((item as { path?: unknown }).path)
              ? (item as { path: unknown[] }).path.join(".")
              : "";
          if (typeof msg === "string") {
            return path ? `${path}: ${msg}` : msg;
          }
        }
        return null;
      })
      .filter((s): s is string => s !== null);
    if (lines.length > 0) {
      return `${err.message} (${lines.join("; ")})`;
    }
  }

  return err.message;
}
