import type { IsoDate, Locale } from "@coherence/contracts";
import { LOCALE_TAGS } from "../../lib/i18n.js";

const MS_PER_DAY = 86_400_000;

function parseIsoUtcMs(isoDate: IsoDate): number {
  const parts = isoDate.split("-");
  const year = Number(parts[0] ?? 1970);
  const month = Number(parts[1] ?? 1);
  const day = Number(parts[2] ?? 1);
  return Date.UTC(year, month - 1, day);
}

export function getTodayInTimezone(
  timeZone = "UTC",
  now: Date = new Date(),
): IsoDate {
  const formatWithZone = (tz: string): IsoDate => {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.formatToParts(now);
    const year = parts.find((p) => p.type === "year")?.value ?? "1970";
    const month = parts.find((p) => p.type === "month")?.value ?? "01";
    const day = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${year}-${month}-${day}`;
  };

  try {
    return formatWithZone(timeZone);
  } catch {
    return formatWithZone("UTC");
  }
}

export function diffDaysIso(startIso: IsoDate, endIso: IsoDate): number {
  return Math.round(
    (parseIsoUtcMs(endIso) - parseIsoUtcMs(startIso)) / MS_PER_DAY,
  );
}

export function getIsoQuarter(isoDate: IsoDate): string {
  const parts = isoDate.split("-");
  const year = parts[0] ?? "2026";
  const month = Number(parts[1] ?? 1);
  const quarter = Math.min(4, Math.max(1, Math.ceil(month / 3)));
  return `Q${quarter} ${year}`;
}

export interface CyclePacing {
  elapsedDays: number;
  totalDays: number;
  elapsedPct: number;
}

export function computeCyclePacing(
  startDate: IsoDate,
  endDate: IsoDate,
  refDate: IsoDate,
): CyclePacing | null {
  const rawTotal = diffDaysIso(startDate, endDate) + 1;
  if (!Number.isFinite(rawTotal) || rawTotal <= 0) {
    return null;
  }
  const totalDays = Math.max(1, rawTotal);

  if (refDate < startDate) {
    return { elapsedDays: 0, totalDays, elapsedPct: 0 };
  }
  if (refDate >= endDate) {
    return { elapsedDays: totalDays, totalDays, elapsedPct: 100 };
  }

  const elapsedDays = Math.min(
    totalDays,
    Math.max(1, diffDaysIso(startDate, refDate) + 1),
  );
  const elapsedPct = Math.min(
    100,
    Math.max(0, Math.round((elapsedDays / totalDays) * 1000) / 10),
  );
  return { elapsedDays, totalDays, elapsedPct };
}

export function formatIsoHumanDate(
  isoDateOrTimestamp: string,
  locale: Locale,
  timeZone = "UTC",
): string {
  const datePart = isoDateOrTimestamp.slice(0, 10);
  if (
    /^\d{4}-\d{2}-\d{2}$/.test(datePart) &&
    isoDateOrTimestamp.length === 10
  ) {
    const dt = new Date(parseIsoUtcMs(datePart));
    return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
      timeZone: "UTC",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(dt);
  }
  const parsed = new Date(isoDateOrTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return isoDateOrTimestamp;
  }
  try {
    return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
      timeZone,
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(parsed);
  } catch {
    return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
      timeZone: "UTC",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(parsed);
  }
}
