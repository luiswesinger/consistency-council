import {
  type ExecutionStatus,
  type IsoDate,
  type IsoWeekId,
  type PatchStatus,
  type SpecRevisionItem,
  type SystemPatchItem,
  type SystemSpec,
  SystemSpecSchema,
  type WeeklyReviewRecord,
  type WeeklyReviewSubmission,
  WeeklyReviewSubmissionSchema,
} from "@coherence/contracts";
import { and, asc, desc, eq, gte, lte, min, notInArray } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  antiGoalLogs,
  dailyLogs,
  systemPatches,
  userSpecRevisions,
  userSpecs,
  users,
  weeklyReviews,
} from "../../db/schema.js";
import type { AntiGoalLogEntry, DailyLogEntry } from "./engine.js";

export interface StoredUserSpec {
  spec: SystemSpec;
  rawYaml: string;
  version: number;
  updatedAt: string;
}

export interface UserContext {
  timezone: string;
  createdAt: string;
}

export interface TrackingRepository {
  getUserContext(userId: string): Promise<UserContext | null>;
  getUserSpec(userId: string): Promise<StoredUserSpec | null>;
  saveUserSpec(
    userId: string,
    spec: SystemSpec,
    rawYaml: string,
  ): Promise<{ version: number; updatedAt: string }>;
  listUserSpecRevisions(userId: string): Promise<SpecRevisionItem[]>;
  getEarliestManualLogDate(userId: string): Promise<IsoDate | null>;
  getDailyLogsInRange(
    userId: string,
    startDate: IsoDate,
    endDate: IsoDate,
  ): Promise<DailyLogEntry[]>;
  getAllHabitLogs(userId: string, habitId: string): Promise<DailyLogEntry[]>;
  listAllDailyLogs(userId: string): Promise<DailyLogEntry[]>;
  getDailyLog(
    userId: string,
    logDate: IsoDate,
    habitId: string,
  ): Promise<DailyLogEntry | null>;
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
  resolveAndUpsertDailyLog(
    userId: string,
    input: {
      logDate: IsoDate;
      habitId: string;
      status: ExecutionStatus;
      durationMin?: number | null | undefined;
      note?: string | undefined;
    },
  ): Promise<void>;
  deleteDailyLog(
    userId: string,
    logDate: IsoDate,
    habitId: string,
  ): Promise<boolean>;
  insertMissingDailyLogs(
    userId: string,
    entries: readonly { logDate: IsoDate; habitId: string }[],
  ): Promise<void>;
  getAntiGoalLogsInRange(
    userId: string,
    startDate: IsoDate,
    endDate: IsoDate,
  ): Promise<AntiGoalLogEntry[]>;
  listAllAntiGoalLogs(userId: string): Promise<AntiGoalLogEntry[]>;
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
  getWeeklyReview(
    userId: string,
    weekId: IsoWeekId,
  ): Promise<WeeklyReviewRecord | null>;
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
      dailyLogs: readonly DailyLogEntry[];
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

const INSERT_CHUNK_SIZE = 100;

function chunkArray<T>(items: readonly T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

export class DrizzleTrackingRepository implements TrackingRepository {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  public async getUserContext(userId: string): Promise<UserContext | null> {
    const row = this.db
      .select({
        timezone: users.timezone,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .get();

    if (!row) {
      return null;
    }

    return {
      timezone: row.timezone,
      createdAt: row.createdAt,
    };
  }

  public async getUserSpec(userId: string): Promise<StoredUserSpec | null> {
    const row = this.db
      .select()
      .from(userSpecs)
      .where(eq(userSpecs.userId, userId))
      .get();

    if (!row) {
      return null;
    }

    const parsedJson: unknown = JSON.parse(row.specJson);
    const spec = SystemSpecSchema.parse(parsedJson);

    return {
      spec,
      rawYaml: row.specYaml,
      version: row.version,
      updatedAt: row.updatedAt,
    };
  }

  public async saveUserSpec(
    userId: string,
    spec: SystemSpec,
    rawYaml: string,
  ): Promise<{ version: number; updatedAt: string }> {
    const nowIso = new Date().toISOString();
    const specJson = JSON.stringify(spec);

    return this.db.transaction((tx) => {
      const existing = tx
        .select({ version: userSpecs.version })
        .from(userSpecs)
        .where(eq(userSpecs.userId, userId))
        .get();

      const nextVersion = existing ? existing.version + 1 : 1;

      if (existing) {
        tx.update(userSpecs)
          .set({
            schemaVersion: spec.schema_version,
            specJson,
            specYaml: rawYaml,
            version: nextVersion,
            updatedAt: nowIso,
          })
          .where(eq(userSpecs.userId, userId))
          .run();
      } else {
        tx.insert(userSpecs)
          .values({
            userId,
            schemaVersion: spec.schema_version,
            specJson,
            specYaml: rawYaml,
            version: nextVersion,
            updatedAt: nowIso,
          })
          .run();
      }

      tx.insert(userSpecRevisions)
        .values({
          userId,
          version: nextVersion,
          specYaml: rawYaml,
          createdAt: nowIso,
        })
        .run();

      return { version: nextVersion, updatedAt: nowIso };
    });
  }

  public async listUserSpecRevisions(
    userId: string,
  ): Promise<SpecRevisionItem[]> {
    const rows = this.db
      .select({
        id: userSpecRevisions.id,
        version: userSpecRevisions.version,
        createdAt: userSpecRevisions.createdAt,
        rawYaml: userSpecRevisions.specYaml,
      })
      .from(userSpecRevisions)
      .where(eq(userSpecRevisions.userId, userId))
      .orderBy(desc(userSpecRevisions.version), desc(userSpecRevisions.id))
      .all();

    return rows;
  }

  public async getEarliestManualLogDate(
    userId: string,
  ): Promise<IsoDate | null> {
    const row = this.db
      .select({ minDate: min(dailyLogs.logDate) })
      .from(dailyLogs)
      .where(
        and(eq(dailyLogs.userId, userId), eq(dailyLogs.isAutoMissed, false)),
      )
      .get();

    return row?.minDate ?? null;
  }

  public async getDailyLogsInRange(
    userId: string,
    startDate: IsoDate,
    endDate: IsoDate,
  ): Promise<DailyLogEntry[]> {
    const rows = this.db
      .select()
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
      logDate: row.logDate,
      habitId: row.habitId,
      status: row.status,
      durationMin: row.durationMin,
      note: row.note,
      isAutoMissed: row.isAutoMissed,
      updatedAt: row.updatedAt,
    }));
  }

  public async getAllHabitLogs(
    userId: string,
    habitId: string,
  ): Promise<DailyLogEntry[]> {
    const rows = this.db
      .select()
      .from(dailyLogs)
      .where(and(eq(dailyLogs.userId, userId), eq(dailyLogs.habitId, habitId)))
      .orderBy(asc(dailyLogs.logDate))
      .all();

    return rows.map((row) => ({
      logDate: row.logDate,
      habitId: row.habitId,
      status: row.status,
      durationMin: row.durationMin,
      note: row.note,
      isAutoMissed: row.isAutoMissed,
      updatedAt: row.updatedAt,
    }));
  }

  public async listAllDailyLogs(userId: string): Promise<DailyLogEntry[]> {
    const rows = this.db
      .select()
      .from(dailyLogs)
      .where(eq(dailyLogs.userId, userId))
      .orderBy(asc(dailyLogs.logDate), asc(dailyLogs.habitId))
      .all();

    return rows.map((row) => ({
      logDate: row.logDate,
      habitId: row.habitId,
      status: row.status,
      durationMin: row.durationMin,
      note: row.note,
      isAutoMissed: row.isAutoMissed,
      updatedAt: row.updatedAt,
    }));
  }

  public async getDailyLog(
    userId: string,
    logDate: IsoDate,
    habitId: string,
  ): Promise<DailyLogEntry | null> {
    const row = this.db
      .select()
      .from(dailyLogs)
      .where(
        and(
          eq(dailyLogs.userId, userId),
          eq(dailyLogs.logDate, logDate),
          eq(dailyLogs.habitId, habitId),
        ),
      )
      .get();

    if (!row) {
      return null;
    }

    return {
      logDate: row.logDate,
      habitId: row.habitId,
      status: row.status,
      durationMin: row.durationMin,
      note: row.note,
      isAutoMissed: row.isAutoMissed,
      updatedAt: row.updatedAt,
    };
  }

  public async upsertDailyLog(
    userId: string,
    input: {
      logDate: IsoDate;
      habitId: string;
      status: ExecutionStatus;
      durationMin: number | null;
      note: string;
    },
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    this.db
      .insert(dailyLogs)
      .values({
        userId,
        logDate: input.logDate,
        habitId: input.habitId,
        status: input.status,
        durationMin: input.durationMin,
        note: input.note,
        isAutoMissed: false,
        updatedAt: nowIso,
      })
      .onConflictDoUpdate({
        target: [dailyLogs.userId, dailyLogs.logDate, dailyLogs.habitId],
        set: {
          status: input.status,
          durationMin: input.durationMin,
          note: input.note,
          isAutoMissed: false,
          updatedAt: nowIso,
        },
      })
      .run();
  }

  public async resolveAndUpsertDailyLog(
    userId: string,
    input: {
      logDate: IsoDate;
      habitId: string;
      status: ExecutionStatus;
      durationMin?: number | null | undefined;
      note?: string | undefined;
    },
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    this.db.transaction((tx) => {
      const existing = tx
        .select()
        .from(dailyLogs)
        .where(
          and(
            eq(dailyLogs.userId, userId),
            eq(dailyLogs.logDate, input.logDate),
            eq(dailyLogs.habitId, input.habitId),
          ),
        )
        .get();

      const isExistingAutoMissed =
        existing?.isAutoMissed === true ||
        (existing?.status === "MISSED" && existing?.note === "auto-missed");

      let nextNote: string;
      if (isExistingAutoMissed) {
        nextNote =
          input.note === undefined ||
          input.note === "" ||
          input.note === "auto-missed"
            ? ""
            : input.note;
      } else if (existing) {
        nextNote = input.note === undefined ? existing.note : input.note;
      } else {
        nextNote = input.note ?? "";
      }

      const nextDurationMin =
        input.status === "MISSED"
          ? null
          : input.durationMin !== undefined
            ? input.durationMin
            : (existing?.durationMin ?? null);

      tx.insert(dailyLogs)
        .values({
          userId,
          logDate: input.logDate,
          habitId: input.habitId,
          status: input.status,
          durationMin: nextDurationMin,
          note: nextNote,
          isAutoMissed: false,
          updatedAt: nowIso,
        })
        .onConflictDoUpdate({
          target: [dailyLogs.userId, dailyLogs.logDate, dailyLogs.habitId],
          set: {
            status: input.status,
            durationMin: nextDurationMin,
            note: nextNote,
            isAutoMissed: false,
            updatedAt: nowIso,
          },
        })
        .run();
    });
  }

  public async deleteDailyLog(
    userId: string,
    logDate: IsoDate,
    habitId: string,
  ): Promise<boolean> {
    const result = this.db
      .delete(dailyLogs)
      .where(
        and(
          eq(dailyLogs.userId, userId),
          eq(dailyLogs.logDate, logDate),
          eq(dailyLogs.habitId, habitId),
        ),
      )
      .run();
    return result.changes > 0;
  }

  public async insertMissingDailyLogs(
    userId: string,
    entries: readonly { logDate: IsoDate; habitId: string }[],
  ): Promise<void> {
    if (entries.length === 0) {
      return;
    }

    const nowIso = new Date().toISOString();
    this.db.transaction((tx) => {
      for (const chunk of chunkArray(entries, INSERT_CHUNK_SIZE)) {
        tx.insert(dailyLogs)
          .values(
            chunk.map((entry) => ({
              userId,
              logDate: entry.logDate,
              habitId: entry.habitId,
              status: "MISSED" as const,
              durationMin: null,
              note: "auto-missed",
              isAutoMissed: true,
              updatedAt: nowIso,
            })),
          )
          .onConflictDoNothing({
            target: [dailyLogs.userId, dailyLogs.logDate, dailyLogs.habitId],
          })
          .run();
      }
    });
  }

  public async getAntiGoalLogsInRange(
    userId: string,
    startDate: IsoDate,
    endDate: IsoDate,
  ): Promise<AntiGoalLogEntry[]> {
    const rows = this.db
      .select()
      .from(antiGoalLogs)
      .where(
        and(
          eq(antiGoalLogs.userId, userId),
          gte(antiGoalLogs.logDate, startDate),
          lte(antiGoalLogs.logDate, endDate),
        ),
      )
      .orderBy(asc(antiGoalLogs.logDate), asc(antiGoalLogs.antiGoalId))
      .all();

    return rows.map((row) => ({
      logDate: row.logDate,
      antiGoalId: row.antiGoalId,
      breached: row.breached,
      note: row.note,
      updatedAt: row.updatedAt,
    }));
  }

  public async listAllAntiGoalLogs(
    userId: string,
  ): Promise<AntiGoalLogEntry[]> {
    const rows = this.db
      .select()
      .from(antiGoalLogs)
      .where(eq(antiGoalLogs.userId, userId))
      .orderBy(asc(antiGoalLogs.logDate), asc(antiGoalLogs.antiGoalId))
      .all();

    return rows.map((row) => ({
      logDate: row.logDate,
      antiGoalId: row.antiGoalId,
      breached: row.breached,
      note: row.note,
      updatedAt: row.updatedAt,
    }));
  }

  public async upsertAntiGoalLog(
    userId: string,
    input: {
      logDate: IsoDate;
      antiGoalId: string;
      breached: boolean;
      note: string;
    },
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    this.db
      .insert(antiGoalLogs)
      .values({
        userId,
        logDate: input.logDate,
        antiGoalId: input.antiGoalId,
        breached: input.breached,
        note: input.note,
        updatedAt: nowIso,
      })
      .onConflictDoUpdate({
        target: [
          antiGoalLogs.userId,
          antiGoalLogs.logDate,
          antiGoalLogs.antiGoalId,
        ],
        set: {
          breached: input.breached,
          note: input.note,
          updatedAt: nowIso,
        },
      })
      .run();
  }

  public async saveWeeklyReview(
    userId: string,
    submission: WeeklyReviewSubmission,
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    const payloadJson = JSON.stringify(submission);

    this.db.transaction((tx) => {
      tx.insert(weeklyReviews)
        .values({
          userId,
          weekId: submission.weekId,
          submittedAt: nowIso,
          reflectionNote: submission.reflectionNote,
          recoveryCompleted: submission.recoveryCompleted,
          payloadJson,
        })
        .onConflictDoUpdate({
          target: [weeklyReviews.userId, weeklyReviews.weekId],
          set: {
            submittedAt: nowIso,
            reflectionNote: submission.reflectionNote,
            recoveryCompleted: submission.recoveryCompleted,
            payloadJson,
          },
        })
        .run();

      const diagnosticHabitIds = submission.diagnostics.map((d) => d.habitId);
      if (diagnosticHabitIds.length === 0) {
        tx.delete(systemPatches)
          .where(
            and(
              eq(systemPatches.userId, userId),
              eq(systemPatches.weekId, submission.weekId),
              eq(systemPatches.status, "OPEN"),
            ),
          )
          .run();
      } else {
        tx.delete(systemPatches)
          .where(
            and(
              eq(systemPatches.userId, userId),
              eq(systemPatches.weekId, submission.weekId),
              eq(systemPatches.status, "OPEN"),
              notInArray(systemPatches.habitId, diagnosticHabitIds),
            ),
          )
          .run();
      }

      for (const diag of submission.diagnostics) {
        const existing = tx
          .select({ id: systemPatches.id })
          .from(systemPatches)
          .where(
            and(
              eq(systemPatches.userId, userId),
              eq(systemPatches.weekId, submission.weekId),
              eq(systemPatches.habitId, diag.habitId),
            ),
          )
          .orderBy(asc(systemPatches.id))
          .get();

        if (existing) {
          tx.update(systemPatches)
            .set({
              rootCause: diag.rootCause,
              systemPatch: diag.systemPatch,
              updatedAt: nowIso,
            })
            .where(
              and(
                eq(systemPatches.id, existing.id),
                eq(systemPatches.userId, userId),
              ),
            )
            .run();
        } else {
          tx.insert(systemPatches)
            .values({
              userId,
              weekId: submission.weekId,
              habitId: diag.habitId,
              rootCause: diag.rootCause,
              systemPatch: diag.systemPatch,
              status: "OPEN",
              createdAt: nowIso,
              updatedAt: nowIso,
            })
            .run();
        }
      }
    });
  }

  public async getWeeklyReview(
    userId: string,
    weekId: IsoWeekId,
  ): Promise<WeeklyReviewRecord | null> {
    const row = this.db
      .select()
      .from(weeklyReviews)
      .where(
        and(eq(weeklyReviews.userId, userId), eq(weeklyReviews.weekId, weekId)),
      )
      .get();

    if (!row) {
      return null;
    }

    const parsed: unknown = JSON.parse(row.payloadJson);
    const payload = WeeklyReviewSubmissionSchema.parse(parsed);
    return {
      weekId: row.weekId,
      submittedAt: row.submittedAt,
      payload,
    };
  }

  public async listWeeklyReviews(
    userId: string,
  ): Promise<WeeklyReviewRecord[]> {
    const rows = this.db
      .select()
      .from(weeklyReviews)
      .where(eq(weeklyReviews.userId, userId))
      .orderBy(desc(weeklyReviews.weekId))
      .all();

    return rows.map((row) => {
      const parsed: unknown = JSON.parse(row.payloadJson);
      const payload = WeeklyReviewSubmissionSchema.parse(parsed);
      return {
        weekId: row.weekId,
        submittedAt: row.submittedAt,
        payload,
      };
    });
  }

  public async listPatches(userId: string): Promise<SystemPatchItem[]> {
    const rows = this.db
      .select()
      .from(systemPatches)
      .where(eq(systemPatches.userId, userId))
      .orderBy(desc(systemPatches.weekId), desc(systemPatches.id))
      .all();

    return rows.map((row) => ({
      id: row.id,
      weekId: row.weekId,
      habitId: row.habitId,
      rootCause: row.rootCause,
      systemPatch: row.systemPatch,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
  }

  public async updatePatchStatus(
    userId: string,
    patchId: number,
    status: PatchStatus,
  ): Promise<boolean> {
    const nowIso = new Date().toISOString();
    const updated = this.db
      .update(systemPatches)
      .set({
        status,
        updatedAt: nowIso,
      })
      .where(
        and(eq(systemPatches.id, patchId), eq(systemPatches.userId, userId)),
      )
      .returning({ id: systemPatches.id })
      .get();

    return updated !== undefined;
  }

  public async replaceUserDataFromImport(
    userId: string,
    input: {
      spec: SystemSpec;
      rawYaml: string;
      dailyLogs: readonly DailyLogEntry[];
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
  ): Promise<{ specVersion: number }> {
    const nowIso = new Date().toISOString();
    const specJson = JSON.stringify(input.spec);

    return this.db.transaction((tx) => {
      const existing = tx
        .select({ version: userSpecs.version })
        .from(userSpecs)
        .where(eq(userSpecs.userId, userId))
        .get();

      const nextVersion = existing ? existing.version + 1 : 1;

      if (existing) {
        tx.update(userSpecs)
          .set({
            schemaVersion: input.spec.schema_version,
            specJson,
            specYaml: input.rawYaml,
            version: nextVersion,
            updatedAt: nowIso,
          })
          .where(eq(userSpecs.userId, userId))
          .run();
      } else {
        tx.insert(userSpecs)
          .values({
            userId,
            schemaVersion: input.spec.schema_version,
            specJson,
            specYaml: input.rawYaml,
            version: nextVersion,
            updatedAt: nowIso,
          })
          .run();
      }

      tx.insert(userSpecRevisions)
        .values({
          userId,
          version: nextVersion,
          specYaml: input.rawYaml,
          createdAt: nowIso,
        })
        .run();

      tx.delete(dailyLogs).where(eq(dailyLogs.userId, userId)).run();
      tx.delete(antiGoalLogs).where(eq(antiGoalLogs.userId, userId)).run();
      tx.delete(weeklyReviews).where(eq(weeklyReviews.userId, userId)).run();
      tx.delete(systemPatches).where(eq(systemPatches.userId, userId)).run();

      for (const chunk of chunkArray(input.dailyLogs, INSERT_CHUNK_SIZE)) {
        tx.insert(dailyLogs)
          .values(
            chunk.map((log) => ({
              userId,
              logDate: log.logDate,
              habitId: log.habitId,
              status: log.status,
              durationMin: log.durationMin,
              note: log.note,
              isAutoMissed: log.isAutoMissed,
              updatedAt: log.updatedAt,
            })),
          )
          .run();
      }

      for (const chunk of chunkArray(input.antiGoalLogs, INSERT_CHUNK_SIZE)) {
        tx.insert(antiGoalLogs)
          .values(
            chunk.map((ag) => ({
              userId,
              logDate: ag.logDate,
              antiGoalId: ag.antiGoalId,
              breached: ag.breached,
              note: ag.note,
              updatedAt: ag.updatedAt,
            })),
          )
          .run();
      }

      for (const chunk of chunkArray(input.weeklyReviews, 50)) {
        tx.insert(weeklyReviews)
          .values(
            chunk.map((rev) => ({
              userId,
              weekId: rev.weekId,
              submittedAt: rev.submittedAt,
              reflectionNote: rev.payload.reflectionNote,
              recoveryCompleted: rev.payload.recoveryCompleted,
              payloadJson: JSON.stringify(rev.payload),
            })),
          )
          .run();
      }

      for (const chunk of chunkArray(input.systemPatches, INSERT_CHUNK_SIZE)) {
        tx.insert(systemPatches)
          .values(
            chunk.map((patch) => ({
              userId,
              weekId: patch.weekId,
              habitId: patch.habitId,
              rootCause: patch.rootCause,
              systemPatch: patch.systemPatch,
              status: patch.status,
              createdAt: patch.createdAt,
              updatedAt: patch.updatedAt,
            })),
          )
          .run();
      }

      return { specVersion: nextVersion };
    });
  }
}
