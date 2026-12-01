import {
  type AntiGoalDailyItem,
  type DeleteDailyLogQuery,
  type DeleteDailyLogResponse,
  type DiagnosticPatch,
  type ExportBundle,
  type ExportBundleResponse,
  type GetDailyResponse,
  type GetWeeklyReviewReportResponse,
  type GetWeeklyTelemetryResponse,
  type HabitDailyItem,
  type HabitTelemetry,
  type ImportBundleBody,
  type ImportBundleResponse,
  type IsoDate,
  type IsoWeekId,
  type LegacyPrototypeExport,
  type ListPatchesResponse,
  type ListWeeklyReviewsResponse,
  type LogAntiGoalBody,
  type LogAntiGoalResponse,
  type LogDailyBody,
  type LogDailyResponse,
  type PatchStatus,
  parseSpecYaml,
  type SaveSpecBody,
  type SaveSpecJsonBody,
  type SaveSpecResponse,
  type SpecResponse,
  type SpecRevisionItem,
  type SpecValidateResponse,
  type SubmitWeeklyReviewBody,
  type SubmitWeeklyReviewResponse,
  type SystemPatchItem,
  type SystemSpec,
  SystemSpecSchema,
  stringifySpecYaml,
  type UpdatePatchBody,
  type UpdatePatchResponse,
  type WeeklyReviewRecord,
  WeeklyReviewSubmissionSchema,
} from "@coherence/contracts";
import { ZodError } from "zod";
import { AppError } from "../../shared/errors.js";
import {
  type AntiGoalLogEntry,
  addDaysIso,
  computeHabitStreak,
  computeMissingAutoMissedEntries,
  computeWeekDayMatrix,
  computeWeeklyReviewReport,
  computeWeeklyTelemetry,
  currentWeekId,
  type DailyLogEntry,
  getIsoWeekBounds,
  resolveTodayIso,
} from "./engine.js";
import type { StoredUserSpec, TrackingRepository } from "./repository.js";

export interface TrackingService {
  getSpec(userId: string): Promise<SpecResponse>;
  validateSpecYaml(body: SaveSpecBody): SpecValidateResponse;
  saveSpecYaml(userId: string, body: SaveSpecBody): Promise<SaveSpecResponse>;
  saveSpecJson(
    userId: string,
    body: SaveSpecJsonBody,
  ): Promise<SaveSpecResponse>;
  listSpecRevisions(userId: string): Promise<SpecRevisionItem[]>;
  getDaily(
    userId: string,
    logDate?: IsoDate | undefined,
  ): Promise<GetDailyResponse>;
  logDaily(userId: string, body: LogDailyBody): Promise<LogDailyResponse>;
  deleteDailyLog(
    userId: string,
    query: DeleteDailyLogQuery,
  ): Promise<DeleteDailyLogResponse>;
  logAntiGoal(
    userId: string,
    body: LogAntiGoalBody,
  ): Promise<LogAntiGoalResponse>;
  getWeeklyTelemetry(
    userId: string,
    weekId?: IsoWeekId | undefined,
  ): Promise<GetWeeklyTelemetryResponse>;
  submitWeeklyReview(
    userId: string,
    body: SubmitWeeklyReviewBody,
  ): Promise<SubmitWeeklyReviewResponse>;
  listWeeklyReviews(userId: string): Promise<ListWeeklyReviewsResponse>;
  getWeeklyReviewReport(
    userId: string,
    weekId: IsoWeekId,
  ): Promise<GetWeeklyReviewReportResponse>;
  listPatches(userId: string): Promise<ListPatchesResponse>;
  updatePatchStatus(
    userId: string,
    patchId: number,
    body: UpdatePatchBody,
  ): Promise<UpdatePatchResponse>;
  exportBundle(userId: string): Promise<ExportBundleResponse>;
  importBundle(
    userId: string,
    body: ImportBundleBody,
  ): Promise<ImportBundleResponse>;
}

function isExportBundle(
  bundle: ExportBundle | LegacyPrototypeExport,
): bundle is ExportBundle {
  return "exportVersion" in bundle && bundle.exportVersion === "2.0";
}

function normalizeLegacyPatchText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length >= 5) {
    return trimmed.slice(0, 500);
  }
  if (trimmed.length > 0) {
    return `${trimmed} (legacy)`.slice(0, 500);
  }
  return "Legacy patch";
}

