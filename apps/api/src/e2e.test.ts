import {
  type AdminCreateInviteResponse,
  type AdminCreatePasswordResetResponse,
  type AdminListUsersResponse,
  type ExportBundleResponse,
  type GetAnalyticsOverviewResponse,
  type GetDailyResponse,
  type GetOkrProgressResponse,
  type GetTrendsResponse,
  type ImportBundleResponse,
  STARTER_SPEC,
} from "@coherence/contracts";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createDbClient, runMigrations } from "./db/client.js";
import { generateEntityId, hashPassword } from "./modules/auth/crypto.js";
import { DrizzleAuthRepository } from "./modules/auth/repository.js";

function extractCookie(res: Response): string {
  const header = res.headers.get("set-cookie") ?? "";
  const match = /coherence_session=([^;]+)/.exec(header);
  expect(match?.[1]).toBeTruthy();
  return `coherence_session=${match?.[1] ?? ""}`;
}

describe("Cross-module full-stack lifecycle (Auth + Tracking + Analytics)", () => {
  it("runs complete multi-user flow: bootstrap, legacy import, invites, reviews, analytics, password reset, and strict isolation", async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      DATABASE_PATH: ":memory:",
      APP_ORIGIN: "http://localhost:5173",
      COOKIE_SECURE: "false",
    });
    const { sqlite, db } = createDbClient(env.DATABASE_PATH);
    runMigrations(db);

    try {
      const authRepo = new DrizzleAuthRepository(db);
      const adminPassword = "admin-e2e-strong-password-2026";
      await authRepo.createBootstrapAdmin({
        id: generateEntityId(),
        username: "luis",
        email: "luis@example.com",
        displayName: "Luis",
        passwordHash: await hashPassword(adminPassword),
        role: "admin",
        timezone: "Europe/Berlin",
        locale: "de",
      });

      const app = createApp({ db, sqlite, env });

      // 1. Admin login
      const adminLogin = await app.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "luis", password: adminPassword }),
      });
      expect(adminLogin.status).toBe(200);
      const luisCookie = extractCookie(adminLogin);

      // 2. Admin imports legacy ../coherence-tracker v0.1.0 backup bundle
      const legacyBundle = {
        profile_id: "luis",
        schema_version: 6,
        exported_at: "2026-02-15T18:00:00.000Z",
        spec: {
          ...STARTER_SPEC,
          system_state: {
            ...STARTER_SPEC.system_state,
            cycle_id: "2026-Q1_MIGRATED",
            academic_load_hours_per_week: 20,
          },
        },
        daily_logs: [
          {
            log_date: "2026-01-12",
            habit_id: "HAB-01",
            status: "FULL",
            duration_min: 45,
            note: "Imported workout",
            updated_at: "2026-01-12T18:00:00.000Z",
          },
          {
            log_date: "2026-01-13",
            habit_id: "HAB-01",
            status: "MVE",
            duration_min: 15,
            note: "Quick home session",
            updated_at: "2026-01-13T18:00:00.000Z",
          },
        ],
        anti_goal_logs: [
          {
            log_date: "2026-01-12",
            anti_goal_id: "ANTI-01",
            breached: 0,
            note: "",
            updated_at: "2026-01-12T21:00:00.000Z",
          },
        ],
        weekly_reviews: [
          {
            week_id: "2026-W03",
            submitted_at: "2026-01-18T18:00:00.000Z",
            payload: {
              week_id: "2026-W03",
              habit_rates: [
                {
                  habit_id: "HAB-01",
                  name: "Workout",
                  parent_kr: "KR 1.1",
                  completed_count: 2,
                  full_count: 1,
                  mve_count: 1,
                  target_days: 3,
                  rate_pct: 66.7,
                  needs_debug: true,
                },
              ],
              diagnostics: [
                {
                  habit_id: "HAB-01",
                  root_cause: "FRICTION",
                  system_patch: "Pack gym bag right after dinner",
                },
              ],
              master_exploration_note: "Migrated note",
              selfcare_completed: true,
            },
          },
        ],
        system_patches: [
          {
            week_id: "2026-W03",
            habit_id: "HAB-01",
            root_cause: "FRICTION",
            system_patch: "Pack gym bag right after dinner",
            status: "APPLIED",
            created_at: "2026-01-18T18:00:00.000Z",
            updated_at: "2026-01-19T08:00:00.000Z",
          },
        ],
      };

      const importRes = await app.request("/api/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: luisCookie,
        },
        body: JSON.stringify({ mode: "replace_all", bundle: legacyBundle }),
      });
      expect(importRes.status).toBe(200);
      const importBody = (await importRes.json()) as ImportBundleResponse;
      expect(importBody.imported).toBe(true);
      expect(importBody.dailyLogsCount).toBe(2);
      expect(importBody.weeklyReviewsCount).toBe(1);

      // 3. Verify Luis's analytics & OKRs immediately reflect migrated history
      const luisOkrsRes = await app.request("/api/okrs/progress", {
        headers: { Cookie: luisCookie },
      });
      expect(luisOkrsRes.status).toBe(200);
      const luisOkrs = (await luisOkrsRes.json()) as GetOkrProgressResponse;
      const kr11 = luisOkrs
        .flatMap((o) => o.keyResults)
        .find((kr) => kr.id === "KR 1.1");
      expect(kr11?.completed).toBe(2);

      const luisTrendsRes = await app.request("/api/analytics/trends", {
        headers: { Cookie: luisCookie },
      });
      expect(luisTrendsRes.status).toBe(200);
      const luisTrends = (await luisTrendsRes.json()) as GetTrendsResponse;
      expect(luisTrends).toHaveLength(1);
      expect(luisTrends[0]?.weekId).toBe("2026-W03");
      expect(luisTrends[0]?.patchCount).toBe(1);

      // 4. Admin creates single-use invite & friend Anna registers
      const inviteRes = await app.request("/api/admin/invites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: luisCookie,
        },
        body: JSON.stringify({
          label: "Anna",
          allowedEmail: "anna@example.com",
        }),
      });
      expect(inviteRes.status).toBe(201);
      const inviteBody = (await inviteRes.json()) as AdminCreateInviteResponse;

      const regRes = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: inviteBody.inviteCode,
          username: "anna",
          displayName: "Anna",
          email: "anna@example.com",
          password: "anna-initial-password-2026",
        }),
      });
      expect(regRes.status).toBe(201);
      const annaCookie = extractCookie(regRes);

      // 5. Anna logs her own habit and verifies strict isolation from Luis
      const annaLogDate = new Date().toISOString().slice(0, 10);
      const annaLogRes = await app.request("/api/daily/log", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: annaCookie,
        },
        body: JSON.stringify({
          logDate: annaLogDate,
          habitId: "HAB-02",
          status: "FULL",
          durationMin: 20,
        }),
      });
      expect(annaLogRes.status).toBe(200);

      const annaDailyRes = await app.request(
        `/api/daily?logDate=${encodeURIComponent(annaLogDate)}`,
        {
          headers: { Cookie: annaCookie },
        },
      );
      expect(annaDailyRes.status).toBe(200);
      const annaDaily = (await annaDailyRes.json()) as GetDailyResponse;
      expect(annaDaily.habits.find((h) => h.id === "HAB-02")?.todayStatus).toBe(
        "FULL",
      );

      const annaOverviewRes = await app.request(
        `/api/analytics/overview?refDate=${encodeURIComponent(annaLogDate)}`,
        { headers: { Cookie: annaCookie } },
      );
      expect(annaOverviewRes.status).toBe(200);
      const annaOverview =
        (await annaOverviewRes.json()) as GetAnalyticsOverviewResponse;
      expect(annaOverview.quality.full).toBe(1);
      expect(annaOverview.quality.mve).toBe(0);

      // Anna sees 0 weekly reviews (Luis's imported review is strictly isolated)
      const annaTrendsRes = await app.request("/api/analytics/trends", {
        headers: { Cookie: annaCookie },
      });
      expect(annaTrendsRes.status).toBe(200);
      expect((await annaTrendsRes.json()) as GetTrendsResponse).toEqual([]);

      // 6. Admin triggers one-time password reset for Anna -> old session revoked, new login preserves Anna's data
      const usersRes = await app.request("/api/admin/users", {
        headers: { Cookie: luisCookie },
      });
      const usersBody = (await usersRes.json()) as AdminListUsersResponse;
      const annaAccount = usersBody.users.find((u) => u.username === "anna");
      expect(annaAccount).toBeTruthy();

      const resetCreateRes = await app.request(
        `/api/admin/users/${annaAccount?.id ?? ""}/password-reset`,
        { method: "POST", headers: { Cookie: luisCookie } },
      );
      expect(resetCreateRes.status).toBe(201);
      const resetBody =
        (await resetCreateRes.json()) as AdminCreatePasswordResetResponse;

      const resetConfirmRes = await app.request(
        "/api/auth/password-reset/confirm",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: resetBody.resetToken,
            newPassword: "anna-updated-password-2026",
          }),
        },
      );
      expect(resetConfirmRes.status).toBe(200);

      // Old cookie rejected across tracking & analytics
      expect(
        (
          await app.request("/api/okrs/progress", {
            headers: { Cookie: annaCookie },
          })
        ).status,
      ).toBe(401);

      // Re-login with new password and export Anna's intact bundle
      const annaRelogin = await app.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: "anna",
          password: "anna-updated-password-2026",
        }),
      });
      expect(annaRelogin.status).toBe(200);
      const annaNewCookie = extractCookie(annaRelogin);

      const annaExportRes = await app.request("/api/export", {
        headers: { Cookie: annaNewCookie },
      });
      expect(annaExportRes.status).toBe(200);
      const annaExport = (await annaExportRes.json()) as ExportBundleResponse;
      expect(annaExport.exportVersion).toBe("2.0");
      expect(
        annaExport.dailyLogs.some(
          (l) => l.logDate === annaLogDate && l.habitId === "HAB-02",
        ),
      ).toBe(true);
    } finally {
      sqlite.close();
    }
  });
});
