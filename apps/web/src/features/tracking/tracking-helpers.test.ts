import {
  type GetDailyResponse,
  type HabitDailyItem,
  type Locale,
  LocaleSchema,
  STARTER_SPEC,
  type SystemPatchItem,
  type SystemSpec,
  SystemSpecSchema,
  type WeeklyBlock,
  type WeeklyReviewRecord,
  type WeeklySummary,
} from "@coherence/contracts";
import { describe, expect, it } from "vitest";
import {
  applyOptimisticAntiGoalUpdate,
  applyPrimaryInvariantToSpec,
  areReviewDiagnosticsValid,
  buildDuplicateBlockDraft,
  buildOnboardingSpec,
  buildTodayDraftKey,
  CAL_END_MIN,
  CAL_START_MIN,
  compareKrId,
  computeDraggedStartMin,
  computeMveSharePct,
  computeNowLineTopPx,
  computePatchEmpiricalDelta,
  computeResizedEndMin,
  computeScheduleAdvisories,
  computeWeeklyReviewStepStatuses,
  computeWeeklyScheduledLoad,
  countValidReviewDiagnostics,
  currentIsoWeekId,
  findHabitDependencies,
  findKrDependencies,
  formatHumanIsoDate,
  getDayLockState,
  getHabitsNeedingDebug,
  getIsoWeekDates,
  getUnreviewedPreviousWeekNudge,
  getWeekPatches,
  hasHabitDesignDetails,
  minToTime,
  nextAvailableId,
  nextAvailableKrId,
  PX_PER_HOUR,
  parseDurationDraft,
  parseImportJsonText,
  removeHabitFromSpec,
  resolveBlockDayStatus,
  resolveHabitEditableNote,
  resolveLocalMinutesOfDay,
  resolveLocalTodayIso,
  resolveNextReviewStep,
  resolvePrevReviewStep,
  resolveWeekAnchorDate,
  shiftIsoDate,
  shiftIsoWeekId,
  shouldShowOnboarding,
  snap15,
  sortPatchesDescending,
  timeToMin,
  validateSchedulePlacement,
} from "./tracking-helpers.js";
import {
  DAY_LABELS,
  FULL_DAY_NAMES,
  getTrackingCopy,
  TRACKING_DICT,
  type TrackingCopy,
} from "./tracking-i18n.js";

function collectLeafStrings(obj: unknown): string[] {
  if (typeof obj === "string") {
    return [obj];
  }
  if (obj && typeof obj === "object") {
    return Object.values(obj).flatMap((v) => collectLeafStrings(v));
  }
  return [];
}

function collectKeys(obj: unknown, prefix = ""): string[] {
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    return Object.entries(obj).flatMap(([key, val]) => {
      const next = prefix ? `${prefix}.${key}` : key;
      return typeof val === "string" ? [next] : collectKeys(val, next);
    });
  }
  return [];
}