function dedupeBy<T>(items: readonly T[], keyFn: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(keyFn(item), item);
  }
  return Array.from(map.values());
}

export class DefaultTrackingService implements TrackingService {
  private readonly repo: TrackingRepository;

  constructor(repo: TrackingRepository) {
    this.repo = repo;
  }

  private parseSpecYamlOrThrow(rawYaml: string): SystemSpec {
    try {
      return parseSpecYaml(rawYaml);
    } catch (err) {
      if (err instanceof ZodError || err instanceof AppError) {
        throw err;
      }
      throw new AppError(
        422,
        "VALIDATION_ERROR",
        err instanceof Error ? err.message : "Invalid YAML specification.",
      );
    }
  }

  private async getUserSpecOrThrow(userId: string): Promise<StoredUserSpec> {
    const stored = await this.repo.getUserSpec(userId);
    if (!stored) {
      throw new AppError(404, "NOT_FOUND", "User specification not found.");
    }
    return stored;
  }

  private async ensureBackfill(
    userId: string,
    spec: SystemSpec,
  ): Promise<IsoDate> {
    const userCtx = await this.repo.getUserContext(userId);
    if (!userCtx) {
      throw new AppError(401, "UNAUTHORIZED", "User not found.");
    }

    const todayIsoInTz = resolveTodayIso(userCtx.timezone);
    const createdInstant = new Date(userCtx.createdAt);
    const userCreatedIsoInTz = resolveTodayIso(
      userCtx.timezone,
      createdInstant,
    );
    const earliestManual = await this.repo.getEarliestManualLogDate(userId);

    let anchorStart = userCreatedIsoInTz;
    if (earliestManual !== null && earliestManual < anchorStart) {
      anchorStart = earliestManual;
    }
    let effectiveStart = spec.system_state.start_date;
    if (anchorStart > effectiveStart) {
      effectiveStart = anchorStart;
    }
    const yesterday = addDaysIso(todayIsoInTz, -1);
    let effectiveEnd = yesterday;
    if (spec.system_state.end_date < effectiveEnd) {
      effectiveEnd = spec.system_state.end_date;
    }

    if (effectiveStart <= effectiveEnd) {
      const existingLogs = await this.repo.getDailyLogsInRange(
        userId,
        effectiveStart,
        effectiveEnd,
      );
      const missing = computeMissingAutoMissedEntries(
        spec,
        existingLogs,
        todayIsoInTz,
        effectiveStart,
      );
      if (missing.length > 0) {
        await this.repo.insertMissingDailyLogs(userId, missing);
      }
    }

    return todayIsoInTz;
  }

  public async getSpec(userId: string): Promise<SpecResponse> {
    const stored = await this.getUserSpecOrThrow(userId);
    return {
      coherenceValid: true,
      version: stored.version,
      updatedAt: stored.updatedAt,
      spec: stored.spec,
      rawYaml: stored.rawYaml,
    };
  }

  public validateSpecYaml(body: SaveSpecBody): SpecValidateResponse {
    const spec = this.parseSpecYamlOrThrow(body.yamlContent);
    return {
      valid: true,
      cycleId: spec.system_state.cycle_id,
      habitsCount: spec.atomic_habits.length,
      scheduleBlocksCount: spec.weekly_schedule.length,
    };
  }

  public async saveSpecYaml(
    userId: string,
    body: SaveSpecBody,
  ): Promise<SaveSpecResponse> {
    const spec = this.parseSpecYamlOrThrow(body.yamlContent);
    const saved = await this.repo.saveUserSpec(userId, spec, body.yamlContent);
    return {
      saved: true,
      version: saved.version,
      cycleId: spec.system_state.cycle_id,
    };
  }

  public async saveSpecJson(
    userId: string,
    body: SaveSpecJsonBody,
  ): Promise<SaveSpecResponse> {
    const spec = SystemSpecSchema.parse(body);
    const rawYaml = stringifySpecYaml(spec);
    const saved = await this.repo.saveUserSpec(userId, spec, rawYaml);
    return {
      saved: true,
      version: saved.version,
      cycleId: spec.system_state.cycle_id,
    };
  }

  public async listSpecRevisions(userId: string): Promise<SpecRevisionItem[]> {
    return this.repo.listUserSpecRevisions(userId);
  }

