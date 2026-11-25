import {
  type DiagnosticPatch,
  type IsoWeekId,
  type PatchStatus,
  PatchStatusSchema,
  type RootCause,
  RootCauseSchema,
} from "@coherence/contracts";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { ApiClientError } from "../../lib/api-client.js";
import { useAuthMe } from "../auth/index.js";
import {
  computeMveSharePct,
  computePatchEmpiricalDelta,
  currentIsoWeekId,
  formatApiError,
  resolveLocalTodayIso,
  shiftIsoWeekId,
} from "./tracking-helpers.js";
import { useTrackingI18n } from "./tracking-i18n.js";
import {
  usePatches,
  useSubmitWeeklyReview,
  useUpdatePatchStatus,
  useWeeklyReviews,
  useWeeklyTelemetry,
} from "./use-tracking.js";

export function WeeklyReviewView() {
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
    setStatusMsg(null);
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

  const habitsNeedingDebug = telemetry.habitRates.filter((h) => h.ratePct < 70);
  const allDiagnosticsValid = habitsNeedingDebug.every((h) => {
    const draft = diagDrafts[h.habitId];
    return Boolean(draft && draft.systemPatch.trim().length >= 5);
  });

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

  const sortedPatches = [...patches].sort((a, b) => b.id - a.id);

  return (
    <div className="grid gap-6">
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

      {statusMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            statusMsg.kind === "ok"
              ? "border-[#22c55e]/50 bg-[#22c55e]/15 text-[#86efac]"
              : "border-[#ef4444]/60 bg-[#ef4444]/15 text-[#fecaca]"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Telemetry & 70% Debugger Table */}
      <section className="glass-surface rounded-2xl p-5">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase text-[#7d8b9e]">
                <th className="py-2 pr-4">{t.review.habitCol}</th>
                <th className="py-2 pr-4">{t.review.krCol}</th>
                <th className="py-2 pr-4">{t.review.actualTargetCol}</th>
                <th className="py-2 pr-4">{t.review.qualityCol}</th>
                <th className="py-2 text-right">{t.review.rateCol}</th>
              </tr>
            </thead>
            <tbody>
              {telemetry.habitRates.map((hr) => {
                const mveShare = computeMveSharePct(hr.fullCount, hr.mveCount);
                const highMve =
                  mveShare !== null && mveShare > 50 && hr.completedCount > 0;
                return (
                  <tr key={hr.habitId} className="border-b border-white/6">
                    <td className="py-3 pr-4">
                      <span className="mr-1.5 font-mono text-xs text-[#7d8b9e]">
                        {hr.habitId}
                      </span>
                      <span className="font-semibold text-[#eef2f6]">
                        {hr.name}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#a78bfa]">
                      {hr.parentKr}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#eef2f6]">
                      {hr.completedCount} / {hr.targetDays}
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-white/10 bg-[#161d26] px-2 py-0.5 font-mono text-[11px] text-[#eef2f6]">
                          {t.kpi.fullLabel}: {hr.fullCount} ·{" "}
                          {t.kpi.mveShareLabel}: {hr.mveCount}
                        </span>
                        {highMve && (
                          <span className="rounded border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-2 py-0.5 text-[11px] text-[#fde68a]">
                            {t.review.mveHighWarn} ({mveShare}%)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono text-sm font-bold">
                      <span
                        className={
                          hr.ratePct >= 70 ? "text-[#22c55e]" : "text-[#ef4444]"
                        }
                      >
                        {hr.ratePct}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Review Form */}
      <form
        onSubmit={(e) => void handleSubmitReview(e)}
        className="glass-surface grid gap-5 rounded-2xl p-5"
      >
        {habitsNeedingDebug.length > 0 && (
          <div className="grid gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#f59e0b]">
                {t.review.diagnosticsTitle}
              </h3>
              <p className="text-xs text-[#7d8b9e]">
                {t.review.diagnosticsRequiredHint}
              </p>
            </div>

            <div className="grid gap-3">
              {habitsNeedingDebug.map((hr) => {
                const draft: { rootCause: RootCause; systemPatch: string } =
                  diagDrafts[hr.habitId] ?? {
                    rootCause: "FRICTION",
                    systemPatch: "",
                  };
                const tooShort = draft.systemPatch.trim().length < 5;

                return (
                  <div
                    key={hr.habitId}
                    className="grid gap-3 rounded-xl border border-[#ef4444]/35 bg-[#161d26]/80 p-3.5 sm:grid-cols-3"
                  >
                    <div className="sm:col-span-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#eef2f6]">
                        <span className="mr-1.5 font-mono text-[#fca5a5]">
                          {hr.habitId}
                        </span>
                        {hr.name}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#ef4444]">
                        {hr.ratePct}%
                      </span>
                    </div>

                    <label className="grid gap-1 text-xs text-[#7d8b9e]">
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
                              systemPatch: prev[hr.habitId]?.systemPatch ?? "",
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

                    <label className="grid gap-1 text-xs text-[#7d8b9e] sm:col-span-2">
                      {t.review.systemPatchLabel}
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

        <label className="grid gap-1.5 text-xs font-semibold text-[#eef2f6]">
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

        <div className="flex justify-end">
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

      {/* Patch Lifecycle Table */}
      <section className="glass-surface rounded-2xl p-5">
        <h3 className="mb-3 text-sm font-bold text-[#eef2f6]">
          {t.review.patchLogTitle}
        </h3>
        {sortedPatches.length === 0 ? (
          <p className="text-xs text-[#7d8b9e]">{t.review.noPatches}</p>
        ) : (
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
                {sortedPatches.map((patch) => {
                  const delta = computePatchEmpiricalDelta(
                    patch,
                    reviews,
                    telemetry,
                  );
                  return (
                    <tr key={patch.id} className="border-b border-white/6">
                      <td className="py-2.5 pr-3 font-mono text-[#7d8b9e]">
                        {patch.weekId}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#38bdf8]">
                        {patch.habitId}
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
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
