import {
  type ExecutionStatus,
  type IsoDate,
  IsoDateSchema,
  type SystemPatchItem,
  SystemPatchItemSchema,
  type SystemSpec,
  SystemSpecSchema,
  type WeeklyReviewRecord,
  WeeklyReviewRecordSchema,
} from "@coherence/contracts";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  dailyLogs,
  systemPatches,
  userSpecs,
  users,
  weeklyReviews,
} from "../../db/schema.js";

export interface AnalyticsDailyRow {
  logDate: IsoDate;
  habitId: string;
  status: ExecutionStatus;
  isAutoMissed: boolean;
}

export interface AnalyticsRepository {
  getUserSpec(userId: string): Promise<SystemSpec | null>;
  getUserTimezone(userId: string): Promise<string>;
  getDailyLogsInRange(
    userId: string,
    startDate: IsoDate,
    endDate: IsoDate,
  ): Promise<AnalyticsDailyRow[]>;
  listWeeklyReviews(userId: string): Promise<WeeklyReviewRecord[]>;
  listSystemPatches(userId: string): Promise<SystemPatchItem[]>;
}

export class DrizzleAnalyticsRepository implements AnalyticsRepository {
  constructor(private readonly db: AppDatabase) {}

  async getUserSpec(userId: string): Promise<SystemSpec | null> {
    const row = this.db
      .select({ specJson: userSpecs.specJson })
      .from(userSpecs)
      .where(eq(userSpecs.userId, userId))
      .get();

    if (!row) {
      return null;
    }

    const parsedJson: unknown = JSON.parse(row.specJson);
    return SystemSpecSchema.parse(parsedJson);
  }

  async getUserTimezone(userId: string): Promise<string> {
    const row = this.db
      .select({ timezone: users.timezone })
      .from(users)
      .where(eq(users.id, userId))
      .get();

    return row?.timezone ?? "Europe/Berlin";
  }

  async getDailyLogsInRange(
    userId: string,
    startDate: IsoDate,
    endDate: IsoDate,
  ): Promise<AnalyticsDailyRow[]> {
    const rows = this.db
      .select({
        logDate: dailyLogs.logDate,
        habitId: dailyLogs.habitId,
        status: dailyLogs.status,
        isAutoMissed: dailyLogs.isAutoMissed,
      })
      .from(dailyLogs)
      .where(
        and(
          eq(dailyLogs.userId, userId),
          gte(dailyLogs.logDate, startDate),
          lte(dailyLogs.logDate, endDate),
        ),
      )
      .orderBy(asc(dailyLogs.logDate), asc(dailyLogs.habitId))
      .all();

    return rows.map((row) => ({
      logDate: IsoDateSchema.parse(row.logDate),
      habitId: row.habitId,
      status: row.status,
      isAutoMissed: row.isAutoMissed,
    }));
  }

  async listWeeklyReviews(userId: string): Promise<WeeklyReviewRecord[]> {
    const rows = this.db
      .select({
        weekId: weeklyReviews.weekId,
        submittedAt: weeklyReviews.submittedAt,
        payloadJson: weeklyReviews.payloadJson,
      })
      .from(weeklyReviews)
      .where(eq(weeklyReviews.userId, userId))
      .orderBy(asc(weeklyReviews.weekId))
      .all();

    return rows.map((row) => {
      const payloadRaw: unknown = JSON.parse(row.payloadJson);
      return WeeklyReviewRecordSchema.parse({
        weekId: row.weekId,
        submittedAt: row.submittedAt,
        payload: payloadRaw,
      });
    });
  }

  async listSystemPatches(userId: string): Promise<SystemPatchItem[]> {
    const rows = this.db
      .select({
        id: systemPatches.id,
        weekId: systemPatches.weekId,
        habitId: systemPatches.habitId,
        rootCause: systemPatches.rootCause,
        systemPatch: systemPatches.systemPatch,
        status: systemPatches.status,
        createdAt: systemPatches.createdAt,
        updatedAt: systemPatches.updatedAt,
      })
      .from(systemPatches)
      .where(eq(systemPatches.userId, userId))
      .orderBy(asc(systemPatches.id))
      .all();

    return rows.map((row) => SystemPatchItemSchema.parse(row));
  }
}
