import { HealthResponseSchema } from "@coherence/contracts";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createDbClient, runMigrations } from "./db/client.js";

function createTestContext() {
  const env = loadEnv({
    NODE_ENV: "test",
    DATABASE_PATH: ":memory:",
    APP_ORIGIN: "http://localhost:5173",
  });
  const { sqlite, db } = createDbClient(env.DATABASE_PATH);
  runMigrations(db);
  const app = createApp({ db, sqlite, env });
  return { app, sqlite, db };
}

describe("Coherence API scaffold & DB migrations", () => {
  it("applies Drizzle migrations and enforces foreign_keys=ON", () => {
    const { sqlite } = createTestContext();
    try {
      const fkRow = sqlite.pragma("foreign_keys", { simple: true });
      expect(fkRow).toBe(1);

      const tables = sqlite
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
        )
        .all() as { name: string }[];
      const names = new Set(tables.map((t) => t.name));

      for (const expected of [
        "users",
        "sessions",
        "invites",
        "password_reset_tokens",
        "user_specs",
        "user_spec_revisions",
        "daily_logs",
        "anti_goal_logs",
        "weekly_reviews",
        "system_patches",
      ]) {
        expect(names.has(expected)).toBe(true);
      }
    } finally {
      sqlite.close();
    }
  });

  it("serves GET /api/health with security headers", async () => {
    const { app, sqlite } = createTestContext();
    try {
      const res = await app.request("/api/health");
      expect(res.status).toBe(200);
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("x-frame-options")).toBe("DENY");

      const parsed = HealthResponseSchema.parse(await res.json());
      expect(parsed.status).toBe("ok");
      expect(parsed.dbReady).toBe(true);
    } finally {
      sqlite.close();
    }
  });

  it("mounts auth protection and wired module routes cleanly", async () => {
    const { app, sqlite } = createTestContext();
    try {
      const unauthMe = await app.request("/api/auth/me");
      expect(unauthMe.status).toBe(401);
      const unauthBody = (await unauthMe.json()) as { error: { code: string } };
      expect(unauthBody.error.code).toBe("UNAUTHORIZED");

      for (const [method, url] of [
        ["GET", "/api/daily"],
        ["GET", "/api/okrs/progress"],
      ] as const) {
        const res = await app.request(url, { method });
        expect([401, 501]).toContain(res.status);
        const body = (await res.json()) as { error: { code: string } };
        expect(body.error.code).toBe(
          res.status === 401 ? "UNAUTHORIZED" : "NOT_IMPLEMENTED",
        );
      }

      const missing = await app.request("/api/does-not-exist");
      expect(missing.status).toBe(404);
    } finally {
      sqlite.close();
    }
  });
});
