import {
  type DailyResponse,
  type DeleteDailyLogResponse,
  ExportBundleSchema,
  type GetWeeklyReviewReportResponse,
  type ImportBundleResponse,
  type SaveSpecResponse,
  type SpecResponse,
  type SpecRevisionItem,
  type SpecValidateResponse,
  STARTER_SPEC,
  type SystemPatchItem,
  type SystemSpec,
  stringifySpecYaml,
  TRACKING_ROUTES,
  type WeeklyReviewRecord,
  type WeeklySummary,
} from "@coherence/contracts";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { createDbClient, runMigrations } from "../../db/client.js";
import {
  dailyLogs,
  systemPatches,
  userSpecRevisions,
  userSpecs,
  users,
} from "../../db/schema.js";
import { generateEntityId, hashPassword } from "../auth/crypto.js";
import { DrizzleAuthRepository } from "../auth/repository.js";
import {
  addDaysIso,
  currentWeekId,
  getIsoWeekBounds,
  resolveTodayIso,
} from "./engine.js";

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie");
  expect(setCookie).toBeTruthy();
  const match = /coherence_session=([^;]+)/.exec(setCookie ?? "");
  expect(match?.[1]).toBeTruthy();
  return `coherence_session=${match?.[1] ?? ""}`;
}

async function setupTrackingTestApp() {
  const env = loadEnv({
    NODE_ENV: "test",
    DATABASE_PATH: ":memory:",
    APP_ORIGIN: "http://localhost:5173",
    COOKIE_SECURE: "false",
  });
  const { sqlite, db } = createDbClient(env.DATABASE_PATH);
  runMigrations(db);
  const authRepo = new DrizzleAuthRepository(db);
  const app = createApp({ db, sqlite, env });

  const alicePw = "alice-strong-password-2026";
  const bobPw = "bob-strong-password-2026";
  const nospecPw = "nospec-strong-password-2026";

  const alice = await authRepo.createBootstrapAdmin({
    id: generateEntityId(),
    username: "alice",
    email: "alice@example.com",
    displayName: "Alice",
    passwordHash: await hashPassword(alicePw),
    role: "admin",
    timezone: "Europe/Berlin",
    locale: "en",
  });

  const bobId = generateEntityId();
  await db
    .insert(users)
    .values({
      id: bobId,
      username: "bob",
      email: "bob@example.com",
      displayName: "Bob",
      passwordHash: await hashPassword(bobPw),
      role: "member",
      timezone: "America/New_York",
      locale: "en",
    })
    .run();
  await db
    .insert(userSpecs)
    .values({
      userId: bobId,
      schemaVersion: STARTER_SPEC.schema_version,
      specJson: JSON.stringify(STARTER_SPEC),
      specYaml: stringifySpecYaml(STARTER_SPEC),
      version: 1,
    })
    .run();

  const nospecId = generateEntityId();
  await db
    .insert(users)
    .values({
      id: nospecId,
      username: "nospec",
      email: "nospec@example.com",
      displayName: "NoSpec",
      passwordHash: await hashPassword(nospecPw),
      role: "member",
      timezone: "Europe/Berlin",
      locale: "de",
    })
    .run();

  async function loginAs(username: string, password: string): Promise<string> {
    const res = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    expect(res.status).toBe(200);
    return extractSessionCookie(res);
  }

  return {
    app,
    db,
    sqlite,
    aliceId: alice.id,
    bobId,
    nospecId,
    aliceCookie: await loginAs("alice", alicePw),
    bobCookie: await loginAs("bob", bobPw),
    nospecCookie: await loginAs("nospec", nospecPw),
  };
}

function buildUpdatedSpec(cycleId: string): SystemSpec {
  return {
    ...STARTER_SPEC,
    system_state: {
      ...STARTER_SPEC.system_state,
      cycle_id: cycleId,
    },
  };
}

