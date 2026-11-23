import {
  type DailyResponse,
  ExportBundleSchema,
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
import { addDaysIso, resolveTodayIso } from "./engine.js";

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
});