  public async getDaily(
    userId: string,
    logDate?: IsoDate | undefined,
  ): Promise<GetDailyResponse> {
    const { spec } = await this.getUserSpecOrThrow(userId);
    const todayIsoInTz = await this.ensureBackfill(userId, spec);
    const targetDate = logDate ?? todayIsoInTz;
    const weekId = currentWeekId(targetDate);
    const { startDate, endDate } = getIsoWeekBounds(weekId);

    const [weekLogs, weekAntiGoalLogs, allLogs] = await Promise.all([
      this.repo.getDailyLogsInRange(userId, startDate, endDate),
      this.repo.getAntiGoalLogsInRange(userId, startDate, endDate),
      this.repo.listAllDailyLogs(userId),
    ]);

    const weeklySummary = computeWeeklyTelemetry(
      spec,
      weekId,
      weekLogs,
      weekAntiGoalLogs,
    );
    const habitIds = spec.atomic_habits.map((h) => h.id);
    const weekMatrix = computeWeekDayMatrix(weekId, habitIds, weekLogs);

    const targetDayLogs = new Map<string, DailyLogEntry>();
    for (const log of weekLogs) {
      if (log.logDate === targetDate) {
        targetDayLogs.set(log.habitId, log);
      }
    }

    const logsByHabit = new Map<string, DailyLogEntry[]>();
    for (const log of allLogs) {
      const list = logsByHabit.get(log.habitId) ?? [];
      list.push(log);
      logsByHabit.set(log.habitId, list);
    }

    const habits: HabitDailyItem[] = spec.atomic_habits.map((habit) => {
      const todayLog = targetDayLogs.get(habit.id);
      const habitLogs = logsByHabit.get(habit.id) ?? [];
      return {
        ...habit,
        todayStatus: todayLog ? todayLog.status : null,
        todayDurationMin: todayLog ? todayLog.durationMin : null,
        todayNote: todayLog ? todayLog.note : "",
        todayIsAutoMissed: todayLog ? todayLog.isAutoMissed : false,
        streak: computeHabitStreak(
          habitLogs,
          targetDate,
          habit.weekly_target_days,
        ),
        weekDays: weekMatrix[habit.id] ?? [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
        ],
      };
    });

    const targetAgLogs = new Map<string, AntiGoalLogEntry>();
    for (const agLog of weekAntiGoalLogs) {
      if (agLog.logDate === targetDate) {
        targetAgLogs.set(agLog.antiGoalId, agLog);
      }
    }

    const antiGoals: AntiGoalDailyItem[] = spec.anti_goals.map((ag) => ({
      ...ag,
      breachedToday: targetAgLogs.get(ag.id)?.breached ?? false,
      todayNote: targetAgLogs.get(ag.id)?.note ?? "",
    }));

    return {
      date: targetDate,
      weekId,
      habits,
      antiGoals,
      weeklySummary,
    };
  }

  public async logDaily(
    userId: string,
    body: LogDailyBody,
  ): Promise<LogDailyResponse> {
    const { spec } = await this.getUserSpecOrThrow(userId);
    const exists = spec.atomic_habits.some((h) => h.id === body.habitId);
    if (!exists) {
      throw new AppError(
        404,
        "NOT_FOUND",
        `Habit '${body.habitId}' not found in user specification.`,
      );
    }

    await this.repo.resolveAndUpsertDailyLog(userId, {
      logDate: body.logDate,
      habitId: body.habitId,
      status: body.status,
      durationMin: body.durationMin,
      note: body.note,
    });

    return {
      saved: true,
      habitId: body.habitId,
      status: body.status,
    };
  }

  public async deleteDailyLog(
    userId: string,
    query: DeleteDailyLogQuery,
  ): Promise<DeleteDailyLogResponse> {
    const { spec } = await this.getUserSpecOrThrow(userId);
    const exists = spec.atomic_habits.some((h) => h.id === query.habitId);
    if (!exists) {
      throw new AppError(
        404,
        "NOT_FOUND",
        `Habit '${query.habitId}' not found in user specification.`,
      );
    }

    await this.repo.deleteDailyLog(userId, query.logDate, query.habitId);

    return {
      deleted: true,
      habitId: query.habitId,
      logDate: query.logDate,
    };
  }

