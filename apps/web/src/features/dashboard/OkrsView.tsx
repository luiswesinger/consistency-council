import { ConceptInfoButton } from "../../components/ui/ConceptInfoButton.js";
import { useAuthMe } from "../auth/use-auth.js";
import {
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
import { useDashboardI18n } from "./i18n.js";
import { KpiStrip } from "./KpiStrip.js";
import {
  useAnalyticsTrends,
  useOkrProgress,
  useOptionalSpec,
  useWeeklyReviews,
} from "./use-dashboard.js";

export function OkrsView() {
  const { data: user } = useAuthMe();
  const { locale, copy } = useDashboardI18n();
  const timezone = user?.timezone ?? "UTC";
  const refDate = getTodayInTimezone(timezone);
  const quarterLabel = getIsoQuarter(refDate);

  const okrsQuery = useOkrProgress();
  const trendsQuery = useAnalyticsTrends();
  const reviewsQuery = useWeeklyReviews();
  const specQuery = useOptionalSpec();

  const spec = specQuery.data?.spec ?? null;
  const cyclePacing = spec
    ? computeCyclePacing(
        spec.system_state.start_date,
        spec.system_state.end_date,
        refDate,
      )
    : null;

  const sortedObjectives = sortObjectivesByPriority(okrsQuery.data ?? []);
  const trends = trendsQuery.data ?? [];
  const trendModel = buildTrendChartModel(trends);
  const reviews = [...(reviewsQuery.data ?? [])].sort((a, b) =>
    b.weekId.localeCompare(a.weekId),
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="glass-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-accent uppercase">
              {copy.header.eyebrow} · {quarterLabel}
            </span>
            {cyclePacing !== null ? (
              <span className="rounded-full border border-border-subtle bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-muted">
                {copy.header.cyclePacing}: {cyclePacing.elapsedDays}/
                {cyclePacing.totalDays}d ({cyclePacing.elapsedPct.toFixed(0)}%)
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-text">
            {copy.header.title}
          </h1>
          <p className="mt-1 text-sm text-muted">{copy.header.subtitle}</p>
        </div>
      </header>

      {/* KPI Summary Strip */}
      <KpiStrip />

      {/* 90-Day Objectives & Key Results */}
      <section className="glass-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-semibold text-text">
              {copy.okrs.sectionTitle}
            </h2>
            <ConceptInfoButton topic="okrs" locale={locale} />
          </div>
          {cyclePacing !== null ? (
            <span className="text-xs text-muted">{copy.okrs.pacingLegend}</span>
          ) : null}
        </div>

        {okrsQuery.isError ? (
          <p className="mt-4 text-sm text-bad">{copy.okrs.loadError}</p>
        ) : sortedObjectives.length === 0 && !okrsQuery.isLoading ? (
          <div className="mt-4 rounded-xl border border-border-subtle bg-surface-elevated p-5">
            <h3 className="text-sm font-semibold text-text">
              {copy.okrs.emptyTitle}
            </h3>
            <p className="mt-1 text-xs text-muted">
              {copy.okrs.emptyDescription}
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {sortedObjectives.map((obj) => {
              const sortedKrs = [...obj.keyResults].sort((a, b) =>
                compareKrId(a.id, b.id),
              );
              return (
                <article
                  key={obj.id}
                  className="rounded-2xl border border-border-subtle bg-surface-elevated/80 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-text">
                      <span className="mr-2 text-accent">{obj.id}</span>
                      {obj.title}
                    </h3>
                    <span className="rounded-lg border border-border-subtle bg-bg/50 px-2 py-0.5 text-[11px] font-medium text-muted">
                      {copy.okrs.priorityLabel} {obj.priority}
                    </span>
                  </div>

                  <div className="mt-3 space-y-3">
                    {sortedKrs.map((kr) => {
                      const barClass =
                        kr.progressPct >= 70 ? "bg-ok" : "bg-accent";
                      return (
                        <div key={kr.id}>
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                            <span className="font-medium text-text">
                              <span className="mr-1.5 text-muted">{kr.id}</span>
                              {kr.title}
                            </span>
                            <span className="tabular-nums text-muted">
                              <strong className="text-text">
                                {kr.completed}
                              </strong>{" "}
                              / {kr.target90d} {kr.unit} (
                              {kr.progressPct.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-hover-surface">
                            <div
                              className={`h-full rounded-full transition-all ${barClass}`}
                              style={{
                                width: `${Math.min(100, kr.progressPct)}%`,
                              }}
                            />
                            {cyclePacing !== null ? (
                              <span
                                aria-hidden="true"
                                className="absolute top-0 bottom-0 w-0.5 bg-text/80"
                                style={{
                                  left: `${Math.min(99.5, Math.max(0.5, cyclePacing.elapsedPct))}%`,
                                }}
                              />
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Weekly Telemetry Trend Chart vs 70% Threshold */}
      <section className="glass-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-text">
              {copy.trends.sectionTitle}
            </h2>
            <p className="mt-0.5 text-xs text-muted">{copy.trends.subtitle}</p>
          </div>
          <span className="text-xs font-medium text-bad">
            — {copy.trends.thresholdLabel}
          </span>
        </div>

        {trendModel.isEmpty ? (
          <p className="mt-4 text-sm text-muted">{copy.trends.emptyText}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${trendModel.width} ${trendModel.height}`}
              style={{ minWidth: `${trendModel.width}px` }}
              className="h-48 w-full"
              role="img"
              aria-label={copy.trends.svgTitle}
            >
              <title>{copy.trends.svgTitle}</title>
              <line
                x1={trendModel.plotLeft}
                y1={trendModel.plotBottom}
                x2={trendModel.plotRight}
                y2={trendModel.plotBottom}
                stroke="var(--color-border-subtle)"
                strokeWidth="1"
              />
              <line
                x1={trendModel.plotLeft}
                y1={trendModel.thresholdY}
                x2={trendModel.plotRight}
                y2={trendModel.thresholdY}
                stroke="var(--color-bad)"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x={trendModel.plotLeft - 6}
                y={trendModel.thresholdY + 3}
                textAnchor="end"
                fontSize="10"
                fill="var(--color-bad)"
              >
                70%
              </text>

              {trendModel.bars.map((bar) => (
                <g key={bar.weekId}>
                  <rect
                    x={bar.x}
                    y={bar.y}
                    width={bar.width}
                    height={bar.height}
                    rx="5"
                    fill={
                      bar.meetsThreshold
                        ? "var(--color-ok)"
                        : "var(--color-warn)"
                    }
                  >
                    <title>
                      {`${bar.weekId}: ${bar.averageRatePct.toFixed(1)}% · ${bar.patchCount} ${copy.trends.patchesBadge}${
                        bar.primaryInvariantCount !== null
                          ? ` · ${copy.trends.invariantLabel}: ${bar.primaryInvariantCount}`
                          : ""
                      }`}
                    </title>
                  </rect>
                  <text
                    x={bar.x + bar.width / 2}
                    y={Math.max(12, bar.y - 5)}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--color-text)"
                  >
                    {bar.averageRatePct.toFixed(0)}%
                  </text>
                  <text
                    x={bar.x + bar.width / 2}
                    y={trendModel.plotBottom + 16}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--color-muted)"
                  >
                    {bar.shortLabel}
                  </text>
                  {bar.patchCount > 0 ? (
                    <text
                      x={bar.x + bar.width / 2}
                      y={trendModel.plotBottom + 29}
                      textAnchor="middle"
                      fontSize="9"
                      fill="var(--color-warn)"
                    >
                      {bar.patchCount}p
                    </text>
                  ) : null}
                </g>
              ))}
            </svg>
          </div>
        )}
      </section>

      {/* Saved Weekly Reviews History */}
      <section className="glass-surface rounded-2xl p-5">
        <h2 className="text-base font-semibold text-text">
          {copy.reviews.sectionTitle}
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{copy.reviews.emptyText}</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-subtle text-muted">
                  <th className="py-2 pr-4 font-medium">
                    {copy.reviews.weekCol}
                  </th>
                  <th className="py-2 pr-4 font-medium">
                    {copy.reviews.dateCol}
                  </th>
                  <th className="py-2 pr-4 font-medium">
                    {copy.reviews.patchesCol}
                  </th>
                  <th className="py-2 font-medium">{copy.reviews.noteCol}</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((rev) => (
                  <tr
                    key={rev.weekId}
                    className="border-b border-border-subtle last:border-none"
                  >
                    <td className="py-2.5 pr-4 font-semibold text-accent">
                      {rev.weekId}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums text-muted">
                      {formatIsoHumanDate(rev.submittedAt, locale, timezone)}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums text-text">
                      {rev.payload.diagnostics.length}
                    </td>
                    <td className="py-2.5 text-text/90">
                      {rev.payload.reflectionNote.trim() || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