describe("tracking-helpers", () => {
  describe("timezone & ISO calendar helpers", () => {
    it("resolves today ISO in user timezone without UTC drift", () => {
      // 23:30 UTC on March 28 is March 29 in Berlin, March 28 in New York
      const instant = new Date("2026-03-28T23:30:00.000Z");
      expect(resolveLocalTodayIso("Europe/Berlin", instant)).toBe("2026-03-29");
      expect(resolveLocalTodayIso("America/New_York", instant)).toBe(
        "2026-03-28",
      );
      expect(resolveLocalTodayIso("Asia/Tokyo", instant)).toBe("2026-03-29");
      expect(resolveLocalTodayIso("Invalid/Zone", instant)).toBe("2026-03-29");
    });

    it("shifts ISO dates across leap years and month boundaries", () => {
      expect(shiftIsoDate("2024-02-28", 1)).toBe("2024-02-29");
      expect(shiftIsoDate("2024-03-01", -1)).toBe("2024-02-29");
      expect(shiftIsoDate("2026-12-31", 1)).toBe("2027-01-01");
      expect(shiftIsoDate("2026-01-01", -1)).toBe("2025-12-31");
    });

    it("computes ISO week IDs, 7-day bounds, and week shifts across year boundaries", () => {
      expect(currentIsoWeekId("2026-03-11")).toBe("2026-W11");
      expect(currentIsoWeekId("2020-12-31")).toBe("2020-W53");
      expect(currentIsoWeekId("2025-12-29")).toBe("2026-W01");
      expect(getIsoWeekDates("2026-W11")).toEqual([
        "2026-03-09",
        "2026-03-10",
        "2026-03-11",
        "2026-03-12",
        "2026-03-13",
        "2026-03-14",
        "2026-03-15",
      ]);
      expect(shiftIsoWeekId("2026-W01", -1)).toBe("2025-W52");
      expect(shiftIsoWeekId("2026-W53", 1)).toBe("2027-W01");
    });
  });

  describe("time, KR sorting & drag grab-offset math", () => {
    it("sorts KR IDs numerically rather than lexicographically", () => {
      const sorted = ["KR 1.10", "KR 2.1", "KR 1.2", "KR 1.1"].sort(
        compareKrId,
      );
      expect(sorted).toEqual(["KR 1.1", "KR 1.2", "KR 1.10", "KR 2.1"]);
    });

    it("converts and snaps 15-minute times accurately", () => {
      expect(timeToMin("07:30")).toBe(450);
      expect(minToTime(450)).toBe("07:30");
      expect(snap15(458)).toBe(465);
      expect(snap15(457)).toBe(450);
    });

    it("accounts for grabOffsetPx during drag so blocks do not jump to cursor", () => {
      const colTopPx = 100;
      const grabOffsetPx = 22; // grabbed half an hour into the block
      const durationMin = 60;
      // Block top at 10:00 => relY = 3 * PX_PER_HOUR = 132px; pointerY = 100 + 132 + 22 = 254
      const startMin = computeDraggedStartMin(
        254,
        colTopPx,
        grabOffsetPx,
        durationMin,
      );
      expect(startMin).toBe(10 * 60);

      // Clamps to CAL_START_MIN at top and CAL_END_MIN - durationMin at bottom
      expect(computeDraggedStartMin(50, colTopPx, 0, durationMin)).toBe(
        CAL_START_MIN,
      );
      expect(
        computeDraggedStartMin(50 + 25 * PX_PER_HOUR, colTopPx, 0, durationMin),
      ).toBe(CAL_END_MIN - durationMin);
    });
  });

  describe("schedule validation & advisories", () => {
    const physicalHigh: WeeklyBlock = {
      id: "BLK-01",
      day: "MON",
      start_time: "08:00",
      end_time: "09:00",
      title: "Sprint",
      parent_kr: "KR 1.1",
      category: "PHYSICAL",
      energy_level: "HIGH",
    };

    it("rejects overlaps, <15m duration, and Law 3 orthogonality violations", () => {
      expect(
        validateSchedulePlacement([physicalHigh], {
          ...physicalHigh,
          id: "BLK-02",
          start_time: "08:30",
          end_time: "09:30",
        }),
      ).toEqual({ kind: "overlap", conflictBlockId: "BLK-01" });

      expect(
        validateSchedulePlacement([physicalHigh], {
          ...physicalHigh,
          id: "BLK-02",
          start_time: "09:00",
          end_time: "09:10",
        }),
      ).toEqual({ kind: "min_duration", conflictBlockId: "BLK-02" });

      expect(
        validateSchedulePlacement([physicalHigh], {
          id: "BLK-02",
          day: "MON",
          start_time: "09:10",
          end_time: "10:10",
          title: "Deep Work",
          parent_kr: "KR 2.2",
          category: "DEEP_WORK",
          energy_level: "HIGH",
        }),
      ).toEqual({ kind: "law3_orthogonality", conflictBlockId: "BLK-01" });

      // 15m recovery gap satisfies Law 3
      expect(
        validateSchedulePlacement([physicalHigh], {
          id: "BLK-02",
          day: "MON",
          start_time: "09:15",
          end_time: "10:15",
          title: "Deep Work",
          parent_kr: "KR 2.2",
          category: "DEEP_WORK",
          energy_level: "HIGH",
        }),
      ).toBeNull();
    });

    it("emits non-blocking advisories for ultradian gaps, weekly load budget, and late HIGH blocks", () => {
      const spec: SystemSpec = {
        ...STARTER_SPEC,
        system_state: {
          ...STARTER_SPEC.system_state,
          weekly_load_hours: 3,
        },
        weekly_schedule: [
          {
            id: "BLK-01",
            day: "MON",
            start_time: "09:00",
            end_time: "11:00",
            title: "Deep Work 1",
            parent_kr: "KR 2.2",
            category: "DEEP_WORK",
            energy_level: "HIGH",
          },
          {
            id: "BLK-02",
            day: "MON",
            start_time: "11:05",
            end_time: "13:05",
            title: "Academic Study",
            parent_kr: "KR 2.1",
            category: "ACADEMIC",
            energy_level: "HIGH",
          },
          {
            id: "BLK-03",
            day: "TUE",
            start_time: "21:15",
            end_time: "22:00",
            title: "Late Intense Session",
            parent_kr: "KR 1.1",
            category: "PHYSICAL",
            energy_level: "HIGH",
          },
        ],
      };

      const advisories = computeScheduleAdvisories(spec);
      expect(advisories).toEqual(
        expect.arrayContaining([
          {
            kind: "ultradian_gap",
            day: "MON",
            firstBlockId: "BLK-01",
            secondBlockId: "BLK-02",
            gapMin: 5,
          },
          {
            kind: "late_evening_high",
            day: "TUE",
            blockId: "BLK-03",
            startTime: "21:15",
          },
          {
            kind: "weekly_load_exceeded",
            scheduledHours: 4.8,
            budgetHours: 3,
          },
        ]),
      );
    });
  });

  describe("dependency guards, ID generation, MVE & empirical patch deltas", () => {
    it("detects KR and habit dependencies before deletion", () => {
      expect(findKrDependencies(STARTER_SPEC, "KR 1.1")).toEqual({
        habitIds: ["HAB-01"],
        blockIds: ["BLK-02"],
        isLastKrInObjective: false,
      });
      expect(findKrDependencies(STARTER_SPEC, "KR 3.1")).toEqual({
        habitIds: ["HAB-05"],
        blockIds: ["BLK-04"],
        isLastKrInObjective: true,
      });
      expect(findHabitDependencies(STARTER_SPEC, "HAB-01")).toEqual({
        isPrimaryInvariant: true,
        isLastHabit: false,
      });
      expect(findHabitDependencies(STARTER_SPEC, "HAB-02")).toEqual({
        isPrimaryInvariant: false,
        isLastHabit: false,
      });
    });

    it("generates monotonic next available IDs", () => {
      expect(nextAvailableId(["HAB-01", "HAB-05", "HAB-03"], "HAB-")).toBe(
        "HAB-06",
      );
      expect(nextAvailableKrId(["KR 1.1", "KR 1.2", "KR 2.1"], "O1")).toBe(
        "KR 1.3",
      );
    });

    it("computes MVE share percentage and empirical next-week patch deltas", () => {
      expect(computeMveSharePct(0, 0)).toBeNull();
      expect(computeMveSharePct(3, 1)).toBe(25);

      const patch: SystemPatchItem = {
        id: 1,
        weekId: "2026-W10",
        habitId: "HAB-02",
        rootCause: "FRICTION",
        systemPatch: "Put walking shoes by the door.",
        status: "APPLIED",
        createdAt: "2026-03-08T18:00:00Z",
        updatedAt: "2026-03-08T18:00:00Z",
      };

      const reviews: WeeklyReviewRecord[] = [
        {
          weekId: "2026-W10",
          submittedAt: "2026-03-08T18:00:00Z",
          payload: {
            weekId: "2026-W10",
            habitRates: [
              {
                habitId: "HAB-02",
                name: "Daily Walk",
                parentKr: "KR 1.2",
                completedCount: 2,
                fullCount: 1,
                mveCount: 1,
                targetDays: 6,
                ratePct: 33.3,
                needsDebug: true,
              },
            ],
            diagnostics: [
              {
                habitId: "HAB-02",
                rootCause: "FRICTION",
                systemPatch: "Put walking shoes by the door.",
              },
            ],
            skippedHabits: [],
            reflectionNote: "",
            recoveryCompleted: true,
          },
        },
      ];

      const nextWeekSummary: WeeklySummary = {
        weekId: "2026-W11",
        startDate: "2026-03-09",
        endDate: "2026-03-15",
        averageRatePct: 80,
        primaryInvariant: null,
        antiGoalBreaches: 0,
        habitRates: [
          {
            habitId: "HAB-02",
            name: "Daily Walk",
            parentKr: "KR 1.2",
            completedCount: 5,
            fullCount: 4,
            mveCount: 1,
            targetDays: 6,
            ratePct: 83.3,
            needsDebug: false,
          },
        ],
      };

      expect(
        computePatchEmpiricalDelta(patch, reviews, nextWeekSummary),
      ).toEqual({
        baselineRatePct: 33.3,
        nextWeekId: "2026-W11",
        nextRatePct: 83.3,
        deltaPct: 50,
      });
    });
  });

  describe("parseImportJsonText", () => {
    it("parses valid v2.0 and legacy export bundles and rejects invalid JSON", () => {
      const v2Text = JSON.stringify({
        exportVersion: "2.0",
        exportedAt: "2026-03-10T10:00:00Z",
        spec: STARTER_SPEC,
        dailyLogs: [],
        antiGoalLogs: [],
        weeklyReviews: [],
        systemPatches: [],
      });
      const v2Parsed = parseImportJsonText(v2Text);
      expect(v2Parsed.ok).toBe(true);
      if (v2Parsed.ok) {
        expect(v2Parsed.summary.kind).toBe("v2");
        expect(v2Parsed.summary.cycleId).toBe("STARTER-Q1");
      }

      const legacyText = JSON.stringify({
        profile_id: "demo",
        spec: STARTER_SPEC,
        daily_logs: [
          {
            log_date: "2026-03-09",
            habit_id: "HAB-01",
            status: "FULL",
          },
        ],
      });
      const legacyParsed = parseImportJsonText(legacyText);
      expect(legacyParsed.ok).toBe(true);
      if (legacyParsed.ok) {
        expect(legacyParsed.summary.kind).toBe("legacy");
        expect(legacyParsed.summary.dailyLogsCount).toBe(1);
      }

      expect(parseImportJsonText("{broken").ok).toBe(false);
      expect(parseImportJsonText(JSON.stringify({ foo: "bar" })).ok).toBe(
        false,
      );
    });
  });

  describe("today draft key isolation & duration draft parsing", () => {
    it("isolates draft keys across dates and habits", () => {
      const monKey = buildTodayDraftKey("2026-03-09", "HAB-01");
      const tueKey = buildTodayDraftKey("2026-03-10", "HAB-01");
      const otherHabitKey = buildTodayDraftKey("2026-03-09", "HAB-02");
      expect(monKey).toBe("2026-03-09:HAB-01");
      expect(monKey).not.toBe(tueKey);
      expect(monKey).not.toBe(otherHabitKey);
    });

    it("parses, clamps, clears, and falls back duration drafts safely", () => {
      expect(parseDurationDraft("45", 30)).toBe(45);
      expect(parseDurationDraft(" 120 ", 30)).toBe(120);
      expect(parseDurationDraft("-10", 30)).toBe(0);
      expect(parseDurationDraft("999", 30)).toBe(720);
      expect(parseDurationDraft("", 30)).toBeNull();
      expect(parseDurationDraft("   ", 30)).toBeNull();
      expect(parseDurationDraft(undefined, 30)).toBe(30);
      expect(parseDurationDraft("abc", 30)).toBe(30);
      expect(parseDurationDraft(undefined, null)).toBeNull();
    });
  });

  describe("M5 calendar navigation, past-day lock, now line, resize & duplicate helpers", () => {
    it("resolves anchor date for current vs historical/future weeks", () => {
      expect(resolveWeekAnchorDate("2026-W11", "2026-03-11")).toBe(
        "2026-03-11",
      );
      expect(resolveWeekAnchorDate("2026-W10", "2026-03-11")).toBe(
        "2026-03-02",
      );
      expect(resolveWeekAnchorDate("2026-W12", "2026-03-11")).toBe(
        "2026-03-16",
      );
    });

    it("dims & locks past days in current week, toggles manual unlock, and auto-unlocks historical weeks", () => {
      // Past day in current week -> dimmed & locked
      expect(
        getDayLockState({
          isoDate: "2026-03-09",
          localTodayIso: "2026-03-11",
          selectedWeekId: "2026-W11",
          currentWeekId: "2026-W11",
        }),
      ).toEqual({
        isPast: true,
        isToday: false,
        isLocked: true,
        isDimmed: true,
      });

      // Manually unlocked past day in current week -> unlocked & bright
      expect(
        getDayLockState({
          isoDate: "2026-03-09",
          localTodayIso: "2026-03-11",
          selectedWeekId: "2026-W11",
          currentWeekId: "2026-W11",
          unlockedDates: { "2026-03-09": true },
        }),
      ).toEqual({
        isPast: true,
        isToday: false,
        isLocked: false,
        isDimmed: false,
      });

      // Historical week -> all days automatically unlocked (including cross-year)
      expect(
        getDayLockState({
          isoDate: "2026-03-05",
          localTodayIso: "2026-03-11",
          selectedWeekId: "2026-W10",
          currentWeekId: "2026-W11",
        }),
      ).toEqual({
        isPast: true,
        isToday: false,
        isLocked: false,
        isDimmed: false,
      });
      expect(
        getDayLockState({
          isoDate: "2025-12-26",
          localTodayIso: "2026-01-02",
          selectedWeekId: "2025-W52",
          currentWeekId: "2026-W01",
        }).isLocked,
      ).toBe(false);

      // Today & future days -> never locked
      expect(
        getDayLockState({
          isoDate: "2026-03-11",
          localTodayIso: "2026-03-11",
          selectedWeekId: "2026-W11",
          currentWeekId: "2026-W11",
        }),
      ).toEqual({
        isPast: false,
        isToday: true,
        isLocked: false,
        isDimmed: false,
      });
      expect(
        getDayLockState({
          isoDate: "2026-03-14",
          localTodayIso: "2026-03-11",
          selectedWeekId: "2026-W11",
          currentWeekId: "2026-W11",
        }).isLocked,
      ).toBe(false);
    });

    it("computes local minutes of day and Now line top px with bounds", () => {
      // 2026-03-11T10:30:00Z = 11:30 CET in Europe/Berlin, 06:30 EDT in America/New_York
      const instant = new Date("2026-03-11T10:30:00.000Z");
      const berlinMin = resolveLocalMinutesOfDay("Europe/Berlin", instant);
      expect(berlinMin).toBe(11 * 60 + 30);
      expect(computeNowLineTopPx(berlinMin)).toBe(4.5 * PX_PER_HOUR);

      const nyMin = resolveLocalMinutesOfDay("America/New_York", instant);
      expect(nyMin).toBe(6 * 60 + 30);
      expect(computeNowLineTopPx(nyMin)).toBeNull(); // before 07:00 CAL_START_MIN
      expect(computeNowLineTopPx(CAL_END_MIN + 15)).toBeNull();
      expect(resolveLocalMinutesOfDay("Invalid/Zone", instant)).toBe(
        11 * 60 + 30,
      );
    });

    it("snaps resized block end time to 15-minute increments with floor and ceiling", () => {
      const colTopPx = 100;
      const startMin = 9 * 60; // 09:00
      // 10:30 => 3.5h after 07:00 => 100 + 3.5 * 44 = 254px
      expect(computeResizedEndMin(254, colTopPx, startMin)).toBe(10 * 60 + 30);
      // Floor at startMin + 15
      expect(computeResizedEndMin(100, colTopPx, startMin)).toBe(startMin + 15);
      // Ceiling at CAL_END_MIN
      expect(
        computeResizedEndMin(100 + 25 * PX_PER_HOUR, colTopPx, startMin),
      ).toBe(CAL_END_MIN);
    });

    it("computes weekly scheduled load across weekly_load_hours, academic fallback, and null budget", () => {
      const baseLoad = computeWeeklyScheduledLoad(STARTER_SPEC);
      expect(baseLoad.scheduledMinutes).toBeGreaterThan(0);
      expect(baseLoad.budgetHours).toBe(
        STARTER_SPEC.system_state.weekly_load_hours ?? null,
      );

      const fallbackSpec: SystemSpec = {
        ...STARTER_SPEC,
        system_state: {
          ...STARTER_SPEC.system_state,
          weekly_load_hours: undefined,
          academic_load_hours_per_week: 2,
        },
        weekly_schedule: [
          {
            id: "BLK-01",
            day: "MON",
            start_time: "09:00",
            end_time: "12:00",
            title: "Long Focus",
            parent_kr: "KR 1.1",
            category: "DEEP_WORK",
            energy_level: "HIGH",
          },
        ],
      };
      expect(computeWeeklyScheduledLoad(fallbackSpec)).toEqual({
        scheduledMinutes: 180,
        scheduledHours: 3,
        budgetHours: 2,
        isOverBudget: true,
      });

      const noBudgetSpec: SystemSpec = {
        ...fallbackSpec,
        system_state: {
          ...fallbackSpec.system_state,
          weekly_load_hours: undefined,
          academic_load_hours_per_week: undefined,
        },
      };
      expect(computeWeeklyScheduledLoad(noBudgetSpec)).toEqual({
        scheduledMinutes: 180,
        scheduledHours: 3,
        budgetHours: null,
        isOverBudget: false,
      });
    });

    it("resolves linked habit execution status for a block day and guards out-of-bounds", () => {
      const block: WeeklyBlock = {
        id: "BLK-01",
        day: "MON",
        start_time: "08:00",
        end_time: "09:00",
        title: "Deep Reading Sprint",
        parent_kr: "KR 2.1",
        category: "DEEP_WORK",
        energy_level: "HIGH",
      };
      const habits: HabitDailyItem[] = [
        {
          id: "HAB-01",
          name: "Other Habit",
          parent_kr: "KR 2.1",
          trigger: "After coffee",
          action: "Write notes",
          duration_min: 30,
          mve: "5m",
          weekly_target_days: 5,
          friction_design: "Desk",
          todayStatus: "MISSED",
          todayDurationMin: null,
          todayNote: "",
          todayIsAutoMissed: false,
          streak: 0,
          weekDays: ["MISSED", null, null, null, null, null, null],
        },
        {
          id: "HAB-02",
          name: "Deep Reading",
          parent_kr: "KR 2.1",
          trigger: "Morning",
          action: "Read paper",
          duration_min: 45,
          mve: "1 page",
          weekly_target_days: 5,
          friction_design: "Book ready",
          todayStatus: "FULL",
          todayDurationMin: 45,
          todayNote: "",
          todayIsAutoMissed: false,
          streak: 3,
          weekDays: ["FULL", "MVE", null, null, null, null, null],
        },
      ];
      expect(resolveBlockDayStatus(block, habits, 0)).toBe("FULL");
      expect(resolveBlockDayStatus(block, habits, 1)).toBe("MVE");
      expect(resolveBlockDayStatus(block, habits, 2)).toBeNull();
      expect(resolveBlockDayStatus(block, habits, -1)).toBeNull();
      expect(resolveBlockDayStatus(block, habits, 7)).toBeNull();
    });

    it("builds duplicate block drafts with monotonic IDs and conflict-free placement", () => {
      const source: WeeklyBlock = {
        id: "BLK-01",
        day: "MON",
        start_time: "09:00",
        end_time: "10:00",
        title: "Deep Work",
        parent_kr: "KR 1.1",
        category: "DEEP_WORK",
        energy_level: "HIGH",
      };
      const existing: WeeklyBlock[] = [
        source,
        { ...source, id: "BLK-02", day: "TUE" },
      ];
      const dup = buildDuplicateBlockDraft(existing, source, "(Copy)");
      expect(dup.id).toBe("BLK-03");
      expect(dup.title).toBe("Deep Work (Copy)");
      expect(dup.day).toBe("WED");
      expect(validateSchedulePlacement(existing, dup)).toBeNull();
    });
  });

  describe("TRACKING_DICT i18n parity", () => {
    it("maintains complete non-empty key parity across de, en, and es", () => {
      const deKeys = collectKeys(TRACKING_DICT.de).sort();
      expect(deKeys.length).toBeGreaterThan(0);

      for (const locale of LocaleSchema.options) {
        const dict: TrackingCopy = TRACKING_DICT[locale];
        expect(collectKeys(dict).sort()).toEqual(deKeys);
        const leafStrings = collectLeafStrings(dict);
        expect(leafStrings.length).toBe(deKeys.length);
        expect(leafStrings.every((s) => s.trim().length > 0)).toBe(true);
        expect(DAY_LABELS[locale]).toHaveLength(7);
        expect(FULL_DAY_NAMES[locale]).toHaveLength(7);
      }
    });

    it("getTrackingCopy defaults to en and resolves all locales", () => {
      expect(getTrackingCopy()).toEqual(TRACKING_DICT.en);
      for (const locale of LocaleSchema.options satisfies readonly Locale[]) {
        expect(getTrackingCopy(locale)).toEqual(TRACKING_DICT[locale]);
      }
    });
  });

  describe("M3 R2-web & R4 Today helpers", () => {
    it("resolveHabitEditableNote clears auto-missed and legacy auto-missed notes while preserving manual notes", () => {
      expect(
        resolveHabitEditableNote({
          todayIsAutoMissed: true,
          todayNote: "auto-missed",
          todayStatus: "MISSED",
        }),
      ).toBe("");
      expect(
        resolveHabitEditableNote({
          todayIsAutoMissed: false,
          todayNote: "auto-missed",
          todayStatus: "MISSED",
        }),
      ).toBe("");
      expect(
        resolveHabitEditableNote({
          todayIsAutoMissed: false,
          todayNote: "auto-missed",
          todayStatus: "FULL",
        }),
      ).toBe("auto-missed");
      expect(
        resolveHabitEditableNote({
          todayIsAutoMissed: false,
          todayNote: "Krank gewesen",
          todayStatus: "MISSED",
        }),
      ).toBe("Krank gewesen");
      expect(
        resolveHabitEditableNote({
          todayIsAutoMissed: false,
          todayNote: "",
          todayStatus: null,
        }),
      ).toBe("");
    });

    it("handles Monday yesterday cross-week shift and human date formatting", () => {
      const monday = "2026-03-09";
      const sundayYesterday = shiftIsoDate(monday, -1);
      expect(sundayYesterday).toBe("2026-03-08");
      expect(currentIsoWeekId(sundayYesterday)).toBe("2026-W10");
      expect(getIsoWeekDates("2026-W11").includes(sundayYesterday)).toBe(false);

      expect(formatHumanIsoDate("2026-03-11", "de-DE")).toContain("11");
      expect(formatHumanIsoDate("2026-03-11", "en-US")).toContain("11");
      expect(formatHumanIsoDate("2026-03-11", "es-ES")).toContain("11");
    });
  });

  describe("M3 R5b WeeklyReview wizard helpers", () => {
    const sampleRates: WeeklySummary["habitRates"] = [
      {
        habitId: "HAB-01",
        name: "Focus",
        parentKr: "KR 1.1",
        completedCount: 4,
        fullCount: 4,
        mveCount: 0,
        targetDays: 5,
        ratePct: 80,
        needsDebug: false,
      },
      {
        habitId: "HAB-02",
        name: "Walk",
        parentKr: "KR 1.2",
        completedCount: 2,
        fullCount: 1,
        mveCount: 1,
        targetDays: 5,
        ratePct: 40,
        needsDebug: true,
      },
      {
        habitId: "HAB-03",
        name: "Reading",
        parentKr: "KR 2.1",
        completedCount: 3,
        fullCount: 3,
        mveCount: 0,
        targetDays: 5,
        ratePct: 70,
        needsDebug: false,
      },
    ];

    it("filters habits needing debug strictly below 70% and validates 5-char patches", () => {
      const needing = getHabitsNeedingDebug(sampleRates);
      expect(needing.map((h) => h.habitId)).toEqual(["HAB-02"]);

      expect(countValidReviewDiagnostics(needing, {})).toBe(0);
      expect(
        areReviewDiagnosticsValid(needing, {
          "HAB-02": { rootCause: "FRICTION", systemPatch: "  abcd  " },
        }),
      ).toBe(false);
      expect(
        areReviewDiagnosticsValid(needing, {
          "HAB-02": { rootCause: "FRICTION", systemPatch: "abcde" },
        }),
      ).toBe(true);
      expect(areReviewDiagnosticsValid([], {})).toBe(true);
    });

    it("computes step statuses and skips Step 2 when all habits >= 70%", () => {
      expect(resolveNextReviewStep(1, 0)).toBe(3);
      expect(resolveNextReviewStep(1, 2)).toBe(2);
      expect(resolveNextReviewStep(2, 0)).toBe(3);
      expect(resolveNextReviewStep(2, 2)).toBe(3);
      expect(resolveNextReviewStep(3, 0)).toBe(4);
      expect(resolveNextReviewStep(3, 2)).toBe(4);
      expect(resolveNextReviewStep(4, 0)).toBe(4);
      expect(resolvePrevReviewStep(4, 0)).toBe(3);
      expect(resolvePrevReviewStep(3, 0)).toBe(1);
      expect(resolvePrevReviewStep(3, 1)).toBe(2);
      expect(resolvePrevReviewStep(2, 0)).toBe(1);
      expect(resolvePrevReviewStep(1, 0)).toBe(1);

      expect(
        computeWeeklyReviewStepStatuses({
          activeStep: 3,
          habitsNeedingDebugCount: 1,
          allDiagnosticsValid: false,
          hasSavedReview: false,
        }),
      ).toEqual({
        1: "done",
        2: "attention",
        3: "active",
        4: "pending",
      });

      expect(
        computeWeeklyReviewStepStatuses({
          activeStep: 4,
          habitsNeedingDebugCount: 1,
          allDiagnosticsValid: true,
          hasSavedReview: true,
        }),
      ).toEqual({
        1: "done",
        2: "done",
        3: "done",
        4: "active",
      });
    });

    it("sorts patches descending and filters patches for the selected week", () => {
      const patches: SystemPatchItem[] = [
        {
          id: 1,
          weekId: "2026-W10",
          habitId: "HAB-01",
          rootCause: "FRICTION",
          systemPatch: "Earlier patch",
          status: "VERIFIED",
          createdAt: "2026-03-08T10:00:00Z",
          updatedAt: "2026-03-08T10:00:00Z",
        },
        {
          id: 3,
          weekId: "2026-W11",
          habitId: "HAB-02",
          rootCause: "ENERGY_COLLISION",
          systemPatch: "Newest patch",
          status: "OPEN",
          createdAt: "2026-03-15T10:00:00Z",
          updatedAt: "2026-03-15T10:00:00Z",
        },
        {
          id: 2,
          weekId: "2026-W11",
          habitId: "HAB-03",
          rootCause: "GOAL_CONFLICT",
          systemPatch: "Second patch",
          status: "APPLIED",
          createdAt: "2026-03-15T09:00:00Z",
          updatedAt: "2026-03-15T09:00:00Z",
        },
      ];
      expect(sortPatchesDescending(patches).map((p) => p.id)).toEqual([
        3, 2, 1,
      ]);
      expect(getWeekPatches(patches, "2026-W11").map((p) => p.id)).toEqual([
        3, 2,
      ]);
      expect(getWeekPatches(patches, "2026-W12")).toEqual([]);
    });

    it("counts skipped < 70% habits as resolved in review diagnostics validation", () => {
      const lowRates = [
        {
          habitId: "HAB-01",
          name: "Deep Work",
          parentKr: "KR 1.1",
          completedCount: 1,
          fullCount: 1,
          mveCount: 0,
          targetDays: 5,
          ratePct: 20,
          needsDebug: true,
        },
        {
          habitId: "HAB-02",
          name: "Run",
          parentKr: "KR 2.1",
          completedCount: 1,
          fullCount: 1,
          mveCount: 0,
          targetDays: 4,
          ratePct: 25,
          needsDebug: true,
        },
      ];

      expect(
        countValidReviewDiagnostics(
          lowRates,
          {
            "HAB-01": {
              rootCause: "FRICTION",
              systemPatch: "Prep desk the evening before.",
            },
          },
          {},
        ),
      ).toBe(1);
      expect(
        areReviewDiagnosticsValid(
          lowRates,
          {
            "HAB-01": {
              rootCause: "FRICTION",
              systemPatch: "Prep desk the evening before.",
            },
          },
          {},
        ),
      ).toBe(false);

      expect(
        countValidReviewDiagnostics(
          lowRates,
          {
            "HAB-01": {
              rootCause: "FRICTION",
              systemPatch: "Prep desk the evening before.",
            },
          },
          { "HAB-02": { skipped: true, reason: "Ankle recovery" } },
        ),
      ).toBe(2);
      expect(
        areReviewDiagnosticsValid(
          lowRates,
          {
            "HAB-01": {
              rootCause: "FRICTION",
              systemPatch: "Prep desk the evening before.",
            },
          },
          { "HAB-02": { skipped: true, reason: "Ankle recovery" } },
        ),
      ).toBe(true);
    });

    it("detects optional habit design details and safely removes habits including primary_invariant cleanup", () => {
      const emptyDesignHabit = {
        id: "HAB-99",
        name: "Drink Water",
        parent_kr: "KR 1.1",
        trigger: "   ",
        action: "",
        duration_min: 0,
        mve: "",
        weekly_target_days: 7,
        friction_design: "",
      };
      expect(hasHabitDesignDetails(emptyDesignHabit)).toBe(false);
      expect(
        hasHabitDesignDetails({ ...emptyDesignHabit, trigger: "After waking" }),
      ).toBe(true);
      expect(
        hasHabitDesignDetails({ ...emptyDesignHabit, mve: "One glass" }),
      ).toBe(true);

      const primaryHabitId =
        STARTER_SPEC.system_state.primary_invariant?.habit_id;
      expect(primaryHabitId).toBeDefined();
      if (primaryHabitId) {
        const afterRemovingPrimary = removeHabitFromSpec(
          STARTER_SPEC,
          primaryHabitId,
        );
        expect(
          afterRemovingPrimary.atomic_habits.some(
            (h) => h.id === primaryHabitId,
          ),
        ).toBe(false);
        expect(
          afterRemovingPrimary.system_state.primary_invariant,
        ).toBeUndefined();
      }

      const otherHabit = STARTER_SPEC.atomic_habits.find(
        (h) => h.id !== primaryHabitId,
      );
      expect(otherHabit).toBeDefined();
      if (otherHabit) {
        const afterRemovingOther = removeHabitFromSpec(
          STARTER_SPEC,
          otherHabit.id,
        );
        expect(
          afterRemovingOther.atomic_habits.some((h) => h.id === otherHabit.id),
        ).toBe(false);
        expect(afterRemovingOther.system_state.primary_invariant).toEqual(
          STARTER_SPEC.system_state.primary_invariant,
        );
      }
    });

    it("computes desktop Monday-Wednesday previous-week review nudge cleanly", () => {
      // Wednesday 2026-03-11 (2026-W11) -> previous week is 2026-W10 (ends 2026-03-08)
      expect(
        getUnreviewedPreviousWeekNudge({
          localTodayIso: "2026-03-11",
          userCreatedAt: "2026-02-01T10:00:00Z",
          reviews: [],
          isMobile: false,
        }),
      ).toBe("2026-W10");

      // Thursday 2026-03-12 -> null (Mon-Wed only)
      expect(
        getUnreviewedPreviousWeekNudge({
          localTodayIso: "2026-03-12",
          userCreatedAt: "2026-02-01T10:00:00Z",
          reviews: [],
          isMobile: false,
        }),
      ).toBeNull();

      // Mobile viewport -> null (reviews live on desktop)
      expect(
        getUnreviewedPreviousWeekNudge({
          localTodayIso: "2026-03-09",
          userCreatedAt: "2026-02-01T10:00:00Z",
          reviews: [],
          isMobile: true,
        }),
      ).toBeNull();

      // Registered after previous week ended -> null
      expect(
        getUnreviewedPreviousWeekNudge({
          localTodayIso: "2026-03-09",
          userCreatedAt: "2026-03-09T09:00:00Z",
          reviews: [],
          isMobile: false,
        }),
      ).toBeNull();

      // Already reviewed -> null
      const doneReview: WeeklyReviewRecord = {
        weekId: "2026-W10",
        submittedAt: "2026-03-09T08:00:00Z",
        payload: {
          weekId: "2026-W10",
          habitRates: [],
          diagnostics: [],
          skippedHabits: [],
          reflectionNote: "",
          recoveryCompleted: true,
        },
      };
      expect(
        getUnreviewedPreviousWeekNudge({
          localTodayIso: "2026-03-09",
          userCreatedAt: "2026-02-01T10:00:00Z",
          reviews: [doneReview],
          isMobile: false,
        }),
      ).toBeNull();
    });

    it("gates 30-second onboarding cleanly and generates valid SystemSpec across locales", () => {
      expect(
        shouldShowOnboarding({
          spec: STARTER_SPEC,
          specVersion: 1,
          dismissed: false,
        }),
      ).toBe(true);
      expect(
        shouldShowOnboarding({
          spec: STARTER_SPEC,
          specVersion: 2,
          dismissed: false,
        }),
      ).toBe(false);
      expect(
        shouldShowOnboarding({
          spec: {
            ...STARTER_SPEC,
            system_state: {
              ...STARTER_SPEC.system_state,
              cycle_id: "2026-Q4",
            },
          },
          specVersion: 1,
          dismissed: false,
        }),
      ).toBe(false);
      expect(
        shouldShowOnboarding({
          spec: STARTER_SPEC,
          specVersion: 1,
          dismissed: true,
        }),
      ).toBe(false);

      for (const locale of LocaleSchema.options satisfies readonly Locale[]) {
        const specMinimal = SystemSpecSchema.parse(
          buildOnboardingSpec({
            habits: [
              { name: "Daily Walk", weeklyTargetDays: 6 },
              { name: "Read", weeklyTargetDays: 5, durationMin: 20 },
            ],
            antiGoals: [],
            startDateIso: "2026-11-30",
            locale,
          }),
        );
        expect(specMinimal.system_state.cycle_id).toBe("2026-Q4");
        expect(specMinimal.system_state.primary_invariant).toBeUndefined();
        expect(specMinimal.weekly_schedule).toEqual([]);
        expect(specMinimal.anti_goals).toEqual([]);
        expect(specMinimal.atomic_habits).toHaveLength(2);

        const specWithAntiGoals = SystemSpecSchema.parse(
          buildOnboardingSpec({
            habits: [],
            antiGoals: [
              { target: "No phone in bed" },
              { target: "No snacks", rule: "After 21:00" },
            ],
            startDateIso: "2026-04-05",
            locale,
          }),
        );
        expect(specWithAntiGoals.system_state.cycle_id).toBe("2026-Q2");
        expect(specWithAntiGoals.atomic_habits).toHaveLength(1);
        expect(specWithAntiGoals.anti_goals).toHaveLength(2);

        const specWithTemplates = SystemSpecSchema.parse(
          buildOnboardingSpec({
            habits: [
              {
                name: "Deep Work",
                weeklyTargetDays: 5,
                durationMin: 45,
                mve: "10 min uninterrupted focus",
                trigger: "After morning coffee",
                action: "Work 45m without distractions",
                frictionDesign: "Put phone in another room",
              },
            ],
            antiGoals: [],
            startDateIso: "2026-12-01",
            locale,
          }),
        );
        expect(specWithTemplates.atomic_habits[0]).toMatchObject({
          mve: "10 min uninterrupted focus",
          trigger: "After morning coffee",
          action: "Work 45m without distractions",
          friction_design: "Put phone in another room",
        });
      }
    });

    it("applyPrimaryInvariantToSpec sets, updates, and cleanly removes primary_invariant without mutating input", () => {
      const baseWithoutPrimary: SystemSpec = applyPrimaryInvariantToSpec(
        STARTER_SPEC,
        null,
      );
      expect("primary_invariant" in baseWithoutPrimary.system_state).toBe(
        false,
      );
      expect(SystemSpecSchema.safeParse(baseWithoutPrimary).success).toBe(true);

      const targetHabit = STARTER_SPEC.atomic_habits[0];
      expect(targetHabit).toBeDefined();
      if (!targetHabit) return;

      const updatedSpec = applyPrimaryInvariantToSpec(baseWithoutPrimary, {
        habit_id: targetHabit.id,
        label: "Core Morning Habit",
        min_weekly: 4,
        target_weekly: Math.max(4, targetHabit.weekly_target_days),
      });
      expect("primary_invariant" in baseWithoutPrimary.system_state).toBe(
        false,
      );
      expect(updatedSpec.system_state.primary_invariant).toEqual({
        habit_id: targetHabit.id,
        label: "Core Morning Habit",
        min_weekly: 4,
        target_weekly: Math.max(4, targetHabit.weekly_target_days),
      });
      expect(SystemSpecSchema.safeParse(updatedSpec).success).toBe(true);

      const removedSpec = applyPrimaryInvariantToSpec(updatedSpec, null);
      expect("primary_invariant" in removedSpec.system_state).toBe(false);
      expect(removedSpec.system_state.primary_invariant).toBeUndefined();
      expect(SystemSpecSchema.safeParse(removedSpec).success).toBe(true);
    });

    it("applyOptimisticAntiGoalUpdate toggles breached state, adjusts breach count, and clears note on clean", () => {
      const baseDaily: GetDailyResponse = {
        date: "2026-12-01",
        weekId: "2026-W49",
        habits: [],
        antiGoals: [
          {
            id: "ANTI-01",
            target: "No late phone",
            rule: "Leave outside bedroom",
            breachedToday: false,
            todayNote: "",
          },
        ],
        weeklySummary: {
          weekId: "2026-W49",
          startDate: "2026-11-30",
          endDate: "2026-12-06",
          averageRatePct: 80,
          primaryInvariant: null,
          antiGoalBreaches: 0,
          habitRates: [],
        },
      };

      const breached = applyOptimisticAntiGoalUpdate(baseDaily, {
        logDate: "2026-12-01",
        antiGoalId: "ANTI-01",
        breached: true,
        note: "Scrolled 10m",
      });
      expect(baseDaily.antiGoals[0]?.breachedToday).toBe(false);
      expect(breached.antiGoals[0]).toMatchObject({
        breachedToday: true,
        todayNote: "Scrolled 10m",
      });
      expect(breached.weeklySummary.antiGoalBreaches).toBe(1);

      const noteUpdated = applyOptimisticAntiGoalUpdate(breached, {
        logDate: "2026-12-01",
        antiGoalId: "ANTI-01",
        breached: true,
        note: "Scrolled 20m",
      });
      expect(noteUpdated.antiGoals[0]?.todayNote).toBe("Scrolled 20m");
      expect(noteUpdated.weeklySummary.antiGoalBreaches).toBe(1);

      const cleaned = applyOptimisticAntiGoalUpdate(noteUpdated, {
        logDate: "2026-12-01",
        antiGoalId: "ANTI-01",
        breached: false,
        note: "",
      });
      expect(cleaned.antiGoals[0]).toMatchObject({
        breachedToday: false,
        todayNote: "",
      });
      expect(cleaned.weeklySummary.antiGoalBreaches).toBe(0);
    });
  });
});
