import {
  ANALYTICS_ROUTES,
  AnalyticsOverviewSchema,
  OkrObjectiveProgressSchema,
  STARTER_SPEC,
  type SystemSpec,
  stringifySpecYaml,
  TrendPointSchema,
  type WeeklyReviewSubmission,
} from "@coherence/contracts";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { createDbClient, runMigrations } from "../../db/client.js";
import {
  dailyLogs,
  systemPatches,
  userSpecs,
  weeklyReviews,
} from "../../db/schema.js";
import { generateEntityId, hashPassword } from "../auth/crypto.js";
import { DrizzleAuthRepository } from "../auth/repository.js";
import { DrizzleAnalyticsRepository } from "./repository.js";
import {
  addDaysIso,
  DefaultAnalyticsService,
  diffDaysIso,
  isoWeekBounds,
  isoWeekIdFromDate,
  resolveUserToday,
} from "./service.js";

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie");
  expect(setCookie).toBeTruthy();
  const match = /coherence_session=([^;]+)/.exec(setCookie ?? "");
  expect(match?.[1]).toBeTruthy();
  return `coherence_session=${match?.[1] ?? ""}`;
}

async function setupAnalyticsTestApp() {
  const env = loadEnv({
    NODE_ENV: "test",
    DATABASE_PATH: ":memory:",
    APP_ORIGIN: "http://localhost:5173",
    COOKIE_SECURE: "false",
  });
  const { sqlite, db } = createDbClient(env.DATABASE_PATH);
  runMigrations(db);
  const authRepo = new DrizzleAuthRepository(db);
  const adminPassword = "admin-strong-password-2026";
  const adminUser = await authRepo.createBootstrapAdmin({
    id: generateEntityId(),
    username: "alice",
    email: "alice@example.com",
    displayName: "Alice",
    passwordHash: await hashPassword(adminPassword),
    role: "admin",
    timezone: "Europe/Berlin",
    locale: "de",
  });

  const bobPassword = "bob-strong-password-2026";
  const bobUser = await authRepo.createBootstrapAdmin({
    id: generateEntityId(),
    username: "bob",
    email: "bob@example.com",
    displayName: "Bob",
    passwordHash: await hashPassword(bobPassword),
    role: "member",
    timezone: "America/New_York",
    locale: "en",
  });

  const app = createApp({ db, sqlite, env });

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
    alice: adminUser,
    alicePassword: adminPassword,
    bob: bobUser,
    bobPassword,
    loginAs,
  };
}

function seedUserSpec(
  db: ReturnType<typeof createDbClient>["db"],
  userId: string,
  spec: SystemSpec,
) {
  db.insert(userSpecs)
    .values({
      userId,
      schemaVersion: spec.schema_version,
      specJson: JSON.stringify(spec),
      specYaml: stringifySpecYaml(spec),
      version: 1,
    })
    .onConflictDoUpdate({
      target: userSpecs.userId,
      set: {
        schemaVersion: spec.schema_version,
        specJson: JSON.stringify(spec),
        specYaml: stringifySpecYaml(spec),
        version: 1,
      },
    })
    .run();
}

function buildReviewSubmission(
  weekId: string,
  rates: Array<{
    habitId: string;
    name: string;
    parentKr: string;
    completedCount: number;
    targetDays: number;
    ratePct: number;
  }>,
  diagnostics: Array<{
    habitId: string;
    rootCause: "FRICTION" | "ENERGY_COLLISION" | "GOAL_CONFLICT";
    systemPatch: string;
  }> = [],
): WeeklyReviewSubmission {
  return {
    weekId,
    habitRates: rates.map((r) => ({
      habitId: r.habitId,
      name: r.name,
      parentKr: r.parentKr,
      completedCount: r.completedCount,
      fullCount: r.completedCount,
      mveCount: 0,
      targetDays: r.targetDays,
      ratePct: r.ratePct,
      needsDebug: r.ratePct < 70,
    })),
    diagnostics,
    skippedHabits: [],
    reflectionNote: `Review ${weekId}`,
    recoveryCompleted: true,
  };
}

