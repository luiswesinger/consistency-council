import { Hono } from "hono";
import type { AppEnv } from "../../config/env.js";
import type { AppDatabase } from "../../db/client.js";
import { type AppBindings, notImplemented } from "../../shared/context.js";

export interface AnalyticsRoutesDeps {
  db: AppDatabase;
  env: AppEnv;
}

export function createAnalyticsRoutes(
  _deps: AnalyticsRoutesDeps,
): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/api/okrs/progress", (c) =>
    notImplemented(c, "GET /api/okrs/progress"),
  );
  router.get("/api/analytics/trends", (c) =>
    notImplemented(c, "GET /api/analytics/trends"),
  );
  router.get("/api/analytics/overview", (c) =>
    notImplemented(c, "GET /api/analytics/overview"),
  );

  return router;
}
