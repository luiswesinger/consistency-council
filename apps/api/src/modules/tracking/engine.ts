import type {
  ExecutionStatus,
  IsoDate,
  IsoWeekId,
  SystemSpec,
  WeeklySummary,
} from "@coherence/contracts";
import { AppError } from "../../shared/errors.js";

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

export function currentWeekId(_refDate?: IsoDate): IsoWeekId {
  throw new AppError(
    501,
    "NOT_IMPLEMENTED",
    "tracking engine awaits Worktree B implementation.",
  );
}

export function getIsoWeekBounds(_weekId: IsoWeekId): {
  startDate: IsoDate;
  endDate: IsoDate;
} {
  throw new AppError(
    501,
    "NOT_IMPLEMENTED",
    "tracking engine awaits Worktree B implementation.",
  );
}

export function computeMissingAutoMissedEntries(
  _spec: SystemSpec,
  _existingLogs: readonly DailyLogEntry[],
  _todayDate: IsoDate,
): { logDate: IsoDate; habitId: string }[] {
  throw new AppError(
    501,
    "NOT_IMPLEMENTED",
    "tracking engine awaits Worktree B implementation.",
  );
}

export function computeHabitStreak(
  _habitLogs: readonly DailyLogEntry[],
  _refDate: IsoDate,
): number {
  throw new AppError(
    501,
    "NOT_IMPLEMENTED",
    "tracking engine awaits Worktree B implementation.",
  );
}

export function computeWeekDayMatrix(
  _weekId: IsoWeekId,
  _habitIds: readonly string[],
  _weekLogs: readonly DailyLogEntry[],
): Record<string, (ExecutionStatus | null)[]> {
  throw new AppError(
    501,
    "NOT_IMPLEMENTED",
    "tracking engine awaits Worktree B implementation.",
  );
}

export function computeWeeklyTelemetry(
  _spec: SystemSpec,
  _weekId: IsoWeekId,
  _weekLogs: readonly DailyLogEntry[],
  _weekAntiGoalLogs: readonly AntiGoalLogEntry[],
): WeeklySummary {
  throw new AppError(
    501,
    "NOT_IMPLEMENTED",
    "tracking engine awaits Worktree B implementation.",
  );
}
