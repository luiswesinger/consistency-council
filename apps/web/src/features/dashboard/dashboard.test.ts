import {
  type AnalyticsOverview,
  type ExportBundle,
  STARTER_SPEC,
  stringifySpecYaml,
  type TrendPoint,
  type WeeklySummary,
} from "@coherence/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AnalyticsModal } from "./AnalyticsModal.js";
import {
  buildCurve14dModel,
  buildDonutSegments,
  buildTrendChartModel,
  compareKrId,
  sortObjectivesByPriority,
} from "./chart-math.js";
import {
  computeCyclePacing,
  formatIsoHumanDate,
  getIsoQuarter,
  getTodayInTimezone,
} from "./date-utils.js";
import { DASHBOARD_I18N, type DashboardCopy } from "./i18n.js";
import {
  buildExportFilename,
  parseImportFileContent,
} from "./import-export.js";
import { KpiStrip } from "./KpiStrip.js";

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

describe("Dashboard date & pacing helpers", () => {
  it("F1: computes cycle pacing boundaries and clamps 0..100", () => {
    expect(
      computeCyclePacing("2026-01-01", "2026-03-31", "2025-12-20"),
    ).toEqual({
      elapsedDays: 0,
      totalDays: 90,
      elapsedPct: 0,
    });
    expect(
      computeCyclePacing("2026-01-01", "2026-03-31", "2026-02-14"),
    ).toEqual({
      elapsedDays: 45,
      totalDays: 90,
      elapsedPct: 50,
    });
    expect(
      computeCyclePacing("2026-01-01", "2026-03-31", "2026-03-31"),
    ).toEqual({
      elapsedDays: 90,
      totalDays: 90,
      elapsedPct: 100,
    });
    expect(
      computeCyclePacing("2026-01-01", "2026-03-31", "2026-04-15"),
    ).toEqual({
      elapsedDays: 90,
      totalDays: 90,
      elapsedPct: 100,
    });
  });

  it("F5: resolves timezone-aware today across midnight boundaries with UTC fallback", () => {
    const fixedUtc = new Date("2026-03-29T23:30:00.000Z");
    expect(getTodayInTimezone("Europe/Berlin", fixedUtc)).toBe("2026-03-30");
    expect(getTodayInTimezone("America/New_York", fixedUtc)).toBe("2026-03-29");
    expect(getTodayInTimezone("Mars/Olympus", fixedUtc)).toBe("2026-03-29");
    expect(getIsoQuarter("2026-04-01")).toBe("Q2 2026");
    expect(formatIsoHumanDate("2026-02-14", "en")).toContain("2026");
  });
});

