import type { AnalyticsOverview, TrendPoint } from "@coherence/contracts";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export interface TrendBarPoint {
  weekId: string;
  shortLabel: string;
  x: number;
  y: number;
  width: number;
  height: number;
  averageRatePct: number;
  primaryInvariantCount: number | null;
  patchCount: number;
  meetsThreshold: boolean;
}

export interface TrendChartModel {
  isEmpty: boolean;
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  thresholdY: number;
  bars: TrendBarPoint[];
}

export function buildTrendChartModel(trends: TrendPoint[]): TrendChartModel {
  const height = 176;
  const plotLeft = 40;
  const plotTop = 18;
  const plotBottom = 138;
  const plotHeight = plotBottom - plotTop;
  const barWidth = 30;
  const step = 56;
  const width = Math.max(600, plotLeft + 24 + trends.length * step);
  const plotRight = width - 16;
  const thresholdY = plotTop + plotHeight * (1 - 0.7);

  if (trends.length === 0) {
    return {
      isEmpty: true,
      width,
      height,
      plotLeft,
      plotRight,
      plotTop,
      plotBottom,
      thresholdY,
      bars: [],
    };
  }

  const bars: TrendBarPoint[] = trends.map((pt, index) => {
    const pct = clamp(pt.averageRatePct, 0, 100);
    const barHeight = Math.max(2, (pct / 100) * plotHeight);
    const x = plotLeft + 12 + index * step;
    const y = plotBottom - barHeight;
    const weekMatch = /W\d{2}$/.exec(pt.weekId);
    const shortLabel = weekMatch ? weekMatch[0] : pt.weekId;

    return {
      weekId: pt.weekId,
      shortLabel,
      x,
      y,
      width: barWidth,
      height: barHeight,
      averageRatePct: round1(pct),
      primaryInvariantCount: pt.primaryInvariantCount,
      patchCount: pt.patchCount,
      meetsThreshold: pct >= 70,
    };
  });

  return {
    isEmpty: false,
    width,
    height,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    thresholdY,
    bars,
  };
}

export interface DonutSegment {
  key: "full" | "mve" | "missed";
  count: number;
  pct: number;
  dashArray: string;
  dashOffset: number;
}

export interface DonutModel {
  total: number;
  radius: number;
  circumference: number;
  successPct: number;
  segments: DonutSegment[];
}

export function buildDonutSegments(
  quality: AnalyticsOverview["quality"],
): DonutModel {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const total = Math.max(0, quality.total);

  if (total === 0) {
    return {
      total: 0,
      radius,
      circumference,
      successPct: 0,
      segments: [],
    };
  }

  const entries: Array<{ key: "full" | "mve" | "missed"; count: number }> = [
    { key: "full", count: Math.max(0, quality.full) },
    { key: "mve", count: Math.max(0, quality.mve) },
    { key: "missed", count: Math.max(0, quality.missed) },
  ];

  let consumed = 0;
  const segments: DonutSegment[] = [];

  for (const entry of entries) {
    const ratio = entry.count / total;
    const arc = ratio * circumference;
    const pct = round1(ratio * 100);
    segments.push({
      key: entry.key,
      count: entry.count,
      pct,
      dashArray: `${arc} ${Math.max(0, circumference - arc)}`,
      dashOffset: -consumed,
    });
    consumed += arc;
  }

  const successPct = round1(
    clamp(((quality.full + quality.mve) / total) * 100, 0, 100),
  );

  return {
    total,
    radius,
    circumference,
    successPct,
    segments,
  };
}

export interface Curve14dPoint {
  date: string;
  shortDate: string;
  ratePct: number;
  done: number;
  x: number;
  y: number;
}

export type Curve14dModel =
  | {
      kind: "empty";
      width: number;
      height: number;
      plotTop: number;
      plotBottom: number;
      y70: number;
    }
  | {
      kind: "single";
      width: number;
      height: number;
      plotTop: number;
      plotBottom: number;
      y70: number;
      point: Curve14dPoint;
    }
  | {
      kind: "series";
      width: number;
      height: number;
      plotTop: number;
      plotBottom: number;
      y70: number;
      linePath: string;
      areaPath: string;
      points: Curve14dPoint[];
    };

export function buildCurve14dModel(
  days: AnalyticsOverview["last14Days"],
): Curve14dModel {
  const width = 560;
  const height = 160;
  const padLeft = 34;
  const padRight = 18;
  const plotTop = 16;
  const plotBottom = 132;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = plotBottom - plotTop;
  const y70 = plotTop + plotHeight * (1 - 0.7);

  if (days.length === 0) {
    return { kind: "empty", width, height, plotTop, plotBottom, y70 };
  }

  const toPoint = (
    item: AnalyticsOverview["last14Days"][number],
    x: number,
  ): Curve14dPoint => {
    const pct = clamp(item.ratePct, 0, 100);
    const y = plotTop + plotHeight * (1 - pct / 100);
    return {
      date: item.date,
      shortDate: item.date.slice(5),
      ratePct: round1(pct),
      done: item.done,
      x,
      y,
    };
  };

  if (days.length === 1) {
    const first = days[0];
    if (!first) {
      return { kind: "empty", width, height, plotTop, plotBottom, y70 };
    }
    return {
      kind: "single",
      width,
      height,
      plotTop,
      plotBottom,
      y70,
      point: toPoint(first, padLeft + plotWidth / 2),
    };
  }

  const denominator = days.length - 1;
  const points: Curve14dPoint[] = days.map((item, idx) =>
    toPoint(item, padLeft + (idx / denominator) * plotWidth),
  );

  const firstPt = points[0];
  const lastPt = points[points.length - 1];
  if (!firstPt || !lastPt) {
    return { kind: "empty", width, height, plotTop, plotBottom, y70 };
  }

  const linePath = points
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`,
    )
    .join(" ");
  const areaPath = `${linePath} L${lastPt.x.toFixed(1)},${plotBottom.toFixed(1)} L${firstPt.x.toFixed(1)},${plotBottom.toFixed(1)} Z`;

  return {
    kind: "series",
    width,
    height,
    plotTop,
    plotBottom,
    y70,
    linePath,
    areaPath,
    points,
  };
}

export function compareKrId(a: string, b: string): number {
  const matchA = /(\d+)\.(\d+)/.exec(a);
  const matchB = /(\d+)\.(\d+)/.exec(b);
  if (matchA && matchB) {
    const majDiff = Number(matchA[1]) - Number(matchB[1]);
    if (majDiff !== 0) {
      return majDiff;
    }
    return Number(matchA[2]) - Number(matchB[2]);
  }
  return a.localeCompare(b);
}

export function sortObjectivesByPriority<
  T extends { priority: number; id: string },
>(objectives: readonly T[]): T[] {
  return [...objectives].sort(
    (a, b) => a.priority - b.priority || a.id.localeCompare(b.id),
  );
}
