import {
  type DiagnosticPatch,
  type IsoWeekId,
  type PatchStatus,
  PatchStatusSchema,
  type RootCause,
  RootCauseSchema,
} from "@coherence/contracts";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ApiClientError } from "../../lib/api-client.js";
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
  shiftIsoWeekId,
  sortPatchesDescending,
  type WeeklyReviewStep,
} from "./tracking-helpers.js";
import { useTrackingI18n } from "./tracking-i18n.js";
import {
  usePatches,
  useSubmitWeeklyReview,
  useUpdatePatchStatus,
  useWeeklyReviews,
  useWeeklyTelemetry,
} from "./use-tracking.js";

export interface WeeklyReviewViewProps {
  initialStep?: WeeklyReviewStep | undefined;
}

export function WeeklyReviewView({ initialStep = 1 }: WeeklyReviewViewProps) {
  const { data: user } = useAuthMe();
  const { t } = useTrackingI18n();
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
  >({});
  const [reflectionNote, setReflectionNote] = useState("");
  const [recoveryCompleted, setRecoveryCompleted] = useState(true);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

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

    const nextDiags: Record<
      string,
      { rootCause: RootCause; systemPatch: string }
    > = {};
    if (savedReview) {
      for (const d of savedReview.payload.diagnostics) {
        nextDiags[d.habitId] = {
          rootCause: d.rootCause,
          systemPatch: d.systemPatch,
        };
      }
      setReflectionNote(savedReview.payload.reflectionNote);
      setRecoveryCompleted(savedReview.payload.recoveryCompleted);
    } else {
      setReflectionNote("");
      setRecoveryCompleted(true);
    }
    setDiagDrafts(nextDiags);
    setHydratedKey(targetHydrationKey);
  }, [reviewsQuery.isLoading, hydratedKey, targetHydrationKey, savedReview]);

  if (telemetryQuery.isLoading || reviewsQuery.isLoading) {
    return (
      <div className="glass-surface rounded-2xl p-6 text-sm text-[#7d8b9e]">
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
        <h2 className="text-base font-bold text-[#eef2f6]">
          {t.common.noSpecTitle}
        </h2>
        <p className="mt-1 text-sm text-[#7d8b9e]">{t.common.noSpecDesc}</p>
      </div>
    );
  }

  const queryError =
    telemetryQuery.error ?? reviewsQuery.error ?? patchesQuery.error;
  if (queryError || !telemetry) {
    return (
      <div className="rounded-2xl border border-[#ef4444]/50 bg-[#ef4444]/15 p-6 text-sm text-[#fecaca]">
        {formatApiError(queryError, t.common.errorLoad)}
      </div>
    );
  }

  const habitsNeedingDebug = getHabitsNeedingDebug(telemetry.habitRates);
  const validDiagCount = countValidReviewDiagnostics(
    habitsNeedingDebug,
    diagDrafts,
  );
  const allDiagnosticsValid = areReviewDiagnosticsValid(
    habitsNeedingDebug,
    diagDrafts,
  );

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

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!telemetry || !allDiagnosticsValid) return;
    setStatusMsg(null);

    const diagnostics: DiagnosticPatch[] = habitsNeedingDebug.map((h) => {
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

  return (
    <div className="grid min-w-0 gap-6">
      {/* Header & Week Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#eef2f6]">
            {t.review.title}
          </h2>
          <p className="font-mono text-xs text-[#7d8b9e]">
            {telemetry.weekId} · {telemetry.startDate} – {telemetry.endDate} ·{" "}
            {t.kpi.weeklyRate}: {telemetry.averageRatePct}%
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label={t.review.prevWeek}
            onClick={() => setManualWeekId(shiftIsoWeekId(selectedWeekId, -1))}
            className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-3 py-1.5 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8]"
          >
            ←
          </button>
          <span className="rounded-xl border border-white/10 bg-[#11161d] px-3.5 py-1.5 font-mono text-xs font-bold text-[#38bdf8]">
            {selectedWeekId}
          </span>
          <button
            type="button"
            aria-label={t.review.nextWeek}
            onClick={() => setManualWeekId(shiftIsoWeekId(selectedWeekId, 1))}
            className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-3 py-1.5 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8]"
          >
            →
          </button>
          {selectedWeekId !== currentWeek && (
            <button
              type="button"
              onClick={() => setManualWeekId(null)}
              className="cursor-pointer rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-3 py-1.5 text-xs font-semibold text-[#38bdf8] hover:bg-[#38bdf8]/20"
            >
              {t.review.currentWeek}
            </button>
          )}
        </div>
      </div>

      {/* 4-Step Wizard Stepper */}
      <nav
        aria-label={t.review.stepperLabel}
        className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {wizardSteps.map(({ step, title, cue }) => {
          const status = stepStatuses[step];
          const isActive = status === "active";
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
                  ? "border-[#38bdf8] bg-[#38bdf8]/18 text-[#eef2f6] shadow-[0_0_0_1px_rgba(56,189,248,0.25)]"
                  : status === "attention"
                    ? "border-[#f59e0b]/45 bg-[#f59e0b]/10 text-[#fde68a] hover:border-[#f59e0b]"
                    : status === "done"
                      ? "border-[#22c55e]/35 bg-[#22c55e]/10 text-[#d1fae5] hover:border-[#22c55e]/60"
                      : "border-white/10 bg-[#161d26]/70 text-[#7d8b9e] hover:border-white/25 hover:text-[#eef2f6]"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                    isActive
                      ? "bg-[#38bdf8] text-[#071018]"
                      : status === "attention"
                        ? "bg-[#f59e0b]/30 text-[#fde68a]"
                        : status === "done"
                          ? "bg-[#22c55e]/25 text-[#86efac]"
                          : "bg-white/10 text-[#7d8b9e]"
                  }`}
                >
                  {status === "done"
                    ? "✓"
                    : status === "attention"
                      ? "!"
                      : step}
                </span>
                <span className="truncate">{title}</span>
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
              ? "border-[#22c55e]/50 bg-[#22c55e]/15 text-[#86efac]"
              : "border-[#ef4444]/60 bg-[#ef4444]/15 text-[#fecaca]"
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
              <div className="text-xs font-medium text-[#7d8b9e]">
                {t.kpi.weeklyRate}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span
                  className={`text-2xl font-bold tabular-nums ${
                    telemetry.averageRatePct >= 70
                      ? "text-[#22c55e]"
                      : "text-[#f59e0b]"
                  }`}
                >
                  {telemetry.averageRatePct}%
                </span>
                {overallMveShare !== null && (
                  <span className="font-mono text-[11px] text-[#7d8b9e]">
                    {t.kpi.fullLabel} {100 - overallMveShare}% ·{" "}
                    {t.kpi.mveShareLabel} {overallMveShare}%
                  </span>
                )}
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-[#7d8b9e]">
                {t.review.habitsBelow70Label}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span
                  className={`text-2xl font-bold tabular-nums ${
                    habitsNeedingDebug.length === 0
                      ? "text-[#22c55e]"
                      : "text-[#ef4444]"
                  }`}
                >
                  {habitsNeedingDebug.length} / {telemetry.habitRates.length}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    savedReview
                      ? "bg-[#22c55e]/15 text-[#86efac]"
                      : "bg-white/8 text-[#7d8b9e]"
                  }`}
                >
                  {savedReview
                    ? t.review.recapSavedStatus
                    : t.review.recapNotSavedStatus}
                </span>
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-[#7d8b9e]">
                {t.review.antiGoalBreachesLabel}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span
                  className={`text-2xl font-bold tabular-nums ${
                    telemetry.antiGoalBreaches === 0
                      ? "text-[#22c55e]"
                      : "text-[#ef4444]"
                  }`}
                >
                  {telemetry.antiGoalBreaches}
                </span>
                {telemetry.primaryInvariant && (
                  <span className="truncate font-mono text-[11px] text-[#7d8b9e]">
                    {telemetry.primaryInvariant.label}:{" "}
                    {telemetry.primaryInvariant.completedCount}/
                    {telemetry.primaryInvariant.targetWeekly}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="glass-surface grid min-w-0 gap-3 rounded-2xl p-5">
            {telemetry.habitRates.map((hr) => {
              const mveShare = computeMveSharePct(hr.fullCount, hr.mveCount);
              const highMve =
                mveShare !== null && mveShare > 50 && hr.completedCount > 0;
              const barPct = Math.min(100, Math.max(0, hr.ratePct));

              return (
                <div
                  key={hr.habitId}
                  className="grid min-w-0 gap-2 rounded-xl border border-white/8 bg-[#161d26]/65 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-semibold text-[#eef2f6]">
                          {hr.name}
                        </span>
                        <span className="font-mono text-[11px] text-[#7d8b9e]/70">
                          {hr.habitId} · {hr.parentKr}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-[#7d8b9e] tabular-nums">
                        {hr.completedCount} / {hr.targetDays}
                      </span>
                      <span className="rounded border border-white/10 bg-[#090c10]/60 px-2 py-0.5 font-mono text-[11px] text-[#eef2f6]">
                        {t.kpi.fullLabel}: {hr.fullCount} ·{" "}
                        {t.kpi.mveShareLabel}: {hr.mveCount}
                      </span>
                      {highMve && (
                        <span className="rounded border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-2 py-0.5 text-[11px] text-[#fde68a]">
                          {t.review.mveHighWarn} ({mveShare}%)
                        </span>
                      )}
                      <span
                        className={`min-w-[48px] text-right font-mono text-sm font-bold tabular-nums ${
                          hr.ratePct >= 70 ? "text-[#22c55e]" : "text-[#ef4444]"
                        }`}
                      >
                        {hr.ratePct}%
                      </span>
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all ${
                        hr.ratePct >= 70 ? "bg-[#22c55e]" : "bg-[#ef4444]"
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
              className="cursor-pointer rounded-xl bg-[#38bdf8] px-5 py-2.5 text-xs font-semibold text-[#071018] transition hover:brightness-110"
            >
              {t.review.nextStepBtn}
            </button>
          </div>
        </section>
      )}

      {/* Step 2: 70% Diagnostics */}
      {activeStep === 2 && (
        <section className="glass-surface grid min-w-0 gap-5 rounded-2xl p-5">
          {habitsNeedingDebug.length === 0 ? (
            <div className="rounded-xl border border-[#22c55e]/35 bg-[#22c55e]/10 p-5">
              <h3 className="text-sm font-bold text-[#86efac]">
                {t.review.allAbove70Title}
              </h3>
              <p className="mt-1 text-xs text-[#d1fae5]">
                {t.review.allAbove70Desc}
              </p>
            </div>
          ) : (
            <div className="grid min-w-0 gap-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#f59e0b]">
                    {t.review.diagnosticsTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#7d8b9e]">
                    {t.review.diagnosticsRequiredHint}
                  </p>
                </div>
                <span
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                    allDiagnosticsValid
                      ? "border-[#22c55e]/45 bg-[#22c55e]/15 text-[#86efac]"
                      : "border-[#f59e0b]/45 bg-[#f59e0b]/15 text-[#fde68a]"
                  }`}
                >
                  {validDiagCount} / {habitsNeedingDebug.length}
                </span>
              </div>

              <div className="grid min-w-0 gap-3">
                {habitsNeedingDebug.map((hr) => {
                  const draft: { rootCause: RootCause; systemPatch: string } =
                    diagDrafts[hr.habitId] ?? {
                      rootCause: "FRICTION",
                      systemPatch: "",
                    };
                  const trimmedLen = draft.systemPatch.trim().length;
                  const tooShort = trimmedLen < 5;

                  return (
                    <div
                      key={hr.habitId}
                      className="grid min-w-0 gap-3 rounded-xl border border-[#ef4444]/35 bg-[#161d26]/80 p-4 sm:grid-cols-3"
                    >
                      <div className="flex items-center justify-between gap-2 sm:col-span-3">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-bold text-[#eef2f6]">
                            {hr.name}
                          </span>
                          <span className="font-mono text-[11px] text-[#7d8b9e]/70">
                            {hr.habitId} · {hr.parentKr}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#ef4444] tabular-nums">
                          {hr.ratePct}%
                        </span>
                      </div>

                      <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
                        {t.review.rootCauseLabel}
                        <select
                          value={draft.rootCause}
                          onChange={(e) => {
                            const rootCause = RootCauseSchema.parse(
                              e.target.value,
                            );
                            setDiagDrafts((prev) => ({
                              ...prev,
                              [hr.habitId]: {
                                rootCause,
                                systemPatch:
                                  prev[hr.habitId]?.systemPatch ?? "",
                              },
                            }));
                          }}
                          className="rounded-lg border border-white/10 bg-[#090c10] px-2.5 py-2 text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                        >
                          {RootCauseSchema.options.map((rc) => (
                            <option key={rc} value={rc}>
                              {t.review.rootCauses[rc]}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e] sm:col-span-2">
                        <span className="flex items-center justify-between gap-2">
                          <span>{t.review.systemPatchLabel}</span>
                          <span className="font-mono text-[10px] text-[#7d8b9e]/75 tabular-nums">
                            {trimmedLen}/500
                          </span>
                        </span>
                        <input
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
                          className="rounded-lg border border-white/10 bg-[#090c10] px-3 py-2 text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                        />
                        {tooShort && (
                          <span className="text-[11px] text-[#fca5a5]">
                            {t.review.systemPatchMinLen}
                          </span>
                        )}
                      </label>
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
              className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-4 py-2.5 text-xs font-semibold text-[#eef2f6] transition hover:border-white/25"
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
              className="cursor-pointer rounded-xl bg-[#38bdf8] px-5 py-2.5 text-xs font-semibold text-[#071018] transition hover:brightness-110"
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
          className="glass-surface grid min-w-0 gap-5 rounded-2xl p-5"
        >
          <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-[#eef2f6]">
            {t.review.reflectionLabel}
            <textarea
              rows={3}
              maxLength={2000}
              value={reflectionNote}
              onChange={(e) => setReflectionNote(e.target.value)}
              placeholder={t.review.reflectionPlaceholder}
              className="rounded-xl border border-white/10 bg-[#090c10] p-3 text-sm font-normal text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label
            className={`group flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-3.5 transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#38bdf8]/60 ${
              recoveryCompleted
                ? "border-[#22c55e]/45 bg-[#22c55e]/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                : "border-white/10 bg-[#090c10]/60 hover:border-white/20"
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
                    ? "border-[#22c55e] bg-[#22c55e]/25 text-[#86efac]"
                    : "border-white/15 bg-[#161d26] text-transparent"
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
                <div className="text-xs font-semibold text-[#eef2f6]">
                  {t.review.recoveryLabel}
                </div>
                <div className="mt-0.5 text-[11px] text-[#7d8b9e]">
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
                  ? "border-[#22c55e]/60 bg-[#22c55e]/30"
                  : "border-white/15 bg-[#161d26]"
              }`}
            >
              <span
                className={`h-4 w-4 rounded-full transition-transform ${
                  recoveryCompleted
                    ? "translate-x-5 bg-[#86efac]"
                    : "translate-x-0 bg-[#7d8b9e]"
                }`}
              />
            </span>
          </label>

          {/* Compact Pre-Save Summary */}
          <div className="grid min-w-0 gap-2 rounded-xl border border-white/10 bg-[#161d26]/65 p-3.5 text-xs">
            <div className="font-semibold text-[#eef2f6]">
              {t.review.preSaveSummaryTitle}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#7d8b9e]">
              <span className="font-mono text-[#38bdf8]">{selectedWeekId}</span>
              <span>
                {t.kpi.weeklyRate}:{" "}
                <strong className="text-[#eef2f6]">
                  {telemetry.averageRatePct}%
                </strong>
              </span>
              <span>
                {t.review.habitsBelow70Label}:{" "}
                <strong className="text-[#eef2f6]">
                  {validDiagCount} / {habitsNeedingDebug.length}
                </strong>
              </span>
              <span>
                {t.review.recapRecoveryTitle}:{" "}
                <strong className="text-[#eef2f6]">
                  {recoveryCompleted
                    ? t.review.recoveryDoneHint
                    : t.review.recoveryPendingHint}
                </strong>
              </span>
            </div>
          </div>

          {!allDiagnosticsValid && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f59e0b]/45 bg-[#f59e0b]/12 px-4 py-3 text-xs text-[#fde68a]">
              <span>{t.review.diagnosticsMissingWarning}</span>
              <button
                type="button"
                onClick={() => setActiveStep(2)}
                className="cursor-pointer rounded-lg border border-[#f59e0b]/50 bg-[#f59e0b]/20 px-3 py-1 font-semibold text-[#fde68a] transition hover:bg-[#f59e0b]/30"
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
              className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-4 py-2.5 text-xs font-semibold text-[#eef2f6] transition hover:border-white/25"
            >
              {t.review.prevStepBtn}
            </button>
            <button
              type="submit"
              disabled={submitReviewMutation.isPending || !allDiagnosticsValid}
              className="cursor-pointer rounded-xl bg-[#38bdf8] px-5 py-2.5 text-xs font-semibold text-[#071018] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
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
          <section className="glass-surface grid min-w-0 gap-4 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#eef2f6]">
                  {t.review.recapTitle} · {selectedWeekId}
                </h3>
              </div>
              <span
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  savedReview
                    ? "border-[#22c55e]/45 bg-[#22c55e]/15 text-[#86efac]"
                    : "border-white/10 bg-[#161d26] text-[#7d8b9e]"
                }`}
              >
                {savedReview
                  ? t.review.recapSavedStatus
                  : t.review.recapNotSavedStatus}
              </span>
            </div>

            {savedReview ? (
              <div className="grid min-w-0 gap-4">
                <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/8 bg-[#161d26]/65 p-3.5">
                    <div className="text-xs font-medium text-[#7d8b9e]">
                      {t.kpi.weeklyRate}
                    </div>
                    <div
                      className={`mt-1 text-xl font-bold tabular-nums ${
                        telemetry.averageRatePct >= 70
                          ? "text-[#22c55e]"
                          : "text-[#f59e0b]"
                      }`}
                    >
                      {telemetry.averageRatePct}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/8 bg-[#161d26]/65 p-3.5">
                    <div className="text-xs font-medium text-[#7d8b9e]">
                      {t.review.recapRecoveryTitle}
                    </div>
                    <div
                      className={`mt-1 text-xs font-semibold ${
                        savedReview.payload.recoveryCompleted
                          ? "text-[#86efac]"
                          : "text-[#fde68a]"
                      }`}
                    >
                      {savedReview.payload.recoveryCompleted
                        ? t.review.recoveryDoneHint
                        : t.review.recoveryPendingHint}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/8 bg-[#161d26]/65 p-3.5">
                  <div className="text-xs font-semibold text-[#7d8b9e]">
                    {t.review.reflectionLabel}
                  </div>
                  <p className="mt-1 text-sm text-[#eef2f6]">
                    {savedReview.payload.reflectionNote.trim() || (
                      <span className="text-[#7d8b9e]">
                        {t.review.noReflectionHint}
                      </span>
                    )}
                  </p>
                </div>

                {weekPatches.length > 0 && (
                  <div className="grid min-w-0 gap-2">
                    <div className="text-xs font-semibold text-[#7d8b9e]">
                      {t.review.weekPatchesTitle}
                    </div>
                    <div className="grid min-w-0 gap-2">
                      {weekPatches.map((wp) => (
                        <div
                          key={wp.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#161d26]/65 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-semibold text-[#eef2f6]">
                                {habitNameMap.get(wp.habitId) ?? wp.habitId}
                              </span>
                              <span className="font-mono text-[10px] text-[#7d8b9e]/65">
                                {wp.habitId}
                              </span>
                              <span className="text-[#7d8b9e]">
                                · {t.review.rootCauses[wp.rootCause]}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[#eef2f6]/90">
                              {wp.systemPatch}
                            </p>
                          </div>
                          <span className="rounded border border-white/10 bg-[#090c10] px-2 py-0.5 font-mono text-[11px] text-[#38bdf8]">
                            {t.review.patchStatuses[wp.status]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#161d26]/65 p-4 text-xs text-[#7d8b9e]">
                <span>{t.review.recapNotSavedDesc}</span>
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className="cursor-pointer rounded-lg border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-3 py-1.5 font-semibold text-[#38bdf8] transition hover:bg-[#38bdf8]/25"
                >
                  {t.review.jumpToWrapUpBtn}
                </button>
              </div>
            )}
          </section>

          {/* Patch Lifecycle Table */}
          <section className="glass-surface min-w-0 rounded-2xl p-5">
            <h3 className="mb-3 text-sm font-bold text-[#eef2f6]">
              {t.review.patchLogTitle}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 uppercase text-[#7d8b9e]">
                    <th className="py-2 pr-3">{t.review.weekCol}</th>
                    <th className="py-2 pr-3">{t.review.habitCol}</th>
                    <th className="py-2 pr-3">{t.review.causeCol}</th>
                    <th className="py-2 pr-3">{t.review.patchCol}</th>
                    <th className="py-2 pr-3">{t.review.empiricalDeltaCol}</th>
                    <th className="py-2 text-right">{t.review.statusCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPatches.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-2 py-4 text-center text-xs text-[#7d8b9e]"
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
                        <tr key={patch.id} className="border-b border-white/6">
                          <td className="py-2.5 pr-3 font-mono text-[#7d8b9e]">
                            {patch.weekId}
                          </td>
                          <td className="py-2.5 pr-3">
                            {resolvedName ? (
                              <div className="grid min-w-0">
                                <span className="font-semibold text-[#eef2f6]">
                                  {resolvedName}
                                </span>
                                <span className="font-mono text-[10px] text-[#7d8b9e]/65">
                                  {patch.habitId}
                                </span>
                              </div>
                            ) : (
                              <span className="font-mono font-semibold text-[#38bdf8]">
                                {patch.habitId}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-[#eef2f6]">
                            {t.review.rootCauses[patch.rootCause]}
                          </td>
                          <td className="py-2.5 pr-3 text-[#eef2f6]">
                            {patch.systemPatch}
                          </td>
                          <td className="py-2.5 pr-3 font-mono">
                            {delta.baselineRatePct !== null &&
                            delta.nextRatePct !== null &&
                            delta.deltaPct !== null ? (
                              <span
                                className={
                                  delta.deltaPct >= 0
                                    ? "text-[#86efac]"
                                    : "text-[#fca5a5]"
                                }
                              >
                                {patch.weekId}: {delta.baselineRatePct}% →{" "}
                                {delta.nextWeekId}: {delta.nextRatePct}% (
                                {delta.deltaPct >= 0 ? "+" : ""}
                                {delta.deltaPct}%)
                              </span>
                            ) : (
                              <span className="text-[#7d8b9e]">
                                {delta.nextWeekId}: {t.review.pendingNextWeek}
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
                                void handleUpdatePatchStatus(patch.id, status);
                              }}
                              className="rounded-lg border border-white/15 bg-[#161d26] px-2.5 py-1 font-mono text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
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
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveStep(3)}
              className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-4 py-2.5 text-xs font-semibold text-[#eef2f6] transition hover:border-white/25"
            >
              {t.review.prevStepBtn}
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(3)}
              className="cursor-pointer rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-4 py-2.5 text-xs font-semibold text-[#38bdf8] transition hover:bg-[#38bdf8]/20"
            >
              {t.review.editReviewBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
