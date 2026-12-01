import {
  type AtomicHabit,
  type DayOfWeek,
  type ExecutionStatus,
  type ExportBundle,
  ExportBundleSchema,
  type GetDailyResponse,
  type HabitDailyItem,
  type HabitTelemetry,
  type IsoDate,
  type IsoWeekId,
  type LegacyPrototypeExport,
  LegacyPrototypeExportSchema,
  type Locale,
  type LogAntiGoalBody,
  type PrimaryInvariantConfig,
  type RootCause,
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

export function resolveWeekAnchorDate(
  selectedWeekId: IsoWeekId,
  localTodayIso: IsoDate,
): IsoDate {
  if (selectedWeekId === currentIsoWeekId(localTodayIso)) {
    return localTodayIso;
  }
  const dates = getIsoWeekDates(selectedWeekId);
  return dates[0] ?? localTodayIso;
}

export interface DayLockState {
  isPast: boolean;
  isToday: boolean;
  isLocked: boolean;
  isDimmed: boolean;
}

export function getDayLockState({
  isoDate,
  localTodayIso,
  selectedWeekId,
  currentWeekId,
  unlockedDates,
}: {
  isoDate: IsoDate | undefined;
  localTodayIso: IsoDate;
  selectedWeekId: IsoWeekId;
  currentWeekId: IsoWeekId;
  unlockedDates?: Readonly<Record<string, boolean>> | undefined;
}): DayLockState {
  const isToday = Boolean(isoDate && isoDate === localTodayIso);
  const isPast = Boolean(isoDate && isoDate < localTodayIso);
  const isHistoricalWeek = selectedWeekId < currentWeekId;
  const isManuallyUnlocked = Boolean(isoDate && unlockedDates?.[isoDate]);
  const isLocked = isPast && !isHistoricalWeek && !isManuallyUnlocked;
  return {
    isPast,
    isToday,
    isLocked,
    isDimmed: isLocked,
  };
}

function formatMinutesInTimezone(tz: string, instant: Date): number {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(instant);
  const hourStr = parts.find((p) => p.type === "hour")?.value;
  const minStr = parts.find((p) => p.type === "minute")?.value;
  if (!hourStr || !minStr) {
    throw new RangeError(`Cannot format time in timezone '${tz}'.`);
  }
  const hour = Number.parseInt(hourStr, 10) % 24;
  const minute = Number.parseInt(minStr, 10);
  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    throw new RangeError(`Invalid time parts in timezone '${tz}'.`);
  }
  return hour * 60 + minute;
}

export function resolveLocalMinutesOfDay(
  timeZone?: string | undefined,
  now?: Date | undefined,
): number {
  const instant = now && !Number.isNaN(now.getTime()) ? now : new Date();
  const candidate =
    typeof timeZone === "string" && timeZone.trim().length > 0
      ? timeZone.trim()
      : DEFAULT_TRACKING_TIMEZONE;

  try {
    return formatMinutesInTimezone(candidate, instant);
  } catch {
    try {
      return formatMinutesInTimezone(DEFAULT_TRACKING_TIMEZONE, instant);
    } catch {
      return instant.getHours() * 60 + instant.getMinutes();
    }
  }
}

export function computeNowLineTopPx(nowMin: number): number | null {
  if (nowMin < CAL_START_MIN || nowMin > CAL_END_MIN) {
    return null;
  }
  return ((nowMin - CAL_START_MIN) / 60) * PX_PER_HOUR;
}

export function computeResizedEndMin(
  pointerClientY: number,
  colTopPx: number,
  blockStartMin: number,
): number {
  const relY = pointerClientY - colTopPx;
  const rawMin = CAL_START_MIN + (relY / PX_PER_HOUR) * 60;
  const snapped = snap15(rawMin);
  const minEnd = Math.min(CAL_END_MIN, blockStartMin + 15);
  return Math.max(minEnd, Math.min(CAL_END_MIN, snapped));
}

export interface WeeklyScheduledLoad {
  scheduledMinutes: number;
  scheduledHours: number;
  budgetHours: number | null;
  isOverBudget: boolean;
}

