import {
  type DiagnosticPatch,
  type GetWeeklyReviewReportResponse,
  type IsoWeekId,
  type PatchStatus,
  PatchStatusSchema,
  type RootCause,
  RootCauseSchema,
  type SkippedHabitReview,
  type WeeklyReviewRecord,
} from "@coherence/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ConceptInfoButton } from "../../components/ui/ConceptInfoButton.js";
import { LiquidArrowButton } from "../../components/ui/NavArrow.js";
import { ApiClientError } from "../../lib/api-client.js";
import { useAdvancedMode } from "../../lib/preferences.js";
import { useAuthMe } from "../auth/index.js";
import {
  areReviewDiagnosticsValid,
  computeMveSharePct,
  computePatchEmpiricalDelta,
  computeWeeklyReviewStepStatuses,
  countValidReviewDiagnostics,
  currentIsoWeekId,
  formatApiError,
  getHabitsNeedingDebug,
  getWeekPatches,
  resolveLocalTodayIso,
  resolveNextReviewStep,
  resolvePrevReviewStep,
  type SkippedHabitDraft,
  shiftIsoWeekId,
  sortPatchesDescending,
  type WeeklyReviewStep,
} from "./tracking-helpers.js";
import { useTrackingI18n } from "./tracking-i18n.js";
import {
  fetchWeeklyReviewReport,
  TRACKING_QUERY_KEYS,
  usePatches,
  useSubmitWeeklyReview,
  useUpdatePatchStatus,
  useWeeklyReviewReport,
  useWeeklyReviews,
  useWeeklyTelemetry,
} from "./use-tracking.js";
import {
  copyTextToClipboard,
  formatWeeklyReviewMessage,
  printWeeklyReportPdf,
} from "./weekly-report.js";

export interface WeeklyReviewViewProps {
  initialStep?: WeeklyReviewStep | undefined;
  initialReportsOpen?: boolean | undefined;
  initialAdvancedMode?: boolean | undefined;
}

function buildInitialReviewDrafts(savedReview?: WeeklyReviewRecord): {
  diags: Record<string, { rootCause: RootCause; systemPatch: string }>;
  skipped: Record<string, SkippedHabitDraft>;
  reflectionNote: string;
  recoveryCompleted: boolean;
} {
  const diags: Record<string, { rootCause: RootCause; systemPatch: string }> =
    {};
  const skipped: Record<string, SkippedHabitDraft> = {};
  if (savedReview) {
    for (const d of savedReview.payload.diagnostics) {
      diags[d.habitId] = {
        rootCause: d.rootCause,
        systemPatch: d.systemPatch,
      };
    }
    for (const s of savedReview.payload.skippedHabits) {
      skipped[s.habitId] = {
        skipped: true,
        reason: s.reason,
      };
    }
    return {
      diags,
      skipped,
      reflectionNote: savedReview.payload.reflectionNote,
      recoveryCompleted: savedReview.payload.recoveryCompleted,
    };
  }
  return {
    diags,
    skipped,
    reflectionNote: "",
    recoveryCompleted: true,
  };
}

