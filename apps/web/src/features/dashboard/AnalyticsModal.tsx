import type { AnalyticsOverview, IsoDate, Locale } from "@coherence/contracts";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useAdvancedMode } from "../../lib/preferences.js";
import { useAuthMe } from "../auth/use-auth.js";
import { buildCurve14dModel, buildDonutSegments } from "./chart-math.js";
import { getTodayInTimezone } from "./date-utils.js";
import { getDashboardCopy, useDashboardI18n } from "./i18n.js";
import { useAnalyticsOverview } from "./use-dashboard.js";

export interface AnalyticsModalProps {
  open: boolean;
  onClose: () => void;
  refDate?: IsoDate;
  overview?: AnalyticsOverview | null;
  locale?: Locale;
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  advancedMode?: boolean | undefined;
}

const OBJECTIVE_BAR_COLORS = [
  "bg-accent",
  "bg-purple",
  "bg-ok",
  "bg-warn",
] as const;

function getSegmentStroke(key: "full" | "mve" | "missed"): string {
  switch (key) {
    case "full":
      return "var(--color-ok)";
    case "mve":
      return "var(--color-warn)";
    case "missed":
      return "var(--color-bad)";
  }
}

interface AnalyticsModalContentProps {
  open: boolean;
  onClose: () => void;
  overview: AnalyticsOverview | null;
  locale: Locale;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry?: (() => void) | undefined;
  advancedMode?: boolean | undefined;
}

