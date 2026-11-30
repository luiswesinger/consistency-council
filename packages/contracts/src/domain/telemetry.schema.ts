import { z } from "zod";
import {
  AntiGoalSchema,
  AtomicHabitSchema,
  ExecutionStatusSchema,
  IsoDateSchema,
  PatchStatusSchema,
  RootCauseSchema,
  SystemSpecSchema,
} from "./spec.schema.js";

export const IsoWeekIdSchema = z
  .string()
  .regex(/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/, "Expected YYYY-Www ISO week");
export type IsoWeekId = z.infer<typeof IsoWeekIdSchema>;

export const DailyLogRequestSchema = z.object({
  logDate: IsoDateSchema,
  habitId: z.string().regex(/^HAB-\d+$/),
  status: ExecutionStatusSchema,
  durationMin: z.number().int().min(0).max(720).nullable().optional(),
  note: z.string().max(500).optional(),
});
export type DailyLogRequest = z.infer<typeof DailyLogRequestSchema>;

export const DeleteDailyLogQuerySchema = z.object({
  logDate: IsoDateSchema,
  habitId: z.string().regex(/^HAB-\d+$/),
});
export type DeleteDailyLogQuery = z.infer<typeof DeleteDailyLogQuerySchema>;

export const AntiGoalLogRequestSchema = z.object({
  logDate: IsoDateSchema,
  antiGoalId: z.string().regex(/^ANTI-\d+$/),
  breached: z.boolean(),
  note: z.string().max(500).default(""),
});
export type AntiGoalLogRequest = z.infer<typeof AntiGoalLogRequestSchema>;

export const DiagnosticPatchSchema = z.object({
  habitId: z.string().regex(/^HAB-\d+$/),
  rootCause: RootCauseSchema,
  systemPatch: z.string().trim().min(5).max(500),
});
export type DiagnosticPatch = z.infer<typeof DiagnosticPatchSchema>;

export const SkippedHabitReviewSchema = z.object({
  habitId: z.string().regex(/^HAB-\d+$/),
  reason: z.string().trim().max(300).default(""),
});
export type SkippedHabitReview = z.infer<typeof SkippedHabitReviewSchema>;

export const HabitTelemetrySchema = z.object({
  habitId: z.string().regex(/^HAB-\d+$/),
  name: z.string().min(1),
  parentKr: z.string().min(1),
  completedCount: z.number().int().min(0),
  fullCount: z.number().int().min(0),
  mveCount: z.number().int().min(0),
  targetDays: z.number().int().min(1),
  ratePct: z.number().min(0).max(100),
  needsDebug: z.boolean(),
});
export type HabitTelemetry = z.infer<typeof HabitTelemetrySchema>;

export const WeeklyReviewSubmissionSchema = z
  .object({
    weekId: IsoWeekIdSchema,
    habitRates: z.array(HabitTelemetrySchema),
    diagnostics: z.array(DiagnosticPatchSchema).default([]),
    skippedHabits: z.array(SkippedHabitReviewSchema).default([]),
    reflectionNote: z.string().max(2000).default(""),
    recoveryCompleted: z.boolean().default(true),
  })
  .superRefine((review, ctx) => {
    const diagnosed = new Set(review.diagnostics.map((d) => d.habitId));
    const skipped = new Set(review.skippedHabits.map((s) => s.habitId));

    const overlap = [...skipped].filter((id) => diagnosed.has(id)).sort();
    if (overlap.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["skippedHabits"],
        message: `Habits cannot be both diagnosed and skipped: ${overlap.join(", ")}`,
      });
    }

    const below70 = review.habitRates
      .filter((h) => h.ratePct < 70.0)
      .map((h) => h.habitId);
    const missing = below70
      .filter((id) => !diagnosed.has(id) && !skipped.has(id))
      .sort();
    if (missing.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["diagnostics"],
        message: `Habits below 70% require rootCause & systemPatch or skipped status: ${missing.join(", ")}`,
      });
    }
  });
export type WeeklyReviewSubmission = z.infer<
  typeof WeeklyReviewSubmissionSchema
>;

export const PatchStatusUpdateSchema = z.object({
  status: PatchStatusSchema,
});
export type PatchStatusUpdate = z.infer<typeof PatchStatusUpdateSchema>;

