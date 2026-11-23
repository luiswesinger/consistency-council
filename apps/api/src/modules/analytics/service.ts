import type {
  AtomicHabit,
  GetAnalyticsOverviewResponse,
  GetOkrProgressResponse,
  GetTrendsResponse,
  IsoDate,
  IsoWeekId,
} from "@coherence/contracts";
import type { AnalyticsRepository } from "./repository.js";

const MS_PER_DAY = 86_400_000;

export interface AnalyticsService {
  getOkrProgress(userId: string): Promise<GetOkrProgressResponse>;
  getTrends(userId: string): Promise<GetTrendsResponse>;
  getOverview(
    userId: string,
    refDate?: IsoDate,
  ): Promise<GetAnalyticsOverviewResponse>;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function minIsoDate(a: IsoDate, b: IsoDate): IsoDate {
  return a <= b ? a : b;
}

function maxIsoDate(a: IsoDate, b: IsoDate): IsoDate {
  return a >= b ? a : b;
}

function parseIsoDateUtcMs(isoDate: IsoDate): number {
  const parts = isoDate.split("-");
  const year = Number(parts[0] ?? 1970);
  const month = Number(parts[1] ?? 1);
  const day = Number(parts[2] ?? 1);
  return Date.UTC(year, month - 1, day);
}

function formatUtcMsToIso(utcMs: number): IsoDate {
  const dt = new Date(utcMs);
  const year = String(dt.getUTCFullYear()).padStart(4, "0");
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function resolveUserToday(
  timeZone: string,
  now: Date = new Date(),
): IsoDate {
  const formatWithZone = (tz: string): IsoDate => {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.formatToParts(now);
    const year = parts.find((p) => p.type === "year")?.value ?? "1970";
    const month = parts.find((p) => p.type === "month")?.value ?? "01";
    const day = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${year}-${month}-${day}`;
  };

  try {
    return formatWithZone(timeZone);
  } catch {
    return formatWithZone("UTC");
  }
}

export function addDaysIso(isoDate: IsoDate, deltaDays: number): IsoDate {
  return formatUtcMsToIso(parseIsoDateUtcMs(isoDate) + deltaDays * MS_PER_DAY);
}

export function diffDaysIso(startIso: IsoDate, endIso: IsoDate): number {
  return Math.round(
    (parseIsoDateUtcMs(endIso) - parseIsoDateUtcMs(startIso)) / MS_PER_DAY,
  );
}

export function isoWeekIdFromDate(isoDate: IsoDate): IsoWeekId {
  const utcMs = parseIsoDateUtcMs(isoDate);
  const dt = new Date(utcMs);
  const dayNum = dt.getUTCDay() || 7;
  const thursdayMs = utcMs + (4 - dayNum) * MS_PER_DAY;
  const thursday = new Date(thursdayMs);
  const isoYear = thursday.getUTCFullYear();
  const jan1Ms = Date.UTC(isoYear, 0, 1);
  const weekNo = Math.ceil(((thursdayMs - jan1Ms) / MS_PER_DAY + 1) / 7);
  return `${String(isoYear).padStart(4, "0")}-W${String(weekNo).padStart(2, "0")}`;
}

export function isoWeekBounds(isoDate: IsoDate): {
  weekId: IsoWeekId;
  weekStart: IsoDate;
  weekEnd: IsoDate;
} {
  const utcMs = parseIsoDateUtcMs(isoDate);
  const dt = new Date(utcMs);
  const dayNum = dt.getUTCDay() || 7;
  const weekStart = formatUtcMsToIso(utcMs - (dayNum - 1) * MS_PER_DAY);
  const weekEnd = formatUtcMsToIso(utcMs + (7 - dayNum) * MS_PER_DAY);
  return {
    weekId: isoWeekIdFromDate(isoDate),
    weekStart,
    weekEnd,
  };
}

interface WeeklyHabitBucket {
  habit: AtomicHabit;
  weekStart: IsoDate;
  weekEnd: IsoDate;
  full: number;
  mve: number;
  explicitMissed: number;
  autoMissed: number;
}

export class DefaultAnalyticsService implements AnalyticsService {
  constructor(
    private readonly repo: AnalyticsRepository,
    private readonly nowProvider: () => Date = () => new Date(),
  ) {}

  async getOkrProgress(userId: string): Promise<GetOkrProgressResponse> {
    const spec = await this.repo.getUserSpec(userId);
    if (spec === null) {
      return [];
    }

    const logs = await this.repo.getDailyLogsInRange(
      userId,
      spec.system_state.start_date,
      spec.system_state.end_date,
    );

    const habitToKr = new Map<string, string>();
    for (const habit of spec.atomic_habits) {
      habitToKr.set(habit.id, habit.parent_kr);
    }

    const krCounts = new Map<string, number>();
    for (const log of logs) {
      if (log.status !== "FULL" && log.status !== "MVE") {
        continue;
      }
      const krId = habitToKr.get(log.habitId);
      if (krId === undefined) {
        continue;
      }
      krCounts.set(krId, (krCounts.get(krId) ?? 0) + 1);
    }

    const sortedObjectives = [...spec.objectives].sort(
      (a, b) => a.priority - b.priority || a.id.localeCompare(b.id),
    );

    return sortedObjectives.map((obj) => ({
      id: obj.id,
      title: obj.title,
      priority: obj.priority,
      keyResults: obj.key_results.map((kr) => {
        const completed = krCounts.get(kr.id) ?? 0;
        const progressPct =
          kr.target_90d > 0
            ? round1(clamp((completed / kr.target_90d) * 100, 0, 100))
            : 0;
        return {
          id: kr.id,
          title: kr.title,
          completed,
          target90d: kr.target_90d,
          unit: kr.unit,
          progressPct,
        };
      }),
    }));
  }

  async getTrends(userId: string): Promise<GetTrendsResponse> {
    const [spec, reviews, patches] = await Promise.all([
      this.repo.getUserSpec(userId),
      this.repo.listWeeklyReviews(userId),
      this.repo.listSystemPatches(userId),
    ]);

    if (reviews.length === 0) {
      return [];
    }

    const patchCountByWeek = new Map<string, number>();
    for (const patch of patches) {
      patchCountByWeek.set(
        patch.weekId,
        (patchCountByWeek.get(patch.weekId) ?? 0) + 1,
      );
    }

    const primaryHabitId =
      spec?.system_state.primary_invariant?.habit_id ?? null;

    const sortedReviews = [...reviews].sort((a, b) =>
      a.weekId.localeCompare(b.weekId),
    );

    return sortedReviews.map((review) => {
      const rates = review.payload.habitRates;
      const averageRatePct =
        rates.length > 0
          ? round1(
              clamp(
                rates.reduce((sum, item) => sum + item.ratePct, 0) /
                  rates.length,
                0,
                100,
              ),
            )
          : 0;

      let primaryInvariantCount: number | null = null;
      if (primaryHabitId !== null) {
        const found = rates.find((item) => item.habitId === primaryHabitId);
        primaryInvariantCount = found
          ? Math.max(0, Math.round(found.completedCount))
          : null;
      }

      const patchCount = Math.max(
        patchCountByWeek.get(review.weekId) ?? 0,
        review.payload.diagnostics.length,
      );

      return {
        weekId: review.weekId,
        averageRatePct,
        primaryInvariantCount,
        patchCount,
      };
    });
  }

  async getOverview(
    userId: string,
    refDate?: IsoDate,
  ): Promise<GetAnalyticsOverviewResponse> {
    const [spec, timezone] = await Promise.all([
      this.repo.getUserSpec(userId),
      refDate === undefined
        ? this.repo.getUserTimezone(userId)
        : Promise.resolve("UTC"),
    ]);

    if (spec === null) {
      return {
        quality: { full: 0, mve: 0, missed: 0, total: 0 },
        byObjective: [],
        last14Days: [],
        habitRanking: [],
      };
    }

    const effectiveEndDate =
      refDate ?? resolveUserToday(timezone, this.nowProvider());
    const cycleStart = spec.system_state.start_date;
    const start14 = addDaysIso(effectiveEndDate, -13);
    const rangeStart = minIsoDate(start14, cycleStart);

    const allLogs = await this.repo.getDailyLogsInRange(
      userId,
      rangeStart,
      effectiveEndDate,
    );

    const habitMap = new Map<string, AtomicHabit>();
    for (const habit of spec.atomic_habits) {
      habitMap.set(habit.id, habit);
    }

    const krToObjectiveId = new Map<string, string>();
    const objectiveCounts = new Map<string, number>();
    for (const obj of spec.objectives) {
      objectiveCounts.set(obj.id, 0);
      for (const kr of obj.key_results) {
        krToObjectiveId.set(kr.id, obj.id);
      }
    }

    const habitToObjectiveId = new Map<string, string>();
    const habitAccum = new Map<
      string,
      { full: number; mve: number; missed: number }
    >();
    for (const habit of spec.atomic_habits) {
      habitAccum.set(habit.id, { full: 0, mve: 0, missed: 0 });
      const objId = krToObjectiveId.get(habit.parent_kr);
      if (objId !== undefined) {
        habitToObjectiveId.set(habit.id, objId);
      }
    }

    const buckets = new Map<string, WeeklyHabitBucket>();
    const doneByDate14 = new Map<string, Set<string>>();

    for (const log of allLogs) {
      const habit = habitMap.get(log.habitId);
      if (habit === undefined) {
        continue;
      }

      if (log.logDate >= start14 && log.logDate <= effectiveEndDate) {
        if (log.status === "FULL" || log.status === "MVE") {
          let doneSet = doneByDate14.get(log.logDate);
          if (doneSet === undefined) {
            doneSet = new Set<string>();
            doneByDate14.set(log.logDate, doneSet);
          }
          doneSet.add(log.habitId);
        }
      }

      if (
        effectiveEndDate >= cycleStart &&
        log.logDate >= cycleStart &&
        log.logDate <= effectiveEndDate
      ) {
        const bounds = isoWeekBounds(log.logDate);
        const key = `${log.habitId}\0${bounds.weekId}`;
        let bucket = buckets.get(key);
        if (bucket === undefined) {
          bucket = {
            habit,
            weekStart: bounds.weekStart,
            weekEnd: bounds.weekEnd,
            full: 0,
            mve: 0,
            explicitMissed: 0,
            autoMissed: 0,
          };
          buckets.set(key, bucket);
        }

        if (log.status === "FULL") {
          bucket.full += 1;
        } else if (log.status === "MVE") {
          bucket.mve += 1;
        } else if (log.isAutoMissed) {
          bucket.autoMissed += 1;
        } else {
          bucket.explicitMissed += 1;
        }
      }
    }

    let totalFull = 0;
    let totalMve = 0;
    let totalMissed = 0;

    for (const bucket of buckets.values()) {
      const windowStart = maxIsoDate(cycleStart, bucket.weekStart);
      const windowEnd = minIsoDate(effectiveEndDate, bucket.weekEnd);
      const elapsedDays = clamp(diffDaysIso(windowStart, windowEnd) + 1, 1, 7);
      const expected = Math.floor(
        (bucket.habit.weekly_target_days * elapsedDays) / 7,
      );
      const done = bucket.full + bucket.mve;
      const effectiveAutoMissed = Math.min(
        bucket.autoMissed,
        Math.max(0, expected - done - bucket.explicitMissed),
      );
      const adjustedMissed = bucket.explicitMissed + effectiveAutoMissed;

      totalFull += bucket.full;
      totalMve += bucket.mve;
      totalMissed += adjustedMissed;

      const accum = habitAccum.get(bucket.habit.id);
      if (accum !== undefined) {
        accum.full += bucket.full;
        accum.mve += bucket.mve;
        accum.missed += adjustedMissed;
      }

      const objId = habitToObjectiveId.get(bucket.habit.id);
      if (objId !== undefined && done > 0) {
        objectiveCounts.set(objId, (objectiveCounts.get(objId) ?? 0) + done);
      }
    }

    const sortedObjectives = [...spec.objectives].sort(
      (a, b) => a.priority - b.priority || a.id.localeCompare(b.id),
    );
    const totalObjectiveDone = sortedObjectives.reduce(
      (sum, obj) => sum + (objectiveCounts.get(obj.id) ?? 0),
      0,
    );

    const byObjective = sortedObjectives.map((obj) => {
      const count = objectiveCounts.get(obj.id) ?? 0;
      const sharePct =
        totalObjectiveDone > 0
          ? round1(clamp((count / totalObjectiveDone) * 100, 0, 100))
          : 0;
      return {
        id: obj.id,
        title: obj.title,
        priority: obj.priority,
        count,
        sharePct,
      };
    });

    const dailyExpectedCapacity = Math.max(
      1 / 7,
      spec.atomic_habits.reduce((sum, h) => sum + h.weekly_target_days, 0) / 7,
    );

    const last14Days = Array.from({ length: 14 }, (_, index) => {
      const date = addDaysIso(start14, index);
      const done = doneByDate14.get(date)?.size ?? 0;
      const ratePct = round1(
        clamp((done / dailyExpectedCapacity) * 100, 0, 100),
      );
      return { date, ratePct, done };
    });

    const habitRanking = spec.atomic_habits
      .map((habit) => {
        const stats = habitAccum.get(habit.id) ?? {
          full: 0,
          mve: 0,
          missed: 0,
        };
        const done = stats.full + stats.mve;
        const logged = done + stats.missed;
        const ratePct =
          logged > 0 ? round1(clamp((done / logged) * 100, 0, 100)) : 0;
        return {
          id: habit.id,
          name: habit.name,
          done,
          logged,
          ratePct,
        };
      })
      .sort(
        (a, b) =>
          b.ratePct - a.ratePct || b.done - a.done || a.id.localeCompare(b.id),
      );

    return {
      quality: {
        full: totalFull,
        mve: totalMve,
        missed: totalMissed,
        total: totalFull + totalMve + totalMissed,
      },
      byObjective,
      last14Days,
      habitRanking,
    };
  }
}
