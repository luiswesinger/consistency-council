import {
  STARTER_SPEC,
  type SystemSpec,
  type WeeklyReviewRecord,
} from "@coherence/contracts";
import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../shared/errors.js";
import {
  type AntiGoalLogEntry,
  addDaysIso,
  computeHabitStreak,
  computeMissingAutoMissedEntries,
  computeWeekDayMatrix,
  computeWeeklyReviewReport,
  computeWeeklyTelemetry,
  currentWeekId,
  type DailyLogEntry,
  getIsoWeekBounds,
  resolveTodayIso,
} from "./engine.js";

function makeLog(
  logDate: string,
  habitId: string,
  status: DailyLogEntry["status"],
  isAutoMissed = false,
): DailyLogEntry {
  return {
    logDate,
    habitId,
    status,
    durationMin: status === "MISSED" ? null : 20,
    note: isAutoMissed ? "auto-missed" : "",
    isAutoMissed,
    updatedAt: `${logDate}T12:00:00.000Z`,
  };
}

function makeAntiGoalLog(
  logDate: string,
  antiGoalId: string,
  breached: boolean,
): AntiGoalLogEntry {
  return {
    logDate,
    antiGoalId,
    breached,
    note: "",
    updatedAt: `${logDate}T20:00:00.000Z`,
  };
}