export const SystemPatchItemSchema = z.object({
  id: z.number().int().positive(),
  weekId: IsoWeekIdSchema,
  habitId: z.string(),
  rootCause: RootCauseSchema,
  systemPatch: z.string(),
  status: PatchStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SystemPatchItem = z.infer<typeof SystemPatchItemSchema>;

export const HabitDailyItemSchema = AtomicHabitSchema.extend({
  todayStatus: ExecutionStatusSchema.nullable(),
  todayDurationMin: z.number().int().nullable(),
  todayNote: z.string(),
  todayIsAutoMissed: z.boolean(),
  streak: z.number().int().min(0),
  weekDays: z.array(ExecutionStatusSchema.nullable()).length(7),
});
export type HabitDailyItem = z.infer<typeof HabitDailyItemSchema>;

export const AntiGoalDailyItemSchema = AntiGoalSchema.extend({
  breachedToday: z.boolean(),
  todayNote: z.string().default(""),
});
export type AntiGoalDailyItem = z.infer<typeof AntiGoalDailyItemSchema>;

export const PrimaryInvariantSummarySchema = z.object({
  label: z.string(),
  habitId: z.string(),
  completedCount: z.number().int().min(0),
  minWeekly: z.number().int().min(1),
  targetWeekly: z.number().int().min(1),
  invariantOk: z.boolean(),
});
export type PrimaryInvariantSummary = z.infer<
  typeof PrimaryInvariantSummarySchema
>;

export const WeeklySummarySchema = z.object({
  weekId: IsoWeekIdSchema,
  startDate: IsoDateSchema,
  endDate: IsoDateSchema,
  averageRatePct: z.number().min(0).max(100),
  primaryInvariant: PrimaryInvariantSummarySchema.nullable(),
  antiGoalBreaches: z.number().int().min(0),
  habitRates: z.array(HabitTelemetrySchema),
});
export type WeeklySummary = z.infer<typeof WeeklySummarySchema>;

export const DailyResponseSchema = z.object({
  date: IsoDateSchema,
  weekId: IsoWeekIdSchema,
  habits: z.array(HabitDailyItemSchema),
  antiGoals: z.array(AntiGoalDailyItemSchema),
  weeklySummary: WeeklySummarySchema,
});
export type DailyResponse = z.infer<typeof DailyResponseSchema>;

export const WeeklyReviewRecordSchema = z
  .object({
    weekId: IsoWeekIdSchema,
    submittedAt: z.string(),
    payload: WeeklyReviewSubmissionSchema,
  })
  .refine((record) => record.weekId === record.payload.weekId, {
    path: ["payload", "weekId"],
    message: "Weekly review record weekId must match payload.weekId.",
  });
export type WeeklyReviewRecord = z.infer<typeof WeeklyReviewRecordSchema>;

export const WeeklyReportNoteItemSchema = z.object({
  logDate: IsoDateSchema,
  status: ExecutionStatusSchema,
  durationMin: z.number().int().min(0).max(720).nullable(),
  note: z.string(),
});
export type WeeklyReportNoteItem = z.infer<typeof WeeklyReportNoteItemSchema>;

export const WeeklyReportHabitItemSchema = z.object({
  habitId: z.string(),
  name: z.string(),
  parentKr: z.string(),
  objectiveTitle: z.string().nullable(),
  completedCount: z.number().int().min(0),
  fullCount: z.number().int().min(0),
  mveCount: z.number().int().min(0),
  missedCount: z.number().int().min(0),
  targetDays: z.number().int().min(1),
  ratePct: z.number().min(0).max(100),
  totalDurationMin: z.number().int().min(0),
  weekDays: z.array(ExecutionStatusSchema.nullable()).length(7),
  skipped: z.boolean(),
  skipReason: z.string(),
  diagnostic: DiagnosticPatchSchema.nullable(),
  notes: z.array(WeeklyReportNoteItemSchema),
});
export type WeeklyReportHabitItem = z.infer<typeof WeeklyReportHabitItemSchema>;

export const WeeklyReportBreachItemSchema = z.object({
  logDate: IsoDateSchema,
  antiGoalId: z.string(),
  target: z.string(),
  rule: z.string(),
  note: z.string(),
});
export type WeeklyReportBreachItem = z.infer<
  typeof WeeklyReportBreachItemSchema
>;

export const WeeklyReviewReportSchema = z.object({
  weekId: IsoWeekIdSchema,
  startDate: IsoDateSchema,
  endDate: IsoDateSchema,
  submittedAt: z.string(),
  cycleId: z.string().nullable(),
  averageRatePct: z.number().min(0).max(100),
  activeAverageRatePct: z.number().min(0).max(100).nullable(),
  previousWeekRatePct: z.number().min(0).max(100).nullable(),
  rateDeltaPct: z.number().nullable(),
  totalCompleted: z.number().int().min(0),
  totalFull: z.number().int().min(0),
  totalMve: z.number().int().min(0),
  totalMissed: z.number().int().min(0),
  totalDurationMin: z.number().int().min(0),
  mveSharePct: z.number().min(0).max(100).nullable(),
  primaryInvariant: PrimaryInvariantSummarySchema.nullable(),
  recoveryCompleted: z.boolean(),
  reflectionNote: z.string(),
  habits: z.array(WeeklyReportHabitItemSchema),
  skippedHabits: z.array(SkippedHabitReviewSchema),
  breaches: z.array(WeeklyReportBreachItemSchema),
  patches: z.array(SystemPatchItemSchema),
});
export type WeeklyReviewReport = z.infer<typeof WeeklyReviewReportSchema>;

export const OkrObjectiveProgressSchema = z.object({
  id: z.string(),
  title: z.string(),
  priority: z.number().int().min(1),
  keyResults: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      completed: z.number().int().min(0),
      target90d: z.number().int().positive(),
      unit: z.string(),
      progressPct: z.number().min(0).max(100),
    }),
  ),
});
export type OkrObjectiveProgress = z.infer<typeof OkrObjectiveProgressSchema>;