export function computeWeeklyScheduledLoad(
  spec: SystemSpec,
): WeeklyScheduledLoad {
  let scheduledMinutes = 0;
  for (const blk of spec.weekly_schedule) {
    scheduledMinutes += Math.max(
      0,
      timeToMin(blk.end_time) - timeToMin(blk.start_time),
    );
  }
  const scheduledHours = Math.round((scheduledMinutes / 60) * 10) / 10;
  const rawBudget =
    spec.system_state.weekly_load_hours ??
    spec.system_state.academic_load_hours_per_week;
  const budgetHours =
    rawBudget !== undefined && rawBudget > 0 ? rawBudget : null;
  const isOverBudget = budgetHours !== null && scheduledHours > budgetHours;

  return {
    scheduledMinutes,
    scheduledHours,
    budgetHours,
    isOverBudget,
  };
}

export function resolveBlockDayStatus(
  block: WeeklyBlock,
  habits: readonly HabitDailyItem[],
  dayIdx: number,
): ExecutionStatus | null {
  if (dayIdx < 0 || dayIdx >= 7) {
    return null;
  }
  const matching = habits.filter((h) => h.parent_kr === block.parent_kr);
  if (matching.length === 0) {
    return null;
  }
  const normTitle = block.title.toLowerCase();
  const preferred =
    matching.find((h) => {
      const habitName = h.name.toLowerCase();
      const firstWord = habitName.split(/\s+/)[0] ?? "";
      return (
        normTitle.includes(habitName) ||
        habitName.includes(normTitle) ||
        (firstWord.length >= 3 && normTitle.includes(firstWord))
      );
    }) ?? matching[0];
  return preferred?.weekDays[dayIdx] ?? null;
}