describe("Dashboard chart math & SVG guards", () => {
  it("F2: guards empty arrays, single-point curves, and zero-total donuts against NaN/Infinity", () => {
    const emptyTrend = buildTrendChartModel([]);
    expect(emptyTrend.isEmpty).toBe(true);
    expect(emptyTrend.bars).toEqual([]);
    expect(Number.isFinite(emptyTrend.thresholdY)).toBe(true);

    const singleTrend = buildTrendChartModel([
      {
        weekId: "2026-W01",
        averageRatePct: 80,
        primaryInvariantCount: null,
        patchCount: 0,
      },
    ]);
    expect(singleTrend.isEmpty).toBe(false);
    expect(singleTrend.bars[0]?.primaryInvariantCount).toBeNull();

    const emptyCurve = buildCurve14dModel([]);
    expect(emptyCurve.kind).toBe("empty");
    expect(Number.isFinite(emptyCurve.y70)).toBe(true);

    const singleCurve = buildCurve14dModel([
      { date: "2026-02-14", ratePct: 65, done: 2 },
    ]);
    expect(singleCurve.kind).toBe("single");
    if (singleCurve.kind === "single") {
      expect(Number.isFinite(singleCurve.point.x)).toBe(true);
      expect(Number.isFinite(singleCurve.point.y)).toBe(true);
    }

    const seriesCurve = buildCurve14dModel([
      { date: "2026-02-13", ratePct: 50, done: 1 },
      { date: "2026-02-14", ratePct: 100, done: 3 },
    ]);
    expect(seriesCurve.kind).toBe("series");
    if (seriesCurve.kind === "series") {
      expect(seriesCurve.linePath).not.toContain("NaN");
      expect(seriesCurve.areaPath).not.toContain("NaN");
    }

    const zeroDonut = buildDonutSegments({
      full: 0,
      mve: 0,
      missed: 0,
      total: 0,
    });
    expect(zeroDonut.total).toBe(0);
    expect(zeroDonut.successPct).toBe(0);
    expect(zeroDonut.segments).toEqual([]);

    const mixedDonut = buildDonutSegments({
      full: 6,
      mve: 2,
      missed: 2,
      total: 10,
    });
    expect(mixedDonut.successPct).toBe(80);
    expect(mixedDonut.segments).toHaveLength(3);
  });

  it("F3: scales trend chart cleanly for 13+ weeks without horizontal overflow", () => {
    const trends: TrendPoint[] = Array.from({ length: 16 }, (_, i) => ({
      weekId: `2026-W${String(i + 1).padStart(2, "0")}`,
      averageRatePct: i % 2 === 0 ? 75 : 62.5,
      primaryInvariantCount: i === 5 ? null : 3,
      patchCount: i % 3 === 0 ? 1 : 0,
    }));

    const model = buildTrendChartModel(trends);
    expect(model.isEmpty).toBe(false);
    expect(model.bars).toHaveLength(16);
    expect(model.width).toBeGreaterThan(600);
    for (const bar of model.bars) {
      expect(bar.x).toBeGreaterThanOrEqual(model.plotLeft);
      expect(bar.x + bar.width).toBeLessThanOrEqual(model.width);
      expect(Number.isFinite(bar.y)).toBe(true);
    }
    expect(model.bars[5]?.primaryInvariantCount).toBeNull();
    expect(model.thresholdY).toBeGreaterThan(model.plotTop);
    expect(model.thresholdY).toBeLessThan(model.plotBottom);
  });

  it("sorts objectives by priority and KRs numerically", () => {
    expect(["KR 1.10", "KR 1.2", "KR 1.1"].sort(compareKrId)).toEqual([
      "KR 1.1",
      "KR 1.2",
      "KR 1.10",
    ]);
    const sorted = sortObjectivesByPriority([
      { id: "O3", priority: 3 },
      { id: "O1", priority: 1 },
      { id: "O2", priority: 2 },
    ]);
    expect(sorted.map((o) => o.id)).toEqual(["O1", "O2", "O3"]);
  });
});

describe("Dashboard i18n & import/export parsing", () => {
  it("F4: ensures complete non-empty i18n parity across de, en, es", () => {
    const deKeys = collectKeys(DASHBOARD_I18N.de).sort();
    for (const locale of ["de", "en", "es"] as const) {
      const dict: DashboardCopy = DASHBOARD_I18N[locale];
      expect(collectKeys(dict).sort()).toEqual(deKeys);
      const strings = collectLeafStrings(dict);
      expect(strings.every((s) => s.trim().length > 0)).toBe(true);
    }
  });

  it("validates v2 ExportBundle, LegacyPrototypeExport, YAML specs, and malformed inputs", () => {
    const v2Bundle: ExportBundle = {
      exportVersion: "2.0",
      exportedAt: "2026-02-15T12:00:00.000Z",
      spec: STARTER_SPEC,
      dailyLogs: [],
      antiGoalLogs: [],
      weeklyReviews: [],
      systemPatches: [],
    };
    const v2Res = parseImportFileContent(
      "backup.json",
      JSON.stringify(v2Bundle),
    );
    expect(v2Res.ok).toBe(true);
    if (v2Res.ok) {
      expect(v2Res.format).toBe("v2");
      expect(v2Res.payload.mode).toBe("replace_all");
    }

    const legacyRes = parseImportFileContent(
      "legacy.json",
      JSON.stringify({
        profile_id: "default",
        schema_version: 1,
        spec: STARTER_SPEC,
        daily_logs: [],
        anti_goal_logs: [],
        weekly_reviews: [],
        system_patches: [],
      }),
    );
    expect(legacyRes.ok).toBe(true);
    if (legacyRes.ok) {
      expect(legacyRes.format).toBe("legacy");
    }

    const yamlRes = parseImportFileContent(
      "spec.yaml",
      stringifySpecYaml(STARTER_SPEC),
    );
    expect(yamlRes.ok).toBe(true);
    if (yamlRes.ok) {
      expect(yamlRes.format).toBe("yaml");
      expect(yamlRes.payload.mode).toBe("spec_yaml_only");
    }

    expect(parseImportFileContent("empty.json", "   ")).toEqual({
      ok: false,
      errorKey: "emptyFile",
    });
    expect(parseImportFileContent("notes.txt", "hello")).toEqual({
      ok: false,
      errorKey: "unsupportedExtension",
    });
    expect(parseImportFileContent("bad.json", "{not-json")).toEqual({
      ok: false,
      errorKey: "invalidJson",
    });
    expect(buildExportFilename("alice.smith", "2026-02-15")).toBe(
      "coherence-backup-alice_smith-2026-02-15.json",
    );
  });
});

