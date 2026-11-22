import type {
  ExecutionStatus,
  IsoDate,
  IsoWeekId,
  PatchStatus,
  SpecRevisionItem,
  SystemPatchItem,
  SystemSpec,
  WeeklyReviewRecord,
  WeeklyReviewSubmission,
} from "@coherence/contracts";
import type { AntiGoalLogEntry, DailyLogEntry } from "./engine.js";

export interface StoredUserSpec {
  spec: SystemSpec;
  rawYaml: string;
  version: number;
  updatedAt: string;
}

export interface TrackingRepository {
  getUserSpec(userId: string): Promise<StoredUserSpec | null>;
  saveUserSpec(
    userId: string,
    spec: SystemSpec,
    rawYaml: string,
  ): Promise<{ version: number; updatedAt: string }>;
  listUserSpecRevisions(userId: string): Promise<SpecRevisionItem[]>;
  getDailyLogsInRange(
    userId: string,
    startDate: IsoDate,
    endDate: IsoDate,
  ): Promise<DailyLogEntry[]>;
  getAllHabitLogs(userId: string, habitId: string): Promise<DailyLogEntry[]>;
  upsertDailyLog(
    userId: string,
    input: {
      logDate: IsoDate;
      habitId: string;
      status: ExecutionStatus;
      durationMin: number | null;
      note: string;
    },
  ): Promise<void>;
  insertMissingDailyLogs(
    userId: string,
    entries: readonly { logDate: IsoDate; habitId: string }[],
  ): Promise<void>;
  getAntiGoalLogsInRange(
    userId: string,
    startDate: IsoDate,
    endDate: IsoDate,
  ): Promise<AntiGoalLogEntry[]>;
  upsertAntiGoalLog(
    userId: string,
    input: {
      logDate: IsoDate;
      antiGoalId: string;
      breached: boolean;
      note: string;
    },
  ): Promise<void>;
  saveWeeklyReview(
    userId: string,
    submission: WeeklyReviewSubmission,
  ): Promise<void>;
  listWeeklyReviews(userId: string): Promise<WeeklyReviewRecord[]>;
  listPatches(userId: string): Promise<SystemPatchItem[]>;
  updatePatchStatus(
    userId: string,
    patchId: number,
    status: PatchStatus,
  ): Promise<boolean>;
  replaceUserDataFromImport(
    userId: string,
    input: {
      spec: SystemSpec;
      rawYaml: string;
      dailyLogs: readonly {
        logDate: IsoDate;
        habitId: string;
        status: ExecutionStatus;
        durationMin: number | null;
        note: string;
        isAutoMissed: boolean;
        updatedAt: string;
      }[];
      antiGoalLogs: readonly AntiGoalLogEntry[];
      weeklyReviews: readonly WeeklyReviewRecord[];
      systemPatches: readonly {
        weekId: IsoWeekId;
        habitId: string;
        rootCause: SystemPatchItem["rootCause"];
        systemPatch: string;
        status: PatchStatus;
        createdAt: string;
        updatedAt: string;
      }[];
    },
  ): Promise<{ specVersion: number }>;
}