describe("Tracking HTTP routes, domain rules, and multi-tenant isolation", () => {
  it("rejects unauthenticated requests with 401 UNAUTHORIZED on all 15 endpoints", async () => {
    const { app, sqlite } = await setupTrackingTestApp();
    try {
      const endpoints: readonly { method: string; path: string }[] = [
        { method: "GET", path: TRACKING_ROUTES.spec },
        { method: "POST", path: TRACKING_ROUTES.specValidate },
        { method: "PUT", path: TRACKING_ROUTES.spec },
        { method: "PUT", path: TRACKING_ROUTES.specJson },
        { method: "GET", path: TRACKING_ROUTES.specRevisions },
        { method: "GET", path: TRACKING_ROUTES.daily },
        { method: "POST", path: TRACKING_ROUTES.dailyLog },
        { method: "POST", path: TRACKING_ROUTES.antiGoalLog },
        { method: "GET", path: TRACKING_ROUTES.weeklyTelemetry },
        { method: "GET", path: TRACKING_ROUTES.weeklyReviews },
        { method: "POST", path: TRACKING_ROUTES.weeklyReviews },
        { method: "GET", path: TRACKING_ROUTES.patches },
        { method: "PATCH", path: TRACKING_ROUTES.patchById(1) },
        { method: "GET", path: TRACKING_ROUTES.exportBundle },
        { method: "POST", path: TRACKING_ROUTES.importBundle },
      ];

      for (const { method, path } of endpoints) {
        const res = await app.request(path, { method });
        expect(res.status).toBe(401);
        const body = (await res.json()) as { error: { code: string } };
        expect(body.error.code).toBe("UNAUTHORIZED");
      }
    } finally {
      sqlite.close();
    }
  });

  it("enforces HTTP content-type, JSON parsing, Zod/YAML/W53 validation, CSRF Origin, and missing user_specs 404", async () => {
    const { app, sqlite, aliceCookie, nospecCookie } =
      await setupTrackingTestApp();
    try {
      // 415 on non-JSON Content-Type
      const nonJson = await app.request(TRACKING_ROUTES.specValidate, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain",
          Cookie: aliceCookie,
        },
        body: "yamlContent: hello",
      });
      expect(nonJson.status).toBe(415);

      // 400 on malformed JSON
      const badJson = await app.request(TRACKING_ROUTES.specValidate, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: "{bad-json",
      });
      expect(badJson.status).toBe(400);

      // 422 on invalid YAML syntax (YAMLParseError -> 422, not 500)
      const badYaml = await app.request(TRACKING_ROUTES.specValidate, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          yamlContent: "system_state:\n  cycle_id: [unclosed\n",
        }),
      });
      expect(badYaml.status).toBe(422);
      const badYamlBody = (await badYaml.json()) as { error: { code: string } };
      expect(badYamlBody.error.code).toBe("VALIDATION_ERROR");

      // 422 on coherence law violation (Law 3 orthogonality)
      const invalidCoherenceSpec: SystemSpec = {
        ...STARTER_SPEC,
        weekly_schedule: [
          {
            id: "BLK-01",
            day: "MON",
            start_time: "08:00",
            end_time: "09:00",
            title: "Sprint",
            parent_kr: "KR 1.1",
            category: "PHYSICAL",
            energy_level: "HIGH",
          },
          {
            id: "BLK-02",
            day: "MON",
            start_time: "09:05",
            end_time: "10:05",
            title: "Deep Work",
            parent_kr: "KR 2.2",
            category: "DEEP_WORK",
            energy_level: "HIGH",
          },
        ],
      };
      const law3Res = await app.request(TRACKING_ROUTES.specJson, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify(invalidCoherenceSpec),
      });
      expect(law3Res.status).toBe(422);

      // 422 on invalid query / param / nonexistent W53
      expect(
        (
          await app.request(`${TRACKING_ROUTES.daily}?logDate=2026-02-30`, {
            headers: { Cookie: aliceCookie },
          })
        ).status,
      ).toBe(422);
      expect(
        (
          await app.request(
            `${TRACKING_ROUTES.weeklyTelemetry}?weekId=2025-W53`,
            {
              headers: { Cookie: aliceCookie },
            },
          )
        ).status,
      ).toBe(422);
      expect(
        (
          await app.request(TRACKING_ROUTES.patchById("abc"), {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({ status: "APPLIED" }),
          })
        ).status,
      ).toBe(422);

      // 403 CSRF Origin mismatch vs 200 matching Origin
      const csrfFail = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil.example.com",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: "2026-03-10",
          habitId: "HAB-01",
          status: "FULL",
        }),
      });
      expect(csrfFail.status).toBe(403);

      const csrfOk = await app.request(TRACKING_ROUTES.specValidate, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:5173",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          yamlContent: stringifySpecYaml(STARTER_SPEC),
        }),
      });
      expect(csrfOk.status).toBe(200);

      // 404 NOT_FOUND when user_specs row is absent
      for (const req of [
        { method: "GET", path: TRACKING_ROUTES.spec },
        { method: "GET", path: TRACKING_ROUTES.daily },
        { method: "GET", path: TRACKING_ROUTES.weeklyTelemetry },
        { method: "GET", path: TRACKING_ROUTES.exportBundle },
      ]) {
        const res = await app.request(req.path, {
          method: req.method,
          headers: { Cookie: nospecCookie },
        });
        expect(res.status).toBe(404);
      }

      const noSpecPost = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: nospecCookie,
        },
        body: JSON.stringify({
          logDate: "2026-03-10",
          habitId: "HAB-01",
          status: "FULL",
        }),
      });
      expect(noSpecPost.status).toBe(404);

      const noSpecAntiGoalPost = await app.request(
        TRACKING_ROUTES.antiGoalLog,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: nospecCookie,
          },
          body: JSON.stringify({
            logDate: "2026-03-10",
            antiGoalId: "ANTI-01",
            breached: true,
          }),
        },
      );
      expect(noSpecAntiGoalPost.status).toBe(404);

      const noSpecReviewPost = await app.request(
        TRACKING_ROUTES.weeklyReviews,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: nospecCookie,
          },
          body: JSON.stringify({
            weekId: "2026-W10",
            habitRates: [],
            diagnostics: [],
            reflectionNote: "No spec user",
            recoveryCompleted: true,
          }),
        },
      );
      expect(noSpecReviewPost.status).toBe(404);
    } finally {
      sqlite.close();
    }
  });

  it("manages spec CRUD, dry-run validate, and revision history ordering", async () => {
    const { app, sqlite, aliceCookie } = await setupTrackingTestApp();
    try {
      const initialRes = await app.request(TRACKING_ROUTES.spec, {
        headers: { Cookie: aliceCookie },
      });
      expect(initialRes.status).toBe(200);
      const initialSpec = (await initialRes.json()) as SpecResponse;
      expect(initialSpec.coherenceValid).toBe(true);
      expect(initialSpec.version).toBe(1);
      expect(initialSpec.spec.system_state.cycle_id).toBe("STARTER-Q1");

      // Dry-run validate does not increment version or add revision
      const v2Yaml = stringifySpecYaml(buildUpdatedSpec("ALICE-Q2"));
      const valRes = await app.request(TRACKING_ROUTES.specValidate, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({ yamlContent: v2Yaml }),
      });
      expect(valRes.status).toBe(200);
      const valBody = (await valRes.json()) as SpecValidateResponse;
      expect(valBody).toEqual({
        valid: true,
        cycleId: "ALICE-Q2",
        habitsCount: 5,
        scheduleBlocksCount: 4,
      });

      const revsBefore = (await (
        await app.request(TRACKING_ROUTES.specRevisions, {
          headers: { Cookie: aliceCookie },
        })
      ).json()) as SpecRevisionItem[];
      expect(revsBefore).toHaveLength(0);

      // PUT /api/spec saves version 2
      const putYamlRes = await app.request(TRACKING_ROUTES.spec, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({ yamlContent: v2Yaml }),
      });
      expect(putYamlRes.status).toBe(200);
      expect((await putYamlRes.json()) as SaveSpecResponse).toEqual({
        saved: true,
        version: 2,
        cycleId: "ALICE-Q2",
      });

      // PUT /api/spec/json saves version 3
      const putJsonRes = await app.request(TRACKING_ROUTES.specJson, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify(buildUpdatedSpec("ALICE-Q3")),
      });
      expect(putJsonRes.status).toBe(200);
      expect((await putJsonRes.json()) as SaveSpecResponse).toEqual({
        saved: true,
        version: 3,
        cycleId: "ALICE-Q3",
      });

      const revsAfter = (await (
        await app.request(TRACKING_ROUTES.specRevisions, {
          headers: { Cookie: aliceCookie },
        })
      ).json()) as SpecRevisionItem[];
      expect(revsAfter.map((r) => r.version)).toEqual([3, 2]);
    } finally {
      sqlite.close();
    }
  });

  it("rejects unresolved YAML aliases and excessive alias bombs with 422 VALIDATION_ERROR without mutating user_specs or revisions", async () => {
    const { app, db, sqlite, aliceId, aliceCookie } =
      await setupTrackingTestApp();
    try {
      const specBefore = db
        .select()
        .from(userSpecs)
        .where(eq(userSpecs.userId, aliceId))
        .get();
      const revisionsBefore = db
        .select()
        .from(userSpecRevisions)
        .where(eq(userSpecRevisions.userId, aliceId))
        .all();

      const aliasPayloads = [
        {
          label: "unresolved alias",
          yamlContent: "a: &anchor\n  b: *nonexistent_alias_here\n",
        },
        {
          label: "excessive alias count",
          yamlContent:
            "a: &a [1]\nb: &b [*a,*a,*a,*a,*a,*a,*a,*a,*a,*a]\nc: &c [*b,*b,*b,*b,*b,*b,*b,*b,*b,*b]\nd: [*c,*c,*c,*c,*c,*c,*c,*c,*c,*c]\n",
        },
      ];

      for (const payload of aliasPayloads) {
        const validateRes = await app.request(TRACKING_ROUTES.specValidate, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({ yamlContent: payload.yamlContent }),
        });
        expect(validateRes.status, `${payload.label} validate`).toBe(422);
        const validateBody = (await validateRes.json()) as {
          error: { code: string };
        };
        expect(validateBody.error.code).toBe("VALIDATION_ERROR");

        const putRes = await app.request(TRACKING_ROUTES.spec, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({ yamlContent: payload.yamlContent }),
        });
        expect(putRes.status, `${payload.label} PUT /api/spec`).toBe(422);
        const putBody = (await putRes.json()) as {
          error: { code: string };
        };
        expect(putBody.error.code).toBe("VALIDATION_ERROR");

        const importRes = await app.request(TRACKING_ROUTES.importBundle, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            mode: "spec_yaml_only",
            yamlContent: payload.yamlContent,
          }),
        });
        expect(importRes.status, `${payload.label} POST /api/import`).toBe(422);
        const importBody = (await importRes.json()) as {
          error: { code: string };
        };
        expect(importBody.error.code).toBe("VALIDATION_ERROR");
      }

      const specAfter = db
        .select()
        .from(userSpecs)
        .where(eq(userSpecs.userId, aliceId))
        .get();
      const revisionsAfter = db
        .select()
        .from(userSpecRevisions)
        .where(eq(userSpecRevisions.userId, aliceId))
        .all();

      expect(specAfter).toEqual(specBefore);
      expect(revisionsAfter).toEqual(revisionsBefore);
    } finally {
      sqlite.close();
    }
  });

  it("runs bounded timezone-aware auto-backfill without phantom pre-signup misses and clears isAutoMissed on manual log", async () => {
    const { app, db, sqlite, aliceId, aliceCookie } =
      await setupTrackingTestApp();
    try {
      // 1. Freshly signed-up user with STARTER_SPEC (start_date: 2026-01-01) -> 0 phantom backfills
      const firstDaily = await app.request(TRACKING_ROUTES.daily, {
        headers: { Cookie: aliceCookie },
      });
      expect(firstDaily.status).toBe(200);
      const firstLogs = db
        .select()
        .from(dailyLogs)
        .where(eq(dailyLogs.userId, aliceId))
        .all();
      expect(firstLogs).toHaveLength(0);

      // 2. Backdate user.createdAt to 3 days ago and update spec window to include it
      const todayBerlin = resolveTodayIso("Europe/Berlin");
      const threeDaysAgo = addDaysIso(todayBerlin, -3);
      const yesterday = addDaysIso(todayBerlin, -1);
      const twoMonthsAgo = addDaysIso(todayBerlin, -60);
      const cycleEnd = addDaysIso(todayBerlin, 30);

      const cycleSpec: SystemSpec = {
        ...STARTER_SPEC,
        system_state: {
          ...STARTER_SPEC.system_state,
          start_date: twoMonthsAgo,
          end_date: cycleEnd,
        },
      };
      await app.request(TRACKING_ROUTES.specJson, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify(cycleSpec),
      });

      db.update(users)
        .set({ createdAt: `${threeDaysAgo}T10:00:00.000Z` })
        .where(eq(users.id, aliceId))
        .run();

      // Querying future logDate must NOT backfill future days
      const futureQueryDate = addDaysIso(todayBerlin, 5);
      const futureDaily = await app.request(
        `${TRACKING_ROUTES.daily}?logDate=${futureQueryDate}`,
        { headers: { Cookie: aliceCookie } },
      );
      expect(futureDaily.status).toBe(200);

      const backfilled = db
        .select()
        .from(dailyLogs)
        .where(eq(dailyLogs.userId, aliceId))
        .all();
      // Only 3 days (threeDaysAgo .. yesterday) * 5 habits = 15 rows; never twoMonthsAgo or today or future
      expect(backfilled).toHaveLength(15);
      expect(
        backfilled.every(
          (row) =>
            row.isAutoMissed &&
            row.status === "MISSED" &&
            row.logDate >= threeDaysAgo &&
            row.logDate <= yesterday,
        ),
      ).toBe(true);

      // 3. Manual log overwrites auto-missed row and clears isAutoMissed
      const logRes = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: yesterday,
          habitId: "HAB-01",
          status: "FULL",
          durationMin: 45,
          note: "Evening workout",
        }),
      });
      expect(logRes.status).toBe(200);

      const manualRow = db
        .select()
        .from(dailyLogs)
        .where(
          and(
            eq(dailyLogs.userId, aliceId),
            eq(dailyLogs.logDate, yesterday),
            eq(dailyLogs.habitId, "HAB-01"),
          ),
        )
        .get();
      expect(manualRow?.status).toBe("FULL");
      expect(manualRow?.isAutoMissed).toBe(false);
      expect(manualRow?.durationMin).toBe(45);

      // 4. Anti-goal log & unknown habitId/antiGoalId -> 404
      const agRes = await app.request(TRACKING_ROUTES.antiGoalLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: yesterday,
          antiGoalId: "ANTI-01",
          breached: true,
          note: "Scrolled 30m",
        }),
      });
      expect(agRes.status).toBe(200);

      const yesterdayDailyRes = await app.request(
        `${TRACKING_ROUTES.daily}?logDate=${yesterday}`,
        { headers: { Cookie: aliceCookie } },
      );
      expect(yesterdayDailyRes.status).toBe(200);
      const yesterdayBody = (await yesterdayDailyRes.json()) as DailyResponse;
      expect(
        yesterdayBody.habits.find((h) => h.id === "HAB-01")?.todayStatus,
      ).toBe("FULL");
      expect(
        yesterdayBody.antiGoals.find((a) => a.id === "ANTI-01")?.breachedToday,
      ).toBe(true);
      expect(yesterdayBody.weeklySummary.antiGoalBreaches).toBe(1);

      expect(
        (
          await app.request(TRACKING_ROUTES.dailyLog, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({
              logDate: yesterday,
              habitId: "HAB-999",
              status: "FULL",
            }),
          })
        ).status,
      ).toBe(404);
      expect(
        (
          await app.request(TRACKING_ROUTES.antiGoalLog, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({
              logDate: yesterday,
              antiGoalId: "ANTI-999",
              breached: false,
            }),
          })
        ).status,
      ).toBe(404);
    } finally {
      sqlite.close();
    }
  });

  it("enforces server-authoritative Law 5 (<70%) weekly reviews and preserves patch status on resubmit", async () => {
    const { app, sqlite, aliceCookie } = await setupTrackingTestApp();
    try {
      const weekId = "2026-W10"; // 2026-03-02 .. 2026-03-08
      // Log HAB-01 3 times (100% of target 3), HAB-05 1 time (100% of target 1).
      // HAB-02, HAB-03, HAB-04 remain 0% (<70%).
      for (const d of ["2026-03-02", "2026-03-04", "2026-03-06"]) {
        await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: d,
            habitId: "HAB-01",
            status: "FULL",
          }),
        });
      }
      await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: "2026-03-08",
          habitId: "HAB-05",
          status: "MVE",
        }),
      });

      const telemetry = (await (
        await app.request(
          `${TRACKING_ROUTES.weeklyTelemetry}?weekId=${weekId}`,
          { headers: { Cookie: aliceCookie } },
        )
      ).json()) as WeeklySummary;
      expect(telemetry.primaryInvariant?.invariantOk).toBe(true);

      // Attempt to tamper habitRates (claim 100% for all habits) with empty diagnostics -> 422!
      const tamperedRes = await app.request(TRACKING_ROUTES.weeklyReviews, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          weekId,
          habitRates: telemetry.habitRates.map((h) => ({
            ...h,
            ratePct: 100,
            needsDebug: false,
          })),
          diagnostics: [],
          reflectionNote: "Attempted bypass",
          recoveryCompleted: true,
        }),
      });
      expect(tamperedRes.status).toBe(422);

      // Diagnostic referencing unknown habitId -> 422 VALIDATION_ERROR
      const unknownDiagHabitRes = await app.request(
        TRACKING_ROUTES.weeklyReviews,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            weekId,
            habitRates: [],
            diagnostics: [
              {
                habitId: "HAB-02",
                rootCause: "FRICTION",
                systemPatch: "Put walking shoes directly by the exit door.",
              },
              {
                habitId: "HAB-03",
                rootCause: "ENERGY_COLLISION",
                systemPatch: "Move reading block 30 minutes earlier.",
              },
              {
                habitId: "HAB-04",
                rootCause: "GOAL_CONFLICT",
                systemPatch: "Use 10-minute MVE review on busy evenings.",
              },
              {
                habitId: "HAB-999",
                rootCause: "FRICTION",
                systemPatch: "Unknown habit diagnostic should be rejected.",
              },
            ],
            reflectionNote: "Unknown habit test",
            recoveryCompleted: true,
          }),
        },
      );
      expect(unknownDiagHabitRes.status).toBe(422);
      const unknownDiagBody = (await unknownDiagHabitRes.json()) as {
        error: { code: string };
      };
      expect(unknownDiagBody.error.code).toBe("VALIDATION_ERROR");

      // Valid submission with diagnostics for HAB-02, HAB-03, HAB-04 (even if client passed dummy habitRates)
      const validReviewRes = await app.request(TRACKING_ROUTES.weeklyReviews, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          weekId,
          habitRates: [],
          diagnostics: [
            {
              habitId: "HAB-02",
              rootCause: "FRICTION",
              systemPatch: "Put walking shoes directly by the exit door.",
            },
            {
              habitId: "HAB-03",
              rootCause: "ENERGY_COLLISION",
              systemPatch: "Move reading block 30 minutes earlier.",
            },
            {
              habitId: "HAB-04",
              rootCause: "GOAL_CONFLICT",
              systemPatch: "Use 10-minute MVE review on busy evenings.",
            },
          ],
          reflectionNote: "Solid movement week.",
          recoveryCompleted: true,
        }),
      });
      expect(validReviewRes.status).toBe(200);

      // Stored review contains server-authoritative habitRates
      const reviews = (await (
        await app.request(TRACKING_ROUTES.weeklyReviews, {
          headers: { Cookie: aliceCookie },
        })
      ).json()) as WeeklyReviewRecord[];
      expect(reviews).toHaveLength(1);
      expect(reviews[0]?.payload.habitRates).toEqual(telemetry.habitRates);

      // Patches created with status OPEN -> transition HAB-02 patch to APPLIED -> VERIFIED
      const patches1 = (await (
        await app.request(TRACKING_ROUTES.patches, {
          headers: { Cookie: aliceCookie },
        })
      ).json()) as SystemPatchItem[];
      expect(patches1).toHaveLength(3);
      const hab02Patch = patches1.find((p) => p.habitId === "HAB-02");
      expect(hab02Patch?.status).toBe("OPEN");

      const patchId = hab02Patch?.id ?? 0;
      const applyRes = await app.request(TRACKING_ROUTES.patchById(patchId), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({ status: "APPLIED" }),
      });
      expect(applyRes.status).toBe(200);

      // Resubmit weekly review updating patch text -> patch id and APPLIED status MUST be preserved
      const resubmitRes = await app.request(TRACKING_ROUTES.weeklyReviews, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          weekId,
          habitRates: [],
          diagnostics: [
            {
              habitId: "HAB-02",
              rootCause: "FRICTION",
              systemPatch: "Updated patch text: walk right after lunch.",
            },
            {
              habitId: "HAB-03",
              rootCause: "ENERGY_COLLISION",
              systemPatch: "Move reading block 30 minutes earlier.",
            },
            {
              habitId: "HAB-04",
              rootCause: "GOAL_CONFLICT",
              systemPatch: "Use 10-minute MVE review on busy evenings.",
            },
          ],
          reflectionNote: "Updated reflection.",
          recoveryCompleted: false,
        }),
      });
      expect(resubmitRes.status).toBe(200);

      const patches2 = (await (
        await app.request(TRACKING_ROUTES.patches, {
          headers: { Cookie: aliceCookie },
        })
      ).json()) as SystemPatchItem[];
      expect(patches2).toHaveLength(3);
      const updatedHab02 = patches2.find((p) => p.habitId === "HAB-02");
      expect(updatedHab02?.id).toBe(patchId);
      expect(updatedHab02?.status).toBe("APPLIED");
      expect(updatedHab02?.systemPatch).toBe(
        "Updated patch text: walk right after lunch.",
      );

      // Transition APPLIED -> VERIFIED
      const verifyRes = await app.request(TRACKING_ROUTES.patchById(patchId), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({ status: "VERIFIED" }),
      });
      expect(verifyRes.status).toBe(200);

      // Nonexistent patchId -> 404
      expect(
        (
          await app.request(TRACKING_ROUTES.patchById(999999), {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({ status: "APPLIED" }),
          })
        ).status,
      ).toBe(404);
    } finally {
      sqlite.close();
    }
  });

  it("supports export v2.0, spec_yaml_only import, and LegacyPrototypeExport normalization", async () => {
    const { app, sqlite, aliceCookie } = await setupTrackingTestApp();
    try {
      // Bad spec_yaml_only import -> 422 without modifying existing spec
      const badImportRes = await app.request(TRACKING_ROUTES.importBundle, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          mode: "spec_yaml_only",
          yamlContent: "system_state:\n  cycle_id: [broken\n",
        }),
      });
      expect(badImportRes.status).toBe(422);

      // Legacy prototype export with breached: 1/0, auto-missed, master_exploration_note,
      // selfcare_completed, short system_patch (<5 chars), missing <70% diagnostic, and old patch id
      const legacyBundle = {
        profile_id: "legacy-user",
        schema_version: 1,
        exported_at: "2026-03-01T10:00:00Z",
        spec: buildUpdatedSpec("LEGACY-IMPORT-Q1"),
        daily_logs: [
          {
            log_date: "2026-02-23",
            habit_id: "HAB-01",
            status: "FULL",
            duration_min: 40,
            note: "Great lift",
          },
          {
            log_date: "2026-02-24",
            habit_id: "HAB-01",
            status: "MISSED",
            duration_min: null,
            note: "auto-missed",
          },
        ],
        anti_goal_logs: [
          {
            log_date: "2026-02-23",
            anti_goal_id: "ANTI-01",
            breached: 1,
            note: "Slipped",
          },
          {
            log_date: "2026-02-24",
            anti_goal_id: "ANTI-01",
            breached: 0,
            note: "Clean",
          },
        ],
        weekly_reviews: [
          {
            week_id: "2026-W09",
            submitted_at: "2026-03-01T18:00:00Z",
            payload: {
              week_id: "2026-W09",
              habit_rates: [
                {
                  habit_id: "HAB-01",
                  name: "Workout",
                  parent_kr: "KR 1.1",
                  completed_count: 1,
                  full_count: 1,
                  mve_count: 0,
                  target_days: 3,
                  rate_pct: 33.3,
                  needs_debug: true,
                },
                {
                  habit_id: "HAB-02",
                  name: "Daily Walk",
                  parent_kr: "KR 1.2",
                  completed_count: 0,
                  full_count: 0,
                  mve_count: 0,
                  target_days: 6,
                  rate_pct: 0,
                  needs_debug: true,
                },
              ],
              diagnostics: [
                {
                  habit_id: "HAB-01",
                  root_cause: "FRICTION",
                  system_patch: "Fix", // < 5 chars -> normalized
                },
                // HAB-02 intentionally missing diagnostic in legacy export -> synthesized
              ],
              master_exploration_note: "Imported from prototype",
              selfcare_completed: false,
            },
          },
        ],
        system_patches: [
          {
            id: 98765,
            week_id: "2026-W09",
            habit_id: "HAB-01",
            root_cause: "FRICTION",
            system_patch: "Pack gym bag ahead of time.",
            status: "VERIFIED",
          },
          {
            id: 98766,
            week_id: "2026-W09",
            habit_id: "HAB-02",
            root_cause: "FRICTION",
            system_patch: "Try",
            status: "OPEN",
          },
        ],
      };

      const importRes = await app.request(TRACKING_ROUTES.importBundle, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          mode: "replace_all",
          bundle: legacyBundle,
        }),
      });
      expect(importRes.status).toBe(200);
      const importBody = (await importRes.json()) as ImportBundleResponse;
      expect(importBody).toEqual({
        imported: true,
        specVersion: 2,
        dailyLogsCount: 2,
        weeklyReviewsCount: 1,
      });

      // Verify export bundle conforms to v2.0 ExportBundleSchema and normalized legacy values
      const exportRes = await app.request(TRACKING_ROUTES.exportBundle, {
        headers: { Cookie: aliceCookie },
      });
      expect(exportRes.status).toBe(200);
      const exported = ExportBundleSchema.parse(await exportRes.json());
      expect(exported.spec.system_state.cycle_id).toBe("LEGACY-IMPORT-Q1");
      expect(
        exported.dailyLogs.find((l) => l.logDate === "2026-02-24")
          ?.isAutoMissed,
      ).toBe(true);
      expect(
        exported.antiGoalLogs.find((a) => a.logDate === "2026-02-23")?.breached,
      ).toBe(true);
      expect(
        exported.antiGoalLogs.find((a) => a.logDate === "2026-02-24")?.breached,
      ).toBe(false);
      expect(exported.weeklyReviews[0]?.payload.reflectionNote).toBe(
        "Imported from prototype",
      );
      expect(exported.weeklyReviews[0]?.payload.recoveryCompleted).toBe(false);
      expect(exported.weeklyReviews[0]?.payload.diagnostics).toHaveLength(2);
      const hab01Patch = exported.systemPatches.find(
        (p) => p.habitId === "HAB-01",
      );
      expect(hab01Patch?.id).not.toBe(98765);
      expect(hab01Patch?.status).toBe("VERIFIED");
      expect(
        exported.systemPatches.find((p) => p.habitId === "HAB-02")?.systemPatch,
      ).toBe("Try (legacy)");

      // spec_yaml_only preserves imported logs & reviews while bumping spec version
      const yamlImportRes = await app.request(TRACKING_ROUTES.importBundle, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          mode: "spec_yaml_only",
          yamlContent: stringifySpecYaml(buildUpdatedSpec("YAML-ONLY-Q2")),
        }),
      });
      expect(yamlImportRes.status).toBe(200);
      const afterYamlExport = ExportBundleSchema.parse(
        await (
          await app.request(TRACKING_ROUTES.exportBundle, {
            headers: { Cookie: aliceCookie },
          })
        ).json(),
      );
      expect(afterYamlExport.spec.system_state.cycle_id).toBe("YAML-ONLY-Q2");
      expect(afterYamlExport.dailyLogs).toHaveLength(2);
      expect(afterYamlExport.weeklyReviews).toHaveLength(1);

      // Populated v2.0 ExportBundle -> replace_all roundtrip verifies logs, anti-goals, reviews, and fresh patch IDs
      const v2RoundtripImportRes = await app.request(
        TRACKING_ROUTES.importBundle,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            mode: "replace_all",
            bundle: {
              ...afterYamlExport,
              spec: buildUpdatedSpec("V2-ROUNDTRIP-Q3"),
            },
          }),
        },
      );
      expect(v2RoundtripImportRes.status).toBe(200);
      const v2RoundtripBody =
        (await v2RoundtripImportRes.json()) as ImportBundleResponse;
      expect(v2RoundtripBody).toEqual({
        imported: true,
        specVersion: 4,
        dailyLogsCount: 2,
        weeklyReviewsCount: 1,
      });

      const reExportedV2 = ExportBundleSchema.parse(
        await (
          await app.request(TRACKING_ROUTES.exportBundle, {
            headers: { Cookie: aliceCookie },
          })
        ).json(),
      );
      expect(reExportedV2.spec.system_state.cycle_id).toBe("V2-ROUNDTRIP-Q3");
      expect(reExportedV2.dailyLogs).toHaveLength(2);
      expect(reExportedV2.antiGoalLogs).toHaveLength(2);
      expect(reExportedV2.weeklyReviews).toHaveLength(1);
      expect(reExportedV2.systemPatches).toHaveLength(2);
      const oldPatchIds = new Set(
        afterYamlExport.systemPatches.map((p) => p.id),
      );
      for (const patch of reExportedV2.systemPatches) {
        expect(oldPatchIds.has(patch.id)).toBe(false);
      }
    } finally {
      sqlite.close();
    }
  });

  it("enforces strict cross-user IDOR isolation across specs, logs, reviews, exports, imports, and patchId", async () => {
    const { app, db, sqlite, aliceId, aliceCookie, bobCookie } =
      await setupTrackingTestApp();
    try {
      // Alice creates custom spec, daily log, anti-goal log, weekly review & patch
      await app.request(TRACKING_ROUTES.specJson, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: aliceCookie },
        body: JSON.stringify(buildUpdatedSpec("ALICE-PRIVATE-Q1")),
      });

      await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: aliceCookie },
        body: JSON.stringify({
          logDate: "2026-03-02",
          habitId: "HAB-01",
          status: "FULL",
          note: "Alice private note",
        }),
      });

      await app.request(TRACKING_ROUTES.antiGoalLog, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: aliceCookie },
        body: JSON.stringify({
          logDate: "2026-03-02",
          antiGoalId: "ANTI-01",
          breached: true,
          note: "Alice private breach",
        }),
      });

      await app.request(TRACKING_ROUTES.weeklyReviews, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: aliceCookie },
        body: JSON.stringify({
          weekId: "2026-W10",
          habitRates: [],
          diagnostics: STARTER_SPEC.atomic_habits.map((h) => ({
            habitId: h.id,
            rootCause: "FRICTION",
            systemPatch: "Alice private patch adjustment",
          })),
          reflectionNote: "Alice private reflection",
          recoveryCompleted: true,
        }),
      });

      const alicePatches = (await (
        await app.request(TRACKING_ROUTES.patches, {
          headers: { Cookie: aliceCookie },
        })
      ).json()) as SystemPatchItem[];
      expect(alicePatches.length).toBeGreaterThan(0);
      const alicePatchId = alicePatches[0]?.id ?? 0;

      // Bob cannot see Alice's spec, revisions, daily logs, anti-goal logs, reviews, patches, or export
      const bobSpec = (await (
        await app.request(TRACKING_ROUTES.spec, {
          headers: { Cookie: bobCookie },
        })
      ).json()) as SpecResponse;
      expect(bobSpec.spec.system_state.cycle_id).toBe("STARTER-Q1");

      const bobRevs = (await (
        await app.request(TRACKING_ROUTES.specRevisions, {
          headers: { Cookie: bobCookie },
        })
      ).json()) as SpecRevisionItem[];
      expect(bobRevs).toHaveLength(0);

      const bobDaily = (await (
        await app.request(`${TRACKING_ROUTES.daily}?logDate=2026-03-02`, {
          headers: { Cookie: bobCookie },
        })
      ).json()) as DailyResponse;
      expect(
        bobDaily.habits.find((h) => h.id === "HAB-01")?.todayStatus,
      ).not.toBe("FULL");
      expect(
        bobDaily.antiGoals.find((a) => a.id === "ANTI-01")?.breachedToday,
      ).toBe(false);

      // Direct GET /api/telemetry/weekly IDOR check for Bob
      const bobWeeklyTelemetry = (await (
        await app.request(
          `${TRACKING_ROUTES.weeklyTelemetry}?weekId=2026-W10`,
          { headers: { Cookie: bobCookie } },
        )
      ).json()) as WeeklySummary;
      expect(
        bobWeeklyTelemetry.habitRates.find((h) => h.habitId === "HAB-01")
          ?.ratePct,
      ).toBe(0);
      expect(bobWeeklyTelemetry.antiGoalBreaches).toBe(0);

      const bobReviews = (await (
        await app.request(TRACKING_ROUTES.weeklyReviews, {
          headers: { Cookie: bobCookie },
        })
      ).json()) as WeeklyReviewRecord[];
      expect(bobReviews).toHaveLength(0);

      const bobPatches = (await (
        await app.request(TRACKING_ROUTES.patches, {
          headers: { Cookie: bobCookie },
        })
      ).json()) as SystemPatchItem[];
      expect(bobPatches).toHaveLength(0);

      const bobExport = ExportBundleSchema.parse(
        await (
          await app.request(TRACKING_ROUTES.exportBundle, {
            headers: { Cookie: bobCookie },
          })
        ).json(),
      );
      expect(bobExport.spec.system_state.cycle_id).toBe("STARTER-Q1");
      expect(bobExport.weeklyReviews).toHaveLength(0);

      // IDOR attempt: Bob cannot modify Alice's patchId -> 404 & Alice's patch remains OPEN
      const idorPatch = await app.request(
        TRACKING_ROUTES.patchById(alicePatchId),
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: bobCookie,
          },
          body: JSON.stringify({ status: "VERIFIED" }),
        },
      );
      expect(idorPatch.status).toBe(404);

      const alicePatchInDb = db
        .select()
        .from(systemPatches)
        .where(
          and(
            eq(systemPatches.id, alicePatchId),
            eq(systemPatches.userId, aliceId),
          ),
        )
        .get();
      expect(alicePatchInDb?.status).toBe("OPEN");

      // Bob running replace_all import leaves Alice's data untouched
      const bobImport = await app.request(TRACKING_ROUTES.importBundle, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: bobCookie,
        },
        body: JSON.stringify({
          mode: "replace_all",
          bundle: {
            exportVersion: "2.0",
            exportedAt: "2026-03-10T00:00:00Z",
            spec: buildUpdatedSpec("BOB-OWN-CYCLE"),
            dailyLogs: [],
            antiGoalLogs: [],
            weeklyReviews: [],
            systemPatches: [],
          },
        }),
      });
      expect(bobImport.status).toBe(200);

      const aliceSpecAfterBobImport = (await (
        await app.request(TRACKING_ROUTES.spec, {
          headers: { Cookie: aliceCookie },
        })
      ).json()) as SpecResponse;
      expect(aliceSpecAfterBobImport.spec.system_state.cycle_id).toBe(
        "ALICE-PRIVATE-Q1",
      );
      const aliceExportAfterBobImport = ExportBundleSchema.parse(
        await (
          await app.request(TRACKING_ROUTES.exportBundle, {
            headers: { Cookie: aliceCookie },
          })
        ).json(),
      );
      expect(aliceExportAfterBobImport.weeklyReviews).toHaveLength(1);
      expect(aliceExportAfterBobImport.systemPatches.length).toBeGreaterThan(0);
    } finally {
      sqlite.close();
    }
  });

  it("clears auto-missed notes on manual override and preserves manual notes and durations when omitted", async () => {
    const { app, db, sqlite, aliceId, bobId, aliceCookie, bobCookie } =
      await setupTrackingTestApp();
    try {
      const getLogRow = (userId: string, logDate: string, habitId: string) =>
        db
          .select()
          .from(dailyLogs)
          .where(
            and(
              eq(dailyLogs.userId, userId),
              eq(dailyLogs.logDate, logDate),
              eq(dailyLogs.habitId, habitId),
            ),
          )
          .get();

      const todayBerlin = resolveTodayIso("Europe/Berlin");
      const fourDaysAgo = addDaysIso(todayBerlin, -4);
      const threeDaysAgo = addDaysIso(todayBerlin, -3);
      const twoDaysAgo = addDaysIso(todayBerlin, -2);
      const yesterday = addDaysIso(todayBerlin, -1);
      const cycleStart = addDaysIso(todayBerlin, -10);
      const cycleEnd = addDaysIso(todayBerlin, 30);

      const cycleSpec: SystemSpec = {
        ...STARTER_SPEC,
        system_state: {
          ...STARTER_SPEC.system_state,
          start_date: cycleStart,
          end_date: cycleEnd,
        },
      };
      await app.request(TRACKING_ROUTES.specJson, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify(cycleSpec),
      });

      db.update(users)
        .set({ createdAt: `${fourDaysAgo}T08:00:00.000Z` })
        .where(eq(users.id, aliceId))
        .run();

      // Trigger backfill via GET /api/daily for yesterday
      const backfilledDailyRes = await app.request(
        `${TRACKING_ROUTES.daily}?logDate=${yesterday}`,
        { headers: { Cookie: aliceCookie } },
      );
      expect(backfilledDailyRes.status).toBe(200);
      const backfilledDaily =
        (await backfilledDailyRes.json()) as DailyResponse;
      const hab1Yesterday = backfilledDaily.habits.find(
        (h) => h.id === "HAB-01",
      );
      expect(hab1Yesterday?.todayStatus).toBe("MISSED");
      expect(hab1Yesterday?.todayNote).toBe("");
      expect(hab1Yesterday?.todayIsAutoMissed).toBe(true);
      expect(hab1Yesterday?.todayDurationMin).toBeNull();

      // Unlogged today row reports todayIsAutoMissed: false
      const todayDailyRes = await app.request(
        `${TRACKING_ROUTES.daily}?logDate=${todayBerlin}`,
        { headers: { Cookie: aliceCookie } },
      );
      expect(todayDailyRes.status).toBe(200);
      const todayDaily = (await todayDailyRes.json()) as DailyResponse;
      expect(
        todayDaily.habits.find((h) => h.id === "HAB-01")?.todayIsAutoMissed,
      ).toBe(false);
      expect(todayDaily.habits.find((h) => h.id === "HAB-01")?.todayNote).toBe(
        "",
      );

      // 1. Override auto-missed rows to FULL, MVE, MISSED with omitted note, "", and "auto-missed"
      const overrideCases: readonly {
        logDate: string;
        habitId: string;
        status: "FULL" | "MVE" | "MISSED";
        durationMin?: number | null;
        note?: string;
        expectedDuration: number | null;
      }[] = [
        {
          logDate: yesterday,
          habitId: "HAB-01",
          status: "FULL",
          durationMin: 45,
          expectedDuration: 45,
        },
        {
          logDate: yesterday,
          habitId: "HAB-02",
          status: "MVE",
          durationMin: 15,
          note: "",
          expectedDuration: 15,
        },
        {
          logDate: yesterday,
          habitId: "HAB-03",
          status: "MISSED",
          expectedDuration: null,
        },
        {
          logDate: yesterday,
          habitId: "HAB-04",
          status: "MISSED",
          note: "",
          expectedDuration: null,
        },
        {
          logDate: yesterday,
          habitId: "HAB-05",
          status: "FULL",
          durationMin: 30,
          note: "auto-missed",
          expectedDuration: 30,
        },
        {
          logDate: twoDaysAgo,
          habitId: "HAB-01",
          status: "MISSED",
          durationMin: 20,
          note: "auto-missed",
          expectedDuration: null,
        },
      ];

      for (const tc of overrideCases) {
        const res = await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: tc.logDate,
            habitId: tc.habitId,
            status: tc.status,
            ...(tc.durationMin !== undefined
              ? { durationMin: tc.durationMin }
              : {}),
            ...(tc.note !== undefined ? { note: tc.note } : {}),
          }),
        });
        expect(res.status).toBe(200);

        const row = getLogRow(aliceId, tc.logDate, tc.habitId);
        expect(row?.status).toBe(tc.status);
        expect(row?.note).toBe("");
        expect(row?.isAutoMissed).toBe(false);
        expect(row?.durationMin).toBe(tc.expectedDuration);
      }

      // GET /api/daily reflects cleaned note & todayIsAutoMissed: false
      const cleanedDailyRes = await app.request(
        `${TRACKING_ROUTES.daily}?logDate=${yesterday}`,
        { headers: { Cookie: aliceCookie } },
      );
      expect(cleanedDailyRes.status).toBe(200);
      const cleanedDaily = (await cleanedDailyRes.json()) as DailyResponse;
      for (const habitId of [
        "HAB-01",
        "HAB-02",
        "HAB-03",
        "HAB-04",
        "HAB-05",
      ]) {
        const item = cleanedDaily.habits.find((h) => h.id === habitId);
        expect(item?.todayNote).toBe("");
        expect(item?.todayIsAutoMissed).toBe(false);
      }

      // 2. Override auto-missed row with custom note ("Krank") -> preserves custom note
      const sickRes = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: twoDaysAgo,
          habitId: "HAB-02",
          status: "MISSED",
          durationMin: 10,
          note: "Krank",
        }),
      });
      expect(sickRes.status).toBe(200);
      const sickRow = getLogRow(aliceId, twoDaysAgo, "HAB-02");
      expect(sickRow?.status).toBe("MISSED");
      expect(sickRow?.note).toBe("Krank");
      expect(sickRow?.isAutoMissed).toBe(false);
      expect(sickRow?.durationMin).toBeNull();

      // 3. Legacy/corrupted row (status: MISSED, isAutoMissed: false, note: "auto-missed")
      db.update(dailyLogs)
        .set({ isAutoMissed: false, status: "MISSED", note: "auto-missed" })
        .where(
          and(
            eq(dailyLogs.userId, aliceId),
            eq(dailyLogs.logDate, threeDaysAgo),
            eq(dailyLogs.habitId, "HAB-01"),
          ),
        )
        .run();

      const legacyFixRes = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: threeDaysAgo,
          habitId: "HAB-01",
          status: "MVE",
        }),
      });
      expect(legacyFixRes.status).toBe(200);
      const legacyFixedRow = getLogRow(aliceId, threeDaysAgo, "HAB-01");
      expect(legacyFixedRow?.status).toBe("MVE");
      expect(legacyFixedRow?.note).toBe("");
      expect(legacyFixedRow?.isAutoMissed).toBe(false);

      // 4. Manual row note & durationMin preservation, explicit update, explicit clearing, and MISSED nulling
      const createManualRes = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: todayBerlin,
          habitId: "HAB-01",
          status: "FULL",
          durationMin: 40,
          note: "Morning run",
        }),
      });
      expect(createManualRes.status).toBe(200);

      // Update FULL -> MVE omitting note and durationMin -> both preserved
      const toggleMveRes = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: todayBerlin,
          habitId: "HAB-01",
          status: "MVE",
        }),
      });
      expect(toggleMveRes.status).toBe(200);
      const preservedRow = getLogRow(aliceId, todayBerlin, "HAB-01");
      expect(preservedRow?.status).toBe("MVE");
      expect(preservedRow?.note).toBe("Morning run");
      expect(preservedRow?.durationMin).toBe(40);
      expect(preservedRow?.isAutoMissed).toBe(false);

      // Explicit custom note update
      const updateNoteRes = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: todayBerlin,
          habitId: "HAB-01",
          status: "FULL",
          note: "Updated run note",
        }),
      });
      expect(updateNoteRes.status).toBe(200);
      expect(getLogRow(aliceId, todayBerlin, "HAB-01")?.note).toBe(
        "Updated run note",
      );
      expect(getLogRow(aliceId, todayBerlin, "HAB-01")?.durationMin).toBe(40);

      // Explicit durationMin: null clears duration while omitted note preserves note
      const clearDurationRes = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: todayBerlin,
          habitId: "HAB-01",
          status: "FULL",
          durationMin: null,
        }),
      });
      expect(clearDurationRes.status).toBe(200);
      expect(getLogRow(aliceId, todayBerlin, "HAB-01")?.durationMin).toBeNull();
      expect(getLogRow(aliceId, todayBerlin, "HAB-01")?.note).toBe(
        "Updated run note",
      );

      // Explicit note: "" clears manual note; restore duration then MISSED forces durationMin: null
      await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: todayBerlin,
          habitId: "HAB-01",
          status: "FULL",
          durationMin: 25,
          note: "",
        }),
      });
      expect(getLogRow(aliceId, todayBerlin, "HAB-01")?.note).toBe("");
      expect(getLogRow(aliceId, todayBerlin, "HAB-01")?.durationMin).toBe(25);

      await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: todayBerlin,
          habitId: "HAB-01",
          status: "MISSED",
        }),
      });
      expect(getLogRow(aliceId, todayBerlin, "HAB-01")?.durationMin).toBeNull();

      // 5. Cross-user isolation on getDailyLog / logDaily with same (logDate, habitId)
      const sharedDate = todayBerlin;
      await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: aliceCookie,
        },
        body: JSON.stringify({
          logDate: sharedDate,
          habitId: "HAB-02",
          status: "FULL",
          durationMin: 55,
          note: "Alice confidential note",
        }),
      });

      const bobLogRes = await app.request(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: bobCookie,
        },
        body: JSON.stringify({
          logDate: sharedDate,
          habitId: "HAB-02",
          status: "MVE",
        }),
      });
      expect(bobLogRes.status).toBe(200);

      const bobRow = getLogRow(bobId, sharedDate, "HAB-02");
      expect(bobRow?.status).toBe("MVE");
      expect(bobRow?.note).toBe("");
      expect(bobRow?.durationMin).toBeNull();
      expect(bobRow?.isAutoMissed).toBe(false);

      const aliceSharedRow = getLogRow(aliceId, sharedDate, "HAB-02");
      expect(aliceSharedRow?.status).toBe("FULL");
      expect(aliceSharedRow?.note).toBe("Alice confidential note");
      expect(aliceSharedRow?.durationMin).toBe(55);
    } finally {
      sqlite.close();
    }
  });

  describe("Tier 5 Adversarial API, Concurrency & Security Hardening", () => {
    it("serializes concurrent POST /api/daily/log calls atomically on empty and auto-missed rows without clobbering note or durationMin", async () => {
      const { app, db, sqlite, aliceId, aliceCookie } =
        await setupTrackingTestApp();
      try {
        const todayBerlin = resolveTodayIso("Europe/Berlin");
        const emptyDay = addDaysIso(todayBerlin, -1);
        const autoMissedDay = addDaysIso(todayBerlin, -2);

        const activeSpec: SystemSpec = {
          ...STARTER_SPEC,
          system_state: {
            ...STARTER_SPEC.system_state,
            start_date: addDaysIso(todayBerlin, -14),
            end_date: addDaysIso(todayBerlin, 30),
          },
        };
        await app.request(TRACKING_ROUTES.specJson, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify(activeSpec),
        });

        // Case A: Concurrent POST /api/daily/log on unlogged row
        const [r1, r2] = await Promise.all([
          app.request(TRACKING_ROUTES.dailyLog, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({
              logDate: emptyDay,
              habitId: "HAB-01",
              status: "FULL",
              durationMin: 45,
              note: "Important note from req1",
            }),
          }),
          app.request(TRACKING_ROUTES.dailyLog, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({
              logDate: emptyDay,
              habitId: "HAB-01",
              status: "MVE",
            }),
          }),
        ]);
        expect(r1.status).toBe(200);
        expect(r2.status).toBe(200);

        const emptyDayRow = db
          .select()
          .from(dailyLogs)
          .where(
            and(
              eq(dailyLogs.userId, aliceId),
              eq(dailyLogs.logDate, emptyDay),
              eq(dailyLogs.habitId, "HAB-01"),
            ),
          )
          .get();
        expect(emptyDayRow?.note).toBe("Important note from req1");
        expect(emptyDayRow?.durationMin).toBe(45);
        expect(emptyDayRow?.isAutoMissed).toBe(false);

        // Case B: Seed auto-missed row, then race full override vs MVE popover
        db.insert(dailyLogs)
          .values({
            userId: aliceId,
            logDate: autoMissedDay,
            habitId: "HAB-01",
            status: "MISSED",
            durationMin: null,
            note: "auto-missed",
            isAutoMissed: true,
            updatedAt: new Date().toISOString(),
          })
          .run();

        const [a1, a2] = await Promise.all([
          app.request(TRACKING_ROUTES.dailyLog, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({
              logDate: autoMissedDay,
              habitId: "HAB-01",
              status: "FULL",
              durationMin: 20,
              note: "Custom note during override",
            }),
          }),
          app.request(TRACKING_ROUTES.dailyLog, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({
              logDate: autoMissedDay,
              habitId: "HAB-01",
              status: "MVE",
            }),
          }),
        ]);
        expect(a1.status).toBe(200);
        expect(a2.status).toBe(200);

        const autoMissedRow = db
          .select()
          .from(dailyLogs)
          .where(
            and(
              eq(dailyLogs.userId, aliceId),
              eq(dailyLogs.logDate, autoMissedDay),
              eq(dailyLogs.habitId, "HAB-01"),
            ),
          )
          .get();
        expect(autoMissedRow?.note).toBe("Custom note during override");
        expect(autoMissedRow?.durationMin).toBe(20);
        expect(autoMissedRow?.isAutoMissed).toBe(false);
      } finally {
        sqlite.close();
      }
    });

    it("keeps manual log intact when GET /api/daily (ensureBackfill) races with POST /api/daily/log", async () => {
      const { app, db, sqlite, aliceId, aliceCookie } =
        await setupTrackingTestApp();
      try {
        const todayBerlin = resolveTodayIso("Europe/Berlin");
        const anchorDate = addDaysIso(todayBerlin, -5);
        const raceDate = addDaysIso(todayBerlin, -2);

        const activeSpec: SystemSpec = {
          ...STARTER_SPEC,
          system_state: {
            ...STARTER_SPEC.system_state,
            start_date: addDaysIso(todayBerlin, -14),
            end_date: addDaysIso(todayBerlin, 30),
          },
        };
        await app.request(TRACKING_ROUTES.specJson, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify(activeSpec),
        });

        await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: anchorDate,
            habitId: "HAB-05",
            status: "FULL",
          }),
        });

        const [dailyRes, logRes] = await Promise.all([
          app.request(TRACKING_ROUTES.daily, {
            headers: { Cookie: aliceCookie },
          }),
          app.request(TRACKING_ROUTES.dailyLog, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({
              logDate: raceDate,
              habitId: "HAB-01",
              status: "MVE",
              durationMin: 15,
              note: "Kept across backfill",
            }),
          }),
        ]);
        expect(dailyRes.status).toBe(200);
        expect(logRes.status).toBe(200);

        // Trigger a subsequent backfill check as well
        const followUpDaily = await app.request(TRACKING_ROUTES.daily, {
          headers: { Cookie: aliceCookie },
        });
        expect(followUpDaily.status).toBe(200);

        const row = db
          .select()
          .from(dailyLogs)
          .where(
            and(
              eq(dailyLogs.userId, aliceId),
              eq(dailyLogs.logDate, raceDate),
              eq(dailyLogs.habitId, "HAB-01"),
            ),
          )
          .get();
        expect(row?.status).toBe("MVE");
        expect(row?.note).toBe("Kept across backfill");
        expect(row?.isAutoMissed).toBe(false);
      } finally {
        sqlite.close();
      }
    });

    it("rejects whitespace-only systemPatch (422), deduplicates concurrent weekly reviews, and cleans stale OPEN patches on resubmit while keeping APPLIED audit rows", async () => {
      const { app, sqlite, aliceCookie } = await setupTrackingTestApp();
      try {
        const weekId = "2026-W11";
        const { startDate } = getIsoWeekBounds(weekId);
        const activeSpec: SystemSpec = {
          ...STARTER_SPEC,
          system_state: {
            ...STARTER_SPEC.system_state,
            start_date: "2026-01-01",
            end_date: "2026-12-31",
          },
        };
        await app.request(TRACKING_ROUTES.specJson, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify(activeSpec),
        });

        const telBeforeRes = await app.request(
          `${TRACKING_ROUTES.weeklyTelemetry}?weekId=${weekId}`,
          { headers: { Cookie: aliceCookie } },
        );
        expect(telBeforeRes.status).toBe(200);
        const telBefore = (await telBeforeRes.json()) as WeeklySummary;

        // 1. Whitespace-only systemPatch rejected with 422
        const wsRes = await app.request(TRACKING_ROUTES.weeklyReviews, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            weekId,
            habitRates: telBefore.habitRates,
            diagnostics: telBefore.habitRates.map((h) => ({
              habitId: h.habitId,
              rootCause: "FRICTION",
              systemPatch: "     ",
            })),
            reflectionNote: "Whitespace test",
            recoveryCompleted: true,
          }),
        });
        expect(wsRes.status).toBe(422);

        // 2. Concurrent valid submissions create strictly 1 patch per habitId
        const validSubmission = {
          weekId,
          habitRates: telBefore.habitRates,
          diagnostics: telBefore.habitRates.map((h) => ({
            habitId: h.habitId,
            rootCause: "FRICTION" as const,
            systemPatch: `  Lower barrier for ${h.habitId}  `,
          })),
          reflectionNote: "Initial review",
          recoveryCompleted: true,
        };
        const [sub1, sub2] = await Promise.all([
          app.request(TRACKING_ROUTES.weeklyReviews, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify(validSubmission),
          }),
          app.request(TRACKING_ROUTES.weeklyReviews, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify(validSubmission),
          }),
        ]);
        expect(sub1.status).toBe(200);
        expect(sub2.status).toBe(200);

        const patchesAfterFirstRes = await app.request(
          TRACKING_ROUTES.patches,
          {
            headers: { Cookie: aliceCookie },
          },
        );
        const patchesAfterFirst =
          (await patchesAfterFirstRes.json()) as SystemPatchItem[];
        const weekPatches1 = patchesAfterFirst.filter(
          (p) => p.weekId === weekId,
        );
        expect(weekPatches1).toHaveLength(STARTER_SPEC.atomic_habits.length);
        expect(weekPatches1[0]?.systemPatch).not.toMatch(/^\s|\s$/);

        // Mark HAB-01 patch as APPLIED to verify audit history is preserved
        const hab1Patch = weekPatches1.find((p) => p.habitId === "HAB-01");
        expect(hab1Patch).toBeDefined();
        if (hab1Patch) {
          const markAppliedRes = await app.request(
            TRACKING_ROUTES.patchById(hab1Patch.id),
            {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                Cookie: aliceCookie,
              },
              body: JSON.stringify({ status: "APPLIED" }),
            },
          );
          expect(markAppliedRes.status).toBe(200);
        }

        // 3. Retroactively log all 7 days FULL for all habits so all reach >= 70%
        for (let offset = 0; offset < 7; offset += 1) {
          const logDate = addDaysIso(startDate, offset);
          for (const habit of STARTER_SPEC.atomic_habits) {
            await app.request(TRACKING_ROUTES.dailyLog, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Cookie: aliceCookie,
              },
              body: JSON.stringify({
                logDate,
                habitId: habit.id,
                status: "FULL",
                durationMin: habit.duration_min,
              }),
            });
          }
        }

        // Resubmit clean review with diagnostics: []
        const telAfterRes = await app.request(
          `${TRACKING_ROUTES.weeklyTelemetry}?weekId=${weekId}`,
          { headers: { Cookie: aliceCookie } },
        );
        const telAfter = (await telAfterRes.json()) as WeeklySummary;
        expect(telAfter.habitRates.every((h) => h.ratePct >= 70)).toBe(true);

        const cleanResubmitRes = await app.request(
          TRACKING_ROUTES.weeklyReviews,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({
              weekId,
              habitRates: telAfter.habitRates,
              diagnostics: [],
              reflectionNote: "Retroactively caught up",
              recoveryCompleted: true,
            }),
          },
        );
        expect(cleanResubmitRes.status).toBe(200);

        const patchesAfterResubmitRes = await app.request(
          TRACKING_ROUTES.patches,
          { headers: { Cookie: aliceCookie } },
        );
        const patchesAfterResubmit =
          (await patchesAfterResubmitRes.json()) as SystemPatchItem[];
        const weekPatchesAfter = patchesAfterResubmit.filter(
          (p) => p.weekId === weekId,
        );
        // All stale OPEN patches removed; only APPLIED audit row for HAB-01 remains
        expect(weekPatchesAfter.filter((p) => p.status === "OPEN")).toEqual([]);
        expect(weekPatchesAfter).toHaveLength(1);
        expect(weekPatchesAfter[0]?.habitId).toBe("HAB-01");
        expect(weekPatchesAfter[0]?.status).toBe("APPLIED");
      } finally {
        sqlite.close();
      }
    });

    it("handles R2 durationMin=0, repeated override cycles, legacy auto-missed import, and weekId mismatch import rejection", async () => {
      const { app, db, sqlite, aliceId, aliceCookie } =
        await setupTrackingTestApp();
      try {
        const activeSpec: SystemSpec = {
          ...STARTER_SPEC,
          system_state: {
            ...STARTER_SPEC.system_state,
            start_date: "2026-01-01",
            end_date: "2026-12-31",
          },
        };
        await app.request(TRACKING_ROUTES.specJson, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify(activeSpec),
        });

        // 1. durationMin: 0 preserved (not coerced to null)
        const zeroRes = await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: "2026-03-10",
            habitId: "HAB-01",
            status: "MVE",
            durationMin: 0,
            note: "Zero duration",
          }),
        });
        expect(zeroRes.status).toBe(200);
        const zeroRow = db
          .select()
          .from(dailyLogs)
          .where(
            and(
              eq(dailyLogs.userId, aliceId),
              eq(dailyLogs.logDate, "2026-03-10"),
              eq(dailyLogs.habitId, "HAB-01"),
            ),
          )
          .get();
        expect(zeroRow?.durationMin).toBe(0);

        // 2. auto-missed -> FULL (omit note) -> MISSED (omit note)
        db.insert(dailyLogs)
          .values({
            userId: aliceId,
            logDate: "2026-03-09",
            habitId: "HAB-01",
            status: "MISSED",
            durationMin: null,
            note: "auto-missed",
            isAutoMissed: true,
            updatedAt: new Date().toISOString(),
          })
          .run();

        await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: "2026-03-09",
            habitId: "HAB-01",
            status: "FULL",
            durationMin: 30,
          }),
        });
        await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: "2026-03-09",
            habitId: "HAB-01",
            status: "MISSED",
          }),
        });
        const cycledRow = db
          .select()
          .from(dailyLogs)
          .where(
            and(
              eq(dailyLogs.userId, aliceId),
              eq(dailyLogs.logDate, "2026-03-09"),
              eq(dailyLogs.habitId, "HAB-01"),
            ),
          )
          .get();
        expect(cycledRow?.status).toBe("MISSED");
        expect(cycledRow?.durationMin).toBeNull();
        expect(cycledRow?.note).toBe("");
        expect(cycledRow?.isAutoMissed).toBe(false);

        // 3. LegacyPrototypeExport with "auto-missed" followed by logDaily override
        const legacyRes = await app.request(TRACKING_ROUTES.importBundle, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            mode: "replace_all",
            bundle: {
              spec: activeSpec,
              daily_logs: [
                {
                  log_date: "2026-03-08",
                  habit_id: "HAB-01",
                  status: "MISSED",
                  duration_min: null,
                  note: "auto-missed",
                },
              ],
            },
          }),
        });
        expect(legacyRes.status).toBe(200);

        const importedAutoMissed = db
          .select()
          .from(dailyLogs)
          .where(
            and(
              eq(dailyLogs.userId, aliceId),
              eq(dailyLogs.logDate, "2026-03-08"),
              eq(dailyLogs.habitId, "HAB-01"),
            ),
          )
          .get();
        expect(importedAutoMissed?.status).toBe("MISSED");
        expect(importedAutoMissed?.isAutoMissed).toBe(true);
        expect(importedAutoMissed?.note).toBe("");

        await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: "2026-03-08",
            habitId: "HAB-01",
            status: "FULL",
            durationMin: 45,
          }),
        });
        const legacyOverridden = db
          .select()
          .from(dailyLogs)
          .where(
            and(
              eq(dailyLogs.userId, aliceId),
              eq(dailyLogs.logDate, "2026-03-08"),
              eq(dailyLogs.habitId, "HAB-01"),
            ),
          )
          .get();
        expect(legacyOverridden?.note).toBe("");
        expect(legacyOverridden?.isAutoMissed).toBe(false);
        expect(legacyOverridden?.durationMin).toBe(45);

        // 4. ExportBundle import with mismatched weekId !== payload.weekId rejected (422)
        const mismatchImportRes = await app.request(
          TRACKING_ROUTES.importBundle,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({
              mode: "replace_all",
              bundle: {
                exportVersion: "2.0",
                exportedAt: new Date().toISOString(),
                spec: activeSpec,
                dailyLogs: [],
                antiGoalLogs: [],
                weeklyReviews: [
                  {
                    weekId: "2026-W10",
                    submittedAt: new Date().toISOString(),
                    payload: {
                      weekId: currentWeekId("2026-03-11"),
                      habitRates: [],
                      diagnostics: [],
                      reflectionNote: "",
                      recoveryCompleted: true,
                    },
                  },
                ],
                systemPatches: [],
              },
            }),
          },
        );
        expect(mismatchImportRes.status).toBe(422);
      } finally {
        sqlite.close();
      }
    });

    it("enforces CSRF origin boundaries, ignores body userId injection, and rejects invalid patchId bounds", async () => {
      const { app, db, sqlite, aliceCookie, bobId } =
        await setupTrackingTestApp();
      try {
        const nullOriginRes = await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
            Origin: "null",
          },
          body: JSON.stringify({
            logDate: "2026-03-10",
            habitId: "HAB-01",
            status: "FULL",
          }),
        });
        expect(nullOriginRes.status).toBe(403);

        const suffixOriginRes = await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
            Origin: "http://localhost:5173.evil.com",
          },
          body: JSON.stringify({
            logDate: "2026-03-10",
            habitId: "HAB-01",
            status: "FULL",
          }),
        });
        expect(suffixOriginRes.status).toBe(403);

        // userId body injection must be ignored; never writes to Bob's account
        const injectRes = await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            userId: bobId,
            logDate: "2026-03-10",
            habitId: "HAB-01",
            status: "FULL",
            note: "Injected",
          }),
        });
        expect(injectRes.status).toBe(200);
        const bobInjectedRow = db
          .select()
          .from(dailyLogs)
          .where(
            and(
              eq(dailyLogs.userId, bobId),
              eq(dailyLogs.logDate, "2026-03-10"),
              eq(dailyLogs.habitId, "HAB-01"),
            ),
          )
          .get();
        expect(bobInjectedRow).toBeUndefined();

        // Invalid patch IDs (0 and integer overflow) -> 422
        const patchZero = await app.request(TRACKING_ROUTES.patchById(0), {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({ status: "APPLIED" }),
        });
        expect(patchZero.status).toBe(422);

        const patchOverflow = await app.request(
          "/api/patches/99999999999999999999",
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Cookie: aliceCookie,
            },
            body: JSON.stringify({ status: "APPLIED" }),
          },
        );
        expect(patchOverflow.status).toBe(422);
      } finally {
        sqlite.close();
      }
    });

    it("persists anti-goal breach todayNote, supports skippedHabits in weekly reviews, and serves isolated on-demand weekly review reports", async () => {
      const { app, sqlite, aliceCookie, bobCookie } =
        await setupTrackingTestApp();
      try {
        // 1. Save an anti-goal breach with note -> GET /api/daily returns todayNote -> clear removes it
        const breachLogRes = await app.request(TRACKING_ROUTES.antiGoalLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: "2026-03-10",
            antiGoalId: "ANTI-01",
            breached: true,
            note: "Scrolled Instagram after midnight",
          }),
        });
        expect(breachLogRes.status).toBe(200);

        const dailyAfterBreach = (await (
          await app.request(`${TRACKING_ROUTES.daily}?logDate=2026-03-10`, {
            headers: { Cookie: aliceCookie },
          })
        ).json()) as DailyResponse;
        const breachedAg = dailyAfterBreach.antiGoals.find(
          (a) => a.id === "ANTI-01",
        );
        expect(breachedAg?.breachedToday).toBe(true);
        expect(breachedAg?.todayNote).toBe("Scrolled Instagram after midnight");

        // Log habit note on 2026-03-09 in week 2026-W11 + submit prev week 2026-W10 review for delta check
        const habNoteRes = await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: "2026-03-09",
            habitId: "HAB-01",
            status: "FULL",
            durationMin: 50,
            note: "Deep focus session without distractions",
          }),
        });
        expect(habNoteRes.status).toBe(200);

        const prevTel = (await (
          await app.request(
            `${TRACKING_ROUTES.weeklyTelemetry}?weekId=2026-W10`,
            { headers: { Cookie: aliceCookie } },
          )
        ).json()) as WeeklySummary;
        const prevReviewRes = await app.request(TRACKING_ROUTES.weeklyReviews, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            weekId: "2026-W10",
            habitRates: prevTel.habitRates,
            diagnostics: prevTel.habitRates
              .filter((h) => h.ratePct < 70)
              .map((h) => ({
                habitId: h.habitId,
                rootCause: "FRICTION",
                systemPatch: "Initial baseline diagnostic patch",
              })),
            skippedHabits: [],
            reflectionNote: "Baseline week",
            recoveryCompleted: true,
          }),
        });
        expect(prevReviewRes.status).toBe(200);

        // 2. Submit 2026-W11 initially diagnosing all <70% habits, then switch HAB-02 to skipped
        const telW11 = (await (
          await app.request(
            `${TRACKING_ROUTES.weeklyTelemetry}?weekId=2026-W11`,
            { headers: { Cookie: aliceCookie } },
          )
        ).json()) as WeeklySummary;
        const below70W11 = telW11.habitRates.filter((h) => h.ratePct < 70);
        expect(below70W11.some((h) => h.habitId === "HAB-02")).toBe(true);

        const initialSubmit = await app.request(TRACKING_ROUTES.weeklyReviews, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            weekId: "2026-W11",
            habitRates: telW11.habitRates,
            diagnostics: below70W11.map((h) => ({
              habitId: h.habitId,
              rootCause: "ENERGY_COLLISION",
              systemPatch: "Adjust block timing",
            })),
            skippedHabits: [],
            reflectionNote: "Initial pass",
            recoveryCompleted: true,
          }),
        });
        expect(initialSubmit.status).toBe(200);

        // Overlap between diagnostics & skippedHabits rejected (422)
        const overlapRes = await app.request(TRACKING_ROUTES.weeklyReviews, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            weekId: "2026-W11",
            habitRates: telW11.habitRates,
            diagnostics: below70W11.map((h) => ({
              habitId: h.habitId,
              rootCause: "FRICTION",
              systemPatch: "Cannot be skipped too",
            })),
            skippedHabits: [{ habitId: "HAB-02", reason: "Overlap test" }],
            reflectionNote: "Invalid",
            recoveryCompleted: true,
          }),
        });
        expect(overlapRes.status).toBe(422);

        // Switching HAB-02 to skipped removes stale OPEN patch for HAB-02
        const skipSubmitRes = await app.request(TRACKING_ROUTES.weeklyReviews, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            weekId: "2026-W11",
            habitRates: telW11.habitRates,
            diagnostics: below70W11
              .filter((h) => h.habitId !== "HAB-02")
              .map((h) => ({
                habitId: h.habitId,
                rootCause: "FRICTION",
                systemPatch: "Keep trigger visible on desk",
              })),
            skippedHabits: [{ habitId: "HAB-02", reason: "Traveling Fri-Sun" }],
            reflectionNote: "Travel week wrap-up",
            recoveryCompleted: true,
          }),
        });
        expect(skipSubmitRes.status).toBe(200);

        const patchesAfterSkip = (await (
          await app.request(TRACKING_ROUTES.patches, {
            headers: { Cookie: aliceCookie },
          })
        ).json()) as SystemPatchItem[];
        expect(
          patchesAfterSkip.some(
            (p) => p.weekId === "2026-W11" && p.habitId === "HAB-02",
          ),
        ).toBe(false);

        // 3. Report endpoint returns full metrics, habit notes, breach notes, skipped reason, delta
        const reportRes = await app.request(
          TRACKING_ROUTES.weeklyReviewReport("2026-W11"),
          { headers: { Cookie: aliceCookie } },
        );
        expect(reportRes.status).toBe(200);
        const report =
          (await reportRes.json()) as GetWeeklyReviewReportResponse;
        expect(report.weekId).toBe("2026-W11");
        expect(report.previousWeekRatePct).toBe(prevTel.averageRatePct);
        expect(report.skippedHabits).toEqual([
          { habitId: "HAB-02", reason: "Traveling Fri-Sun" },
        ]);
        const reportHab1 = report.habits.find((h) => h.habitId === "HAB-01");
        expect(reportHab1?.notes).toEqual([
          {
            logDate: "2026-03-09",
            status: "FULL",
            durationMin: 50,
            note: "Deep focus session without distractions",
          },
        ]);
        const reportHab2 = report.habits.find((h) => h.habitId === "HAB-02");
        expect(reportHab2?.skipped).toBe(true);
        expect(reportHab2?.skipReason).toBe("Traveling Fri-Sun");
        expect(report.breaches).toHaveLength(1);
        expect(report.breaches[0]?.antiGoalId).toBe("ANTI-01");
        expect(report.breaches[0]?.note).toBe(
          "Scrolled Instagram after midnight",
        );

        // 4. Security & error paths: unreviewed week -> 404, unauth -> 401, Bob IDOR -> 404
        const unreviewedRes = await app.request(
          TRACKING_ROUTES.weeklyReviewReport("2099-W01"),
          { headers: { Cookie: aliceCookie } },
        );
        expect(unreviewedRes.status).toBe(404);

        const unauthRes = await app.request(
          TRACKING_ROUTES.weeklyReviewReport("2026-W11"),
        );
        expect(unauthRes.status).toBe(401);

        const bobIdorRes = await app.request(
          TRACKING_ROUTES.weeklyReviewReport("2026-W11"),
          { headers: { Cookie: bobCookie } },
        );
        expect(bobIdorRes.status).toBe(404);
      } finally {
        sqlite.close();
      }
    });

    it("supports DELETE /api/daily/log for status undo with strict auth, validation, and multi-user isolation", async () => {
      const { app, sqlite, aliceCookie, bobCookie } =
        await setupTrackingTestApp();
      try {
        // 1. Unauthenticated -> 401
        const unauthRes = await app.request(
          `${TRACKING_ROUTES.dailyLog}?logDate=2026-03-11&habitId=HAB-01`,
          { method: "DELETE" },
        );
        expect(unauthRes.status).toBe(401);

        // 2. Invalid query -> 422
        const badQueryRes = await app.request(
          `${TRACKING_ROUTES.dailyLog}?logDate=bad-date&habitId=HAB-01`,
          { method: "DELETE", headers: { Cookie: aliceCookie } },
        );
        expect(badQueryRes.status).toBe(422);

        // 3. Unknown habit -> 404
        const unknownHabitRes = await app.request(
          `${TRACKING_ROUTES.dailyLog}?logDate=2026-03-11&habitId=HAB-99`,
          { method: "DELETE", headers: { Cookie: aliceCookie } },
        );
        expect(unknownHabitRes.status).toBe(404);

        // 4. Alice logs HAB-01 FULL on 2026-03-11; Bob attempting to delete it leaves Alice's log intact
        const logRes = await app.request(TRACKING_ROUTES.dailyLog, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: aliceCookie,
          },
          body: JSON.stringify({
            logDate: "2026-03-11",
            habitId: "HAB-01",
            status: "FULL",
            durationMin: 45,
            note: "Great session",
          }),
        });
        expect(logRes.status).toBe(200);

        const bobDeleteRes = await app.request(
          `${TRACKING_ROUTES.dailyLog}?logDate=2026-03-11&habitId=HAB-01`,
          { method: "DELETE", headers: { Cookie: bobCookie } },
        );
        expect(bobDeleteRes.status).toBe(200);

        const aliceAfterBobDaily = (await (
          await app.request(`${TRACKING_ROUTES.daily}?logDate=2026-03-11`, {
            headers: { Cookie: aliceCookie },
          })
        ).json()) as DailyResponse;
        expect(
          aliceAfterBobDaily.habits.find((h) => h.id === "HAB-01")?.todayStatus,
        ).toBe("FULL");

        // 5. Alice deletes her own log -> resets todayStatus to null
        const aliceDeleteRes = await app.request(
          `${TRACKING_ROUTES.dailyLog}?logDate=2026-03-11&habitId=HAB-01`,
          { method: "DELETE", headers: { Cookie: aliceCookie } },
        );
        expect(aliceDeleteRes.status).toBe(200);
        const delPayload =
          (await aliceDeleteRes.json()) as DeleteDailyLogResponse;
        expect(delPayload).toEqual({
          deleted: true,
          habitId: "HAB-01",
          logDate: "2026-03-11",
        });

        const aliceResetDaily = (await (
          await app.request(`${TRACKING_ROUTES.daily}?logDate=2026-03-11`, {
            headers: { Cookie: aliceCookie },
          })
        ).json()) as DailyResponse;
        const resetHab = aliceResetDaily.habits.find((h) => h.id === "HAB-01");
        expect(resetHab?.todayStatus).toBeNull();
        expect(resetHab?.todayDurationMin).toBeNull();
        expect(resetHab?.todayNote).toBe("");
      } finally {
        sqlite.close();
      }
    });
  });
});