function AnalyticsModalContent({
  open,
  onClose,
  overview,
  locale,
  isLoading,
  errorMessage,
  onRetry,
  advancedMode,
}: AnalyticsModalContentProps) {
  const copy = getDashboardCopy(locale);
  const { enabled: effectiveAdvancedMode } = useAdvancedMode(advancedMode);

  useEffect(() => {
    if (!open) {
      return;
    }
    const previousOverflow =
      typeof document !== "undefined" ? document.body.style.overflow : "";
    if (typeof document !== "undefined") {
      document.body.style.overflow = "hidden";
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.overflow = previousOverflow;
      }
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const donut = overview
    ? buildDonutSegments(overview.quality)
    : buildDonutSegments({ full: 0, mve: 0, missed: 0, total: 0 });
  const curve = overview
    ? buildCurve14dModel(overview.last14Days)
    : buildCurve14dModel([]);

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center p-2 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="analytics-modal-title"
    >
      <button
        type="button"
        aria-label={copy.analytics.closeLabel}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-[var(--backdrop-bg)] backdrop-blur-sm"
      />

      <div
        data-analytics-sheet="true"
        className="glass-surface relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl sm:max-h-[90dvh] sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border-subtle bg-surface-elevated/90 px-4 py-3.5 backdrop-blur-md sm:gap-4 sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            <h2
              id="analytics-modal-title"
              className="text-lg font-bold tracking-tight text-text sm:text-xl"
            >
              {copy.analytics.modalTitle}
            </h2>
            <p className="mt-0.5 text-xs text-muted sm:mt-1 sm:text-sm">
              {copy.analytics.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            data-analytics-close="top"
            onClick={onClose}
            className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-text transition hover:border-border-hover sm:min-h-0 sm:py-1.5"
          >
            <span aria-hidden="true">✕</span>
            <span>{copy.analytics.closeLabel}</span>
          </button>
        </div>

        <div
          data-analytics-body="true"
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-5 pt-0 sm:px-6 sm:pb-6"
        >
          {isLoading ? (
            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {(effectiveAdvancedMode
                ? ["q", "o", "c", "r"]
                : ["q", "c", "r"]
              ).map((slot) => (
                <div
                  key={slot}
                  className={`h-56 animate-pulse rounded-2xl border border-border-subtle bg-surface-elevated/70 p-4 ${
                    !effectiveAdvancedMode && slot === "r"
                      ? "lg:col-span-2"
                      : ""
                  }`}
                >
                  <div className="h-4 w-40 rounded bg-hover-surface" />
                  <div className="mt-4 h-32 rounded bg-hover-surface" />
                </div>
              ))}
            </div>
          ) : errorMessage !== null ? (
            <div className="mt-6 rounded-2xl border border-bad/40 bg-bad/10 p-5 text-sm text-text">
              <p className="font-medium text-bad">
                {errorMessage || copy.analytics.loadError}
              </p>
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-3 cursor-pointer rounded-xl border border-bad/40 bg-bad/20 px-3 py-1.5 text-xs font-semibold text-text hover:bg-bad/30"
                >
                  {copy.analytics.retryLabel}
                </button>
              ) : null}
            </div>
          ) : overview === null ? (
            <div className="mt-6 rounded-2xl border border-border-subtle bg-surface-elevated p-6 text-center text-sm text-muted">
              {copy.analytics.qualityEmpty}
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* 1. Execution Quality Donut */}
              <section className="min-w-0 rounded-2xl border border-border-subtle bg-surface-elevated/80 p-4 sm:p-5">
                <h3 className="text-sm font-semibold text-text">
                  {copy.analytics.qualityTitle}
                </h3>

                {donut.total === 0 ? (
                  <p className="mt-8 text-center text-sm text-muted">
                    {copy.analytics.qualityEmpty}
                  </p>
                ) : (
                  <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
                    <div className="relative h-36 w-36 shrink-0">
                      <svg
                        viewBox="0 0 140 140"
                        className="h-full w-full -rotate-90"
                        role="img"
                        aria-label={copy.analytics.qualitySvgTitle}
                      >
                        <title>{copy.analytics.qualitySvgTitle}</title>
                        <circle
                          cx="70"
                          cy="70"
                          r={donut.radius}
                          fill="none"
                          stroke="var(--color-border-subtle)"
                          strokeWidth="16"
                        />
                        {donut.segments.map((seg) => (
                          <circle
                            key={seg.key}
                            cx="70"
                            cy="70"
                            r={donut.radius}
                            fill="none"
                            stroke={getSegmentStroke(seg.key)}
                            strokeWidth="16"
                            strokeDasharray={seg.dashArray}
                            strokeDashoffset={seg.dashOffset}
                          />
                        ))}
                      </svg>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-xl font-bold tabular-nums text-text">
                          {donut.successPct.toFixed(1)}%
                        </span>
                        <span className="text-[11px] text-muted">
                          {copy.analytics.qualitySuccessLabel}
                        </span>
                      </div>
                    </div>

                    <div className="w-full space-y-2.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-text">
                          <span className="h-2.5 w-2.5 rounded-full bg-ok" />
                          {copy.analytics.qualityFull}
                        </span>
                        <span className="font-semibold tabular-nums text-text">
                          {overview.quality.full}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-text">
                          <span className="h-2.5 w-2.5 rounded-full bg-warn" />
                          {copy.analytics.qualityMve}
                        </span>
                        <span className="font-semibold tabular-nums text-text">
                          {overview.quality.mve}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-text">
                          <span className="h-2.5 w-2.5 rounded-full bg-bad" />
                          {copy.analytics.qualityMissed}
                        </span>
                        <span className="font-semibold tabular-nums text-text">
                          {overview.quality.missed}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* 2. Objective Focus Allocation (Advanced Mode only) */}
              {effectiveAdvancedMode && (
                <section className="min-w-0 rounded-2xl border border-border-subtle bg-surface-elevated/80 p-4 sm:p-5">
                  <h3 className="text-sm font-semibold text-text">
                    {copy.analytics.objectiveTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    {copy.analytics.objectiveSubtitle}
                  </p>

                  {overview.byObjective.length === 0 ? (
                    <p className="mt-8 text-center text-sm text-muted">
                      {copy.analytics.objectiveEmpty}
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {overview.byObjective.map((obj, idx) => {
                        const barColor =
                          OBJECTIVE_BAR_COLORS[
                            idx % OBJECTIVE_BAR_COLORS.length
                          ] ?? "bg-accent";
                        return (
                          <div key={obj.id}>
                            <div className="flex items-center justify-between text-xs">
                              <span className="truncate pr-2 font-medium text-text">
                                {obj.id}: {obj.title}
                              </span>
                              <span className="shrink-0 tabular-nums text-muted">
                                {obj.count} ({obj.sharePct.toFixed(1)}%)
                              </span>
                            </div>
                            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-hover-surface">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{
                                  width: `${Math.min(100, obj.sharePct)}%`,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* 3. 14-Day Consistency Curve */}
              <section className="min-w-0 rounded-2xl border border-border-subtle bg-surface-elevated/80 p-4 sm:p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-text">
                      {copy.analytics.curveTitle}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">
                      {copy.analytics.curveSubtitle}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-bad">
                    {copy.analytics.curveThresholdLabel}
                  </span>
                </div>

                {curve.kind === "empty" ? (
                  <p className="mt-10 text-center text-sm text-muted">
                    {copy.analytics.curveEmpty}
                  </p>
                ) : curve.kind === "single" ? (
                  <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-border-subtle bg-bg/40 p-5 text-center">
                    <span className="text-xs text-muted">
                      {copy.analytics.curveSinglePoint}: {curve.point.date}
                    </span>
                    <span className="mt-1 text-2xl font-bold tabular-nums text-accent">
                      {curve.point.ratePct.toFixed(1)}%
                    </span>
                  </div>
                ) : (
                  <div className="mt-3">
                    <svg
                      viewBox={`0 0 ${curve.width} ${curve.height}`}
                      className="h-44 w-full"
                      role="img"
                      aria-label={copy.analytics.curveSvgTitle}
                    >
                      <title>{copy.analytics.curveSvgTitle}</title>
                      <defs>
                        <linearGradient
                          id="curve14dFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="var(--color-accent)"
                            stopOpacity="0.35"
                          />
                          <stop
                            offset="100%"
                            stopColor="var(--color-accent)"
                            stopOpacity="0.02"
                          />
                        </linearGradient>
                      </defs>
                      <line
                        x1="34"
                        y1={curve.y70}
                        x2={curve.width - 18}
                        y2={curve.y70}
                        stroke="var(--color-bad)"
                        strokeWidth="1.2"
                        strokeDasharray="4 4"
                      />
                      <path d={curve.areaPath} fill="url(#curve14dFill)" />
                      <path
                        d={curve.linePath}
                        fill="none"
                        stroke="var(--color-accent)"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {curve.points.map((pt, index) => (
                        <g key={pt.date}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="3.2"
                            fill={
                              pt.ratePct >= 70
                                ? "var(--color-ok)"
                                : "var(--color-accent)"
                            }
                          >
                            <title>
                              {`${pt.date}: ${pt.ratePct.toFixed(1)}% (${pt.done})`}
                            </title>
                          </circle>
                          {index === 0 ||
                          index === Math.floor(curve.points.length / 2) ||
                          index === curve.points.length - 1 ? (
                            <text
                              x={pt.x}
                              y={curve.height - 6}
                              textAnchor="middle"
                              fontSize="10"
                              fill="var(--color-muted)"
                            >
                              {pt.shortDate}
                            </text>
                          ) : null}
                        </g>
                      ))}
                    </svg>
                  </div>
                )}
              </section>

              {/* 4. Habit Ranking */}
              <section
                className={`min-w-0 rounded-2xl border border-border-subtle bg-surface-elevated/80 p-4 sm:p-5 ${
                  effectiveAdvancedMode ? "" : "lg:col-span-2"
                }`}
              >
                <h3 className="text-sm font-semibold text-text">
                  {copy.analytics.rankingTitle}
                </h3>

                {overview.habitRanking.length === 0 ? (
                  <p className="mt-8 text-center text-sm text-muted">
                    {copy.analytics.rankingEmpty}
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {overview.habitRanking.map((item) => {
                      const barColor = item.ratePct >= 70 ? "bg-ok" : "bg-warn";
                      return (
                        <div key={item.id}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="truncate pr-2 font-medium text-text">
                              {item.name}
                            </span>
                            <span className="shrink-0 tabular-nums text-muted">
                              {item.done}/{item.logged}{" "}
                              {copy.analytics.loggedUnit} ·{" "}
                              <strong className="text-text">
                                {item.ratePct.toFixed(1)}%
                              </strong>
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-hover-surface">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{
                                width: `${Math.min(100, item.ratePct)}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-border-subtle bg-surface-elevated/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:hidden">
          <button
            type="button"
            data-analytics-close="bottom"
            onClick={onClose}
            className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-subtle bg-bg px-4 py-2.5 text-sm font-semibold text-text transition hover:border-border-hover"
          >
            <span aria-hidden="true">✕</span>
            <span>{copy.analytics.closeLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modal, document.body);
  }
  return modal;
}

function ConnectedAnalyticsModal({
  open,
  onClose,
  refDate,
  locale: explicitLocale,
  advancedMode,
}: {
  open: boolean;
  onClose: () => void;
  refDate?: IsoDate | undefined;
  locale?: Locale | undefined;
  advancedMode?: boolean | undefined;
}) {
  const { data: user } = useAuthMe();
  const { locale: authLocale, copy } = useDashboardI18n();
  const effectiveRefDate =
    refDate ?? getTodayInTimezone(user?.timezone ?? "UTC");
  const overviewQuery = useAnalyticsOverview(effectiveRefDate, open);

  return (
    <AnalyticsModalContent
      open={open}
      onClose={onClose}
      overview={overviewQuery.data ?? null}
      locale={explicitLocale ?? authLocale}
      isLoading={overviewQuery.isLoading}
      errorMessage={
        overviewQuery.isError
          ? overviewQuery.error instanceof Error
            ? overviewQuery.error.message
            : copy.analytics.loadError
          : null
      }
      onRetry={() => {
        void overviewQuery.refetch();
      }}
      advancedMode={advancedMode}
    />
  );
}

export function AnalyticsModal(props: AnalyticsModalProps) {
  if (props.overview !== undefined) {
    return (
      <AnalyticsModalContent
        open={props.open}
        onClose={props.onClose}
        overview={props.overview}
        locale={props.locale ?? "en"}
        isLoading={props.isLoading ?? false}
        errorMessage={props.errorMessage ?? null}
        onRetry={props.onRetry}
        advancedMode={props.advancedMode}
      />
    );
  }

  return (
    <ConnectedAnalyticsModal
      open={props.open}
      onClose={props.onClose}
      refDate={props.refDate}
      locale={props.locale}
      advancedMode={props.advancedMode}
    />
  );
}
