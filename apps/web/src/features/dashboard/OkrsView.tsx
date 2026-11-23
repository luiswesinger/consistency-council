import type { PrototypeImportPayload } from "@coherence/contracts";
import { type ChangeEvent, useRef, useState } from "react";
import { useAuthMe } from "../auth/use-auth.js";
import { AnalyticsModal } from "./AnalyticsModal.js";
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
import {
  buildExportFilename,
  type ImportParseResult,
  parseImportFileContent,
} from "./import-export.js";
import { KpiStrip } from "./KpiStrip.js";
import {
  useAnalyticsTrends,
  useExportBundle,
  useImportBundle,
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
  const exportMutation = useExportBundle();
  const importMutation = useImportBundle();

  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [pendingReplaceImport, setPendingReplaceImport] = useState<{
    filename: string;
    payload: PrototypeImportPayload;
    cycleId: string;
    dailyLogsCount: number;
    reviewsCount: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  async function handleExportJson() {
    setStatusNotice(null);
    try {
      const bundle = await exportMutation.mutateAsync();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = buildExportFilename(user?.username ?? "user", refDate);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setStatusNotice({ kind: "ok", text: copy.exportDialog.successMessage });
    } catch (err) {
      setStatusNotice({
        kind: "error",
        text:
          err instanceof Error ? err.message : copy.exportDialog.errorMessage,
      });
    }
  }

  async function submitImportPayload(payload: PrototypeImportPayload) {
    setStatusNotice(null);
    try {
      const result = await importMutation.mutateAsync(payload);
      setPendingReplaceImport(null);
      setStatusNotice({
        kind: "ok",
        text: `${copy.importDialog.successMessage} (v${result.specVersion} · ${result.dailyLogsCount} logs · ${result.weeklyReviewsCount} reviews)`,
      });
    } catch (err) {
      setStatusNotice({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : copy.importDialog.errors.requestFailed,
      });
    }
  }

  async function handleImportFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setStatusNotice(null);
    const rawText = await file.text();
    const parsed: ImportParseResult = parseImportFileContent(
      file.name,
      rawText,
    );

    if (!parsed.ok) {
      const baseMsg = copy.importDialog.errors[parsed.errorKey];
      setStatusNotice({
        kind: "error",
        text: parsed.details ? `${baseMsg} (${parsed.details})` : baseMsg,
      });
      return;
    }

    if (parsed.payload.mode === "replace_all") {
      setPendingReplaceImport({
        filename: file.name,
        payload: parsed.payload,
        cycleId: parsed.summary.cycleId,
        dailyLogsCount: parsed.summary.dailyLogsCount,
        reviewsCount: parsed.summary.reviewsCount,
      });
      return;
    }

    await submitImportPayload(parsed.payload);
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header & Backup Controls */}
      <header className="glass-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-accent uppercase">
              {copy.header.eyebrow} · {quarterLabel}
            </span>
            {cyclePacing !== null ? (
              <span className="rounded-full border border-white/15 bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-muted">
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

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exportMutation.isPending}
            onClick={() => {
              void handleExportJson();
            }}
            className="rounded-xl border border-white/15 bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-text transition hover:border-accent/50 disabled:opacity-50"
          >
            {exportMutation.isPending
              ? copy.header.exporting
              : copy.header.exportJson}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.yaml,.yml,application/json,text/yaml"
            className="hidden"
            onChange={(event) => {
              void handleImportFileChange(event);
            }}
          />
          <button
            type="button"
            disabled={importMutation.isPending}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl border border-accent/40 bg-accent/15 px-3.5 py-2 text-xs font-semibold text-accent transition hover:bg-accent/25 disabled:opacity-50"
          >
            {importMutation.isPending
              ? copy.header.importing
              : copy.header.importFile}
          </button>
        </div>
      </header>

      {/* Replace-All Import Confirmation Banner */}
      {pendingReplaceImport !== null ? (
        <div className="glass-surface rounded-2xl border border-warn/40 bg-warn/10 p-4">
          <h2 className="text-sm font-semibold text-warn">
            {copy.importDialog.confirmTitle}: {pendingReplaceImport.filename}
          </h2>
          <p className="mt-1 text-xs text-text/90">
            {copy.importDialog.confirmReplaceBody} (
            {pendingReplaceImport.cycleId} ·{" "}
            {pendingReplaceImport.dailyLogsCount} logs ·{" "}
            {pendingReplaceImport.reviewsCount} reviews)
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={importMutation.isPending}
              onClick={() => {
                void submitImportPayload(pendingReplaceImport.payload);
              }}
              className="rounded-xl bg-warn px-3.5 py-1.5 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
            >
              {copy.importDialog.confirmAction}
            </button>
            <button
              type="button"
              onClick={() => setPendingReplaceImport(null)}
              className="rounded-xl border border-white/15 bg-surface-elevated px-3.5 py-1.5 text-xs font-semibold text-text"
            >
              {copy.importDialog.cancelAction}
            </button>
          </div>
        </div>
      ) : null}

      {/* Inline Feedback Notice */}
      {statusNotice !== null ? (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-medium ${
            statusNotice.kind === "ok"
              ? "border-ok/40 bg-ok/10 text-ok"
              : "border-bad/40 bg-bad/10 text-bad"
          }`}
        >
          {statusNotice.text}
        </div>
      ) : null}

      {/* KPI Summary Strip */}
      <KpiStrip />

      {/* 90-Day Objectives & Key Results */}
      <section className="glass-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-text">
            {copy.okrs.sectionTitle}
          </h2>
          {cyclePacing !== null ? (
            <span className="text-xs text-muted">{copy.okrs.pacingLegend}</span>
          ) : null}
        </div>

        {okrsQuery.isError ? (
          <p className="mt-4 text-sm text-bad">{copy.okrs.loadError}</p>
        ) : sortedObjectives.length === 0 && !okrsQuery.isLoading ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-surface-elevated p-5">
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
                  className="rounded-2xl border border-white/10 bg-surface-elevated/80 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-text">
                      <span className="mr-2 text-accent">{obj.id}</span>
                      {obj.title}
                    </h3>
                    <span className="rounded-lg border border-white/10 bg-bg/50 px-2 py-0.5 text-[11px] font-medium text-muted">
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
                          <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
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
                stroke="rgba(255,255,255,0.16)"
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
                <tr className="border-b border-white/10 text-muted">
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
                    className="border-b border-white/5 last:border-none"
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

      {/* Floating Analytics Trigger FAB */}
      <button
        type="button"
        onClick={() => setAnalyticsOpen(true)}
        className="fixed right-6 bottom-6 z-40 flex items-center gap-2 rounded-full border border-accent/40 bg-surface-elevated/95 px-4 py-2.5 text-xs font-semibold text-accent shadow-xl backdrop-blur-md transition hover:border-accent hover:bg-accent/15"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="h-4 w-4"
        >
          <path d="M3 16.5a1 1 0 0 1-1-1v-4a1 1 0 1 1 2 0v4a1 1 0 0 1-1 1Zm5 0a1 1 0 0 1-1-1v-8a1 1 0 1 1 2 0v8a1 1 0 0 1-1 1Zm5 0a1 1 0 0 1-1-1v-5a1 1 0 1 1 2 0v5a1 1 0 0 1-1 1Zm5 0a1 1 0 0 1-1-1v-11a1 1 0 1 1 2 0v11a1 1 0 0 1-1 1Z" />
        </svg>
        <span>{copy.analytics.fabLabel}</span>
      </button>

      <AnalyticsModal
        open={analyticsOpen}
        onClose={() => setAnalyticsOpen(false)}
        refDate={refDate}
      />
    </div>
  );
}
