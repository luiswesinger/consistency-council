import { z } from "zod";
import { IsoDateSchema } from "../domain/spec.schema.js";
import type {
  AnalyticsOverview,
  OkrObjectiveProgress,
  TrendPoint,
} from "../domain/telemetry.schema.js";

export const ANALYTICS_ROUTES = {
  okrProgress: "/api/okrs/progress",
  trends: "/api/analytics/trends",
  overview: "/api/analytics/overview",
} as const;

export const AnalyticsOverviewQuerySchema = z.object({
  refDate: IsoDateSchema.optional(),
});
export type AnalyticsOverviewQuery = z.infer<
  typeof AnalyticsOverviewQuerySchema
>;

export type GetOkrProgressResponse = OkrObjectiveProgress[];
export type GetTrendsResponse = TrendPoint[];
export type GetAnalyticsOverviewResponse = AnalyticsOverview;