  public async logAntiGoal(
    userId: string,
    body: LogAntiGoalBody,
  ): Promise<LogAntiGoalResponse> {
    const { spec } = await this.getUserSpecOrThrow(userId);
    const exists = spec.anti_goals.some((a) => a.id === body.antiGoalId);
    if (!exists) {
      throw new AppError(
        404,
        "NOT_FOUND",
        `Anti-goal '${body.antiGoalId}' not found in user specification.`,
      );
    }

    await this.repo.upsertAntiGoalLog(userId, {
      logDate: body.logDate,
      antiGoalId: body.antiGoalId,
      breached: body.breached,
      note: body.note,
    });

    return {
      saved: true,
      antiGoalId: body.antiGoalId,
      breached: body.breached,
    };
  }

  public async getWeeklyTelemetry(
    userId: string,
    weekId?: IsoWeekId | undefined,
  ): Promise<GetWeeklyTelemetryResponse> {
    const { spec } = await this.getUserSpecOrThrow(userId);
    const todayIsoInTz = await this.ensureBackfill(userId, spec);
    const targetWeekId = weekId ?? currentWeekId(todayIsoInTz);
    const { startDate, endDate } = getIsoWeekBounds(targetWeekId);

    const [weekLogs, weekAntiGoalLogs] = await Promise.all([
      this.repo.getDailyLogsInRange(userId, startDate, endDate),
      this.repo.getAntiGoalLogsInRange(userId, startDate, endDate),
    ]);

    return computeWeeklyTelemetry(
      spec,
      targetWeekId,
      weekLogs,
      weekAntiGoalLogs,
    );
  }

  public async submitWeeklyReview(
    userId: string,
    body: SubmitWeeklyReviewBody,
  ): Promise<SubmitWeeklyReviewResponse> {
    const { spec } = await this.getUserSpecOrThrow(userId);
    await this.ensureBackfill(userId, spec);

    const { startDate, endDate } = getIsoWeekBounds(body.weekId);
    const [weekLogs, weekAntiGoalLogs] = await Promise.all([
      this.repo.getDailyLogsInRange(userId, startDate, endDate),
      this.repo.getAntiGoalLogsInRange(userId, startDate, endDate),
    ]);

    const authoritative = computeWeeklyTelemetry(
      spec,
      body.weekId,
      weekLogs,
      weekAntiGoalLogs,
    );

    const habitIds = new Set(spec.atomic_habits.map((h) => h.id));
    for (const diag of body.diagnostics) {
      if (!habitIds.has(diag.habitId)) {
        throw new AppError(
          422,
          "VALIDATION_ERROR",
          `Diagnostic references unknown habit '${diag.habitId}'.`,
        );
      }
    }
    for (const skipped of body.skippedHabits) {
      if (!habitIds.has(skipped.habitId)) {
        throw new AppError(
          422,
          "VALIDATION_ERROR",
          `Skipped habit references unknown habit '${skipped.habitId}'.`,
        );
      }
    }

    const dedupedDiagnostics = dedupeBy(body.diagnostics, (d) => d.habitId);
    const dedupedSkipped = dedupeBy(body.skippedHabits, (s) => s.habitId);

    const authoritativeSubmission = WeeklyReviewSubmissionSchema.parse({
      weekId: body.weekId,
      habitRates: authoritative.habitRates,
      diagnostics: dedupedDiagnostics,
      skippedHabits: dedupedSkipped,
      reflectionNote: body.reflectionNote,
      recoveryCompleted: body.recoveryCompleted,
    });

    await this.repo.saveWeeklyReview(userId, authoritativeSubmission);

    return {
      saved: true,
      weekId: body.weekId,
    };
  }

  public async listWeeklyReviews(
    userId: string,
  ): Promise<ListWeeklyReviewsResponse> {
    return this.repo.listWeeklyReviews(userId);
  }

