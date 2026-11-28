import { describe, expect, it } from "vitest";
import {
  DailyLogRequestSchema,
  DiagnosticPatchSchema,
  HabitDailyItemSchema,
  STARTER_SPEC,
  WeeklyReviewRecordSchema,
  WeeklyReviewSubmissionSchema,
} from "../index.js";

describe("Telemetry domain contracts", () => {
  describe("DailyLogRequestSchema", () => {
    it("distinguishes omitted note (undefined) from explicit empty string and custom note", () => {
      const omitted = DailyLogRequestSchema.parse({
        logDate: "2026-03-02",
        habitId: "HAB-01",
        status: "FULL",
      });
      expect(omitted.note).toBeUndefined();

      const cleared = DailyLogRequestSchema.parse({
        logDate: "2026-03-02",
        habitId: "HAB-01",
        status: "FULL",
        note: "",
      });
      expect(cleared.note).toBe("");

      const custom = DailyLogRequestSchema.parse({
        logDate: "2026-03-02",
        habitId: "HAB-01",
        status: "MISSED",
        note: "Krank",
      });
      expect(custom.note).toBe("Krank");
    });

    it("enforces max 500 chars on note and valid durationMin bounds", () => {
      expect(
        DailyLogRequestSchema.safeParse({
          logDate: "2026-03-02",
          habitId: "HAB-01",
          status: "FULL",
          note: "x".repeat(500),
          durationMin: 0,
        }).success,
      ).toBe(true);

      expect(
        DailyLogRequestSchema.safeParse({
          logDate: "2026-03-02",
          habitId: "HAB-01",
          status: "FULL",
          durationMin: null,
        }).success,
      ).toBe(true);

      expect(
        DailyLogRequestSchema.safeParse({
          logDate: "2026-03-02",
          habitId: "HAB-01",
          status: "FULL",
          note: "x".repeat(501),
        }).success,
      ).toBe(false);

      expect(
        DailyLogRequestSchema.safeParse({
          logDate: "2026-03-02",
          habitId: "HAB-01",
          status: "FULL",
          durationMin: 721,
        }).success,
      ).toBe(false);
    });
  });

  describe("HabitDailyItemSchema", () => {
    it("requires todayIsAutoMissed as a boolean", () => {
      const baseHabit = STARTER_SPEC.atomic_habits[0];
      if (!baseHabit) {
        throw new Error("Expected starter habit");
      }

      const validTrue = HabitDailyItemSchema.safeParse({
        ...baseHabit,
        todayStatus: "MISSED",
        todayDurationMin: null,
        todayNote: "auto-missed",
        todayIsAutoMissed: true,
        streak: 0,
        weekDays: ["MISSED", null, null, null, null, null, null],
      });
      expect(validTrue.success).toBe(true);

      const validFalse = HabitDailyItemSchema.safeParse({
        ...baseHabit,
        todayStatus: null,
        todayDurationMin: null,
        todayNote: "",
        todayIsAutoMissed: false,
        streak: 0,
        weekDays: [null, null, null, null, null, null, null],
      });
      expect(validFalse.success).toBe(true);

      const missingFlag = HabitDailyItemSchema.safeParse({
        ...baseHabit,
        todayStatus: null,
        todayDurationMin: null,
        todayNote: "",
        streak: 0,
        weekDays: [null, null, null, null, null, null, null],
      });
      expect(missingFlag.success).toBe(false);

      const wrongType = HabitDailyItemSchema.safeParse({
        ...baseHabit,
        todayStatus: null,
        todayDurationMin: null,
        todayNote: "",
        todayIsAutoMissed: "true",
        streak: 0,
        weekDays: [null, null, null, null, null, null, null],
      });
      expect(wrongType.success).toBe(false);
    });
  });

  describe("Tier 5 Adversarial Contracts (70% boundary, whitespace patch, record weekId)", () => {
    it("enforces exact 70.0% Law 5 threshold on WeeklyReviewSubmissionSchema", () => {
      const baseRate = {
        habitId: "HAB-01",
        name: "Deep Work",
        parentKr: "KR 1.1",
        completedCount: 3,
        fullCount: 3,
        mveCount: 0,
        targetDays: 5,
        needsDebug: true,
      };

      const below70 = WeeklyReviewSubmissionSchema.safeParse({
        weekId: "2026-W11",
        habitRates: [{ ...baseRate, ratePct: 69.9 }],
        diagnostics: [],
      });
      expect(below70.success).toBe(false);

      const exact70 = WeeklyReviewSubmissionSchema.safeParse({
        weekId: "2026-W11",
        habitRates: [{ ...baseRate, ratePct: 70.0, needsDebug: false }],
        diagnostics: [],
      });
      expect(exact70.success).toBe(true);
    });

    it("trims DiagnosticPatchSchema.systemPatch and rejects whitespace-only strings", () => {
      const whitespace = DiagnosticPatchSchema.safeParse({
        habitId: "HAB-01",
        rootCause: "FRICTION",
        systemPatch: "     ",
      });
      expect(whitespace.success).toBe(false);

      const tooShortAfterTrim = DiagnosticPatchSchema.safeParse({
        habitId: "HAB-01",
        rootCause: "FRICTION",
        systemPatch: "  abc ",
      });
      expect(tooShortAfterTrim.success).toBe(false);

      const validPadded = DiagnosticPatchSchema.parse({
        habitId: "HAB-01",
        rootCause: "FRICTION",
        systemPatch: "  Fix 1  ",
      });
      expect(validPadded.systemPatch).toBe("Fix 1");
    });

    it("rejects WeeklyReviewRecordSchema when weekId !== payload.weekId", () => {
      const mismatched = WeeklyReviewRecordSchema.safeParse({
        weekId: "2026-W10",
        submittedAt: "2026-03-15T10:00:00.000Z",
        payload: {
          weekId: "2026-W11",
          habitRates: [],
          diagnostics: [],
          reflectionNote: "",
          recoveryCompleted: true,
        },
      });
      expect(mismatched.success).toBe(false);

      const matching = WeeklyReviewRecordSchema.safeParse({
        weekId: "2026-W11",
        submittedAt: "2026-03-15T10:00:00.000Z",
        payload: {
          weekId: "2026-W11",
          habitRates: [],
          diagnostics: [],
          reflectionNote: "",
          recoveryCompleted: true,
        },
      });
      expect(matching.success).toBe(true);
    });
  });
});
