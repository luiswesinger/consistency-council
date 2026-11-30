import type { Locale, WeeklySummary } from "@coherence/contracts";
import type { ReactNode } from "react";
import { getDashboardCopy, useDashboardI18n } from "./i18n.js";
import { useDashboardKpis } from "./use-dashboard.js";

export interface KpiStripProps {
  weeklySummary?: WeeklySummary | null;
  openPatchesCount?: number;
  locale?: Locale;
  isLoading?: boolean;
  rightSlot?: ReactNode;
}

interface KpiStripContentProps {
  weeklySummary: WeeklySummary | null;
  openPatchesCount: number;
  locale: Locale;
  isLoading: boolean;
  rightSlot?: ReactNode;
}

function KpiStripContent({
  weeklySummary,
  openPatchesCount,
  locale,
  isLoading,
  rightSlot,
}: KpiStripContentProps) {
  const copy = getDashboardCopy(locale);

  const avgRate = weeklySummary?.averageRatePct ?? null;
  const rateColor =
    avgRate === null ? "text-muted" : avgRate >= 70 ? "text-ok" : "text-warn";

  const invariant = weeklySummary?.primaryInvariant ?? null;
  const invariantColor =
    invariant === null
      ? (weeklySummary?.antiGoalBreaches ?? 0) === 0
        ? "text-ok"
        : "text-bad"
      : invariant.invariantOk
        ? "text-ok"
        : "text-bad";

  const patchColor = openPatchesCount === 0 ? "text-ok" : "text-warn";

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="glass-surface rounded-2xl p-4">
        <div className="text-xs font-medium tracking-wide text-muted uppercase">
          {copy.kpi.weeklyRateTitle}
        </div>
        <div className={`mt-1.5 text-2xl font-bold tabular-nums ${rateColor}`}>
          {isLoading ? "…" : avgRate !== null ? `${avgRate.toFixed(1)}%` : "—"}
        </div>
        <div className="mt-1 text-xs text-muted">
          {weeklySummary ? weeklySummary.weekId : copy.kpi.weeklyRateHint}
        </div>
      </div>

      <div className="glass-surface rounded-2xl p-4">
        <div className="text-xs font-medium tracking-wide text-muted uppercase">
          {invariant !== null
            ? `${invariant.label} (Min. ${invariant.minWeekly})`
            : copy.kpi.invariantDefaultTitle}
        </div>
        <div
          className={`mt-1.5 text-2xl font-bold tabular-nums ${invariantColor}`}
        >
          {isLoading
            ? "…"
            : invariant !== null
              ? `${invariant.completedCount} / ${invariant.targetWeekly}`
              : weeklySummary !== null
                ? `${weeklySummary.antiGoalBreaches} ${copy.kpi.breachesLabel}`
                : copy.kpi.invariantUnconfigured}
        </div>
        <div className="mt-1 text-xs text-muted">
          {invariant !== null
            ? `${copy.kpi.invariantTargetHint}: ${invariant.targetWeekly}`
            : copy.kpi.invariantUnconfiguredHint}
        </div>
      </div>

      <div className="glass-surface flex items-start justify-between gap-3 rounded-2xl p-4">
        <div>
          <div className="text-xs font-medium tracking-wide text-muted uppercase">
            {copy.kpi.openPatchesTitle}
          </div>
          <div
            className={`mt-1.5 text-2xl font-bold tabular-nums ${patchColor}`}
          >
            {isLoading ? "…" : openPatchesCount}
          </div>
          <div className="mt-1 text-xs text-muted">
            {openPatchesCount === 0
              ? copy.kpi.openPatchesClear
              : copy.kpi.openPatchesPending}
          </div>
        </div>
        {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
      </div>
    </div>
  );
}

function ConnectedKpiStrip({
  locale: explicitLocale,
  rightSlot,
}: {
  locale?: Locale | undefined;
  rightSlot?: ReactNode;
}) {
  const { locale: authLocale } = useDashboardI18n();
  const { weeklySummary, openPatchesCount, isLoading } = useDashboardKpis();
  return (
    <KpiStripContent
      weeklySummary={weeklySummary}
      openPatchesCount={openPatchesCount}
      locale={explicitLocale ?? authLocale}
      isLoading={isLoading}
      rightSlot={rightSlot}
    />
  );
}

export function KpiStrip(props: KpiStripProps) {
  if (props.weeklySummary !== undefined) {
    return (
      <KpiStripContent
        weeklySummary={props.weeklySummary}
        openPatchesCount={props.openPatchesCount ?? 0}
        locale={props.locale ?? "en"}
        isLoading={props.isLoading ?? false}
        rightSlot={props.rightSlot}
      />
    );
  }

  return (
    <ConnectedKpiStrip locale={props.locale} rightSlot={props.rightSlot} />
  );
}
