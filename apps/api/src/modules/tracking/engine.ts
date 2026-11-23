import type {
  ExecutionStatus,
  HabitTelemetry,
  IsoDate,
  IsoWeekId,
  PrimaryInvariantSummary,
  SystemSpec,
  WeeklySummary,
} from "@coherence/contracts";
import { AppError } from "../../shared/errors.js";

export const DEFAULT_TIMEZONE = "Europe/Berlin";
const MS_PER_DAY = 86_400_000;

export interface DailyLogEntry {
  logDate: IsoDate;
  habitId: string;
  status: ExecutionStatus;
  durationMin: number | null;
  note: string;
  isAutoMissed: boolean;
  updatedAt: string;
}

export interface AntiGoalLogEntry {
  logDate: IsoDate;
  antiGoalId: string;
  breached: boolean;
  note: string;
  updatedAt: string;
}

function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

function parseIsoDateParts(isoDate: IsoDate): {
  year: number;
  month: number;
  day: number;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      `Invalid ISO date '${isoDate}'.`,
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      `Invalid calendar date '${isoDate}'.`,
    );
  }
  return { year, month, day };
}

function formatUtcDate(dt: Date): IsoDate {
  const year = String(dt.getUTCFullYear()).padStart(4, "0");
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatInstantInTimezone(tz: string, instant: Date): IsoDate {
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
    throw new RangeError(`Unable to format date in timezone '${tz}'.`);
  }
  return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export function resolveTodayIso(
  timeZone?: string | undefined,
  now?: Date | undefined,
): IsoDate {
  const candidateTz =
    typeof timeZone === "string" && timeZone.trim().length > 0
      ? timeZone.trim()
      : DEFAULT_TIMEZONE;
  const instant = now && !Number.isNaN(now.getTime()) ? now : new Date();

  try {
    return formatInstantInTimezone(candidateTz, instant);
  } catch {
    return formatInstantInTimezone(DEFAULT_TIMEZONE, instant);
  }
}

export function addDaysIso(isoDate: IsoDate, deltaDays: number): IsoDate {
  const { year, month, day } = parseIsoDateParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day + Math.trunc(deltaDays)));
  return formatUtcDate(dt);
}

export function currentWeekId(
  refDate?: IsoDate | undefined,
  timeZone?: string | undefined,
): IsoWeekId {
  const targetDate = refDate ?? resolveTodayIso(timeZone);
  const { year, month, day } = parseIsoDateParts(targetDate);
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

export function getIsoWeekBounds(weekId: IsoWeekId): {
  startDate: IsoDate;
  endDate: IsoDate;
} {
  const match = /^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/.exec(weekId);
  if (!match) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      `Invalid ISO week ID '${weekId}'.`,
    );
  }
  const isoYear = Number(match[1]);
  const isoWeek = Number(match[2]);

  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4IsoDay = jan4.getUTCDay() || 7;
  const monday = new Date(
    Date.UTC(isoYear, 0, 4 - (jan4IsoDay - 1) + (isoWeek - 1) * 7),
  );
  const startDate = formatUtcDate(monday);

  if (currentWeekId(startDate) !== weekId) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      `ISO week '${weekId}' does not exist in year ${isoYear}.`,
    );
  }

  const endDate = addDaysIso(startDate, 6);
  return { startDate, endDate };
}

export function computeMissingAutoMissedEntries(
  spec: SystemSpec,
  existingLogs: readonly DailyLogEntry[],
  todayDate: IsoDate,
  minStartDate?: IsoDate | undefined,
): { logDate: IsoDate; habitId: string }[] {
  const yesterday = addDaysIso(todayDate, -1);
  let effectiveStart = spec.system_state.start_date;
  if (minStartDate && minStartDate > effectiveStart) {
    effectiveStart = minStartDate;
  }
  let effectiveEnd = yesterday;
  if (spec.system_state.end_date < effectiveEnd) {
    effectiveEnd = spec.system_state.end_date;
  }

  if (effectiveStart > effectiveEnd || spec.atomic_habits.length === 0) {
    return [];
  }

  const existingKeys = new Set<string>();
  for (const log of existingLogs) {
    existingKeys.add(`${log.logDate}\u0000${log.habitId}`);
  }

  const missing: { logDate: IsoDate; habitId: string }[] = [];
  let cursor = effectiveStart;
  while (cursor <= effectiveEnd) {
    for (const habit of spec.atomic_habits) {
      if (!existingKeys.has(`${cursor}\u0000${habit.id}`)) {
        missing.push({ logDate: cursor, habitId: habit.id });
      }
    }
    cursor = addDaysIso(cursor, 1);
  }

  return missing;
}

