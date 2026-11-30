import {
  AntiGoalLogRequestSchema,
  DailyLogRequestSchema,
  DailyQuerySchema,
  DeleteDailyLogQuerySchema,
  PatchIdParamSchema,
  PatchStatusUpdateSchema,
  PrototypeImportPayloadSchema,
  SpecYamlPayloadSchema,
  SystemSpecSchema,
  TRACKING_ROUTES,
  WeekIdParamSchema,
  WeeklyReviewSubmissionSchema,
  WeeklyTelemetryQuerySchema,
} from "@coherence/contracts";
import { Hono } from "hono";
import type { z } from "zod";
import type { AppEnv } from "../../config/env.js";
import type { AppDatabase } from "../../db/client.js";
import type { AppBindings, AppContext } from "../../shared/context.js";
import { AppError } from "../../shared/errors.js";
import { createRequireAuthFromDb, getAuthUser } from "../auth/middleware.js";
import { DrizzleTrackingRepository } from "./repository.js";
import { DefaultTrackingService } from "./service.js";

export interface TrackingRoutesDeps {
  db: AppDatabase;
  env: AppEnv;
}

async function parseJsonBody<TSchema extends z.ZodType>(
  c: AppContext,
  schema: TSchema,
): Promise<z.infer<TSchema>> {
  const contentType = c.req.header("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    throw new AppError(
      415,
      "VALIDATION_ERROR",
      "Content-Type must be application/json.",
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    throw new AppError(400, "VALIDATION_ERROR", "Malformed JSON request body.");
  }

  return schema.parse(rawBody);
}

export function createTrackingRoutes(
  deps: TrackingRoutesDeps,
): Hono<AppBindings> {
  const router = new Hono<AppBindings>();
  const repo = new DrizzleTrackingRepository(deps.db);
  const service = new DefaultTrackingService(repo);
  const requireAuth = createRequireAuthFromDb(deps.db);

  router.get(TRACKING_ROUTES.spec, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const response = await service.getSpec(user.id);
    return c.json(response, 200);
  });

  router.post(TRACKING_ROUTES.specValidate, requireAuth, async (c) => {
    getAuthUser(c);
    const body = await parseJsonBody(c, SpecYamlPayloadSchema);
    const response = service.validateSpecYaml(body);
    return c.json(response, 200);
  });

  router.put(TRACKING_ROUTES.spec, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const body = await parseJsonBody(c, SpecYamlPayloadSchema);
    const response = await service.saveSpecYaml(user.id, body);
    return c.json(response, 200);
  });

  router.put(TRACKING_ROUTES.specJson, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const body = await parseJsonBody(c, SystemSpecSchema);
    const response = await service.saveSpecJson(user.id, body);
    return c.json(response, 200);
  });

  router.get(TRACKING_ROUTES.specRevisions, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const response = await service.listSpecRevisions(user.id);
    return c.json(response, 200);
  });

  router.get(TRACKING_ROUTES.daily, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const query = DailyQuerySchema.parse({
      logDate: c.req.query("logDate"),
    });
    const response = await service.getDaily(user.id, query.logDate);
    return c.json(response, 200);
  });

  router.post(TRACKING_ROUTES.dailyLog, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const body = await parseJsonBody(c, DailyLogRequestSchema);
    const response = await service.logDaily(user.id, body);
    return c.json(response, 200);
  });

  router.delete(TRACKING_ROUTES.dailyLog, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const query = DeleteDailyLogQuerySchema.parse({
      logDate: c.req.query("logDate"),
      habitId: c.req.query("habitId"),
    });
    const response = await service.deleteDailyLog(user.id, query);
    return c.json(response, 200);
  });

  router.post(TRACKING_ROUTES.antiGoalLog, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const body = await parseJsonBody(c, AntiGoalLogRequestSchema);
    const response = await service.logAntiGoal(user.id, body);
    return c.json(response, 200);
  });

  router.get(TRACKING_ROUTES.weeklyTelemetry, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const query = WeeklyTelemetryQuerySchema.parse({
      weekId: c.req.query("weekId"),
    });
    const response = await service.getWeeklyTelemetry(user.id, query.weekId);
    return c.json(response, 200);
  });

  router.get(TRACKING_ROUTES.weeklyReviews, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const response = await service.listWeeklyReviews(user.id);
    return c.json(response, 200);
  });

  router.get(
    TRACKING_ROUTES.weeklyReviewReport(":weekId"),
    requireAuth,
    async (c) => {
      const user = getAuthUser(c);
      const { weekId } = WeekIdParamSchema.parse({
        weekId: c.req.param("weekId"),
      });
      const response = await service.getWeeklyReviewReport(user.id, weekId);
      return c.json(response, 200);
    },
  );

  router.post(TRACKING_ROUTES.weeklyReviews, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const body = await parseJsonBody(c, WeeklyReviewSubmissionSchema);
    const response = await service.submitWeeklyReview(user.id, body);
    return c.json(response, 200);
  });

  router.get(TRACKING_ROUTES.patches, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const response = await service.listPatches(user.id);
    return c.json(response, 200);
  });

  router.patch(
    TRACKING_ROUTES.patchById(":patchId"),
    requireAuth,
    async (c) => {
      const user = getAuthUser(c);
      const { patchId } = PatchIdParamSchema.parse({
        patchId: c.req.param("patchId"),
      });
      const body = await parseJsonBody(c, PatchStatusUpdateSchema);
      const response = await service.updatePatchStatus(user.id, patchId, body);
      return c.json(response, 200);
    },
  );

  router.get(TRACKING_ROUTES.exportBundle, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const response = await service.exportBundle(user.id);
    return c.json(response, 200);
  });

  router.post(TRACKING_ROUTES.importBundle, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const body = await parseJsonBody(c, PrototypeImportPayloadSchema);
    const response = await service.importBundle(user.id, body);
    return c.json(response, 200);
  });

  return router;
}
