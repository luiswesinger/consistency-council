import { Hono } from "hono";
import type { AppEnv } from "../../config/env.js";
import type { AppDatabase } from "../../db/client.js";
import { type AppBindings, notImplemented } from "../../shared/context.js";

export interface TrackingRoutesDeps {
  db: AppDatabase;
  env: AppEnv;
}

export function createTrackingRoutes(
  _deps: TrackingRoutesDeps,
): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/api/spec", (c) => notImplemented(c, "GET /api/spec"));
  router.post("/api/spec/validate", (c) =>
    notImplemented(c, "POST /api/spec/validate"),
  );
  router.put("/api/spec", (c) => notImplemented(c, "PUT /api/spec"));
  router.put("/api/spec/json", (c) => notImplemented(c, "PUT /api/spec/json"));
  router.get("/api/spec/revisions", (c) =>
    notImplemented(c, "GET /api/spec/revisions"),
  );

  router.get("/api/daily", (c) => notImplemented(c, "GET /api/daily"));
  router.post("/api/daily/log", (c) =>
    notImplemented(c, "POST /api/daily/log"),
  );
  router.post("/api/anti-goals/log", (c) =>
    notImplemented(c, "POST /api/anti-goals/log"),
  );

  router.get("/api/telemetry/weekly", (c) =>
    notImplemented(c, "GET /api/telemetry/weekly"),
  );
  router.get("/api/reviews/weekly", (c) =>
    notImplemented(c, "GET /api/reviews/weekly"),
  );
  router.post("/api/reviews/weekly", (c) =>
    notImplemented(c, "POST /api/reviews/weekly"),
  );

  router.get("/api/patches", (c) => notImplemented(c, "GET /api/patches"));
  router.patch("/api/patches/:patchId", (c) =>
    notImplemented(c, "PATCH /api/patches/:patchId"),
  );

  router.get("/api/export", (c) => notImplemented(c, "GET /api/export"));
  router.post("/api/import", (c) => notImplemented(c, "POST /api/import"));

  return router;
}
