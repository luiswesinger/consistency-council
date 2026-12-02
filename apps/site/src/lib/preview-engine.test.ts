import { describe, expect, it } from "vitest";
import {
  computeHabitRatePct,
  computeHabitStreak,
  computeOrthogonalityViolation,
  DEEP_WORK_SCENARIOS,
  isBelowRule70,
  nextPatchStatus,
  WORKOUT_BLOCK,
} from "./preview-engine.js";

describe("preview-engine", () => {
  it("counts both FULL and MVE toward weekly completion rate and clamps at 100%", () => {
    expect(computeHabitRatePct(["FULL", "MVE", "MISSED", "FULL"], 4)).toBe(75);
    expect(computeHabitRatePct(["FULL", "MVE", "FULL", "MVE", "FULL"], 4)).toBe(
      100,
    );
    expect(computeHabitRatePct(["MISSED", "MISSED"], 0)).toBe(0);
  });

  it("computes consecutive streaks and resets cleanly on MISSED", () => {
    expect(computeHabitStreak(["FULL", "MISSED", "MVE", "FULL", "MVE"])).toBe(
      3,
    );
    expect(computeHabitStreak(["FULL", "FULL", "MISSED"])).toBe(0);
  });

  it("enforces the 70% threshold strictly (< 70 triggers debugger)", () => {
    expect(isBelowRule70(69)).toBe(true);
    expect(isBelowRule70(70)).toBe(false);
    expect(isBelowRule70(75)).toBe(false);
  });

  it("enforces Law 3 energy orthogonality (< 15 min buffer or overlap violates)", () => {
    expect(
      computeOrthogonalityViolation(
        WORKOUT_BLOCK.endMin,
        DEEP_WORK_SCENARIOS.conflict.startMin,
      ),
    ).toEqual({ violated: true, gapMinutes: 5, reason: "buffer" });

    expect(
      computeOrthogonalityViolation(
        WORKOUT_BLOCK.endMin,
        WORKOUT_BLOCK.endMin - 10,
      ),
    ).toEqual({ violated: true, gapMinutes: -10, reason: "overlap" });

    expect(
      computeOrthogonalityViolation(
        WORKOUT_BLOCK.endMin,
        DEEP_WORK_SCENARIOS.aligned.startMin,
      ),
    ).toEqual({ violated: false, gapMinutes: 30, reason: "ok" });

    expect(computeOrthogonalityViolation(1000, 1015)).toEqual({
      violated: false,
      gapMinutes: 15,
      reason: "ok",
    });
  });

  it("advances system patch lifecycle OPEN -> APPLIED -> VERIFIED -> OPEN", () => {
    expect(nextPatchStatus("OPEN")).toBe("APPLIED");
    expect(nextPatchStatus("APPLIED")).toBe("VERIFIED");
    expect(nextPatchStatus("VERIFIED")).toBe("OPEN");
  });
});