export function WeeklyReviewView({
  initialStep = 1,
  initialReportsOpen = false,
  initialAdvancedMode,
}: WeeklyReviewViewProps) {
  const queryClient = useQueryClient();
  const { data: user } = useAuthMe();
  const { enabled: advancedMode } = useAdvancedMode(initialAdvancedMode);
  const { t, locale } = useTrackingI18n();
  const localTodayIso = useMemo(
    () => resolveLocalTodayIso(user?.timezone),
    [user?.timezone],
  );
  const currentWeek = useMemo(
    () => currentIsoWeekId(localTodayIso),
    [localTodayIso],
  );

  const [manualWeekId, setManualWeekId] = useState<IsoWeekId | null>(null);
  const selectedWeekId = manualWeekId ?? currentWeek;
  const [activeStep, setActiveStep] = useState<WeeklyReviewStep>(initialStep);
  const prevWeekIdRef = useRef<IsoWeekId>(selectedWeekId);

  const telemetryQuery = useWeeklyTelemetry(selectedWeekId);
  const reviewsQuery = useWeeklyReviews();
  const patchesQuery = usePatches();
  const submitReviewMutation = useSubmitWeeklyReview();
  const updatePatchMutation = useUpdatePatchStatus();

  const telemetry = telemetryQuery.data;
  const reviews = reviewsQuery.data ?? [];
  const patches = patchesQuery.data ?? [];

  const savedReview = useMemo(
    () => reviews.find((r) => r.weekId === selectedWeekId),
    [reviews, selectedWeekId],
  );

  const [diagDrafts, setDiagDrafts] = useState<
    Record<string, { rootCause: RootCause; systemPatch: string }>
  >(() => buildInitialReviewDrafts(savedReview).diags);
  const [skippedDrafts, setSkippedDrafts] = useState<
    Record<string, SkippedHabitDraft>
  >(() => buildInitialReviewDrafts(savedReview).skipped);
  const [reflectionNote, setReflectionNote] = useState(
    () => buildInitialReviewDrafts(savedReview).reflectionNote,
  );
  const [recoveryCompleted, setRecoveryCompleted] = useState(
    () => buildInitialReviewDrafts(savedReview).recoveryCompleted,
  );
  const [hydratedKey, setHydratedKey] = useState<string | null>(() =>
    reviewsQuery.isLoading
      ? null
      : `${selectedWeekId}:${savedReview?.submittedAt ?? "none"}`,
  );
  const [statusMsg, setStatusMsg] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const [reportsOpen, setReportsOpen] = useState(initialReportsOpen);
  const [patchesOpen, setPatchesOpen] = useState(advancedMode);
  const [previewArchiveWeekId, setPreviewArchiveWeekId] =
    useState<IsoWeekId | null>(null);
  const [copiedWeekId, setCopiedWeekId] = useState<IsoWeekId | null>(null);
  const [busyReportAction, setBusyReportAction] = useState<{
    weekId: IsoWeekId;
    action: "copy" | "pdf";
  } | null>(null);

  useEffect(() => {
    if (advancedMode) {
      setPatchesOpen(true);
    }
  }, [advancedMode]);

  const selectedReportQuery = useWeeklyReviewReport(
    selectedWeekId,
    activeStep === 4 && Boolean(savedReview),
  );
  const archiveReportQuery = useWeeklyReviewReport(
    previewArchiveWeekId ?? selectedWeekId,
    reportsOpen && previewArchiveWeekId !== null,
  );

  useEffect(() => {
    if (prevWeekIdRef.current !== selectedWeekId) {
      prevWeekIdRef.current = selectedWeekId;
      setActiveStep(1);
      setStatusMsg(null);
    }
  }, [selectedWeekId]);

  const targetHydrationKey = `${selectedWeekId}:${savedReview?.submittedAt ?? "none"}`;

  useEffect(() => {
    if (reviewsQuery.isLoading) return;
    if (hydratedKey === targetHydrationKey) return;

    const next = buildInitialReviewDrafts(savedReview);
    setReflectionNote(next.reflectionNote);
    setRecoveryCompleted(next.recoveryCompleted);
    setDiagDrafts(next.diags);
    setSkippedDrafts(next.skipped);
    setHydratedKey(targetHydrationKey);
  }, [reviewsQuery.isLoading, hydratedKey, targetHydrationKey, savedReview]);

  if (telemetryQuery.isLoading || reviewsQuery.isLoading) {
    return (
      <div className="glass-surface rounded-2xl p-6 text-sm text-muted">
        {t.common.loading}
      </div>
    );
  }

  if (
    telemetryQuery.error instanceof ApiClientError &&
    telemetryQuery.error.status === 404
  ) {
    return (
      <div className="glass-surface rounded-2xl p-6">
        <h2 className="text-base font-bold text-text">
          {t.common.noSpecTitle}
        </h2>
        <p className="mt-1 text-sm text-muted">{t.common.noSpecDesc}</p>
      </div>
    );
  }

  const queryError =
    telemetryQuery.error ?? reviewsQuery.error ?? patchesQuery.error;
  if (queryError || !telemetry) {
    return (
      <div className="rounded-2xl border border-bad/50 bg-bad/15 p-6 text-sm text-bad-fg">
        {formatApiError(queryError, t.common.errorLoad)}
      </div>
    );
  }

  const habitsNeedingDebug = getHabitsNeedingDebug(telemetry.habitRates);
  const validDiagCount = countValidReviewDiagnostics(
    habitsNeedingDebug,
    diagDrafts,
    skippedDrafts,
  );
  const allDiagnosticsValid = areReviewDiagnosticsValid(
    habitsNeedingDebug,
    diagDrafts,
    skippedDrafts,
  );
  const skippedBelow70Count = habitsNeedingDebug.filter(
    (h) => skippedDrafts[h.habitId]?.skipped,
  ).length;
  const diagnosedBelow70Count = habitsNeedingDebug.length - skippedBelow70Count;

  const stepStatuses = computeWeeklyReviewStepStatuses({
    activeStep,
    habitsNeedingDebugCount: habitsNeedingDebug.length,
    allDiagnosticsValid,
    hasSavedReview: Boolean(savedReview),
  });

  const totalFull = telemetry.habitRates.reduce(
    (acc, h) => acc + h.fullCount,
    0,
  );
  const totalMve = telemetry.habitRates.reduce((acc, h) => acc + h.mveCount, 0);
  const overallMveShare = computeMveSharePct(totalFull, totalMve);

  const habitNameMap = new Map<string, string>();
  for (const hr of telemetry.habitRates) {
    habitNameMap.set(hr.habitId, hr.name);
  }

  async function loadWeekReport(weekId: IsoWeekId) {
    return queryClient.fetchQuery({
      queryKey: TRACKING_QUERY_KEYS.weeklyReviewReport(weekId),
      queryFn: () => fetchWeeklyReviewReport(weekId),
    });
  }

  async function handleCopyReportMessage(
    weekId: IsoWeekId,
    preloaded?: GetWeeklyReviewReportResponse,
  ) {
    setStatusMsg(null);
    setBusyReportAction({ weekId, action: "copy" });
    try {
      const report = preloaded ?? (await loadWeekReport(weekId));
      const text = formatWeeklyReviewMessage(report, locale);
      const copied = await copyTextToClipboard(text);
      if (copied) {
        setCopiedWeekId(weekId);
        window.setTimeout(() => {
          setCopiedWeekId((prev) => (prev === weekId ? null : prev));
        }, 2000);
      } else {
        setStatusMsg({ kind: "err", text: t.review.reportCopyFailed });
      }
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: formatApiError(err, t.common.errorLoad),
      });
    } finally {
      setBusyReportAction(null);
    }
  }

  async function handlePrintReportPdf(
    weekId: IsoWeekId,
    preloaded?: GetWeeklyReviewReportResponse,
  ) {
    setStatusMsg(null);
    setBusyReportAction({ weekId, action: "pdf" });
    try {
      const report = preloaded ?? (await loadWeekReport(weekId));
      const ok = printWeeklyReportPdf(report, locale, user?.displayName);
      if (!ok) {
        setStatusMsg({ kind: "err", text: t.review.reportPrintFailed });
      }
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: formatApiError(err, t.common.errorLoad),
      });
    } finally {
      setBusyReportAction(null);
    }
  }

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!telemetry || !allDiagnosticsValid) return;
    setStatusMsg(null);

    const skippedHabits: SkippedHabitReview[] = habitsNeedingDebug
      .filter((h) => skippedDrafts[h.habitId]?.skipped)
      .map((h) => ({
        habitId: h.habitId,
        reason: (skippedDrafts[h.habitId]?.reason ?? "").trim(),
      }));

    const diagnostics: DiagnosticPatch[] = habitsNeedingDebug
      .filter((h) => !skippedDrafts[h.habitId]?.skipped)
      .map((h) => {
        const draft = diagDrafts[h.habitId];
        return {
          habitId: h.habitId,
          rootCause: draft?.rootCause ?? "FRICTION",
          systemPatch: draft?.systemPatch.trim() ?? "",
        };
      });

    try {
      await submitReviewMutation.mutateAsync({
        weekId: selectedWeekId,
        habitRates: telemetry.habitRates,
        diagnostics,
        skippedHabits,
        reflectionNote: reflectionNote.trim(),
        recoveryCompleted,
      });
      setStatusMsg({
        kind: "ok",
        text: `${t.review.savedBanner} (${selectedWeekId})`,
      });
      setActiveStep(4);
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: formatApiError(err, t.common.errorLoad),
      });
    }
  }

  async function handleUpdatePatchStatus(patchId: number, status: PatchStatus) {
    setStatusMsg(null);
    try {
      await updatePatchMutation.mutateAsync({
        patchId,
        body: { status },
      });
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: formatApiError(err, t.common.errorLoad),
      });
    }
  }

  const sortedPatches = sortPatchesDescending(patches);
  const weekPatches = getWeekPatches(patches, selectedWeekId);
  const sortedReviews = [...reviews].sort((a, b) =>
    b.weekId.localeCompare(a.weekId),
  );

  const wizardSteps: ReadonlyArray<{
    step: WeeklyReviewStep;
    title: string;
    cue: string | null;
  }> = [
    {
      step: 1,
      title: t.review.step1Title,
      cue: `${telemetry.averageRatePct}%`,
    },
    {
      step: 2,
      title: t.review.step2Title,
      cue:
        habitsNeedingDebug.length > 0
          ? `${habitsNeedingDebug.length} < 70%`
          : null,
    },
    {
      step: 3,
      title: t.review.step3Title,
      cue: null,
    },
    {
      step: 4,
      title: t.review.step4Title,
      cue: sortedPatches.length > 0 ? `${sortedPatches.length}` : null,
    },
  ];

  const visibleSteps = wizardSteps.filter(
    (item) => !(item.step === 2 && habitsNeedingDebug.length === 0),
  );

  return (
    <div className="grid min-w-0 gap-6">
      {/* Header & Week Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-text">{t.review.title}</h2>
          <p className="font-mono text-xs text-muted">
            {telemetry.weekId} · {telemetry.startDate} – {telemetry.endDate} ·{" "}
            {t.kpi.weeklyRate}: {telemetry.averageRatePct}%
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LiquidArrowButton
            direction="left"
            ariaLabel={t.review.prevWeek}
            onClick={() => setManualWeekId(shiftIsoWeekId(selectedWeekId, -1))}
          />
          <span className="rounded-xl border border-border-subtle bg-surface px-3.5 py-1.5 font-mono text-xs font-bold text-accent">
            {selectedWeekId}
          </span>
          <LiquidArrowButton
            direction="right"
            ariaLabel={t.review.nextWeek}
            onClick={() => setManualWeekId(shiftIsoWeekId(selectedWeekId, 1))}
          />
          {selectedWeekId !== currentWeek && (
            <button
              type="button"
              onClick={() => setManualWeekId(null)}
              className="cursor-pointer rounded-xl border border-accent/40 bg-accent/12 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20"
            >
              {t.review.currentWeek}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Weekly Reports Archive Menu */}
      <section
        data-reports-archive="true"
        className="glass-surface grid min-w-0 rounded-2xl"
      >
        <button
          type="button"
          aria-expanded={reportsOpen}
          onClick={() => setReportsOpen((prev) => !prev)}
          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition hover:bg-hover-surface"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-text">
              {t.review.reportsArchiveTitle}
            </span>
            <span className="rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-accent">
              {sortedReviews.length}
            </span>
          </div>
          <span
            aria-hidden="true"
            className={`text-sm text-muted transition-transform ${
              reportsOpen ? "rotate-180" : ""
            }`}
          >
            ▾
          </span>
        </button>

        {reportsOpen && (
          <div className="grid gap-3 border-t border-border-subtle px-4 py-3.5">
            {sortedReviews.length === 0 ? (
              <p className="text-xs text-muted">
                {t.review.reportsArchiveEmpty}
              </p>
            ) : (
              sortedReviews.map((rev) => {
                const rates = rev.payload.habitRates;
                const avgPct =
                  rates.length > 0
                    ? Math.round(
                        (rates.reduce((sum, r) => sum + r.ratePct, 0) /
                          rates.length +
                          Number.EPSILON) *
                          10,
                      ) / 10
                    : 0;
                const skippedCount = rev.payload.skippedHabits.length;
                const isExpanded = previewArchiveWeekId === rev.weekId;
                const isCopying =
                  busyReportAction?.weekId === rev.weekId &&
                  busyReportAction.action === "copy";
                const isPdfing =
                  busyReportAction?.weekId === rev.weekId &&
                  busyReportAction.action === "pdf";
                const isCopied = copiedWeekId === rev.weekId;

                return (
                  <div
                    key={rev.weekId}
                    className="grid gap-2.5 rounded-xl border border-border-subtle bg-surface-elevated/65 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-accent">
                          {rev.weekId}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            avgPct >= 70
                              ? "border-ok/40 bg-ok/15 text-ok-fg"
                              : "border-warn/40 bg-warn/15 text-warn-fg"
                          }`}
                        >
                          {avgPct}%
                        </span>
                        {skippedCount > 0 && (
                          <span className="rounded-md border border-border-subtle bg-surface px-2 py-0.5 text-[11px] text-muted">
                            {skippedCount} {t.review.skippedCountLabel}
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-muted">
                          {rev.submittedAt.slice(0, 10)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewArchiveWeekId((prev) =>
                              prev === rev.weekId ? null : rev.weekId,
                            )
                          }
                          className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-[11px] font-semibold text-text hover:border-accent"
                        >
                          {isExpanded
                            ? t.review.hideReportBtn
                            : t.review.viewReportBtn}
                        </button>
                        <button
                          type="button"
                          disabled={isCopying}
                          onClick={() =>
                            void handleCopyReportMessage(
                              rev.weekId,
                              isExpanded ? archiveReportQuery.data : undefined,
                            )
                          }
                          className="cursor-pointer rounded-lg border border-accent/40 bg-accent/15 px-2.5 py-1 text-[11px] font-semibold text-accent hover:bg-accent/25 disabled:opacity-50"
                        >
                          {isCopied
                            ? `✓ ${t.review.copiedMessageBtn}`
                            : t.review.copyMessageBtn}
                        </button>
                        <button
                          type="button"
                          disabled={isPdfing}
                          onClick={() =>
                            void handlePrintReportPdf(
                              rev.weekId,
                              isExpanded ? archiveReportQuery.data : undefined,
                            )
                          }
                          className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-[11px] font-semibold text-text hover:border-accent disabled:opacity-50"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setManualWeekId(
                              rev.weekId === currentWeek ? null : rev.weekId,
                            );
                            setActiveStep(4);
                          }}
                          className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-[11px] text-muted hover:text-text"
                        >
                          {t.review.openWeekBtn}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="rounded-xl border border-border-subtle bg-bg/75 p-3">
                        {archiveReportQuery.isLoading ? (
                          <p className="text-xs text-muted">
                            {t.review.loadingReport}
                          </p>
                        ) : archiveReportQuery.error ? (
                          <p className="text-xs text-bad-fg">
                            {formatApiError(
                              archiveReportQuery.error,
                              t.common.errorLoad,
                            )}
                          </p>
                        ) : archiveReportQuery.data ? (
                          <pre className="max-h-[300px] overflow-x-auto overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-text select-all">
                            {formatWeeklyReviewMessage(
                              archiveReportQuery.data,
                              locale,
                            )}
                          </pre>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* Wizard Stepper */}
      <nav
        aria-label={t.review.stepperLabel}
        className={
          visibleSteps.length === 3
            ? "grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3"
            : "grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4"
        }
      >
        {visibleSteps.map(({ step, title, cue }, idx) => {
          const status = stepStatuses[step];
          const isActive = status === "active";
          const displayNum = idx + 1;
          const displayTitle =
            visibleSteps.length === 3
              ? title.replace(/^\d+\.\s*/, `${displayNum}. `)
              : title;
          return (
            <button
              key={step}
              type="button"
              data-step={step}
              data-step-status={status}
              aria-current={isActive ? "step" : undefined}
              onClick={() => setActiveStep(step)}
              className={`flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                isActive
                  ? "border-accent bg-accent/18 text-text ring-1 ring-accent/25"
                  : status === "attention"
                    ? "border-warn/45 bg-warn/10 text-warn-fg hover:border-warn"
                    : status === "done"
                      ? "border-ok/35 bg-ok/10 text-ok-fg hover:border-ok/60"
                      : "border-border-subtle bg-surface-elevated/70 text-muted hover:border-border-hover hover:text-text"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                    isActive
                      ? "bg-accent text-accent-ink"
                      : status === "attention"
                        ? "bg-warn/30 text-warn-fg"
                        : status === "done"
                          ? "bg-ok/25 text-ok-fg"
                          : "bg-hover-surface text-muted"
                  }`}
                >
                  {status === "done"
                    ? "✓"
                    : status === "attention"
                      ? "!"
                      : displayNum}
                </span>
                <span className="truncate">{displayTitle}</span>
              </span>
              {cue && (
                <span className="shrink-0 font-mono text-[10px] opacity-80 tabular-nums">
                  {cue}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {statusMsg && (
        <div
          role={statusMsg.kind === "err" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs ${
            statusMsg.kind === "ok"
              ? "border-ok/50 bg-ok/15 text-ok-fg"
              : "border-bad/60 bg-bad/15 text-bad-fg"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Step 1: Overview */}
      {activeStep === 1 && (
        <section className="grid min-w-0 gap-5">
          <div className="grid min-w-0 gap-3 sm:grid-cols-3">
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-muted">
                {t.kpi.weeklyRate}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span
                  className={`text-2xl font-bold tabular-nums ${
                    telemetry.averageRatePct >= 70 ? "text-ok" : "text-warn"
                  }`}
                >
                  {telemetry.averageRatePct}%
                </span>
                {overallMveShare !== null && (
                  <span className="font-mono text-[11px] text-muted">
                    {t.kpi.fullLabel} {100 - overallMveShare}% ·{" "}
                    {t.kpi.mveShareLabel} {overallMveShare}%
                  </span>
                )}
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-muted">
                {t.review.habitsBelow70Label}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span
                  className={`text-2xl font-bold tabular-nums ${
                    habitsNeedingDebug.length === 0 ? "text-ok" : "text-bad"
                  }`}
                >
                  {habitsNeedingDebug.length} / {telemetry.habitRates.length}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    savedReview
                      ? "bg-ok/15 text-ok-fg"
                      : "bg-hover-surface text-muted"
                  }`}
                >
                  {savedReview
                    ? t.review.recapSavedStatus
                    : t.review.recapNotSavedStatus}
                </span>
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-muted">
                {t.review.antiGoalBreachesLabel}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span
                  className={`text-2xl font-bold tabular-nums ${
                    telemetry.antiGoalBreaches === 0 ? "text-ok" : "text-bad"
                  }`}
                >
                  {telemetry.antiGoalBreaches}
                </span>
                {advancedMode && telemetry.primaryInvariant && (
                  <span className="truncate font-mono text-[11px] text-muted">
                    {telemetry.primaryInvariant.label}:{" "}
                    {telemetry.primaryInvariant.completedCount}/
                    {telemetry.primaryInvariant.targetWeekly}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="glass-surface grid min-w-0 gap-3 rounded-2xl p-4 sm:p-5">
            {telemetry.habitRates.map((hr) => {
              const mveShare = computeMveSharePct(hr.fullCount, hr.mveCount);
              const highMve =
                mveShare !== null && mveShare > 50 && hr.completedCount > 0;
              const barPct = Math.min(100, Math.max(0, hr.ratePct));

              return (
                <div
                  key={hr.habitId}
                  className="grid min-w-0 gap-2 rounded-xl border border-border-subtle bg-surface-elevated/65 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-semibold text-text">
                          {hr.name}
                        </span>
                        {advancedMode && (
                          <span className="font-mono text-[11px] text-muted/70">
                            {hr.habitId} · {hr.parentKr}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted tabular-nums">
                        {hr.completedCount} / {hr.targetDays}
                      </span>
                      <span className="rounded border border-border-subtle bg-bg/60 px-2 py-0.5 font-mono text-[11px] text-text">
                        {t.kpi.fullLabel}: {hr.fullCount} ·{" "}
                        {t.kpi.mveShareLabel}: {hr.mveCount}
                      </span>
                      {highMve && (
                        <span className="rounded border border-warn/40 bg-warn/15 px-2 py-0.5 text-[11px] text-warn-fg">
                          {t.review.mveHighWarn} ({mveShare}%)
                        </span>
                      )}
                      <span
                        className={`min-w-[48px] text-right font-mono text-sm font-bold tabular-nums ${
                          hr.ratePct >= 70 ? "text-ok" : "text-bad"
                        }`}
                      >
                        {hr.ratePct}%
                      </span>
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-hover-surface">
                    <div
                      className={`h-full rounded-full transition-all ${
                        hr.ratePct >= 70 ? "bg-ok" : "bg-bad"
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setActiveStep(
                  resolveNextReviewStep(1, habitsNeedingDebug.length),
                )
              }
              className="cursor-pointer rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-accent-ink transition hover:brightness-110"
            >
              {t.review.nextStepBtn}
            </button>
          </div>
        </section>
      )}

      {/* Step 2: 70% Diagnostics */}
      {activeStep === 2 && (
        <section className="glass-surface grid min-w-0 gap-5 rounded-2xl p-4 sm:p-5">
          {habitsNeedingDebug.length === 0 ? (
            <div className="rounded-xl border border-ok/35 bg-ok/10 p-5">
              <h3 className="text-sm font-bold text-ok-fg">
                {t.review.allAbove70Title}
              </h3>
              <p className="mt-1 text-xs text-ok-fg">
                {t.review.allAbove70Desc}
              </p>
            </div>
          ) : (
            <div className="grid min-w-0 gap-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-warn">
                      {t.review.diagnosticsTitle}
                    </h3>
                    <ConceptInfoButton topic="rule70" />
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {t.review.diagnosticsRequiredHint}
                  </p>
                </div>
                <span
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                    allDiagnosticsValid
                      ? "border-ok/45 bg-ok/15 text-ok-fg"
                      : "border-warn/45 bg-warn/15 text-warn-fg"
                  }`}
                >
                  {validDiagCount} / {habitsNeedingDebug.length}
                </span>
              </div>

              <div className="grid min-w-0 gap-3">
                {habitsNeedingDebug.map((hr) => {
                  const isSkipped = Boolean(skippedDrafts[hr.habitId]?.skipped);
                  const skipReason = skippedDrafts[hr.habitId]?.reason ?? "";
                  const draft: { rootCause: RootCause; systemPatch: string } =
                    diagDrafts[hr.habitId] ?? {
                      rootCause: "FRICTION",
                      systemPatch: "",
                    };
                  const trimmedLen = draft.systemPatch.trim().length;
                  const tooShort = !isSkipped && trimmedLen < 5;

                  return (
                    <div
                      key={hr.habitId}
                      className={`grid min-w-0 gap-3 rounded-xl border p-4 sm:grid-cols-3 ${
                        isSkipped
                          ? "border-border-subtle bg-surface/65 opacity-90"
                          : "border-bad/35 bg-surface-elevated/80"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-3">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-bold text-text">
                            {hr.name}
                          </span>
                          {advancedMode && (
                            <span className="font-mono text-[11px] text-muted/70">
                              {hr.habitId} · {hr.parentKr}
                            </span>
                          )}
                          {isSkipped && (
                            <span className="rounded border border-border-subtle bg-surface-elevated px-2 py-0.5 font-mono text-[10px] font-bold text-muted">
                              {t.review.skippedBadge}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-xs font-bold tabular-nums ${
                              isSkipped ? "text-muted" : "text-bad"
                            }`}
                          >
                            {hr.ratePct}%
                          </span>
                          <button
                            type="button"
                            data-skip-habit={hr.habitId}
                            aria-pressed={isSkipped}
                            onClick={() =>
                              setSkippedDrafts((prev) => ({
                                ...prev,
                                [hr.habitId]: {
                                  skipped: !prev[hr.habitId]?.skipped,
                                  reason: prev[hr.habitId]?.reason ?? "",
                                },
                              }))
                            }
                            className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                              isSkipped
                                ? "border-accent/45 bg-accent/15 text-accent hover:bg-accent/25"
                                : "border-border-subtle bg-surface text-muted hover:border-border-hover hover:text-text"
                            }`}
                          >
                            {isSkipped
                              ? t.review.unskipHabitBtn
                              : t.review.skipHabitBtn}
                          </button>
                        </div>
                      </div>

                      {isSkipped ? (
                        <label className="grid min-w-0 gap-1 text-xs text-muted sm:col-span-3">
                          {t.review.skipReasonLabel}
                          <input
                            type="text"
                            maxLength={300}
                            value={skipReason}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSkippedDrafts((prev) => ({
                                ...prev,
                                [hr.habitId]: {
                                  skipped: true,
                                  reason: val,
                                },
                              }));
                            }}
                            placeholder={t.review.skipReasonPlaceholder}
                            className="w-full min-w-0 rounded-lg border border-border-subtle bg-bg px-3 py-2 text-xs text-text outline-none focus:border-accent"
                          />
                        </label>
                      ) : (
                        <>
                          <div className="grid min-w-0 gap-1.5 text-xs text-muted sm:col-span-3">
                            <span>{t.review.rootCauseLabel}</span>
                            <div className="flex flex-wrap gap-1.5">
                              {RootCauseSchema.options.map((rc) => {
                                const selected = draft.rootCause === rc;
                                return (
                                  <button
                                    key={rc}
                                    type="button"
                                    data-root-cause-chip={rc}
                                    aria-pressed={selected}
                                    onClick={() =>
                                      setDiagDrafts((prev) => ({
                                        ...prev,
                                        [hr.habitId]: {
                                          rootCause: rc,
                                          systemPatch:
                                            prev[hr.habitId]?.systemPatch ?? "",
                                        },
                                      }))
                                    }
                                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs transition ${
                                      selected
                                        ? "border-accent bg-accent/20 font-semibold text-accent-fg"
                                        : "border-border-subtle bg-bg text-muted hover:border-border-hover hover:text-text"
                                    }`}
                                  >
                                    {t.review.rootCauses[rc]}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="grid min-w-0 gap-1 text-xs text-muted sm:col-span-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1">
                                <label htmlFor={`patch-${hr.habitId}`}>
                                  {t.review.systemPatchLabel}
                                </label>
                                <ConceptInfoButton topic="systemPatch" />
                              </div>
                              <span className="font-mono text-[10px] text-muted/75 tabular-nums">
                                {trimmedLen}/500
                              </span>
                            </div>
                            <input
                              id={`patch-${hr.habitId}`}
                              type="text"
                              required
                              minLength={5}
                              maxLength={500}
                              value={draft.systemPatch}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDiagDrafts((prev) => ({
                                  ...prev,
                                  [hr.habitId]: {
                                    rootCause:
                                      prev[hr.habitId]?.rootCause ?? "FRICTION",
                                    systemPatch: val,
                                  },
                                }));
                              }}
                              placeholder={t.review.systemPatchPlaceholder}
                              className="w-full min-w-0 rounded-lg border border-border-subtle bg-bg px-3 py-2 text-xs text-text outline-none focus:border-accent"
                            />
                            {tooShort && (
                              <span className="text-[11px] text-bad-fg">
                                {t.review.systemPatchMinLen}
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                setActiveStep(
                  resolvePrevReviewStep(2, habitsNeedingDebug.length),
                )
              }
              className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2.5 text-xs font-semibold text-text transition hover:border-border-hover"
            >
              {t.review.prevStepBtn}
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveStep(
                  resolveNextReviewStep(2, habitsNeedingDebug.length),
                )
              }
              className="cursor-pointer rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-accent-ink transition hover:brightness-110"
            >
              {t.review.nextStepBtn}
            </button>
          </div>
        </section>
      )}

      {/* Step 3: Reflection & Wrap-up */}
      {activeStep === 3 && (
        <form
          onSubmit={(e) => void handleSubmitReview(e)}
          className="glass-surface grid min-w-0 gap-5 rounded-2xl p-4 sm:p-5"
        >
          <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-text">
            {t.review.reflectionLabel}
            <textarea
              rows={3}
              maxLength={2000}
              value={reflectionNote}
              onChange={(e) => setReflectionNote(e.target.value)}
              placeholder={t.review.reflectionPlaceholder}
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-bg p-3 text-sm font-normal text-text outline-none focus:border-accent"
            />
          </label>

          {advancedMode && (
            <label
              className={`group flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-3.5 transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/60 ${
                recoveryCompleted
                  ? "border-ok/45 bg-ok/10"
                  : "border-border-subtle bg-bg/60 hover:border-border-hover"
              }`}
            >
              <input
                type="checkbox"
                checked={recoveryCompleted}
                onChange={(e) => setRecoveryCompleted(e.target.checked)}
                className="sr-only peer"
              />
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-all ${
                    recoveryCompleted
                      ? "border-ok bg-ok/25 text-ok-fg"
                      : "border-border-subtle bg-surface-elevated text-transparent"
                  }`}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5"
                  >
                    <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text">
                    {t.review.recoveryLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {recoveryCompleted
                      ? t.review.recoveryDoneHint
                      : t.review.recoveryPendingHint}
                  </div>
                </div>
              </div>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
                  recoveryCompleted
                    ? "border-ok/60 bg-ok/30"
                    : "border-border-subtle bg-surface-elevated"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full transition-transform ${
                    recoveryCompleted
                      ? "translate-x-5 bg-ok-fg"
                      : "translate-x-0 bg-muted"
                  }`}
                />
              </span>
            </label>
          )}

          {/* Compact Pre-Save Summary */}
          <div className="grid min-w-0 gap-2 rounded-xl border border-border-subtle bg-surface-elevated/65 p-3.5 text-xs">
            <div className="font-semibold text-text">
              {t.review.preSaveSummaryTitle}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
              <span className="font-mono text-accent">{selectedWeekId}</span>
              <span>
                {t.kpi.weeklyRate}:{" "}
                <strong className="text-text">
                  {telemetry.averageRatePct}%
                </strong>
              </span>
              <span>
                {t.review.habitsBelow70Label}:{" "}
                <strong className="text-text">
                  {validDiagCount} / {habitsNeedingDebug.length}
                </strong>
                {skippedBelow70Count > 0 && (
                  <span className="ml-1.5 text-[11px] text-muted">
                    ({t.review.diagnosedCountLabel}: {diagnosedBelow70Count} ·{" "}
                    {t.review.skippedCountLabel}: {skippedBelow70Count})
                  </span>
                )}
              </span>
              {advancedMode && (
                <span>
                  {t.review.recapRecoveryTitle}:{" "}
                  <strong className="text-text">
                    {recoveryCompleted
                      ? t.review.recoveryDoneHint
                      : t.review.recoveryPendingHint}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {!allDiagnosticsValid && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn/45 bg-warn/12 px-4 py-3 text-xs text-warn-fg">
              <span>{t.review.diagnosticsMissingWarning}</span>
              <button
                type="button"
                onClick={() => setActiveStep(2)}
                className="cursor-pointer rounded-lg border border-warn/50 bg-warn/20 px-3 py-1 font-semibold text-warn-fg transition hover:bg-warn/30"
              >
                {t.review.jumpToDiagnosticsBtn}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                setActiveStep(
                  resolvePrevReviewStep(3, habitsNeedingDebug.length),
                )
              }
              className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2.5 text-xs font-semibold text-text transition hover:border-border-hover"
            >
              {t.review.prevStepBtn}
            </button>
            <button
              type="submit"
              disabled={submitReviewMutation.isPending || !allDiagnosticsValid}
              className="cursor-pointer rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitReviewMutation.isPending
                ? t.common.saving
                : t.review.submitBtn}
            </button>
          </div>
        </form>
      )}

      {/* Step 4: Weekly Recap & Patch Lifecycle */}
      {activeStep === 4 && (
        <div className="grid min-w-0 gap-6">
          {/* Week Recap Card */}
          <section className="glass-surface grid min-w-0 gap-4 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-text">
                  {t.review.recapTitle} · {selectedWeekId}
                </h3>
              </div>
              <span
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  savedReview
                    ? "border-ok/45 bg-ok/15 text-ok-fg"
                    : "border-border-subtle bg-surface-elevated text-muted"
                }`}
              >
                {savedReview
                  ? t.review.recapSavedStatus
                  : t.review.recapNotSavedStatus}
              </span>
            </div>

            {savedReview ? (
              <div className="grid min-w-0 gap-4">
                <div
                  className={`grid min-w-0 gap-3 ${
                    advancedMode ? "sm:grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  <div className="rounded-xl border border-border-subtle bg-surface-elevated/65 p-3.5">
                    <div className="text-xs font-medium text-muted">
                      {t.kpi.weeklyRate}
                    </div>
                    <div
                      className={`mt-1 text-xl font-bold tabular-nums ${
                        telemetry.averageRatePct >= 70 ? "text-ok" : "text-warn"
                      }`}
                    >
                      {telemetry.averageRatePct}%
                    </div>
                  </div>
                  {advancedMode && (
                    <div className="rounded-xl border border-border-subtle bg-surface-elevated/65 p-3.5">
                      <div className="text-xs font-medium text-muted">
                        {t.review.recapRecoveryTitle}
                      </div>
                      <div
                        className={`mt-1 text-xs font-semibold ${
                          savedReview.payload.recoveryCompleted
                            ? "text-ok-fg"
                            : "text-warn-fg"
                        }`}
                      >
                        {savedReview.payload.recoveryCompleted
                          ? t.review.recoveryDoneHint
                          : t.review.recoveryPendingHint}
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-border-subtle bg-surface-elevated/65 p-3.5">
                  <div className="text-xs font-semibold text-muted">
                    {t.review.reflectionLabel}
                  </div>
                  <p className="mt-1 text-sm text-text">
                    {savedReview.payload.reflectionNote.trim() || (
                      <span className="text-muted">
                        {t.review.noReflectionHint}
                      </span>
                    )}
                  </p>
                </div>

                {savedReview.payload.skippedHabits.length > 0 && (
                  <div className="grid min-w-0 gap-2">
                    <div className="text-xs font-semibold text-muted">
                      {t.review.skippedHabitsTitle}
                    </div>
                    <div className="grid min-w-0 gap-2">
                      {savedReview.payload.skippedHabits.map((sk) => (
                        <div
                          key={sk.habitId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-elevated/65 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-text">
                              {habitNameMap.get(sk.habitId) ?? sk.habitId}
                            </span>
                            {advancedMode && (
                              <span className="ml-2 font-mono text-[10px] text-muted/65">
                                {sk.habitId}
                              </span>
                            )}
                            {sk.reason.trim() && (
                              <p className="mt-0.5 text-muted">
                                {sk.reason.trim()}
                              </p>
                            )}
                          </div>
                          <span className="rounded border border-border-subtle bg-bg px-2 py-0.5 font-mono text-[10px] font-bold text-muted">
                            {t.review.skippedBadge}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {weekPatches.length > 0 && (
                  <div className="grid min-w-0 gap-2">
                    <div className="text-xs font-semibold text-muted">
                      {t.review.weekPatchesTitle}
                    </div>
                    <div className="grid min-w-0 gap-2">
                      {weekPatches.map((wp) => (
                        <div
                          key={wp.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-elevated/65 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-semibold text-text">
                                {habitNameMap.get(wp.habitId) ?? wp.habitId}
                              </span>
                              {advancedMode && (
                                <span className="font-mono text-[10px] text-muted/65">
                                  {wp.habitId}
                                </span>
                              )}
                              <span className="text-muted">
                                · {t.review.rootCauses[wp.rootCause]}
                              </span>
                            </div>
                            <p className="mt-0.5 text-text/90">
                              {wp.systemPatch}
                            </p>
                          </div>
                          <span className="rounded border border-border-subtle bg-bg px-2 py-0.5 font-mono text-[11px] text-accent">
                            {t.review.patchStatuses[wp.status]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-elevated/65 p-4 text-xs text-muted">
                <span>{t.review.recapNotSavedDesc}</span>
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className="cursor-pointer rounded-lg border border-accent/40 bg-accent/15 px-3 py-1.5 font-semibold text-accent transition hover:bg-accent/25"
                >
                  {t.review.jumpToWrapUpBtn}
                </button>
              </div>
            )}
          </section>

          {/* Copyable ChatGPT-style Weekly Report & PDF Export Card */}
          {savedReview && (
            <section
              data-weekly-report-message="true"
              className="glass-surface grid min-w-0 gap-3.5 rounded-2xl p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-text">
                  {t.review.reportMessageTitle}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      busyReportAction?.weekId === selectedWeekId &&
                      busyReportAction.action === "copy"
                    }
                    onClick={() =>
                      void handleCopyReportMessage(
                        selectedWeekId,
                        selectedReportQuery.data,
                      )
                    }
                    className="cursor-pointer rounded-xl border border-accent/45 bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/25 disabled:opacity-50"
                  >
                    {copiedWeekId === selectedWeekId
                      ? `✓ ${t.review.copiedMessageBtn}`
                      : t.review.copyMessageBtn}
                  </button>
                  <button
                    type="button"
                    disabled={
                      busyReportAction?.weekId === selectedWeekId &&
                      busyReportAction.action === "pdf"
                    }
                    onClick={() =>
                      void handlePrintReportPdf(
                        selectedWeekId,
                        selectedReportQuery.data,
                      )
                    }
                    className="cursor-pointer rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
                  >
                    {t.review.exportPdfBtn}
                  </button>
                </div>
              </div>

              {selectedReportQuery.isLoading ? (
                <p className="text-xs text-muted">{t.review.loadingReport}</p>
              ) : selectedReportQuery.error ? (
                <p className="text-xs text-bad-fg">
                  {formatApiError(
                    selectedReportQuery.error,
                    t.common.errorLoad,
                  )}
                </p>
              ) : selectedReportQuery.data ? (
                <pre className="max-h-[420px] overflow-x-auto overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-border-subtle bg-bg/75 p-4 font-mono text-xs leading-relaxed text-text select-all">
                  {formatWeeklyReviewMessage(selectedReportQuery.data, locale)}
                </pre>
              ) : null}
            </section>
          )}

          {/* Collapsible Patch Lifecycle Table */}
          <section className="glass-surface grid min-w-0 rounded-2xl">
            <div className="flex items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
              <button
                type="button"
                data-patch-lifecycle-toggle="true"
                aria-expanded={patchesOpen}
                onClick={() => setPatchesOpen((prev) => !prev)}
                className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 rounded-xl text-left transition hover:text-accent"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-text">
                    {t.review.patchLogTitle}
                  </h3>
                  <span className="rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-accent">
                    {sortedPatches.length}
                  </span>
                </div>
                <span
                  aria-hidden="true"
                  className={`text-sm text-muted transition-transform ${
                    patchesOpen ? "rotate-180" : ""
                  }`}
                >
                  ▾
                </span>
              </button>
              <ConceptInfoButton topic="patchLifecycle" />
            </div>

            {patchesOpen && (
              <>
                <div
                  data-review-patches-mobile="true"
                  className="grid gap-3 border-t border-border-subtle p-4 md:hidden"
                >
                  {sortedPatches.length === 0 ? (
                    <p className="py-2 text-center text-xs text-muted">
                      {t.review.noPatches}
                    </p>
                  ) : (
                    sortedPatches.map((patch) => {
                      const delta = computePatchEmpiricalDelta(
                        patch,
                        reviews,
                        telemetry,
                      );
                      const resolvedName = habitNameMap.get(patch.habitId);
                      return (
                        <article
                          key={patch.id}
                          className="grid min-w-0 gap-2.5 rounded-xl border border-border-subtle bg-surface-elevated/65 p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="break-words font-semibold text-text">
                                {resolvedName ?? patch.habitId}
                              </div>
                              {advancedMode && resolvedName && (
                                <div className="font-mono text-[10px] text-muted/65">
                                  {patch.habitId}
                                </div>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-[11px] text-muted">
                              {patch.weekId}
                            </span>
                          </div>

                          <div className="text-[11px] text-muted">
                            {t.review.causeCol}:{" "}
                            <span className="font-medium text-text">
                              {t.review.rootCauses[patch.rootCause]}
                            </span>
                          </div>

                          <p className="break-words text-text">
                            {patch.systemPatch}
                          </p>

                          <div className="rounded-lg border border-border-subtle/70 bg-bg/50 px-2.5 py-1.5 font-mono text-[11px]">
                            {delta.baselineRatePct !== null &&
                            delta.nextRatePct !== null &&
                            delta.deltaPct !== null ? (
                              <span
                                className={
                                  delta.deltaPct >= 0
                                    ? "text-ok-fg"
                                    : "text-bad-fg"
                                }
                              >
                                {patch.weekId}: {delta.baselineRatePct}% →{" "}
                                {delta.nextWeekId}: {delta.nextRatePct}% (
                                {delta.deltaPct >= 0 ? "+" : ""}
                                {delta.deltaPct}%)
                              </span>
                            ) : (
                              <span className="text-muted">
                                {delta.nextWeekId}: {t.review.pendingNextWeek}
                              </span>
                            )}
                          </div>

                          <label className="grid gap-1 text-[11px] text-muted">
                            <span>{t.review.statusCol}</span>
                            <select
                              aria-label={`Mobile ${patch.habitId} ${patch.weekId} ${t.review.statusCol}`}
                              value={patch.status}
                              disabled={updatePatchMutation.isPending}
                              onChange={(e) => {
                                const status = PatchStatusSchema.parse(
                                  e.target.value,
                                );
                                void handleUpdatePatchStatus(patch.id, status);
                              }}
                              className="min-h-9 w-full rounded-lg border border-border-subtle bg-bg px-2.5 py-1.5 font-mono text-xs text-text outline-none focus:border-accent"
                            >
                              {PatchStatusSchema.options.map((st) => (
                                <option key={st} value={st}>
                                  {t.review.patchStatuses[st]}
                                </option>
                              ))}
                            </select>
                          </label>
                        </article>
                      );
                    })
                  )}
                </div>

                <div className="hidden overflow-x-auto border-t border-border-subtle px-5 py-4 md:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-subtle uppercase text-muted">
                        <th className="py-2 pr-3">{t.review.weekCol}</th>
                        <th className="py-2 pr-3">{t.review.habitCol}</th>
                        <th className="py-2 pr-3">{t.review.causeCol}</th>
                        <th className="py-2 pr-3">{t.review.patchCol}</th>
                        <th className="py-2 pr-3">
                          {t.review.empiricalDeltaCol}
                        </th>
                        <th className="py-2 text-right">
                          {t.review.statusCol}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedPatches.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-2 py-4 text-center text-xs text-muted"
                          >
                            {t.review.noPatches}
                          </td>
                        </tr>
                      ) : (
                        sortedPatches.map((patch) => {
                          const delta = computePatchEmpiricalDelta(
                            patch,
                            reviews,
                            telemetry,
                          );
                          const resolvedName = habitNameMap.get(patch.habitId);
                          return (
                            <tr
                              key={patch.id}
                              className="border-b border-border-subtle"
                            >
                              <td className="py-2.5 pr-3 font-mono text-muted">
                                {patch.weekId}
                              </td>
                              <td className="py-2.5 pr-3">
                                {resolvedName ? (
                                  <div className="grid min-w-0">
                                    <span className="font-semibold text-text">
                                      {resolvedName}
                                    </span>
                                    {advancedMode && (
                                      <span className="font-mono text-[10px] text-muted/65">
                                        {patch.habitId}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="font-mono font-semibold text-accent">
                                    {patch.habitId}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 pr-3 text-text">
                                {t.review.rootCauses[patch.rootCause]}
                              </td>
                              <td className="py-2.5 pr-3 text-text">
                                {patch.systemPatch}
                              </td>
                              <td className="py-2.5 pr-3 font-mono">
                                {delta.baselineRatePct !== null &&
                                delta.nextRatePct !== null &&
                                delta.deltaPct !== null ? (
                                  <span
                                    className={
                                      delta.deltaPct >= 0
                                        ? "text-ok-fg"
                                        : "text-bad-fg"
                                    }
                                  >
                                    {patch.weekId}: {delta.baselineRatePct}% →{" "}
                                    {delta.nextWeekId}: {delta.nextRatePct}% (
                                    {delta.deltaPct >= 0 ? "+" : ""}
                                    {delta.deltaPct}%)
                                  </span>
                                ) : (
                                  <span className="text-muted">
                                    {delta.nextWeekId}:{" "}
                                    {t.review.pendingNextWeek}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 text-right">
                                <select
                                  aria-label={`${patch.habitId} ${patch.weekId} ${t.review.statusCol}`}
                                  value={patch.status}
                                  disabled={updatePatchMutation.isPending}
                                  onChange={(e) => {
                                    const status = PatchStatusSchema.parse(
                                      e.target.value,
                                    );
                                    void handleUpdatePatchStatus(
                                      patch.id,
                                      status,
                                    );
                                  }}
                                  className="rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 font-mono text-xs text-text outline-none focus:border-accent"
                                >
                                  {PatchStatusSchema.options.map((st) => (
                                    <option key={st} value={st}>
                                      {t.review.patchStatuses[st]}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveStep(3)}
              className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2.5 text-xs font-semibold text-text transition hover:border-border-hover"
            >
              {t.review.prevStepBtn}
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(3)}
              className="cursor-pointer rounded-xl border border-accent/40 bg-accent/12 px-4 py-2.5 text-xs font-semibold text-accent transition hover:bg-accent/20"
            >
              {t.review.editReviewBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
