import { Hono } from "hono";
import type { AppEnv } from "../../config/env.js";
import type { AppDatabase } from "../../db/client.js";
import { type AppBindings, notImplemented } from "../../shared/context.js";

export interface AuthRoutesDeps {
  db: AppDatabase;
  env: AppEnv;
}

export function createAuthRoutes(_deps: AuthRoutesDeps): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.post("/api/auth/login", (c) =>
    notImplemented(c, "POST /api/auth/login"),
  );
  router.post("/api/auth/logout", (c) =>
    notImplemented(c, "POST /api/auth/logout"),
  );
  router.get("/api/auth/me", (c) => notImplemented(c, "GET /api/auth/me"));
  router.patch("/api/auth/me/preferences", (c) =>
    notImplemented(c, "PATCH /api/auth/me/preferences"),
  );
  router.get("/api/auth/invites/check", (c) =>
    notImplemented(c, "GET /api/auth/invites/check"),
  );
  router.post("/api/auth/register", (c) =>
    notImplemented(c, "POST /api/auth/register"),
  );
  router.post("/api/auth/password-reset/confirm", (c) =>
    notImplemented(c, "POST /api/auth/password-reset/confirm"),
  );

  router.get("/api/admin/invites", (c) =>
    notImplemented(c, "GET /api/admin/invites"),
  );
  router.post("/api/admin/invites", (c) =>
    notImplemented(c, "POST /api/admin/invites"),
  );
  router.delete("/api/admin/invites/:inviteId", (c) =>
    notImplemented(c, "DELETE /api/admin/invites/:inviteId"),
  );
  router.get("/api/admin/users", (c) =>
    notImplemented(c, "GET /api/admin/users"),
  );
  router.patch("/api/admin/users/:userId", (c) =>
    notImplemented(c, "PATCH /api/admin/users/:userId"),
  );
  router.post("/api/admin/users/:userId/password-reset", (c) =>
    notImplemented(c, "POST /api/admin/users/:userId/password-reset"),
  );

  return router;
}
