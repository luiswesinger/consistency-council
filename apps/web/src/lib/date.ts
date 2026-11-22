import type { IsoDate } from "@coherence/contracts";

export function todayIsoDate(): IsoDate {
  return new Date().toISOString().slice(0, 10);
}

export function shiftIsoDate(isoDate: IsoDate, deltaDays: number): IsoDate {
  const parts = isoDate.split("-").map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function formatHumanDate(isoDate: IsoDate, localeTag: string): string {
  const parts = isoDate.split("-").map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const dt = new Date(year, month - 1, day);
  return dt.toLocaleDateString(localeTag, {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}
