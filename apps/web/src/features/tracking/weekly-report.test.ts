import { LocaleSchema, type WeeklyReviewReport } from "@coherence/contracts";
import { describe, expect, it } from "vitest";
import { DAY_LABELS, getTrackingCopy } from "./tracking-i18n.js";
import {
  buildWeeklyReportPrintHtml,
  escapeHtml,
  formatDurationHuman,
  formatIsoDateWeekdayShort,
  formatWeeklyReviewMessage,
} from "./weekly-report.js";

function makeSampleReport(): WeeklyReviewReport {
  return {
    weekId: "2026-W11",
    startDate: "2026-03-09",
    endDate: "2026-03-15",
    submittedAt: "2026-03-15T19:00:00.000Z",
    cycleId: "CYCLE-Q1",
    averageRatePct: 60,
    activeAverageRatePct: 80,
    previousWeekRatePct: 50,
    rateDeltaPct: 10,
    totalCompleted: 5,
    totalFull: 4,
    totalMve: 1,
    totalMissed: 2,
    totalDurationMin: 185,
    mveSharePct: 20,
    primaryInvariant: {
      label: "Movement",
      habitId: "HAB-01",
      completedCount: 4,
      minWeekly: 2,
      targetWeekly: 5,
      invariantOk: true,
    },
    recoveryCompleted: true,
    reflectionNote: "Solid deep work morning protection.",
    habits: [
      {
        habitId: "HAB-01",
        name: "Deep Work Morning",
        parentKr: "KR 1.1",
        objectiveTitle: "Ship Product",
        completedCount: 4,
        fullCount: 3,
        mveCount: 1,
        missedCount: 0,
        targetDays: 5,
        ratePct: 80,
        totalDurationMin: 185,
        weekDays: ["FULL", "FULL", "MVE", "FULL", null, null, null],
        skipped: false,
        skipReason: "",
        diagnostic: null,
        notes: [
          {
            logDate: "2026-03-09",
            status: "FULL",
            durationMin: 60,
            note: "Finished architecture spec",
          },
          {
            logDate: "2026-03-11",
            status: "MVE",
            durationMin: 20,
            note: "Short block between calls",
          },
        ],
      },
      {
        habitId: "HAB-02",
        name: "Strength Training",
        parentKr: "KR 2.1",
        objectiveTitle: "Health",
        completedCount: 1,
        fullCount: 1,
        mveCount: 0,
        missedCount: 2,
        targetDays: 4,
        ratePct: 25,
        totalDurationMin: 0,
        weekDays: ["FULL", null, "MISSED", "MISSED", null, null, null],
        skipped: true,
        skipReason: "Travel & mild cold",
        diagnostic: null,
        notes: [],
      },
      {
        habitId: "HAB-03",
        name: "Evening Mobility",
        parentKr: "KR 2.2",
        objectiveTitle: "Health",
        completedCount: 2,
        fullCount: 2,
        mveCount: 0,
        missedCount: 3,
        targetDays: 5,
        ratePct: 40,
        totalDurationMin: 30,
        weekDays: ["FULL", "MISSED", "FULL", "MISSED", "MISSED", null, null],
        skipped: false,
        skipReason: "",
        diagnostic: {
          habitId: "HAB-03",
          rootCause: "FRICTION",
          systemPatch: "Lay out mat right after dinner",
        },
        notes: [
          {
            logDate: "2026-03-10",
            status: "MISSED",
            durationMin: null,
            note: "Skipped due to late call",
          },
        ],
      },
    ],
    skippedHabits: [{ habitId: "HAB-02", reason: "Travel & mild cold" }],
    breaches: [
      {
        logDate: "2026-03-12",
        antiGoalId: "ANTI-01",
        target: "No phone in bed",
        rule: "Phone docked in living room by 22:00",
        note: "Answered urgent late message",
      },
    ],
    patches: [],
  };
}

