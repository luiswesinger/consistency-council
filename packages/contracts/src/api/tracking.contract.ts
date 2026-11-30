import { z } from "zod";
import type { IsoDate, SystemSpec } from "../domain/spec.schema.js";
import { IsoDateSchema, SystemSpecSchema } from "../domain/spec.schema.js";
import {
  type AntiGoalLogRequest,
  type DailyLogRequest,
  type DailyResponse,
  type ExportBundle,
  type IsoWeekId,
  IsoWeekIdSchema,
  type PatchStatusUpdate,
  type PrototypeImportPayload,
  type SystemPatchItem,
  type WeeklyReviewRecord,
  type WeeklyReviewReport,
  type WeeklyReviewSubmission,
  type WeeklySummary,
} from "../domain/telemetry.schema.js";

export const TRACKING_ROUTES = {
  spec: "/api/spec",
  specValidate: "/api/spec/validate",
  specJson: "/api/spec/json",
  specRevisions: "/api/spec/revisions",
  daily: "/api/daily",
  dailyLog: "/api/daily/log",
  antiGoalLog: "/api/anti-goals/log",
  weeklyTelemetry: "/api/telemetry/weekly",
  weeklyReviews: "/api/reviews/weekly",
  weeklyReviewReport: (weekId: IsoWeekId | string) =>
    `/api/reviews/weekly/${weekId}/report`,
  patches: "/api/patches",
  patchById: (patchId: number | string) => `/api/patches/${patchId}`,
  exportBundle: "/api/export",
  importBundle: "/api/import",
} as const;

export const SpecYamlPayloadSchema = z.object({
  yamlContent: z.string().min(20).max(200_000),
});
export type SpecYamlPayload = z.infer<typeof SpecYamlPayloadSchema>;

export const DailyQuerySchema = z.object({
  logDate: IsoDateSchema.optional(),
});
export type DailyQuery = z.infer<typeof DailyQuerySchema>;

export const WeeklyTelemetryQuerySchema = z.object({
  weekId: IsoWeekIdSchema.optional(),
});
export type WeeklyTelemetryQuery = z.infer<typeof WeeklyTelemetryQuerySchema>;

export const PatchIdParamSchema = z.object({
  patchId: z.coerce.number().int().positive(),
});
export type PatchIdParam = z.infer<typeof PatchIdParamSchema>;

export const WeekIdParamSchema = z.object({
  weekId: IsoWeekIdSchema,
});
export type WeekIdParam = z.infer<typeof WeekIdParamSchema>;

export const SpecResponseSchema = z.object({
  coherenceValid: z.boolean(),
  version: z.number().int().positive(),
  updatedAt: z.string(),
  spec: SystemSpecSchema,
  rawYaml: z.string(),
});
export type SpecResponse = z.infer<typeof SpecResponseSchema>;

export const SpecValidateResponseSchema = z.object({
  valid: z.literal(true),
  cycleId: z.string(),
  habitsCount: z.number().int().min(1),
  scheduleBlocksCount: z.number().int().min(0),
});
export type SpecValidateResponse = z.infer<typeof SpecValidateResponseSchema>;

export const SpecRevisionItemSchema = z.object({
  id: z.number().int().positive(),
  version: z.number().int().positive(),
  createdAt: z.string(),
  rawYaml: z.string(),
});
export type SpecRevisionItem = z.infer<typeof SpecRevisionItemSchema>;

export type SaveSpecBody = SpecYamlPayload;
export type SaveSpecJsonBody = SystemSpec;
export type SaveSpecResponse = {
  saved: true;
  version: number;
  cycleId: string;
};
export type GetDailyResponse = DailyResponse;
export type LogDailyBody = DailyLogRequest;
export type LogDailyResponse = {
  saved: true;
  habitId: string;
  status: string;
};
export type DeleteDailyLogResponse = {
  deleted: true;
  habitId: string;
  logDate: IsoDate;
};
export type LogAntiGoalBody = AntiGoalLogRequest;
export type LogAntiGoalResponse = {
  saved: true;
  antiGoalId: string;
  breached: boolean;
};
export type GetWeeklyTelemetryResponse = WeeklySummary;
export type SubmitWeeklyReviewBody = WeeklyReviewSubmission;
export type SubmitWeeklyReviewResponse = { saved: true; weekId: string };
export type ListWeeklyReviewsResponse = WeeklyReviewRecord[];
export type GetWeeklyReviewReportResponse = WeeklyReviewReport;
export type ListPatchesResponse = SystemPatchItem[];
export type UpdatePatchBody = PatchStatusUpdate;
export type UpdatePatchResponse = {
  updated: true;
  id: number;
  status: string;
};
export type ExportBundleResponse = ExportBundle;
export type ImportBundleBody = PrototypeImportPayload;
export type ImportBundleResponse = {
  imported: true;
  specVersion: number;
  dailyLogsCount: number;
  weeklyReviewsCount: number;
};
