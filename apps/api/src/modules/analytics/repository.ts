import type {
  ExecutionStatus,
  IsoDate,
  SystemSpec,
  WeeklyReviewRecord,
} from "@coherence/contracts";

export interface AnalyticsDailyRow {
  logDate: IsoDate;
  habitId: string;
  status: ExecutionStatus;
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
}