describe("weekly-report formatter & A4 PDF builder", () => {
  it("formats durations concisely", () => {
    expect(formatDurationHuman(0)).toBe("0m");
    expect(formatDurationHuman(-5)).toBe("0m");
    expect(formatDurationHuman(45)).toBe("45m");
    expect(formatDurationHuman(120)).toBe("2h");
    expect(formatDurationHuman(185)).toBe("3h 5m");
  });

  it("formats ISO dates as localized short weekday names in UTC", () => {
    expect(formatIsoDateWeekdayShort("2026-03-09", "de")).toBe("Mo");
    expect(formatIsoDateWeekdayShort("2026-03-12", "de")).toBe("Do");
    expect(formatIsoDateWeekdayShort("2026-03-15", "de")).toBe("So");

    expect(formatIsoDateWeekdayShort("2026-03-09", "en")).toBe("Mon");
    expect(formatIsoDateWeekdayShort("2026-03-12", "en")).toBe("Thu");
    expect(formatIsoDateWeekdayShort("2026-03-15", "en")).toBe("Sun");

    expect(formatIsoDateWeekdayShort("2026-03-09", "es")).toBe("Lun");
    expect(formatIsoDateWeekdayShort("2026-03-12", "es")).toBe("Jue");
    expect(formatIsoDateWeekdayShort("2026-03-15", "es")).toBe("Dom");
  });

  it("formats minimalist copyable weekly summary message with weekday abbreviations, grouped anti-goal breaches, habit notes, patches, skipped habits, and reflection across all locales", () => {
    const baseReport = makeSampleReport();
    const report: WeeklyReviewReport = {
      ...baseReport,
      breaches: [
        {
          logDate: "2026-03-15",
          antiGoalId: "ANTI-02",
          target: "Instagram",
          rule: "Max 15 min/day",
          note: "",
        },
        {
          logDate: "2026-03-09",
          antiGoalId: "ANTI-02",
          target: "Instagram",
          rule: "Max 15 min/day",
          note: "",
        },
        {
          logDate: "2026-03-12",
          antiGoalId: "ANTI-02",
          target: "Instagram",
          rule: "Max 15 min/day",
          note: "",
        },
        ...baseReport.breaches,
      ],
    };

    for (const locale of LocaleSchema.options) {
      const copy = getTrackingCopy(locale);
      const [mon, tue, wed, thu, , , sun] = DAY_LABELS[locale];
      const msg = formatWeeklyReviewMessage(report, locale);
      expect(msg).toContain(
        "# 2026-W11 (2026-03-09 – 2026-03-15) — 60% (+10%)",
      );
      expect(msg).toContain(`## ${copy.review.reportMsgStrongTitle}`);
      expect(msg).toContain("Deep Work Morning");
      expect(msg).toContain(`  - ${mon}: Finished architecture spec`);
      expect(msg).toContain(`  - ${wed}: Short block between calls`);
      expect(msg).toContain(`## ${copy.review.reportMsgWeakTitle}`);
      expect(msg).toContain("Evening Mobility");
      expect(msg).toContain(
        `${copy.review.reportMsgPatchPrefix}: Lay out mat right after dinner`,
      );
      expect(msg).toContain(`  - ${tue}: Skipped due to late call`);
      expect(msg).toContain(`## ${copy.review.skippedCountLabel}`);
      expect(msg).toContain("- **Strength Training** — Travel & mild cold");
      expect(msg).toContain(`## ${copy.review.reportMsgBreachesTitle}`);
      expect(msg).toContain(
        `- **Instagram-${copy.review.reportMsgBreachLabel}:** ${mon}, ${thu}, ${sun}`,
      );
      expect(msg).toContain(
        `- **No phone in bed-${copy.review.reportMsgBreachLabel}:** ${thu}`,
      );
      expect(msg).toContain(`  - ${thu}: Answered urgent late message`);
      expect(msg).toContain(`## ${copy.review.reportMsgReflectionTitle}`);
      expect(msg).toContain("Solid deep work morning protection.");

      // Minimalist message excludes numeric MM-DD dates, boilerplate & internal IDs
      expect(msg).not.toContain("03-09:");
      expect(msg).not.toContain("03-10:");
      expect(msg).not.toContain("03-11:");
      expect(msg).not.toContain("(03-12)");
      expect(msg).not.toContain("CYCLE-Q1");
      expect(msg).not.toContain("HAB-01");
      expect(msg).not.toContain("KR 1.1");
      expect(msg).not.toContain("ANTI-01");
      expect(msg).not.toContain("3h 5m");
      expect(msg).not.toContain(copy.kpi.primaryInvariant);
      expect(msg).not.toContain(copy.review.recapRecoveryTitle);
      expect(msg).not.toContain("[FULL, 60m]");
    }

    const deMsg = formatWeeklyReviewMessage(report, "de");
    expect(deMsg).toContain("- **Instagram-Breaches:** Mo, Do, So");
  });

  it("omits empty sections, empty habit notes, and empty breach notes from both copyable message and PDF HTML", () => {
    const copyEn = getTrackingCopy("en");
    const baseReport = makeSampleReport();
    const firstHabit = baseReport.habits[0];
    if (!firstHabit) {
      throw new Error("Expected sample habit");
    }
    const cleanReport: WeeklyReviewReport = {
      ...baseReport,
      skippedHabits: [],
      breaches: [],
      reflectionNote: "",
      habits: [
        {
          ...firstHabit,
          notes: [],
        },
      ],
    };

    const msg = formatWeeklyReviewMessage(cleanReport, "en");
    expect(msg).toContain("- **Deep Work Morning** — 80% (4/5)");
    expect(msg).not.toContain("No manual habit notes");
    expect(msg).not.toContain("Zero anti-goal breaches");
    expect(msg).not.toContain("No reflection note");
    expect(msg).not.toContain(copyEn.review.reportMsgBreachesTitle);
    expect(msg).not.toContain(copyEn.review.reportMsgReflectionTitle);
    expect(msg).not.toContain(copyEn.review.reportMsgWeakTitle);
    expect(msg).not.toContain(`## ${copyEn.review.skippedCountLabel}`);
    expect(msg).not.toContain("Mon:");
    expect(msg).not.toContain("03-09:");

    const html = buildWeeklyReportPrintHtml(cleanReport, "en", "Alex");
    expect(html).not.toContain("No manual habit notes");
    expect(html).not.toContain("Zero anti-goal breaches");
    expect(html).not.toContain("No reflection note");
    expect(html).not.toContain(copyEn.review.notesSectionTitle);
    expect(html).not.toContain(copyEn.review.breachesSectionTitle);
    expect(html).not.toContain(copyEn.review.reflectionLabel);

    const emptyNotesReport: WeeklyReviewReport = {
      ...cleanReport,
      habits: [
        {
          ...firstHabit,
          notes: [
            {
              logDate: "2026-03-09",
              status: "FULL",
              durationMin: 60,
              note: "   ",
            },
          ],
        },
      ],
      breaches: [
        {
          logDate: "2026-03-12",
          antiGoalId: "ANTI-01",
          target: "No phone in bed",
          rule: "Dock at 22:00",
          note: "",
        },
      ],
    };

    const emptyNoteMsg = formatWeeklyReviewMessage(emptyNotesReport, "en");
    expect(emptyNoteMsg).toContain("- **No phone in bed-Breaches:** Thu");
    expect(emptyNoteMsg).not.toContain("  - Thu:");
    expect(emptyNoteMsg).not.toContain("No breach note recorded");
    expect(emptyNoteMsg).not.toContain("Mon:");
    expect(emptyNoteMsg).not.toContain("03-09:");

    const emptyNoteHtml = buildWeeklyReportPrintHtml(
      emptyNotesReport,
      "en",
      "Alex",
    );
    expect(emptyNoteHtml).toContain("No phone in bed");
    expect(emptyNoteHtml).not.toContain("No breach note recorded");
    expect(emptyNoteHtml).not.toContain(copyEn.review.notesSectionTitle);
  });

  it("builds print-ready A4 HTML with inline SVG bar chart, matrix, notes, breaches, and strict HTML escaping", () => {
    const baseReport = makeSampleReport();
    const firstHabit = baseReport.habits[0];
    if (!firstHabit) {
      throw new Error("Expected sample habit");
    }
    const xssReport: WeeklyReviewReport = {
      ...baseReport,
      reflectionNote: '<script>alert("xss")</script>',
      habits: [
        {
          ...firstHabit,
          notes: [
            {
              logDate: "2026-03-09",
              status: "FULL",
              durationMin: 45,
              note: '<img src=x onerror="steal()">',
            },
          ],
        },
      ],
      breaches: [
        {
          logDate: "2026-03-12",
          antiGoalId: "ANTI-01",
          target: "No <b>late</b> phone",
          rule: "Dock at 22:00",
          note: 'Checked "alerts" <after> midnight',
        },
      ],
    };

    const html = buildWeeklyReportPrintHtml(xssReport, "en", "Luis <Admin>");
    expect(html).toContain("@page { size: A4; margin: 14mm; }");
    expect(html).toContain("<svg");
    expect(html).toContain("70%");
    expect(html).toContain("Consistency-Council-Report-2026-W11");
    expect(html).toContain(escapeHtml("Luis <Admin>"));
    expect(html).toContain(escapeHtml('<script>alert("xss")</script>'));
    expect(html).toContain(escapeHtml('<img src=x onerror="steal()">'));
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x");
  });
});