  public async getWeeklyReviewReport(
    userId: string,
    weekId: IsoWeekId,
  ): Promise<GetWeeklyReviewReportResponse> {
    const review = await this.repo.getWeeklyReview(userId, weekId);
    if (!review) {
      throw new AppError(
        404,
        "NOT_FOUND",
        `Weekly review for '${weekId}' not found.`,
      );
    }

    const { spec } = await this.getUserSpecOrThrow(userId);
    const { startDate, endDate } = getIsoWeekBounds(weekId);
    const prevWeekId = currentWeekId(addDaysIso(startDate, -7));

    const [weekLogs, weekAntiGoalLogs, allPatches, prevReview] =
      await Promise.all([
        this.repo.getDailyLogsInRange(userId, startDate, endDate),
        this.repo.getAntiGoalLogsInRange(userId, startDate, endDate),
        this.repo.listPatches(userId),
        this.repo.getWeeklyReview(userId, prevWeekId),
      ]);

    const prevRates = prevReview?.payload.habitRates ?? [];
    const previousWeekRatePct =
      prevRates.length > 0
        ? Math.round(
            (prevRates.reduce((acc, item) => acc + item.ratePct, 0) /
              prevRates.length +
              Number.EPSILON) *
              10,
          ) / 10
        : null;

    return computeWeeklyReviewReport({
      review,
      spec,
      weekLogs,
      weekAntiGoalLogs,
      weekPatches: allPatches,
      previousWeekRatePct,
    });
  }

  public async listPatches(userId: string): Promise<ListPatchesResponse> {
    return this.repo.listPatches(userId);
  }

  public async updatePatchStatus(
    userId: string,
    patchId: number,
    body: UpdatePatchBody,
  ): Promise<UpdatePatchResponse> {
    const updated = await this.repo.updatePatchStatus(
      userId,
      patchId,
      body.status,
    );
    if (!updated) {
      throw new AppError(
        404,
        "NOT_FOUND",
        `System patch ${patchId} not found.`,
      );
    }

    return {
      updated: true,
      id: patchId,
      status: body.status,
    };
  }

  public async exportBundle(userId: string): Promise<ExportBundleResponse> {
    const { spec } = await this.getUserSpecOrThrow(userId);
    const [dailyLogs, antiGoalLogs, weeklyReviews, systemPatches] =
      await Promise.all([
        this.repo.listAllDailyLogs(userId),
        this.repo.listAllAntiGoalLogs(userId),
        this.repo.listWeeklyReviews(userId),
        this.repo.listPatches(userId),
      ]);

    return {
      exportVersion: "2.0",
      exportedAt: new Date().toISOString(),
      spec,
      dailyLogs,
      antiGoalLogs,
      weeklyReviews,
      systemPatches,
    };
  }