describe("Tracking pure domain engine", () => {
  describe("resolveTodayIso", () => {
    it("resolves UTC midnight boundaries according to IANA timezone", () => {
      const springInstant = new Date("2026-03-28T23:30:00.000Z");
      expect(resolveTodayIso("Europe/Berlin", springInstant)).toBe(
        "2026-03-29",
      );
      expect(resolveTodayIso("UTC", springInstant)).toBe("2026-03-28");

      const nyInstant = new Date("2026-03-08T04:30:00.000Z");
      expect(resolveTodayIso("America/New_York", nyInstant)).toBe("2026-03-07");

      const tokyoInstant = new Date("2026-12-31T15:30:00.000Z");
      expect(resolveTodayIso("Asia/Tokyo", tokyoInstant)).toBe("2027-01-01");
    });

    it("falls back to Europe/Berlin when timezone is empty, undefined, or invalid", () => {
      const instant = new Date("2026-03-28T23:30:00.000Z");
      expect(resolveTodayIso(undefined, instant)).toBe("2026-03-29");
      expect(resolveTodayIso("", instant)).toBe("2026-03-29");
      expect(resolveTodayIso("   ", instant)).toBe("2026-03-29");
      expect(resolveTodayIso("Mars/Olympus_Mons", instant)).toBe("2026-03-29");
    });

    it("handles DST transition instants accurately across CET/CEST and EDT/EST", () => {
      // Europe/Berlin spring forward 2026-03-29 (01:00 UTC -> 03:00 CEST)
      expect(
        resolveTodayIso("Europe/Berlin", new Date("2026-03-28T22:59:59.000Z")),
      ).toBe("2026-03-28");
      expect(
        resolveTodayIso("Europe/Berlin", new Date("2026-03-28T23:00:00.000Z")),
      ).toBe("2026-03-29");
      // Summer CEST (UTC+2): 22:30 UTC on June 1 is already June 2 in Berlin
      expect(
        resolveTodayIso("Europe/Berlin", new Date("2026-06-01T22:30:00.000Z")),
      ).toBe("2026-06-02");
      // Europe/Berlin fall back 2026-10-25 (01:00 UTC -> 02:00 CET)
      expect(
        resolveTodayIso("Europe/Berlin", new Date("2026-10-25T22:30:00.000Z")),
      ).toBe("2026-10-25");
    });
  });

  describe("addDaysIso", () => {
    it("handles DST transitions, leap years, negative steps, and year boundaries cleanly", () => {
      // Europe/Berlin spring-forward (2026-03-29) & fall-back (2026-10-25)
      expect(addDaysIso("2026-03-28", 2)).toBe("2026-03-30");
      expect(addDaysIso("2026-10-24", 2)).toBe("2026-10-26");

      // Leap year vs non-leap year (forward & negative)
      expect(addDaysIso("2024-02-28", 1)).toBe("2024-02-29");
      expect(addDaysIso("2024-02-29", 1)).toBe("2024-03-01");
      expect(addDaysIso("2024-03-01", -1)).toBe("2024-02-29");
      expect(addDaysIso("2026-02-28", 1)).toBe("2026-03-01");
      expect(addDaysIso("2026-03-01", -1)).toBe("2026-02-28");

      // Year boundaries
      expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
      expect(addDaysIso("2026-01-01", -1)).toBe("2025-12-31");
    });

    it("throws AppError 422 on invalid calendar dates", () => {
      for (const badDate of [
        "2026-02-29",
        "2026-13-01",
        "2026-04-31",
        "not-a-date",
      ]) {
        try {
          addDaysIso(badDate, 1);
          expect.unreachable(`Expected '${badDate}' to throw AppError`);
        } catch (err) {
          expect(err).toBeInstanceOf(AppError);
          expect((err as AppError).status).toBe(422);
          expect((err as AppError).code).toBe("VALIDATION_ERROR");
        }
      }
    });
  });

  describe("currentWeekId & getIsoWeekBounds", () => {
    it("resolves currentWeekId(undefined, timeZone) using the timezone local calendar date", () => {
      vi.useFakeTimers();
      try {
        // 2025-12-28T23:30:00Z -> 2025-12-28 in UTC (2025-W52), 2025-12-29 in Europe/Berlin (2026-W01)
        vi.setSystemTime(new Date("2025-12-28T23:30:00.000Z"));
        expect(currentWeekId(undefined, "UTC")).toBe("2025-W52");
        expect(currentWeekId(undefined, "Europe/Berlin")).toBe("2026-W01");
      } finally {
        vi.useRealTimers();
      }
    });
    it("computes ISO week IDs and bounds across year boundaries and week 53", () => {
      expect(currentWeekId("2019-12-30")).toBe("2020-W01");
      expect(currentWeekId("2020-01-01")).toBe("2020-W01");
      expect(getIsoWeekBounds("2020-W01")).toEqual({
        startDate: "2019-12-30",
        endDate: "2020-01-05",
      });

      expect(currentWeekId("2020-12-31")).toBe("2020-W53");
      expect(currentWeekId("2021-01-01")).toBe("2020-W53");
      expect(getIsoWeekBounds("2020-W53")).toEqual({
        startDate: "2020-12-28",
        endDate: "2021-01-03",
      });

      expect(currentWeekId("2024-12-30")).toBe("2025-W01");
      expect(currentWeekId("2025-12-29")).toBe("2026-W01");
      expect(currentWeekId("2026-01-01")).toBe("2026-W01");
      expect(currentWeekId("2026-12-31")).toBe("2026-W53");
      expect(currentWeekId("2027-01-03")).toBe("2026-W53");
      expect(getIsoWeekBounds("2026-W53")).toEqual({
        startDate: "2026-12-28",
        endDate: "2027-01-03",
      });
    });

    it("rejects nonexistent ISO week 53 and malformed week IDs with AppError 422", () => {
      for (const badWeek of [
        "2025-W53",
        "2023-W53",
        "2026-W00",
        "2026-W54",
        "invalid-week",
      ]) {
        try {
          getIsoWeekBounds(badWeek);
          expect.unreachable(`Expected '${badWeek}' to throw AppError`);
        } catch (err) {
          expect(err).toBeInstanceOf(AppError);
          expect((err as AppError).status).toBe(422);
          expect((err as AppError).code).toBe("VALIDATION_ERROR");
        }
      }
      expect(() =>
        computeWeekDayMatrix("2026-W00", ["HAB-01"], []),
      ).toThrowError(AppError);
    });
  });

  describe("computeMissingAutoMissedEntries", () => {
    it("clamps backfill to [max(start_date, minStartDate), min(yesterday, end_date)]", () => {
      // Brand new signup today with STARTER_SPEC (start_date 2026-01-01) -> zero phantom backfills
      expect(
        computeMissingAutoMissedEntries(
          STARTER_SPEC,
          [],
          "2026-03-10",
          "2026-03-10",
        ),
      ).toEqual([]);

      // Before or on start_date -> nothing to backfill
      expect(
        computeMissingAutoMissedEntries(STARTER_SPEC, [], "2026-01-01"),
      ).toEqual([]);

      // Bounded window with existing logs preserved
      const existing: DailyLogEntry[] = [
        makeLog("2026-03-08", "HAB-01", "FULL", false),
        makeLog("2026-03-09", "HAB-02", "MVE", false),
        makeLog("2026-03-09", "HAB-03", "MISSED", true),
      ];
      const missing = computeMissingAutoMissedEntries(
        STARTER_SPEC,
        existing,
        "2026-03-10",
        "2026-03-08",
      );

      // Today (2026-03-10) never included; 2026-03-08 has 4 missing, 2026-03-09 has 3 missing
      expect(missing).toHaveLength(7);
      expect(missing.some((m) => m.logDate === "2026-03-10")).toBe(false);
      expect(
        missing.some(
          (m) => m.logDate === "2026-03-08" && m.habitId === "HAB-01",
        ),
      ).toBe(false);
      expect(
        missing.some(
          (m) => m.logDate === "2026-03-09" && m.habitId === "HAB-02",
        ),
      ).toBe(false);
      expect(
        missing.some(
          (m) => m.logDate === "2026-03-09" && m.habitId === "HAB-03",
        ),
      ).toBe(false);
    });

    it("stops backfill at spec.system_state.end_date when todayDate is later", () => {
      const missing = computeMissingAutoMissedEntries(
        STARTER_SPEC,
        [],
        "2026-04-10",
        "2026-03-30",
      );
      // Only 2026-03-30 and 2026-03-31 (2 days * 5 habits = 10)
      expect(missing).toHaveLength(10);
      expect(missing.every((m) => m.logDate <= "2026-03-31")).toBe(true);
    });

    it("clamps minStartDate below spec.system_state.start_date to start_date", () => {
      const missing = computeMissingAutoMissedEntries(
        STARTER_SPEC,
        [],
        "2026-01-03",
        "2025-12-20",
      );
      // Only 2026-01-01 and 2026-01-02 (2 days * 5 habits = 10), never before 2026-01-01
      expect(missing).toHaveLength(10);
      expect(missing.every((m) => m.logDate >= "2026-01-01")).toBe(true);
    });
  });

  describe("computeHabitStreak", () => {
    it("handles empty, all-missed, and future-dated logs", () => {
      expect(computeHabitStreak([], "2026-03-10")).toBe(0);
      expect(
        computeHabitStreak(
          [
            makeLog("2026-03-09", "HAB-01", "MISSED", true),
            makeLog("2026-03-10", "HAB-01", "MISSED", false),
          ],
          "2026-03-10",
        ),
      ).toBe(0);
      expect(
        computeHabitStreak(
          [makeLog("2026-03-11", "HAB-01", "FULL", false)],
          "2026-03-10",
        ),
      ).toBe(0);
    });

    it("enforces strict consecutive days with today-grace for daily habits (target=7)", () => {
      const logs = [
        makeLog("2026-03-08", "HAB-02", "FULL"),
        makeLog("2026-03-09", "HAB-02", "MVE"),
      ];
      // Today unlogged -> today-grace preserves 2-day streak
      expect(computeHabitStreak(logs, "2026-03-10", 7)).toBe(2);
      // Today logged -> 3
      expect(
        computeHabitStreak(
          [...logs, makeLog("2026-03-10", "HAB-02", "FULL")],
          "2026-03-10",
          7,
        ),
      ).toBe(3);
      // Today manual MISSED -> 0
      expect(
        computeHabitStreak(
          [...logs, makeLog("2026-03-10", "HAB-02", "MISSED", false)],
          "2026-03-10",
          7,
        ),
      ).toBe(0);
      // Yesterday auto-missed breaks daily streak even if today is FULL
      expect(
        computeHabitStreak(
          [
            makeLog("2026-03-08", "HAB-02", "FULL"),
            makeLog("2026-03-09", "HAB-02", "MISSED", true),
            makeLog("2026-03-10", "HAB-02", "FULL"),
          ],
          "2026-03-10",
          7,
        ),
      ).toBe(1);
    });

    it("tolerates scheduled rest days (isAutoMissed) and breaks on manual MISSED for sub-weekly targets", () => {
      // Target = 3 -> maxRestDays = 4. Mon/Wed/Fri done, Tue/Thu/Sat auto-missed, Sun unlogged
      const cadence3Logs = [
        makeLog("2026-03-09", "HAB-01", "FULL"),
        makeLog("2026-03-10", "HAB-01", "MISSED", true),
        makeLog("2026-03-11", "HAB-01", "MVE"),
        makeLog("2026-03-12", "HAB-01", "MISSED", true),
        makeLog("2026-03-13", "HAB-01", "FULL"),
        makeLog("2026-03-14", "HAB-01", "MISSED", true),
      ];
      expect(computeHabitStreak(cadence3Logs, "2026-03-15", 3)).toBe(3);
      // Viewing past rest day (Sat 2026-03-14 isAutoMissed) preserves streak up to that day
      expect(computeHabitStreak(cadence3Logs, "2026-03-14", 3)).toBe(3);

      // Manual MISSED is a hard barrier even for target = 3
      const withManualMiss = [
        makeLog("2026-03-09", "HAB-01", "FULL"),
        makeLog("2026-03-10", "HAB-01", "MISSED", false),
        makeLog("2026-03-11", "HAB-01", "FULL"),
      ];
      expect(computeHabitStreak(withManualMiss, "2026-03-11", 3)).toBe(1);

      // Exceeding maxRestDays = 4 (5 consecutive auto-missed days) breaks streak
      const tooManyRestDays = [
        makeLog("2026-03-09", "HAB-01", "FULL"),
        makeLog("2026-03-10", "HAB-01", "MISSED", true),
        makeLog("2026-03-11", "HAB-01", "MISSED", true),
        makeLog("2026-03-12", "HAB-01", "MISSED", true),
        makeLog("2026-03-13", "HAB-01", "MISSED", true),
        makeLog("2026-03-14", "HAB-01", "MISSED", true),
        makeLog("2026-03-15", "HAB-01", "FULL"),
      ];
      expect(computeHabitStreak(tooManyRestDays, "2026-03-15", 3)).toBe(1);

      // Exactly 4 rest days with today unlogged (today-grace) stays alive
      expect(
        computeHabitStreak(
          [
            makeLog("2026-03-09", "HAB-01", "FULL"),
            makeLog("2026-03-10", "HAB-01", "MISSED", true),
            makeLog("2026-03-11", "HAB-01", "MISSED", true),
            makeLog("2026-03-12", "HAB-01", "MISSED", true),
            makeLog("2026-03-13", "HAB-01", "MISSED", true),
          ],
          "2026-03-14",
          3,
        ),
      ).toBe(1);

      // Target = 1 survives 6 auto-missed days, breaks on 7th
      const weeklyLogs = [
        makeLog("2026-03-01", "HAB-05", "FULL"),
        makeLog("2026-03-02", "HAB-05", "MISSED", true),
        makeLog("2026-03-03", "HAB-05", "MISSED", true),
        makeLog("2026-03-04", "HAB-05", "MISSED", true),
        makeLog("2026-03-05", "HAB-05", "MISSED", true),
        makeLog("2026-03-06", "HAB-05", "MISSED", true),
        makeLog("2026-03-07", "HAB-05", "MISSED", true),
        makeLog("2026-03-08", "HAB-05", "FULL"),
      ];
      expect(computeHabitStreak(weeklyLogs, "2026-03-08", 1)).toBe(2);

      const weeklyBroken = [
        makeLog("2026-03-01", "HAB-05", "FULL"),
        makeLog("2026-03-02", "HAB-05", "MISSED", true),
        makeLog("2026-03-03", "HAB-05", "MISSED", true),
        makeLog("2026-03-04", "HAB-05", "MISSED", true),
        makeLog("2026-03-05", "HAB-05", "MISSED", true),
        makeLog("2026-03-06", "HAB-05", "MISSED", true),
        makeLog("2026-03-07", "HAB-05", "MISSED", true),
        makeLog("2026-03-08", "HAB-05", "MISSED", true),
        makeLog("2026-03-09", "HAB-05", "FULL"),
      ];
      expect(computeHabitStreak(weeklyBroken, "2026-03-09", 1)).toBe(1);
    });

    it("handles unsorted logs, duplicate manual/auto-missed entries in both orders, and today isAutoMissed rest boundaries", () => {
      const unsortedAndDupes = [
        makeLog("2026-03-11", "HAB-01", "MVE", false),
        makeLog("2026-03-09", "HAB-01", "MISSED", true),
        makeLog("2026-03-10", "HAB-01", "FULL", false),
        makeLog("2026-03-10", "HAB-01", "MISSED", false), // second manual entry on same date ignored
        makeLog("2026-03-09", "HAB-01", "FULL", false), // manual overrides earlier auto-missed
      ];
      expect(computeHabitStreak(unsortedAndDupes, "2026-03-11", 7)).toBe(3);

      // Today isAutoMissed with target < 7 counts toward consecutiveRest (up to maxRestDays = 4)
      const restTodayWithinLimit = [
        makeLog("2026-03-09", "HAB-01", "FULL", false),
        makeLog("2026-03-10", "HAB-01", "MISSED", true),
        makeLog("2026-03-11", "HAB-01", "MISSED", true),
        makeLog("2026-03-12", "HAB-01", "MISSED", true),
        makeLog("2026-03-13", "HAB-01", "MISSED", true), // 4th consecutive rest day including today
      ];
      expect(computeHabitStreak(restTodayWithinLimit, "2026-03-13", 3)).toBe(1);

      const restTodayExceedsLimit = [
        makeLog("2026-03-09", "HAB-01", "FULL", false),
        makeLog("2026-03-10", "HAB-01", "MISSED", true),
        makeLog("2026-03-11", "HAB-01", "MISSED", true),
        makeLog("2026-03-12", "HAB-01", "MISSED", true),
        makeLog("2026-03-13", "HAB-01", "MISSED", true),
        makeLog("2026-03-14", "HAB-01", "MISSED", true), // 5th rest day > maxRestDays 4
      ];
      expect(computeHabitStreak(restTodayExceedsLimit, "2026-03-14", 3)).toBe(
        0,
      );
    });
  });

  describe("computeWeekDayMatrix", () => {
    it("maps MON..SUN into 7-element arrays and ignores out-of-week logs", () => {
      const matrix = computeWeekDayMatrix(
        "2026-W11", // 2026-03-09 .. 2026-03-15
        ["HAB-01", "HAB-02"],
        [
          makeLog("2026-03-08", "HAB-01", "FULL"), // previous week
          makeLog("2026-03-09", "HAB-01", "FULL"), // MON
          makeLog("2026-03-11", "HAB-01", "MVE"), // WED
          makeLog("2026-03-15", "HAB-01", "MISSED", true), // SUN
        ],
      );
      expect(matrix["HAB-01"]).toEqual([
        "FULL",
        null,
        "MVE",
        null,
        null,
        null,
        "MISSED",
      ]);
      expect(matrix["HAB-02"]).toEqual([
        null,
        null,
        null,
        null,
        null,
        null,
        null,
      ]);
      expect(computeWeekDayMatrix("2026-W11", [], [])).toEqual({});
    });

    it("does not allow a duplicate isAutoMissed entry to overwrite an earlier manual entry and keeps first manual entry", () => {
      const matrix = computeWeekDayMatrix(
        "2026-W11",
        ["HAB-01", "HAB-02"],
        [
          makeLog("2026-03-09", "HAB-01", "FULL", false),
          makeLog("2026-03-09", "HAB-01", "MISSED", true),
          makeLog("2026-03-09", "HAB-01", "MVE", false),
          makeLog("2026-03-10", "HAB-02", "MISSED", true),
          makeLog("2026-03-10", "HAB-02", "MVE", false),
          makeLog("2026-03-10", "HAB-02", "FULL", false),
        ],
      );
      expect(matrix["HAB-01"]).toEqual([
        "FULL",
        null,
        null,
        null,
        null,
        null,
        null,
      ]);
      expect(matrix["HAB-02"]).toEqual([
        null,
        "MVE",
        null,
        null,
        null,
        null,
        null,
      ]);
    });
  });

  describe("computeWeeklyTelemetry", () => {
    it("computes habit rates, capping at 100%, needsDebug < 70%, primary_invariant, and anti-goal breaches", () => {
      const logs: DailyLogEntry[] = [
        // HAB-01 (target 3): 4 completed -> 100%
        makeLog("2026-03-09", "HAB-01", "FULL"),
        makeLog("2026-03-10", "HAB-01", "FULL"),
        makeLog("2026-03-11", "HAB-01", "MVE"),
        makeLog("2026-03-12", "HAB-01", "FULL"),
        // HAB-02 (target 6): 5 completed -> 83.3% (needsDebug: false)
        makeLog("2026-03-09", "HAB-02", "FULL"),
        makeLog("2026-03-10", "HAB-02", "FULL"),
        makeLog("2026-03-11", "HAB-02", "FULL"),
        makeLog("2026-03-12", "HAB-02", "FULL"),
        makeLog("2026-03-13", "HAB-02", "MVE"),
        // HAB-03 (target 5): 2 completed -> 40% (needsDebug: true)
        makeLog("2026-03-09", "HAB-03", "FULL"),
        makeLog("2026-03-10", "HAB-03", "MVE"),
        // HAB-04 (target 3): 2 completed -> 66.7% (needsDebug: true)
        makeLog("2026-03-09", "HAB-04", "FULL"),
        makeLog("2026-03-10", "HAB-04", "FULL"),
        // HAB-05 (target 1): 0 completed -> 0% (needsDebug: true)
        makeLog("2026-03-15", "HAB-05", "MISSED", true),
      ];
      const agLogs: AntiGoalLogEntry[] = [
        makeAntiGoalLog("2026-03-08", "ANTI-01", true), // out of week
        makeAntiGoalLog("2026-03-09", "ANTI-01", true),
        makeAntiGoalLog("2026-03-10", "ANTI-01", false),
        makeAntiGoalLog("2026-03-11", "ANTI-02", true),
      ];

      const summary = computeWeeklyTelemetry(
        STARTER_SPEC,
        "2026-W11",
        logs,
        agLogs,
      );
      expect(summary.weekId).toBe("2026-W11");
      expect(summary.startDate).toBe("2026-03-09");
      expect(summary.endDate).toBe("2026-03-15");
      expect(summary.antiGoalBreaches).toBe(2);
      expect(summary.primaryInvariant).toEqual({
        label: "Movement",
        habitId: "HAB-01",
        completedCount: 4,
        minWeekly: 2,
        targetWeekly: 3,
        invariantOk: true,
      });

      const byId = new Map(summary.habitRates.map((h) => [h.habitId, h]));
      expect(byId.get("HAB-01")?.ratePct).toBe(100);
      expect(byId.get("HAB-01")?.needsDebug).toBe(false);
      expect(byId.get("HAB-02")?.ratePct).toBe(83.3);
      expect(byId.get("HAB-02")?.needsDebug).toBe(false);
      expect(byId.get("HAB-03")?.ratePct).toBe(40);
      expect(byId.get("HAB-03")?.needsDebug).toBe(true);
      expect(byId.get("HAB-04")?.ratePct).toBe(66.7);
      expect(byId.get("HAB-04")?.needsDebug).toBe(true);
      expect(byId.get("HAB-05")?.ratePct).toBe(0);
      expect(byId.get("HAB-05")?.needsDebug).toBe(true);
      // (100 + 83.3 + 40 + 66.7 + 0) / 5 = 58
      expect(summary.averageRatePct).toBe(58);
    });

    it("returns primaryInvariant: null when spec omits primary_invariant and reports invariantOk: false when below min_weekly", () => {
      const { primary_invariant: _omitted, ...restState } =
        STARTER_SPEC.system_state;
      const specWithoutInvariant: SystemSpec = {
        ...STARTER_SPEC,
        system_state: restState,
      };

      const noInvSummary = computeWeeklyTelemetry(
        specWithoutInvariant,
        "2026-W11",
        [],
        [],
      );
      expect(noInvSummary.primaryInvariant).toBeNull();

      const lowInvSummary = computeWeeklyTelemetry(
        STARTER_SPEC,
        "2026-W11",
        [makeLog("2026-03-09", "HAB-01", "FULL")],
        [],
      );
      expect(lowInvSummary.primaryInvariant).toEqual({
        label: "Movement",
        habitId: "HAB-01",
        completedCount: 1,
        minWeekly: 2,
        targetWeekly: 3,
        invariantOk: false,
      });
    });

    it("satisfies primary_invariant at exact completedCount === min_weekly boundary with mixed FULL + MVE and deduplicates anti-goal breaches", () => {
      const summary = computeWeeklyTelemetry(
        STARTER_SPEC,
        "2026-W11",
        [
          makeLog("2026-03-09", "HAB-01", "FULL"),
          makeLog("2026-03-11", "HAB-01", "MVE"),
        ],
        [
          makeAntiGoalLog("2026-03-09", "ANTI-01", true),
          makeAntiGoalLog("2026-03-09", "ANTI-01", true), // duplicate pure input on same date+antiGoal
          makeAntiGoalLog("2026-03-10", "ANTI-02", true),
        ],
      );
      expect(summary.primaryInvariant).toEqual({
        label: "Movement",
        habitId: "HAB-01",
        completedCount: 2,
        minWeekly: 2,
        targetWeekly: 3,
        invariantOk: true,
      });
      expect(summary.antiGoalBreaches).toBe(2);
    });
  });

  describe("computeWeeklyReviewReport", () => {
    it("aggregates weekly metrics, manual notes (excluding auto-missed), breaches with notes, skipped habits, and previous-week delta", () => {
      const logs: DailyLogEntry[] = [
        {
          logDate: "2026-03-09",
          habitId: "HAB-01",
          status: "FULL",
          durationMin: 45,
          note: "Leg day felt strong",
          isAutoMissed: false,
          updatedAt: "2026-03-09T10:00:00.000Z",
        },
        {
          logDate: "2026-03-11",
          habitId: "HAB-01",
          status: "MVE",
          durationMin: 15,
          note: "Short mobility loop",
          isAutoMissed: false,
          updatedAt: "2026-03-11T10:00:00.000Z",
        },
        makeLog("2026-03-10", "HAB-02", "MISSED", true),
        {
          logDate: "2026-03-12",
          habitId: "HAB-02",
          status: "MISSED",
          durationMin: null,
          note: "auto-missed",
          isAutoMissed: false,
          updatedAt: "2026-03-12T10:00:00.000Z",
        },
      ];

      const summary = computeWeeklyTelemetry(STARTER_SPEC, "2026-W11", logs, [
        {
          logDate: "2026-03-11",
          antiGoalId: "ANTI-01",
          breached: true,
          note: "Scrolled social feed after 22:30",
          updatedAt: "2026-03-11T23:00:00.000Z",
        },
        makeAntiGoalLog("2026-03-12", "ANTI-02", false),
      ]);

      const review: WeeklyReviewRecord = {
        weekId: "2026-W11",
        submittedAt: "2026-03-15T18:00:00.000Z",
        payload: {
          weekId: "2026-W11",
          habitRates: summary.habitRates,
          diagnostics: summary.habitRates
            .filter((h) => h.needsDebug && h.habitId !== "HAB-02")
            .map((h) => ({
              habitId: h.habitId,
              rootCause: "FRICTION" as const,
              systemPatch: "Place notebook open on desk",
            })),
          skippedHabits: [{ habitId: "HAB-02", reason: "Sick Tue-Thu" }],
          reflectionNote: "Protected movement invariant despite travel.",
          recoveryCompleted: true,
        },
      };

      const report = computeWeeklyReviewReport({
        review,
        spec: STARTER_SPEC,
        weekLogs: logs,
        weekAntiGoalLogs: [
          {
            logDate: "2026-03-11",
            antiGoalId: "ANTI-01",
            breached: true,
            note: "Scrolled social feed after 22:30",
            updatedAt: "2026-03-11T23:00:00.000Z",
          },
          makeAntiGoalLog("2026-03-12", "ANTI-02", false),
        ],
        weekPatches: [],
        previousWeekRatePct: 20,
      });

      expect(report.weekId).toBe("2026-W11");
      expect(report.totalFull).toBe(1);
      expect(report.totalMve).toBe(1);
      expect(report.totalCompleted).toBe(2);
      expect(report.totalMissed).toBe(2);
      expect(report.totalDurationMin).toBe(60);
      expect(report.mveSharePct).toBe(50);
      expect(report.previousWeekRatePct).toBe(20);
      expect(report.rateDeltaPct).toBe(
        Math.round((report.averageRatePct - 20) * 10) / 10,
      );
      expect(report.activeAverageRatePct).not.toBeNull();
      expect(report.primaryInvariant?.invariantOk).toBe(true);
      expect(report.skippedHabits).toEqual([
        { habitId: "HAB-02", reason: "Sick Tue-Thu" },
      ]);

      const hab1 = report.habits.find((h) => h.habitId === "HAB-01");
      expect(hab1?.notes).toEqual([
        {
          logDate: "2026-03-09",
          status: "FULL",
          durationMin: 45,
          note: "Leg day felt strong",
        },
        {
          logDate: "2026-03-11",
          status: "MVE",
          durationMin: 15,
          note: "Short mobility loop",
        },
      ]);

      const hab2 = report.habits.find((h) => h.habitId === "HAB-02");
      expect(hab2?.skipped).toBe(true);
      expect(hab2?.skipReason).toBe("Sick Tue-Thu");
      expect(hab2?.diagnostic).toBeNull();
      expect(hab2?.notes).toEqual([]);

      expect(report.breaches).toHaveLength(1);
      expect(report.breaches[0]).toMatchObject({
        logDate: "2026-03-11",
        antiGoalId: "ANTI-01",
        note: "Scrolled social feed after 22:30",
      });
    });
  });
});