export function buildDuplicateBlockDraft(
  allBlocks: readonly WeeklyBlock[],
  sourceBlock: WeeklyBlock,
  copySuffix = "(Copy)",
): WeeklyBlock {
  const newId = nextAvailableId(
    allBlocks.map((b) => b.id),
    "BLK-",
  );
  const durationMin = Math.max(
    15,
    timeToMin(sourceBlock.end_time) - timeToMin(sourceBlock.start_time),
  );
  const titleBase = sourceBlock.title.trim();
  const suffix = copySuffix.trim();
  const duplicateTitle = (
    suffix && !titleBase.endsWith(suffix) ? `${titleBase} ${suffix}` : titleBase
  )
    .trim()
    .slice(0, 160);

  const sourceDayIdx = WEEKDAY_CODES.indexOf(sourceBlock.day);
  const orderedDays: DayOfWeek[] = [];
  for (let offset = 1; offset <= WEEKDAY_CODES.length; offset += 1) {
    const idx = (Math.max(sourceDayIdx, 0) + offset) % 7;
    const dayCode = WEEKDAY_CODES[idx];
    if (dayCode) {
      orderedDays.push(dayCode);
    }
  }

  const sourceStartMin = Math.max(
    CAL_START_MIN,
    Math.min(CAL_END_MIN - durationMin, timeToMin(sourceBlock.start_time)),
  );

  // First try the same time slot on subsequent days (including wrapping back to source day)
  for (const dayCode of orderedDays) {
    const candidate: WeeklyBlock = {
      ...sourceBlock,
      id: newId,
      title: duplicateTitle,
      day: dayCode,
      start_time: minToTime(sourceStartMin),
      end_time: minToTime(sourceStartMin + durationMin),
    };
    if (validateSchedulePlacement(allBlocks, candidate) === null) {
      return candidate;
    }
  }

  // Next scan 15-minute slots across days starting from source day
  const startOrderedDays: DayOfWeek[] = [
    sourceBlock.day,
    ...orderedDays.filter((d) => d !== sourceBlock.day),
  ];
  for (const dayCode of startOrderedDays) {
    for (
      let startMin = CAL_START_MIN;
      startMin + durationMin <= CAL_END_MIN;
      startMin += 15
    ) {
      const candidate: WeeklyBlock = {
        ...sourceBlock,
        id: newId,
        title: duplicateTitle,
        day: dayCode,
        start_time: minToTime(startMin),
        end_time: minToTime(startMin + durationMin),
      };
      if (validateSchedulePlacement(allBlocks, candidate) === null) {
        return candidate;
      }
    }
  }

  return {
    ...sourceBlock,
    id: newId,
    title: duplicateTitle,
  };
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

  for (const blk of spec.weekly_schedule) {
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

  const load = computeWeeklyScheduledLoad(spec);
  if (load.isOverBudget && load.budgetHours !== null) {
    advisories.push({
      kind: "weekly_load_exceeded",
      scheduledHours: load.scheduledHours,
      budgetHours: load.budgetHours,
    });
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

export function hasHabitDesignDetails(habit: AtomicHabit): boolean {
  return (
    habit.trigger.trim().length > 0 ||
    habit.action.trim().length > 0 ||
    habit.mve.trim().length > 0 ||
    habit.friction_design.trim().length > 0
  );
}

export function removeHabitFromSpec(
  spec: SystemSpec,
  habitId: string,
): SystemSpec {
  const remainingHabits = spec.atomic_habits.filter((h) => h.id !== habitId);
  const clearInvariant =
    spec.system_state.primary_invariant?.habit_id === habitId;
  const nextSystemState = { ...spec.system_state };
  if (clearInvariant) {
    delete nextSystemState.primary_invariant;
  }
  return {
    ...spec,
    system_state: nextSystemState,
    atomic_habits: remainingHabits,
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

export function resolveHabitEditableNote(
  habit: Pick<
    HabitDailyItem,
    "todayIsAutoMissed" | "todayNote" | "todayStatus"
  >,
): string {
  if (
    habit.todayIsAutoMissed ||
    (habit.todayNote === "auto-missed" && habit.todayStatus === "MISSED")
  ) {
    return "";
  }
  return habit.todayNote;
}

export type WeeklyReviewStep = 1 | 2 | 3 | 4;
export type ReviewStepStatus = "pending" | "active" | "done" | "attention";

export interface SkippedHabitDraft {
  skipped: boolean;
  reason: string;
}

export function getHabitsNeedingDebug(
  habitRates: readonly HabitTelemetry[],
): HabitTelemetry[] {
  return habitRates.filter((h) => h.ratePct < 70);
}

export function countValidReviewDiagnostics(
  habitsNeedingDebug: readonly HabitTelemetry[],
  diagDrafts: Readonly<
    Record<string, { rootCause: RootCause; systemPatch: string }>
  >,
  skippedDrafts: Readonly<Record<string, SkippedHabitDraft>> = {},
): number {
  let validCount = 0;
  for (const h of habitsNeedingDebug) {
    if (skippedDrafts[h.habitId]?.skipped) {
      validCount += 1;
      continue;
    }
    const draft = diagDrafts[h.habitId];
    if (draft && draft.systemPatch.trim().length >= 5) {
      validCount += 1;
    }
  }
  return validCount;
}

export function areReviewDiagnosticsValid(
  habitsNeedingDebug: readonly HabitTelemetry[],
  diagDrafts: Readonly<
    Record<string, { rootCause: RootCause; systemPatch: string }>
  >,
  skippedDrafts: Readonly<Record<string, SkippedHabitDraft>> = {},
): boolean {
  return (
    countValidReviewDiagnostics(
      habitsNeedingDebug,
      diagDrafts,
      skippedDrafts,
    ) === habitsNeedingDebug.length
  );
}

export function computeWeeklyReviewStepStatuses(input: {
  activeStep: WeeklyReviewStep;
  habitsNeedingDebugCount: number;
  allDiagnosticsValid: boolean;
  hasSavedReview: boolean;
}): Record<WeeklyReviewStep, ReviewStepStatus> {
  const {
    activeStep,
    habitsNeedingDebugCount,
    allDiagnosticsValid,
    hasSavedReview,
  } = input;

  const step1: ReviewStepStatus =
    activeStep === 1
      ? "active"
      : activeStep > 1 || hasSavedReview
        ? "done"
        : "pending";

  const step2: ReviewStepStatus =
    activeStep === 2
      ? "active"
      : habitsNeedingDebugCount > 0 && !allDiagnosticsValid
        ? "attention"
        : habitsNeedingDebugCount > 0 || activeStep > 2 || hasSavedReview
          ? "done"
          : "pending";

  const step3: ReviewStepStatus =
    activeStep === 3
      ? "active"
      : hasSavedReview || activeStep > 3
        ? "done"
        : "pending";

  const step4: ReviewStepStatus =
    activeStep === 4 ? "active" : hasSavedReview ? "done" : "pending";

  return {
    1: step1,
    2: step2,
    3: step3,
    4: step4,
  };
}

export function resolveNextReviewStep(
  currentStep: WeeklyReviewStep,
  habitsNeedingDebugCount = 0,
): WeeklyReviewStep {
  if (currentStep === 1) {
    return habitsNeedingDebugCount === 0 ? 3 : 2;
  }
  if (currentStep === 2) return 3;
  if (currentStep === 3) return 4;
  return 4;
}

export function resolvePrevReviewStep(
  currentStep: WeeklyReviewStep,
  habitsNeedingDebugCount = 0,
): WeeklyReviewStep {
  if (currentStep === 4) return 3;
  if (currentStep === 3) {
    return habitsNeedingDebugCount === 0 ? 1 : 2;
  }
  if (currentStep === 2) return 1;
  return 1;
}

export function getUnreviewedPreviousWeekNudge(input: {
  localTodayIso: IsoDate;
  userCreatedAt?: string | undefined;
  reviews: readonly WeeklyReviewRecord[];
  isMobile: boolean;
}): IsoWeekId | null {
  const { localTodayIso, userCreatedAt, reviews, isMobile } = input;
  if (isMobile) {
    return null;
  }
  const { year, month, day } = parseIsoDateParts(localTodayIso);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const isoDay = dt.getUTCDay() || 7;
  if (isoDay > 3) {
    return null;
  }
  const prevWeekId = shiftIsoWeekId(currentIsoWeekId(localTodayIso), -1);
  const prevWeekEnd = getIsoWeekDates(prevWeekId)[6];
  if (
    userCreatedAt &&
    prevWeekEnd &&
    userCreatedAt.slice(0, 10) > prevWeekEnd
  ) {
    return null;
  }
  if (reviews.some((r) => r.weekId === prevWeekId)) {
    return null;
  }
  return prevWeekId;
}

export function shouldShowOnboarding(input: {
  spec: SystemSpec;
  specVersion: number;
  dismissed: boolean;
}): boolean {
  return (
    input.specVersion === 1 &&
    input.spec.system_state.cycle_id === "STARTER-Q1" &&
    !input.dismissed
  );
}

const ONBOARDING_DEFAULT_COPY: Record<
  Locale,
  {
    invTitle: string;
    invRule: string;
    visDomain: string;
    visTarget: string;
    objTitle: string;
    krTitle: string;
    krUnit: string;
    fallbackHabit: string;
  }
> = {
  de: {
    invTitle: "Tägliche Konstanz",
    invRule: "Jede Woche am Sonntag reflektieren und klein nachjustieren.",
    visDomain: "Fokus & Balance",
    visTarget: "Wichtige Routinen ruhig und nachhaltig im Alltag verankern.",
    objTitle: "Kern-Routinen",
    krTitle: "Wichtige Gewohnheiten verlässlich umsetzen",
    krUnit: "Einheiten",
    fallbackHabit: "Täglicher Fokus",
  },
  en: {
    invTitle: "Daily Consistency",
    invRule: "Review each Sunday and adjust obstacles cleanly.",
    visDomain: "Focus & Balance",
    visTarget: "Build steady, sustainable everyday routines without overload.",
    objTitle: "Core Routines",
    krTitle: "Complete key weekly habits reliably",
    krUnit: "sessions",
    fallbackHabit: "Daily Focus",
  },
  es: {
    invTitle: "Constancia Diaria",
    invRule: "Revisar cada domingo y ajustar el sistema con calma.",
    visDomain: "Enfoque y Equilibrio",
    visTarget: "Consolidar rutinas diarias sostenibles sin sobrecarga.",
    objTitle: "Rutinas Clave",
    krTitle: "Completar los hábitos clave cada semana",
    krUnit: "sesiones",
    fallbackHabit: "Enfoque Diario",
  },
};

export function buildOnboardingSpec(input: {
  habits: ReadonlyArray<{
    name: string;
    weeklyTargetDays: number;
    durationMin?: number | undefined;
    trigger?: string | undefined;
    action?: string | undefined;
    mve?: string | undefined;
    frictionDesign?: string | undefined;
  }>;
  antiGoals: ReadonlyArray<{
    target: string;
    rule?: string | undefined;
  }>;
  startDateIso: IsoDate;
  locale: Locale;
}): SystemSpec {
  const { year, month } = parseIsoDateParts(input.startDateIso);
  const quarter = Math.ceil(month / 3);
  const cycleId = `${String(year).padStart(4, "0")}-Q${quarter}`;
  const endDateIso = shiftIsoDate(input.startDateIso, 90);
  const defaults = ONBOARDING_DEFAULT_COPY[input.locale];

  const validHabits = input.habits
    .map((h) => ({
      name: h.name.trim().slice(0, 120),
      weeklyTargetDays: Math.max(
        1,
        Math.min(7, Math.round(h.weeklyTargetDays)),
      ),
      durationMin: Math.max(0, Math.min(480, Math.round(h.durationMin ?? 0))),
      trigger: (h.trigger ?? "").trim().slice(0, 400),
      action: (h.action ?? "").trim().slice(0, 400),
      mve: (h.mve ?? "").trim().slice(0, 300),
      frictionDesign: (h.frictionDesign ?? "").trim().slice(0, 400),
    }))
    .filter((h) => h.name.length >= 2);

  const effectiveHabits =
    validHabits.length > 0
      ? validHabits
      : [
          {
            name: defaults.fallbackHabit,
            weeklyTargetDays: 5,
            durationMin: 0,
            trigger: "",
            action: "",
            mve: "",
            frictionDesign: "",
          },
        ];

  const totalWeeklyTarget = Math.max(
    1,
    Math.min(
      100,
      effectiveHabits.reduce((sum, h) => sum + h.weeklyTargetDays, 0),
    ),
  );

  const validAntiGoals = input.antiGoals
    .map((ag) => ({
      target: ag.target.trim().slice(0, 120),
      rule: (ag.rule ?? "").trim().slice(0, 500),
    }))
    .filter((ag) => ag.target.length >= 2);

  return {
    schema_version: "2.0",
    system_state: {
      cycle_id: cycleId,
      start_date: input.startDateIso,
      end_date: endDateIso,
      weeks: 13,
    },
    layer_1_invariants: [
      {
        id: "INV-1",
        title: defaults.invTitle,
        rule: defaults.invRule,
      },
    ],
    layer_2_vision: [
      {
        id: "VIS-1",
        domain: defaults.visDomain,
        target: defaults.visTarget,
      },
    ],
    anti_goals: validAntiGoals.map((ag, idx) => ({
      id: `ANTI-${String(idx + 1).padStart(2, "0")}`,
      target: ag.target,
      rule: ag.rule,
    })),
    objectives: [
      {
        id: "O1",
        title: defaults.objTitle,
        priority: 1,
        parent_vision: "VIS-1",
        key_results: [
          {
            id: "KR 1.1",
            title: defaults.krTitle,
            target_90d: Math.min(10000, totalWeeklyTarget * 12),
            weekly_target: totalWeeklyTarget,
            unit: defaults.krUnit,
          },
        ],
      },
    ],
    weekly_schedule: [],
    atomic_habits: effectiveHabits.map((h, idx) => ({
      id: `HAB-${String(idx + 1).padStart(2, "0")}`,
      name: h.name,
      parent_kr: "KR 1.1",
      trigger: h.trigger,
      action: h.action,
      duration_min: h.durationMin,
      mve: h.mve,
      weekly_target_days: h.weeklyTargetDays,
      friction_design: h.frictionDesign,
    })),
  };
}

export function sortPatchesDescending(
  patches: readonly SystemPatchItem[],
): SystemPatchItem[] {
  return [...patches].sort((a, b) => b.id - a.id);
}

export function getWeekPatches(
  patches: readonly SystemPatchItem[],
  weekId: IsoWeekId,
): SystemPatchItem[] {
  return sortPatchesDescending(patches.filter((p) => p.weekId === weekId));
}

export function parseDurationDraft(
  raw: string | undefined,
  fallback: number | null,
): number | null {
  if (raw === undefined) {
    return fallback;
  }
  const trimmed = raw.trim();
  if (trimmed === "") {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return Math.max(0, Math.min(720, parsed));
}

export function applyPrimaryInvariantToSpec(
  spec: SystemSpec,
  next: PrimaryInvariantConfig | null,
): SystemSpec {
  if (next === null) {
    const { primary_invariant: _removed, ...restState } = spec.system_state;
    return {
      ...spec,
      system_state: restState,
    };
  }
  return {
    ...spec,
    system_state: {
      ...spec.system_state,
      primary_invariant: next,
    },
  };
}

export function applyOptimisticAntiGoalUpdate(
  daily: GetDailyResponse,
  body: LogAntiGoalBody,
): GetDailyResponse {
  let deltaBreaches = 0;
  const nextAntiGoals = daily.antiGoals.map((ag) => {
    if (ag.id !== body.antiGoalId) {
      return ag;
    }
    if (ag.breachedToday !== body.breached) {
      deltaBreaches = body.breached ? 1 : -1;
    }
    return {
      ...ag,
      breachedToday: body.breached,
      todayNote: body.breached ? (body.note ?? ag.todayNote) : "",
    };
  });

  if (deltaBreaches === 0) {
    return {
      ...daily,
      antiGoals: nextAntiGoals,
    };
  }

  return {
    ...daily,
    antiGoals: nextAntiGoals,
    weeklySummary: {
      ...daily.weeklySummary,
      antiGoalBreaches: Math.max(
        0,
        daily.weeklySummary.antiGoalBreaches + deltaBreaches,
      ),
    },
  };
}