describe("Analytics date helpers (pure UTC & IANA timezone)", () => {
  it("B10a: resolves user today across extreme timezones near UTC midnight and falls back on invalid TZ", () => {
    const nearMidnight = new Date("2026-03-29T23:30:00.000Z");
    expect(resolveUserToday("Pacific/Kiritimati", nearMidnight)).toBe(
      "2026-03-30",
    );
    expect(resolveUserToday("Europe/Berlin", nearMidnight)).toBe("2026-03-30");
    expect(resolveUserToday("America/Los_Angeles", nearMidnight)).toBe(
      "2026-03-29",
    );
    expect(resolveUserToday("Invalid/Zone_Name", nearMidnight)).toBe(
      "2026-03-29",
    );
  });

  it("handles leap-year and ISO week boundary arithmetic cleanly", () => {
    expect(addDaysIso("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDaysIso("2024-02-29", 1)).toBe("2024-03-01");
    expect(diffDaysIso("2026-01-01", "2026-03-31")).toBe(89);
    expect(isoWeekIdFromDate("2026-01-01")).toBe("2026-W01");
    expect(isoWeekBounds("2026-01-01")).toEqual({
      weekId: "2026-W01",
      weekStart: "2025-12-29",
      weekEnd: "2026-01-04",
    });
  });
});

describe("Analytics HTTP endpoints & domain logic", () => {
  it("B1: returns 401 UNAUTHORIZED when unauthenticated on all 3 routes", async () => {
    const { app, sqlite } = await setupAnalyticsTestApp();
    try {
      for (const route of [
        ANALYTICS_ROUTES.okrProgress,
        ANALYTICS_ROUTES.trends,
        ANALYTICS_ROUTES.overview,
      ]) {
        const res = await app.request(route);
        expect(res.status).toBe(401);
        const body = (await res.json()) as { error: { code: string } };
        expect(body.error.code).toBe("UNAUTHORIZED");
      }
    } finally {
      sqlite.close();
    }
  });

  it("B2: handles null user_specs gracefully across all 3 endpoints", async () => {
    const { app, db, sqlite, alicePassword, loginAs } =
      await setupAnalyticsTestApp();
    try {
      // createBootstrapAdmin seeds STARTER_SPEC; delete it to verify null-spec safety
      db.delete(userSpecs).run();
      const cookie = await loginAs("alice", alicePassword);

      const okrRes = await app.request(ANALYTICS_ROUTES.okrProgress, {
        headers: { Cookie: cookie },
      });
      expect(okrRes.status).toBe(200);
      expect(
        OkrObjectiveProgressSchema.array().parse(await okrRes.json()),
      ).toEqual([]);

      const trendRes = await app.request(ANALYTICS_ROUTES.trends, {
        headers: { Cookie: cookie },
      });
      expect(trendRes.status).toBe(200);
      expect(TrendPointSchema.array().parse(await trendRes.json())).toEqual([]);

      const overviewRes = await app.request(
        `${ANALYTICS_ROUTES.overview}?refDate=2026-02-15`,
        { headers: { Cookie: cookie } },
      );
      expect(overviewRes.status).toBe(200);
      expect(AnalyticsOverviewSchema.parse(await overviewRes.json())).toEqual({
        quality: { full: 0, mve: 0, missed: 0, total: 0 },
        byObjective: [],
        last14Days: [],
        habitRanking: [],
      });
    } finally {
      sqlite.close();
    }
  });

  it("B3: handles STARTER_SPEC with empty history accurately", async () => {
    const { app, db, sqlite, alice, alicePassword, loginAs } =
      await setupAnalyticsTestApp();
    try {
      seedUserSpec(db, alice.id, STARTER_SPEC);
      const cookie = await loginAs("alice", alicePassword);

      const okrRes = await app.request(ANALYTICS_ROUTES.okrProgress, {
        headers: { Cookie: cookie },
      });
      expect(okrRes.status).toBe(200);
      const okrs = OkrObjectiveProgressSchema.array().parse(
        await okrRes.json(),
      );
      expect(okrs.map((o) => o.priority)).toEqual([1, 2, 3]);
      expect(
        okrs.every((o) =>
          o.keyResults.every(
            (kr) => kr.completed === 0 && kr.progressPct === 0,
          ),
        ),
      ).toBe(true);

      const trendsRes = await app.request(ANALYTICS_ROUTES.trends, {
        headers: { Cookie: cookie },
      });
      expect(trendsRes.status).toBe(200);
      expect(TrendPointSchema.array().parse(await trendsRes.json())).toEqual(
        [],
      );

      const overviewRes = await app.request(
        `${ANALYTICS_ROUTES.overview}?refDate=2026-02-15`,
        { headers: { Cookie: cookie } },
      );
      expect(overviewRes.status).toBe(200);
      const overview = AnalyticsOverviewSchema.parse(await overviewRes.json());
      expect(overview.quality).toEqual({
        full: 0,
        mve: 0,
        missed: 0,
        total: 0,
      });
      expect(overview.byObjective).toHaveLength(3);
      expect(
        overview.byObjective.every((o) => o.count === 0 && o.sharePct === 0),
      ).toBe(true);
      expect(overview.last14Days).toHaveLength(14);
      expect(overview.last14Days[0]?.date).toBe("2026-02-02");
      expect(overview.last14Days[13]?.date).toBe("2026-02-15");
      expect(
        overview.last14Days.every((d) => d.ratePct === 0 && d.done === 0),
      ).toBe(true);
      expect(overview.habitRanking).toHaveLength(5);
      expect(
        overview.habitRanking.every(
          (h) => h.done === 0 && h.logged === 0 && h.ratePct === 0,
        ),
      ).toBe(true);
    } finally {
      sqlite.close();
    }
  });

  it("B4 + B12: aggregates mixed FULL/MVE/MISSED, sorts ranking/objectives, caps OKR pct at 100 while keeping completed uncapped, and excludes out-of-cycle logs", async () => {
    const { app, db, sqlite, alice, alicePassword, loginAs } =
      await setupAnalyticsTestApp();
    try {
      const customSpec: SystemSpec = {
        ...STARTER_SPEC,
        objectives: [...STARTER_SPEC.objectives].reverse().map((obj) => ({
          ...obj,
          key_results: obj.key_results.map((kr) =>
            kr.id === "KR 1.1" ? { ...kr, target_90d: 10 } : { ...kr },
          ),
        })),
      };

      seedUserSpec(db, alice.id, customSpec);

      // Insert 13 completions for HAB-01 (KR 1.1) inside cycle [2026-01-01..2026-03-31]
      // Mix FULL and MVE, plus 1 out-of-cycle completion on 2025-12-31
      const rows: Array<{
        userId: string;
        logDate: string;
        habitId: string;
        status: "FULL" | "MVE" | "MISSED";
        isAutoMissed: boolean;
      }> = [
        {
          userId: alice.id,
          logDate: "2025-12-31",
          habitId: "HAB-01",
          status: "FULL",
          isAutoMissed: false,
        },
      ];
      for (let i = 0; i < 13; i += 1) {
        rows.push({
          userId: alice.id,
          logDate: addDaysIso("2026-01-05", i * 2),
          habitId: "HAB-01",
          status: i % 2 === 0 ? "FULL" : "MVE",
          isAutoMissed: false,
        });
      }
      // Add HAB-03 (O2) 2 FULL + 2 manual MISSED
      rows.push(
        {
          userId: alice.id,
          logDate: "2026-01-05",
          habitId: "HAB-03",
          status: "FULL",
          isAutoMissed: false,
        },
        {
          userId: alice.id,
          logDate: "2026-01-06",
          habitId: "HAB-03",
          status: "FULL",
          isAutoMissed: false,
        },
        {
          userId: alice.id,
          logDate: "2026-01-07",
          habitId: "HAB-03",
          status: "MISSED",
          isAutoMissed: false,
        },
        {
          userId: alice.id,
          logDate: "2026-01-08",
          habitId: "HAB-03",
          status: "MISSED",
          isAutoMissed: false,
        },
      );
      db.insert(dailyLogs).values(rows).run();

      const cookie = await loginAs("alice", alicePassword);

      const okrRes = await app.request(ANALYTICS_ROUTES.okrProgress, {
        headers: { Cookie: cookie },
      });
      expect(okrRes.status).toBe(200);
      const okrs = OkrObjectiveProgressSchema.array().parse(
        await okrRes.json(),
      );
      expect(okrs.map((o) => o.id)).toEqual(["O1", "O2", "O3"]);
      const kr11 = okrs[0]?.keyResults.find((k) => k.id === "KR 1.1");
      expect(kr11?.completed).toBe(13);
      expect(kr11?.progressPct).toBe(100);
      const kr21 = okrs[1]?.keyResults.find((k) => k.id === "KR 2.1");
      expect(kr21?.completed).toBe(2);

      const ovRes = await app.request(
        `${ANALYTICS_ROUTES.overview}?refDate=2026-02-01`,
        { headers: { Cookie: cookie } },
      );
      expect(ovRes.status).toBe(200);
      const overview = AnalyticsOverviewSchema.parse(await ovRes.json());
      expect(overview.quality).toEqual({
        full: 9, // 7 FULL for HAB-01 + 2 FULL for HAB-03
        mve: 6, // 6 MVE for HAB-01
        missed: 2, // 2 manual MISSED for HAB-03
        total: 17,
      });
      expect(overview.byObjective.map((o) => o.id)).toEqual(["O1", "O2", "O3"]);
      expect(overview.byObjective[0]?.count).toBe(13);
      expect(overview.byObjective[1]?.count).toBe(2);
      expect(overview.byObjective[2]?.count).toBe(0);
      expect(overview.byObjective[0]?.sharePct).toBe(86.7);
      expect(overview.byObjective[1]?.sharePct).toBe(13.3);
      expect(overview.habitRanking[0]).toEqual({
        id: "HAB-01",
        name: "Workout",
        done: 13,
        logged: 13,
        ratePct: 100,
      });
      expect(overview.habitRanking[1]).toEqual({
        id: "HAB-03",
        name: "Read Book",
        done: 2,
        logged: 4,
        ratePct: 50,
      });
    } finally {
      sqlite.close();
    }
  });

  it("B5 + B6 + B7: applies target-aware rest-day isAutoMissed exclusion (compliant, partial + manual MISSED, mid-week proration)", async () => {
    const { app, db, sqlite, alice, alicePassword, loginAs } =
      await setupAnalyticsTestApp();
    try {
      seedUserSpec(db, alice.id, STARTER_SPEC);

      // Full ISO week W02: 2026-01-05 (Mon) .. 2026-01-11 (Sun)
      // B5: HAB-01 (target=3) has 3 FULL + 4 auto-missed -> 0 missed
      // B5: HAB-05 (target=1) has 1 FULL + 6 auto-missed -> 0 missed
      const w02Rows: Array<{
        userId: string;
        logDate: string;
        habitId: string;
        status: "FULL" | "MVE" | "MISSED";
        isAutoMissed: boolean;
      }> = [];
      for (let d = 0; d < 7; d += 1) {
        const logDate = addDaysIso("2026-01-05", d);
        w02Rows.push({
          userId: alice.id,
          logDate,
          habitId: "HAB-01",
          status: d < 3 ? "FULL" : "MISSED",
          isAutoMissed: d >= 3,
        });
        w02Rows.push({
          userId: alice.id,
          logDate,
          habitId: "HAB-05",
          status: d === 6 ? "FULL" : "MISSED",
          isAutoMissed: d !== 6,
        });
      }
      db.insert(dailyLogs).values(w02Rows).run();

      const cookie = await loginAs("alice", alicePassword);

      const resB5 = await app.request(
        `${ANALYTICS_ROUTES.overview}?refDate=2026-01-11`,
        { headers: { Cookie: cookie } },
      );
      expect(resB5.status).toBe(200);
      const ovB5 = AnalyticsOverviewSchema.parse(await resB5.json());
      expect(ovB5.quality).toEqual({
        full: 4,
        mve: 0,
        missed: 0,
        total: 4,
      });
      const hab01B5 = ovB5.habitRanking.find((h) => h.id === "HAB-01");
      const hab05B5 = ovB5.habitRanking.find((h) => h.id === "HAB-05");
      expect(hab01B5).toEqual({
        id: "HAB-01",
        name: "Workout",
        done: 3,
        logged: 3,
        ratePct: 100,
      });
      expect(hab05B5).toEqual({
        id: "HAB-05",
        name: "Weekly Review",
        done: 1,
        logged: 1,
        ratePct: 100,
      });

      // B6: Full ISO week W03 (2026-01-12..2026-01-18) for HAB-01 (target=3):
      // 1 FULL + 1 manual MISSED (isAutoMissed=false) + 5 auto-missed
      // Expected=3, shortfall=3-1-1=1 auto-miss + 1 manual miss = 2 missed
      const w03Rows: Array<{
        userId: string;
        logDate: string;
        habitId: string;
        status: "FULL" | "MVE" | "MISSED";
        isAutoMissed: boolean;
      }> = [];
      for (let d = 0; d < 7; d += 1) {
        const logDate = addDaysIso("2026-01-12", d);
        if (d === 0) {
          w03Rows.push({
            userId: alice.id,
            logDate,
            habitId: "HAB-01",
            status: "FULL",
            isAutoMissed: false,
          });
        } else if (d === 1) {
          w03Rows.push({
            userId: alice.id,
            logDate,
            habitId: "HAB-01",
            status: "MISSED",
            isAutoMissed: false,
          });
        } else {
          w03Rows.push({
            userId: alice.id,
            logDate,
            habitId: "HAB-01",
            status: "MISSED",
            isAutoMissed: true,
          });
        }
      }
      // B7: Mid-week W04 (refDate = Wed 2026-01-21, D_w = 3) for HAB-05 (target=1):
      // Mon & Tue auto-missed -> floor(1 * 3 / 7) = 0 -> 0 effective missed!
      w03Rows.push(
        {
          userId: alice.id,
          logDate: "2026-01-19",
          habitId: "HAB-05",
          status: "MISSED",
          isAutoMissed: true,
        },
        {
          userId: alice.id,
          logDate: "2026-01-20",
          habitId: "HAB-05",
          status: "MISSED",
          isAutoMissed: true,
        },
      );
      db.insert(dailyLogs).values(w03Rows).run();

      const resB67 = await app.request(
        `${ANALYTICS_ROUTES.overview}?refDate=2026-01-21`,
        { headers: { Cookie: cookie } },
      );
      expect(resB67.status).toBe(200);
      const ovB67 = AnalyticsOverviewSchema.parse(await resB67.json());
      // Cumulative over W02 + W03 + W04(Mon-Wed):
      // HAB-01: W02 (3 FULL, 0 missed) + W03 (1 FULL, 2 missed) = 4 done, 6 logged -> 66.7%
      // HAB-05: W02 (1 FULL, 0 missed) + W04 (0 done, 0 missed) = 1 done, 1 logged -> 100%
      expect(ovB67.quality).toEqual({
        full: 5,
        mve: 0,
        missed: 2,
        total: 7,
      });
      expect(ovB67.habitRanking.find((h) => h.id === "HAB-01")).toEqual({
        id: "HAB-01",
        name: "Workout",
        done: 4,
        logged: 6,
        ratePct: 66.7,
      });
      expect(ovB67.habitRanking.find((h) => h.id === "HAB-05")).toEqual({
        id: "HAB-05",
        name: "Weekly Review",
        done: 1,
        logged: 1,
        ratePct: 100,
      });
    } finally {
      sqlite.close();
    }
  });

  it("B8 + B9: computes capacity-aware last14Days scaling, respects refDate windowing, and rejects invalid refDate with 422", async () => {
    const { app, db, sqlite, alice, alicePassword, loginAs } =
      await setupAnalyticsTestApp();
    try {
      seedUserSpec(db, alice.id, STARTER_SPEC);
      // STARTER_SPEC weekly_target_days sum = 3 + 6 + 5 + 3 + 1 = 18 -> dailyCapacity = 18/7
      db.insert(dailyLogs)
        .values([
          // Day 2026-02-18: 3 FULL -> 3 / (18/7) = 116.67% -> clamped 100
          {
            userId: alice.id,
            logDate: "2026-02-18",
            habitId: "HAB-01",
            status: "FULL",
            isAutoMissed: false,
          },
          {
            userId: alice.id,
            logDate: "2026-02-18",
            habitId: "HAB-02",
            status: "FULL",
            isAutoMissed: false,
          },
          {
            userId: alice.id,
            logDate: "2026-02-18",
            habitId: "HAB-03",
            status: "FULL",
            isAutoMissed: false,
          },
          // Day 2026-02-19: 2 MVE -> 2 / (18/7) = 77.777% -> 77.8
          {
            userId: alice.id,
            logDate: "2026-02-19",
            habitId: "HAB-01",
            status: "MVE",
            isAutoMissed: false,
          },
          {
            userId: alice.id,
            logDate: "2026-02-19",
            habitId: "HAB-02",
            status: "MVE",
            isAutoMissed: false,
          },
          // Day after refDate (2026-02-21) -> must be excluded when refDate=2026-02-20
          {
            userId: alice.id,
            logDate: "2026-02-21",
            habitId: "HAB-01",
            status: "FULL",
            isAutoMissed: false,
          },
        ])
        .run();

      const cookie = await loginAs("alice", alicePassword);

      const res = await app.request(
        `${ANALYTICS_ROUTES.overview}?refDate=2026-02-20`,
        { headers: { Cookie: cookie } },
      );
      expect(res.status).toBe(200);
      const overview = AnalyticsOverviewSchema.parse(await res.json());
      expect(overview.last14Days).toHaveLength(14);
      expect(overview.last14Days[0]?.date).toBe("2026-02-07");
      expect(overview.last14Days[13]?.date).toBe("2026-02-20");
      expect(overview.last14Days.find((d) => d.date === "2026-02-18")).toEqual({
        date: "2026-02-18",
        done: 3,
        ratePct: 100,
      });
      expect(overview.last14Days.find((d) => d.date === "2026-02-19")).toEqual({
        date: "2026-02-19",
        done: 2,
        ratePct: 77.8,
      });
      expect(overview.last14Days.find((d) => d.date === "2026-02-20")).toEqual({
        date: "2026-02-20",
        done: 0,
        ratePct: 0,
      });
      // Post-refDate log excluded from quality
      expect(overview.quality.full).toBe(3);

      // Invalid refDate checks
      for (const badRef of ["2026-02-29", "not-a-date", ""]) {
        const badRes = await app.request(
          `${ANALYTICS_ROUTES.overview}?refDate=${encodeURIComponent(badRef)}`,
          { headers: { Cookie: cookie } },
        );
        expect(badRes.status).toBe(422);
        const errBody = (await badRes.json()) as { error: { code: string } };
        expect(errBody.error.code).toBe("VALIDATION_ERROR");
      }
    } finally {
      sqlite.close();
    }
  });

  it("B10b: service uses user timezone from DB when refDate is omitted", async () => {
    const { db, sqlite, alice, bob } = await setupAnalyticsTestApp();
    try {
      seedUserSpec(db, alice.id, STARTER_SPEC);
      seedUserSpec(db, bob.id, STARTER_SPEC);
      const repo = new DrizzleAnalyticsRepository(db);
      // 2026-03-30T02:00:00Z -> Europe/Berlin is 2026-03-30 (CEST UTC+2), America/New_York is 2026-03-29 (EDT UTC-4)
      const service = new DefaultAnalyticsService(
        repo,
        () => new Date("2026-03-30T02:00:00.000Z"),
      );
      const aliceOverview = await service.getOverview(alice.id);
      const bobOverview = await service.getOverview(bob.id);
      expect(aliceOverview.last14Days[13]?.date).toBe("2026-03-30");
      expect(bobOverview.last14Days[13]?.date).toBe("2026-03-29");
    } finally {
      sqlite.close();
    }
  });

  it("B11: computes trends chronologically with configurable primary_invariant (STARTER HAB-01, custom HAB-03, omitted -> null) and patchCount", async () => {
    const { app, db, sqlite, alice, alicePassword, bob, bobPassword, loginAs } =
      await setupAnalyticsTestApp();
    try {
      // Alice: STARTER_SPEC (primary_invariant = HAB-01)
      seedUserSpec(db, alice.id, STARTER_SPEC);
      const w02Review = buildReviewSubmission(
        "2026-W02",
        [
          {
            habitId: "HAB-01",
            name: "Workout",
            parentKr: "KR 1.1",
            completedCount: 3,
            targetDays: 3,
            ratePct: 100,
          },
          {
            habitId: "HAB-03",
            name: "Read Book",
            parentKr: "KR 2.1",
            completedCount: 2,
            targetDays: 5,
            ratePct: 40,
          },
        ],
        [
          {
            habitId: "HAB-03",
            rootCause: "FRICTION",
            systemPatch: "Put book on pillow before lunch.",
          },
        ],
      );
      const w01Review = buildReviewSubmission(
        "2026-W01",
        [
          {
            habitId: "HAB-01",
            name: "Workout",
            parentKr: "KR 1.1",
            completedCount: 2,
            targetDays: 3,
            ratePct: 66.7,
          },
          {
            habitId: "HAB-03",
            name: "Read Book",
            parentKr: "KR 2.1",
            completedCount: 4,
            targetDays: 5,
            ratePct: 80,
          },
        ],
        [
          {
            habitId: "HAB-01",
            rootCause: "FRICTION",
            systemPatch: "Pack gym bag the night before.",
          },
        ],
      );
      // Insert W02 before W01 to verify sorting
      db.insert(weeklyReviews)
        .values([
          {
            userId: alice.id,
            weekId: "2026-W02",
            payloadJson: JSON.stringify(w02Review),
          },
          {
            userId: alice.id,
            weekId: "2026-W01",
            payloadJson: JSON.stringify(w01Review),
          },
        ])
        .run();
      // Add 2 system_patches in W02 (should exceed diagnostics.length=1 -> patchCount=2)
      db.insert(systemPatches)
        .values([
          {
            userId: alice.id,
            weekId: "2026-W02",
            habitId: "HAB-03",
            rootCause: "FRICTION",
            systemPatch: "Patch 1",
            status: "OPEN",
          },
          {
            userId: alice.id,
            weekId: "2026-W02",
            habitId: "HAB-03",
            rootCause: "ENERGY_COLLISION",
            systemPatch: "Patch 2",
            status: "APPLIED",
          },
        ])
        .run();

      const aliceCookie = await loginAs("alice", alicePassword);
      const aliceTrendRes = await app.request(ANALYTICS_ROUTES.trends, {
        headers: { Cookie: aliceCookie },
      });
      expect(aliceTrendRes.status).toBe(200);
      const aliceTrends = TrendPointSchema.array().parse(
        await aliceTrendRes.json(),
      );
      expect(aliceTrends).toEqual([
        {
          weekId: "2026-W01",
          averageRatePct: 73.4,
          primaryInvariantCount: 2,
          patchCount: 1,
        },
        {
          weekId: "2026-W02",
          averageRatePct: 70,
          primaryInvariantCount: 3,
          patchCount: 2,
        },
      ]);

      // Case B: Bob with custom primary_invariant = HAB-03 (plus a HAB-07 entry to ensure HAB-07 is NOT hardcoded)
      const bobCustomSpec: SystemSpec = {
        ...STARTER_SPEC,
        system_state: {
          ...STARTER_SPEC.system_state,
          primary_invariant: {
            label: "Reading",
            habit_id: "HAB-03",
            min_weekly: 3,
            target_weekly: 5,
          },
        },
      };
      seedUserSpec(db, bob.id, bobCustomSpec);
      const bobReview = buildReviewSubmission("2026-W01", [
        {
          habitId: "HAB-03",
          name: "Read Book",
          parentKr: "KR 2.1",
          completedCount: 4,
          targetDays: 5,
          ratePct: 80,
        },
        {
          habitId: "HAB-07",
          name: "Legacy Sport",
          parentKr: "KR 1.1",
          completedCount: 99,
          targetDays: 3,
          ratePct: 100,
        },
      ]);
      db.insert(weeklyReviews)
        .values({
          userId: bob.id,
          weekId: "2026-W01",
          payloadJson: JSON.stringify(bobReview),
        })
        .run();

      const bobCookie = await loginAs("bob", bobPassword);
      const bobTrendRes = await app.request(ANALYTICS_ROUTES.trends, {
        headers: { Cookie: bobCookie },
      });
      expect(bobTrendRes.status).toBe(200);
      const bobTrends = TrendPointSchema.array().parse(
        await bobTrendRes.json(),
      );
      expect(bobTrends).toEqual([
        {
          weekId: "2026-W01",
          averageRatePct: 90,
          primaryInvariantCount: 4,
          patchCount: 0,
        },
      ]);

      // Case C: Spec without primary_invariant -> primaryInvariantCount: null
      const { primary_invariant: _omitted, ...stateWithoutInvariant } =
        STARTER_SPEC.system_state;
      const specNoInvariant: SystemSpec = {
        ...STARTER_SPEC,
        system_state: stateWithoutInvariant,
      };
      const repo = new DrizzleAnalyticsRepository(db);
      const service = new DefaultAnalyticsService(repo);
      // Update Bob's spec in-place to omit primary_invariant
      db.delete(userSpecs).run();
      seedUserSpec(db, bob.id, specNoInvariant);
      const noInvTrends = await service.getTrends(bob.id);
      expect(noInvTrends[0]?.primaryInvariantCount).toBeNull();
    } finally {
      sqlite.close();
    }
  });

  it("B13: enforces strict multi-tenancy isolation across specs, daily logs, weekly reviews, and patches", async () => {
    const { app, db, sqlite, alice, alicePassword, bob, bobPassword, loginAs } =
      await setupAnalyticsTestApp();
    try {
      // Alice has STARTER_SPEC with 0 logs and 0 reviews
      seedUserSpec(db, alice.id, STARTER_SPEC);

      // Bob has STARTER_SPEC with lots of logs, reviews, and patches
      seedUserSpec(db, bob.id, STARTER_SPEC);
      db.insert(dailyLogs)
        .values([
          {
            userId: bob.id,
            logDate: "2026-02-10",
            habitId: "HAB-01",
            status: "FULL",
            isAutoMissed: false,
          },
          {
            userId: bob.id,
            logDate: "2026-02-11",
            habitId: "HAB-02",
            status: "MVE",
            isAutoMissed: false,
          },
          {
            userId: bob.id,
            logDate: "2026-02-12",
            habitId: "HAB-03",
            status: "MISSED",
            isAutoMissed: false,
          },
        ])
        .run();

      const bobReview = buildReviewSubmission("2026-W07", [
        {
          habitId: "HAB-01",
          name: "Workout",
          parentKr: "KR 1.1",
          completedCount: 3,
          targetDays: 3,
          ratePct: 100,
        },
      ]);
      db.insert(weeklyReviews)
        .values({
          userId: bob.id,
          weekId: "2026-W07",
          payloadJson: JSON.stringify(bobReview),
        })
        .run();
      db.insert(systemPatches)
        .values({
          userId: bob.id,
          weekId: "2026-W07",
          habitId: "HAB-01",
          rootCause: "FRICTION",
          systemPatch: "Bob private patch",
          status: "OPEN",
        })
        .run();

      const aliceCookie = await loginAs("alice", alicePassword);
      const bobCookie = await loginAs("bob", bobPassword);

      // Alice sees zero completions, zero reviews, zero patches
      const aliceOkr = OkrObjectiveProgressSchema.array().parse(
        await (
          await app.request(ANALYTICS_ROUTES.okrProgress, {
            headers: { Cookie: aliceCookie },
          })
        ).json(),
      );
      expect(
        aliceOkr.every((o) => o.keyResults.every((kr) => kr.completed === 0)),
      ).toBe(true);

      const aliceTrends = TrendPointSchema.array().parse(
        await (
          await app.request(ANALYTICS_ROUTES.trends, {
            headers: { Cookie: aliceCookie },
          })
        ).json(),
      );
      expect(aliceTrends).toEqual([]);

      const aliceOverview = AnalyticsOverviewSchema.parse(
        await (
          await app.request(`${ANALYTICS_ROUTES.overview}?refDate=2026-02-15`, {
            headers: { Cookie: aliceCookie },
          })
        ).json(),
      );
      expect(aliceOverview.quality).toEqual({
        full: 0,
        mve: 0,
        missed: 0,
        total: 0,
      });

      // Bob sees his own data intact
      const bobOkr = OkrObjectiveProgressSchema.array().parse(
        await (
          await app.request(ANALYTICS_ROUTES.okrProgress, {
            headers: { Cookie: bobCookie },
          })
        ).json(),
      );
      expect(bobOkr[0]?.keyResults[0]?.completed).toBe(1);
      expect(bobOkr[0]?.keyResults[1]?.completed).toBe(1);

      const bobTrends = TrendPointSchema.array().parse(
        await (
          await app.request(ANALYTICS_ROUTES.trends, {
            headers: { Cookie: bobCookie },
          })
        ).json(),
      );
      expect(bobTrends).toHaveLength(1);
      expect(bobTrends[0]?.patchCount).toBe(1);

      const bobOverview = AnalyticsOverviewSchema.parse(
        await (
          await app.request(`${ANALYTICS_ROUTES.overview}?refDate=2026-02-15`, {
            headers: { Cookie: bobCookie },
          })
        ).json(),
      );
      expect(bobOverview.quality).toEqual({
        full: 1,
        mve: 1,
        missed: 1,
        total: 3,
      });
    } finally {
      sqlite.close();
    }
  });
});