export const TrendPointSchema = z.object({
  weekId: IsoWeekIdSchema,
  averageRatePct: z.number().min(0).max(100),
  primaryInvariantCount: z.number().int().min(0).nullable(),
  patchCount: z.number().int().min(0),
});
export type TrendPoint = z.infer<typeof TrendPointSchema>;

export const AnalyticsOverviewSchema = z.object({
  quality: z.object({
    full: z.number().int().min(0),
    mve: z.number().int().min(0),
    missed: z.number().int().min(0),
    total: z.number().int().min(0),
  }),
  byObjective: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      priority: z.number().int(),
      count: z.number().int().min(0),
      sharePct: z.number().min(0).max(100),
    }),
  ),
  last14Days: z.array(
    z.object({
      date: IsoDateSchema,
      ratePct: z.number().min(0).max(100),
      done: z.number().int().min(0),
    }),
  ),
  habitRanking: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      done: z.number().int().min(0),
      logged: z.number().int().min(0),
      ratePct: z.number().min(0).max(100),
    }),
  ),
});
export type AnalyticsOverview = z.infer<typeof AnalyticsOverviewSchema>;

export const ExportBundleSchema = z.object({
  exportVersion: z.literal("2.0"),
  exportedAt: z.string(),
  spec: SystemSpecSchema,
  dailyLogs: z.array(
    z.object({
      logDate: IsoDateSchema,
      habitId: z.string(),
      status: ExecutionStatusSchema,
      durationMin: z.number().int().nullable(),
      note: z.string(),
      isAutoMissed: z.boolean(),
      updatedAt: z.string(),
    }),
  ),
  antiGoalLogs: z.array(
    z.object({
      logDate: IsoDateSchema,
      antiGoalId: z.string(),
      breached: z.boolean(),
      note: z.string(),
      updatedAt: z.string(),
    }),
  ),
  weeklyReviews: z.array(WeeklyReviewRecordSchema),
  systemPatches: z.array(SystemPatchItemSchema),
});
export type ExportBundle = z.infer<typeof ExportBundleSchema>;

const RawLegacyPrototypeExportSchema = z.object({
  profile_id: z.string().optional(),
  schema_version: z.number().int().optional(),
  exported_at: z.string().optional(),
  spec: SystemSpecSchema,
  daily_logs: z
    .array(
      z.object({
        log_date: IsoDateSchema,
        habit_id: z.string(),
        status: ExecutionStatusSchema,
        duration_min: z.number().int().nullable().optional(),
        note: z.string().default(""),
        updated_at: z.string().optional(),
      }),
    )
    .default([]),
  anti_goal_logs: z
    .array(
      z.object({
        log_date: IsoDateSchema,
        anti_goal_id: z.string(),
        breached: z.union([z.boolean(), z.number().int()]),
        note: z.string().default(""),
        updated_at: z.string().optional(),
      }),
    )
    .default([]),
  weekly_reviews: z
    .array(
      z.object({
        week_id: IsoWeekIdSchema,
        submitted_at: z.string().optional(),
        payload: z.object({
          week_id: IsoWeekIdSchema,
          habit_rates: z
            .array(
              z.object({
                habit_id: z.string(),
                name: z.string(),
                parent_kr: z.string(),
                completed_count: z.number().int().min(0),
                full_count: z.number().int().min(0),
                mve_count: z.number().int().min(0),
                target_days: z.number().int().min(1),
                rate_pct: z.number().min(0).max(100),
                needs_debug: z.boolean(),
              }),
            )
            .default([]),
          diagnostics: z
            .array(
              z.object({
                habit_id: z.string(),
                root_cause: RootCauseSchema,
                system_patch: z.string(),
              }),
            )
            .default([]),
          master_exploration_note: z.string().optional(),
          reflection_note: z.string().optional(),
          selfcare_completed: z.boolean().optional(),
          recovery_completed: z.boolean().optional(),
        }),
      }),
    )
    .default([]),
  system_patches: z
    .array(
      z.object({
        id: z.number().int().optional(),
        week_id: IsoWeekIdSchema,
        habit_id: z.string(),
        root_cause: RootCauseSchema,
        system_patch: z.string(),
        status: PatchStatusSchema,
        created_at: z.string().optional(),
        updated_at: z.string().optional(),
      }),
    )
    .default([]),
});
export const LegacyPrototypeExportSchema = z.preprocess(
  (val) =>
    val !== null &&
    typeof val === "object" &&
    "exportVersion" in val &&
    val.exportVersion !== undefined
      ? null
      : val,
  RawLegacyPrototypeExportSchema,
);
export type LegacyPrototypeExport = z.infer<
  typeof RawLegacyPrototypeExportSchema
>;

export const PrototypeImportPayloadSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("replace_all"),
    bundle: z.union([ExportBundleSchema, LegacyPrototypeExportSchema]),
  }),
  z.object({
    mode: z.literal("spec_yaml_only"),
    yamlContent: z.string().min(20).max(200_000),
  }),
]);
export type PrototypeImportPayload = z.infer<
  typeof PrototypeImportPayloadSchema
>;