export function computeHabitStreak(
  habitLogs: readonly DailyLogEntry[],
  refDate: IsoDate,
  weeklyTargetDays = 7,
): number {
  const target = Math.max(1, Math.min(7, Math.trunc(weeklyTargetDays)));
  const maxRestDays = 7 - target;

  const byDate = new Map<IsoDate, DailyLogEntry>();
  let earliestLogDate: IsoDate | null = null;

  for (const log of habitLogs) {
    if (log.logDate > refDate) {
      continue;
    }
    if (earliestLogDate === null || log.logDate < earliestLogDate) {
      earliestLogDate = log.logDate;
    }
    const prev = byDate.get(log.logDate);
    if (!prev || (prev.isAutoMissed && !log.isAutoMissed)) {
      byDate.set(log.logDate, log);
    }
  }

  if (earliestLogDate === null) {
    return 0;
  }

  let streak = 0;
  let consecutiveRest = 0;
  let cursor = addDaysIso(refDate, -1);

  const todayEntry = byDate.get(refDate);
  if (todayEntry) {
    if (todayEntry.status === "FULL" || todayEntry.status === "MVE") {
      streak = 1;
    } else if (!todayEntry.isAutoMissed || target === 7) {
      return 0;
    } else {
      consecutiveRest = 1;
    }
  }

  while (cursor >= earliestLogDate) {
    const entry = byDate.get(cursor);
    if (entry && (entry.status === "FULL" || entry.status === "MVE")) {
      streak += 1;
      consecutiveRest = 0;
    } else if (entry && entry.status === "MISSED" && !entry.isAutoMissed) {
      break;
    } else {
      consecutiveRest += 1;
      if (consecutiveRest > maxRestDays) {
        break;
      }
    }
    cursor = addDaysIso(cursor, -1);
  }

  return streak;
}

export function computeWeekDayMatrix(
  weekId: IsoWeekId,
  habitIds: readonly string[],
  weekLogs: readonly DailyLogEntry[],
): Record<string, (ExecutionStatus | null)[]> {
  const { startDate } = getIsoWeekBounds(weekId);
  const weekDates: IsoDate[] = Array.from({ length: 7 }, (_, i) =>
    addDaysIso(startDate, i),
  );

  const lookup = new Map<string, DailyLogEntry>();
  for (const log of weekLogs) {
    const key = `${log.habitId}\u0000${log.logDate}`;
    const existing = lookup.get(key);
    if (!existing || (existing.isAutoMissed && !log.isAutoMissed)) {
      lookup.set(key, log);
    }
  }

  const matrix: Record<string, (ExecutionStatus | null)[]> = {};
  for (const habitId of habitIds) {
    matrix[habitId] = weekDates.map(
      (date) => lookup.get(`${habitId}\u0000${date}`)?.status ?? null,
    );
  }
  return matrix;
}

export function computeWeeklyTelemetry(
  spec: SystemSpec,
  weekId: IsoWeekId,
  weekLogs: readonly DailyLogEntry[],
  weekAntiGoalLogs: readonly AntiGoalLogEntry[],
): WeeklySummary {
  const { startDate, endDate } = getIsoWeekBounds(weekId);

  const dedupedLogs = new Map<string, DailyLogEntry>();
  for (const log of weekLogs) {
    if (log.logDate < startDate || log.logDate > endDate) {
      continue;
    }
    const key = `${log.habitId}\u0000${log.logDate}`;
    const prev = dedupedLogs.get(key);
    if (!prev || (prev.isAutoMissed && !log.isAutoMissed)) {
      dedupedLogs.set(key, log);
    }
  }

  const logsByHabit = new Map<string, DailyLogEntry[]>();
  for (const log of dedupedLogs.values()) {
    const list = logsByHabit.get(log.habitId) ?? [];
    list.push(log);
    logsByHabit.set(log.habitId, list);
  }

  const habitRates: HabitTelemetry[] = spec.atomic_habits.map((habit) => {
    const entries = logsByHabit.get(habit.id) ?? [];
    let fullCount = 0;
    let mveCount = 0;
    for (const entry of entries) {
      if (entry.status === "FULL") {
        fullCount += 1;
      } else if (entry.status === "MVE") {
        mveCount += 1;
      }
    }
    const completedCount = fullCount + mveCount;
    const targetDays = habit.weekly_target_days;
    const ratePct = round1(Math.min(100, (completedCount / targetDays) * 100));
    return {
      habitId: habit.id,
      name: habit.name,
      parentKr: habit.parent_kr,
      completedCount,
      fullCount,
      mveCount,
      targetDays,
      ratePct,
      needsDebug: ratePct < 70,
    };
  });

  const averageRatePct =
    habitRates.length > 0
      ? round1(
          habitRates.reduce((acc, item) => acc + item.ratePct, 0) /
            habitRates.length,
        )
      : 0;

  let primaryInvariant: PrimaryInvariantSummary | null = null;
  const invariantCfg = spec.system_state.primary_invariant;
  if (invariantCfg) {
    const matched = habitRates.find(
      (item) => item.habitId === invariantCfg.habit_id,
    );
    const completedCount = matched ? matched.completedCount : 0;
    primaryInvariant = {
      label: invariantCfg.label,
      habitId: invariantCfg.habit_id,
      completedCount,
      minWeekly: invariantCfg.min_weekly,
      targetWeekly: invariantCfg.target_weekly,
      invariantOk: completedCount >= invariantCfg.min_weekly,
    };
  }

  const dedupedAgLogs = new Map<string, AntiGoalLogEntry>();
  for (const entry of weekAntiGoalLogs) {
    if (entry.logDate < startDate || entry.logDate > endDate) {
      continue;
    }
    const key = `${entry.antiGoalId}\u0000${entry.logDate}`;
    if (!dedupedAgLogs.has(key)) {
      dedupedAgLogs.set(key, entry);
    }
  }

  let antiGoalBreaches = 0;
  for (const entry of dedupedAgLogs.values()) {
    if (entry.breached) {
      antiGoalBreaches += 1;
    }
  }

  return {
    weekId,
    startDate,
    endDate,
    averageRatePct,
    primaryInvariant,
    antiGoalBreaches,
    habitRates,
  };
}