  public async importBundle(
    userId: string,
    body: ImportBundleBody,
  ): Promise<ImportBundleResponse> {
    if (body.mode === "spec_yaml_only") {
      const spec = this.parseSpecYamlOrThrow(body.yamlContent);
      const saved = await this.repo.saveUserSpec(
        userId,
        spec,
        body.yamlContent,
      );
      return {
        imported: true,
        specVersion: saved.version,
        dailyLogsCount: 0,
        weeklyReviewsCount: 0,
      };
    }

    const nowIso = new Date().toISOString();
    const bundle = body.bundle;

    let spec: SystemSpec;
    let rawYaml: string;
    let dailyLogs: DailyLogEntry[];
    let antiGoalLogs: AntiGoalLogEntry[];
    let weeklyReviews: WeeklyReviewRecord[];
    let systemPatches: {
      weekId: IsoWeekId;
      habitId: string;
      rootCause: SystemPatchItem["rootCause"];
      systemPatch: string;
      status: PatchStatus;
      createdAt: string;
      updatedAt: string;
    }[];

    if (isExportBundle(bundle)) {
      spec = bundle.spec;
      rawYaml = stringifySpecYaml(bundle.spec);
      dailyLogs = dedupeBy(
        bundle.dailyLogs.map((log) => {
          const isAutoMissedEntry =
            log.isAutoMissed ||
            (log.status === "MISSED" && log.note.trim() === "auto-missed");
          return {
            ...log,
            note: isAutoMissedEntry ? "" : log.note,
            isAutoMissed: isAutoMissedEntry,
          };
        }),
        (l) => `${l.logDate}\u0000${l.habitId}`,
      );
      antiGoalLogs = dedupeBy(
        bundle.antiGoalLogs,
        (a) => `${a.logDate}\u0000${a.antiGoalId}`,
      );
      weeklyReviews = dedupeBy(bundle.weeklyReviews, (r) => r.weekId);
      systemPatches = bundle.systemPatches.map((p) => ({
        weekId: p.weekId,
        habitId: p.habitId,
        rootCause: p.rootCause,
        systemPatch: p.systemPatch,
        status: p.status,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));
    } else {
      spec = bundle.spec;
      rawYaml = stringifySpecYaml(bundle.spec);

      dailyLogs = dedupeBy(
        bundle.daily_logs.map((log) => {
          const isAutoMissedEntry =
            log.note.trim() === "auto-missed" && log.status === "MISSED";
          return {
            logDate: log.log_date,
            habitId: log.habit_id,
            status: log.status,
            durationMin: log.duration_min ?? null,
            note: isAutoMissedEntry ? "" : log.note,
            isAutoMissed: isAutoMissedEntry,
            updatedAt: log.updated_at ?? nowIso,
          };
        }),
        (l) => `${l.logDate}\u0000${l.habitId}`,
      );

      antiGoalLogs = dedupeBy(
        bundle.anti_goal_logs.map((ag) => ({
          logDate: ag.log_date,
          antiGoalId: ag.anti_goal_id,
          breached:
            typeof ag.breached === "boolean" ? ag.breached : ag.breached !== 0,
          note: ag.note,
          updatedAt: ag.updated_at ?? nowIso,
        })),
        (a) => `${a.logDate}\u0000${a.antiGoalId}`,
      );

      systemPatches = bundle.system_patches.map((p) => ({
        weekId: p.week_id,
        habitId: p.habit_id,
        rootCause: p.root_cause,
        systemPatch: normalizeLegacyPatchText(p.system_patch),
        status: p.status,
        createdAt: p.created_at ?? nowIso,
        updatedAt: p.updated_at ?? nowIso,
      }));

      const patchLookup = new Map<
        string,
        {
          rootCause: SystemPatchItem["rootCause"];
          systemPatch: string;
        }
      >();
      for (const p of systemPatches) {
        patchLookup.set(`${p.weekId}\u0000${p.habitId}`, {
          rootCause: p.rootCause,
          systemPatch: normalizeLegacyPatchText(p.systemPatch),
        });
      }

      weeklyReviews = dedupeBy(
        bundle.weekly_reviews.map((rev) => {
          const habitRates: HabitTelemetry[] = rev.payload.habit_rates.map(
            (hr) => ({
              habitId: hr.habit_id,
              name: hr.name,
              parentKr: hr.parent_kr,
              completedCount: hr.completed_count,
              fullCount: hr.full_count,
              mveCount: hr.mve_count,
              targetDays: hr.target_days,
              ratePct: hr.rate_pct,
              needsDebug: hr.needs_debug,
            }),
          );

          const diagnostics: DiagnosticPatch[] = dedupeBy(
            rev.payload.diagnostics.map((d) => ({
              habitId: d.habit_id,
              rootCause: d.root_cause,
              systemPatch: normalizeLegacyPatchText(d.system_patch),
            })),
            (d) => d.habitId,
          );

          const diagnosedIds = new Set(diagnostics.map((d) => d.habitId));
          for (const hr of habitRates) {
            if (hr.ratePct < 70.0 && !diagnosedIds.has(hr.habitId)) {
              const fromPatch = patchLookup.get(
                `${rev.week_id}\u0000${hr.habitId}`,
              );
              diagnostics.push({
                habitId: hr.habitId,
                rootCause: fromPatch?.rootCause ?? "FRICTION",
                systemPatch:
                  fromPatch?.systemPatch ??
                  "Legacy review imported without diagnostic",
              });
              diagnosedIds.add(hr.habitId);
            }
          }

          const rawReflection =
            rev.payload.reflection_note ??
            rev.payload.master_exploration_note ??
            "";
          const reflectionNote = rawReflection.slice(0, 2000);
          const recoveryCompleted =
            rev.payload.recovery_completed ??
            rev.payload.selfcare_completed ??
            true;

          const payload = WeeklyReviewSubmissionSchema.parse({
            weekId: rev.week_id,
            habitRates,
            diagnostics,
            reflectionNote,
            recoveryCompleted,
          });

          return {
            weekId: rev.week_id,
            submittedAt: rev.submitted_at ?? nowIso,
            payload,
          };
        }),
        (r) => r.weekId,
      );
    }

    const { specVersion } = await this.repo.replaceUserDataFromImport(userId, {
      spec,
      rawYaml,
      dailyLogs,
      antiGoalLogs,
      weeklyReviews,
      systemPatches,
    });

    return {
      imported: true,
      specVersion,
      dailyLogsCount: dailyLogs.length,
      weeklyReviewsCount: weeklyReviews.length,
    };
  }
}