describe("Dashboard SSR component smoke tests", () => {
  it("renders KpiStrip with dynamic primaryInvariant and with primaryInvariant: null without hardcoding HAB-07", () => {
    const withInvariant: WeeklySummary = {
      weekId: "2026-W07",
      startDate: "2026-02-09",
      endDate: "2026-02-15",
      averageRatePct: 82.5,
      primaryInvariant: {
        label: "Movement",
        habitId: "HAB-01",
        completedCount: 3,
        minWeekly: 2,
        targetWeekly: 3,
        invariantOk: true,
      },
      antiGoalBreaches: 0,
      habitRates: [],
    };
    const htmlWithInv = renderToStaticMarkup(
      createElement(KpiStrip, {
        weeklySummary: withInvariant,
        openPatchesCount: 1,
        locale: "en",
      }),
    );
    expect(htmlWithInv).toContain("82.5%");
    expect(htmlWithInv).toContain("Movement (Min. 2)");
    expect(htmlWithInv).toContain("3 / 3");
    expect(htmlWithInv).not.toContain("HAB-07");
    expect(htmlWithInv).not.toContain("/ 4");

    const withoutInvariant: WeeklySummary = {
      ...withInvariant,
      primaryInvariant: null,
      antiGoalBreaches: 2,
    };
    const htmlWithoutInv = renderToStaticMarkup(
      createElement(KpiStrip, {
        weeklySummary: withoutInvariant,
        openPatchesCount: 0,
        locale: "en",
      }),
    );
    expect(htmlWithoutInv).toContain("2 breaches");
  });

  it("renders AnalyticsModal cleanly for empty and populated overviews", () => {
    const emptyOverview: AnalyticsOverview = {
      quality: { full: 0, mve: 0, missed: 0, total: 0 },
      byObjective: [],
      last14Days: [],
      habitRanking: [],
    };
    const htmlEmpty = renderToStaticMarkup(
      createElement(AnalyticsModal, {
        open: true,
        onClose: () => {},
        overview: emptyOverview,
        locale: "en",
      }),
    );
    expect(htmlEmpty).toContain("System Analytics");
    expect(htmlEmpty).toContain("No 14-day history available yet.");

    const populatedOverview: AnalyticsOverview = {
      quality: { full: 4, mve: 1, missed: 1, total: 6 },
      byObjective: [
        {
          id: "O1",
          title: "Health & Energy",
          priority: 1,
          count: 5,
          sharePct: 100,
        },
      ],
      last14Days: [
        { date: "2026-02-14", ratePct: 50, done: 1 },
        { date: "2026-02-15", ratePct: 100, done: 3 },
      ],
      habitRanking: [
        { id: "HAB-01", name: "Workout", done: 5, logged: 6, ratePct: 83.3 },
      ],
    };
    const htmlPopulated = renderToStaticMarkup(
      createElement(AnalyticsModal, {
        open: true,
        onClose: () => {},
        overview: populatedOverview,
        locale: "en",
      }),
    );
    expect(htmlPopulated).toContain("83.3%");
    expect(htmlPopulated).toContain("Workout");
    expect(htmlPopulated).not.toContain("NaN");
    expect(htmlPopulated).not.toContain(
      DASHBOARD_I18N.en.analytics.objectiveTitle,
    );
    expect(htmlPopulated).toContain("lg:col-span-2");

    const htmlAdvanced = renderToStaticMarkup(
      createElement(AnalyticsModal, {
        open: true,
        onClose: () => {},
        overview: populatedOverview,
        locale: "en",
        advancedMode: true,
      }),
    );
    expect(htmlAdvanced).toContain(DASHBOARD_I18N.en.analytics.objectiveTitle);
    expect(htmlAdvanced).toContain("O1: Health &amp; Energy");
    expect(htmlAdvanced).not.toContain("lg:col-span-2");
    expect(htmlAdvanced).toContain('data-analytics-sheet="true"');
    expect(htmlAdvanced).toContain('data-analytics-body="true"');
    expect(htmlAdvanced).toContain('data-analytics-close="top"');
    expect(htmlAdvanced).toContain('data-analytics-close="bottom"');
    expect(htmlAdvanced).toContain("flex-col overflow-hidden");
    expect(htmlAdvanced).toContain("100dvh");
    expect(htmlAdvanced).toContain("overscroll-contain");
  });
});
