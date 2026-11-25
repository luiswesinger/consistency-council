import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { HealthResponse } from "@coherence/contracts";
import type Database from "better-sqlite3";
import { Hono } from "hono";
import type { AppEnv } from "./config/env.js";
import type { AppDatabase } from "./db/client.js";
import { createAnalyticsRoutes } from "./modules/analytics/routes.js";
import { createAuthRoutes } from "./modules/auth/routes.js";
import { createTrackingRoutes } from "./modules/tracking/routes.js";
import type { AppBindings } from "./shared/context.js";
import { errorHandler, formatApiError } from "./shared/errors.js";
import {
  assertSameOrigin,
  securityHeadersMiddleware,
} from "./shared/security.js";

export interface CreateAppOptions {
  db: AppDatabase;
  sqlite: Database.Database;
  env: AppEnv;
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function resolveStaticTarget(rootDir: string, reqPath: string): string | null {
  const cleanRel = reqPath.replace(/^\/+/, "");
  if (!cleanRel) return null;
  const resolved = path.resolve(rootDir, cleanRel);
  if (!resolved.startsWith(`${rootDir}${path.sep}`)) {
    return null;
  }
  return resolved;
}

export function createApp({
  db,
  sqlite,
  env,
}: CreateAppOptions): Hono<AppBindings> {
  const app = new Hono<AppBindings>();

  app.onError(errorHandler);
  app.use("*", securityHeadersMiddleware());
  app.use("/api/*", assertSameOrigin(env.APP_ORIGIN));

  app.get("/api/health", (c) => {
    let dbReady = false;
    try {
      const row = sqlite.prepare("SELECT 1 AS ok").get() as
        | { ok?: number }
        | undefined;
      dbReady = row?.ok === 1;
    } catch {
      dbReady = false;
    }

    const body: HealthResponse = {
      status: "ok",
      appVersion: env.APP_VERSION,
      dbReady,
      timestamp: new Date().toISOString(),
    };
    return c.json(body, dbReady ? 200 : 503);
  });

  app.route("/", createAuthRoutes({ db, sqlite, env }));
  app.route("/", createTrackingRoutes({ db, env }));
  app.route("/", createAnalyticsRoutes({ db, env }));

  app.all("/api/*", (c) =>
    c.json(formatApiError("NOT_FOUND", "API endpoint not found."), 404),
  );

  if (env.STATIC_DIR && existsSync(env.STATIC_DIR)) {
    const staticRoot = path.resolve(env.STATIC_DIR);
    const indexPath = path.join(staticRoot, "index.html");

    app.get("*", (c) => {
      if (c.req.path === "/api" || c.req.path.startsWith("/api/")) {
        return c.json(
          formatApiError("NOT_FOUND", "API endpoint not found."),
          404,
        );
      }

      const candidate = resolveStaticTarget(staticRoot, c.req.path);
      if (candidate && existsSync(candidate) && statSync(candidate).isFile()) {
        const ext = path.extname(candidate).toLowerCase();
        const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
        const body = readFileSync(candidate);
        return c.body(body, 200, { "Content-Type": contentType });
      }

      if (existsSync(indexPath)) {
        const html = readFileSync(indexPath, "utf-8");
        return c.html(html, 200, { "Cache-Control": "no-store" });
      }

      return c.json(formatApiError("NOT_FOUND", "Resource not found."), 404);
    });
  }

  return app;
}
