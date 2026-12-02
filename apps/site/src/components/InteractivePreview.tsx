import { useId, useState } from "react";
import type { SiteCopy } from "../lib/i18n.js";
import {
  computeHabitRatePct,
  computeHabitStreak,
  computeOrthogonalityViolation,
  countCompletedDays,
  DEEP_WORK_SCENARIOS,
  isBelowRule70,
  isHabitCompleted,
  nextPatchStatus,
  PREVIEW_HABIT_DEFINITIONS,
  type PreviewHabitKey,
  type PreviewHabitStatus,
  type PreviewPatchStatus,
  type PreviewRootCause,
  TOUGH_WEEK_TODAY_OVERRIDE,
  WORKOUT_BLOCK,
} from "../lib/preview-engine.js";

type PreviewTab = "today" | "review" | "coherence";

function buildInitialTodayMap(): Record<PreviewHabitKey, PreviewHabitStatus> {
  return {
    strength: "FULL",
    deepWork: "FULL",
    reading: "MISSED",
  };
}

function buildInitialCauseMap(): Record<PreviewHabitKey, PreviewRootCause> {
  return {
    strength: "ENERGY_COLLISION",
    deepWork: "GOAL_CONFLICT",
    reading: "FRICTION",
  };
}

function buildInitialPatchStatusMap(): Record<
  PreviewHabitKey,
  PreviewPatchStatus
> {
  return {
    strength: "OPEN",
    deepWork: "OPEN",
    reading: "OPEN",
  };
}

const ROOT_CAUSE_KEYS: readonly PreviewRootCause[] = [
  "FRICTION",
  "ENERGY_COLLISION",
  "GOAL_CONFLICT",
];

const PATCH_STATUS_STYLE: Record<PreviewPatchStatus, string> = {
  OPEN: "border-warn/45 bg-warn/15 text-warn-fg",
  APPLIED: "border-accent/45 bg-accent/15 text-accent",
  VERIFIED: "border-ok/45 bg-ok/15 text-ok-fg",
};

const DOT_STATUS_STYLE: Record<PreviewHabitStatus, string> = {
  FULL: "border-ok/60 bg-ok text-accent-ink",
  MVE: "border-accent/60 bg-accent text-accent-ink",
  MISSED: "border-border-subtle bg-surface-deep text-muted",
};

export interface InteractivePreviewProps {
  copy: SiteCopy;
}

export function InteractivePreview({ copy }: InteractivePreviewProps) {
  const { preview } = copy;
  const tabIdBase = useId();
  const [activeTab, setActiveTab] = useState<PreviewTab>("today");
  const [todayStatuses, setTodayStatuses] =
    useState<Record<PreviewHabitKey, PreviewHabitStatus>>(buildInitialTodayMap);
  const [antiGoalClean, setAntiGoalClean] = useState(true);
  const [expandedDrawers, setExpandedDrawers] = useState<
    Partial<Record<PreviewHabitKey, boolean>>
  >({ strength: true });
  const [rootCauses, setRootCauses] =
    useState<Record<PreviewHabitKey, PreviewRootCause>>(buildInitialCauseMap);
  const [patchStatusMap, setPatchStatusMap] = useState<
    Record<PreviewHabitKey, PreviewPatchStatus>
  >(buildInitialPatchStatusMap);
  const [customPatchText, setCustomPatchText] = useState<
    Partial<Record<PreviewHabitKey, string>>
  >({});
  const [scheduleConflict, setScheduleConflict] = useState(true);
  const [selectedTraceHabit, setSelectedTraceHabit] =
    useState<PreviewHabitKey>("strength");

  function handleReset() {
    setTodayStatuses(buildInitialTodayMap());
    setAntiGoalClean(true);
    setRootCauses(buildInitialCauseMap());
    setPatchStatusMap(buildInitialPatchStatusMap());
    setCustomPatchText({});
    setScheduleConflict(true);
    setSelectedTraceHabit("strength");
  }

  function handleSetTodayStatus(
    habitId: PreviewHabitKey,
    status: PreviewHabitStatus,
  ) {
    setTodayStatuses((prev) => ({ ...prev, [habitId]: status }));
  }

  function toggleDrawer(habitId: PreviewHabitKey) {
    setExpandedDrawers((prev) => ({ ...prev, [habitId]: !prev[habitId] }));
  }

  const computedHabits = PREVIEW_HABIT_DEFINITIONS.map((def) => {
    const todayStatus = todayStatuses[def.id];
    const allDays: readonly PreviewHabitStatus[] = [
      ...def.priorDays,
      todayStatus,
    ];
    const completedCount = countCompletedDays(allDays);
    const ratePct = computeHabitRatePct(allDays, def.weeklyTarget);
    const streak = computeHabitStreak(allDays);
    const needsDebug = isBelowRule70(ratePct);
    return {
      def,
      meta: preview.habits[def.id],
      todayStatus,
      allDays,
      completedCount,
      ratePct,
      streak,
      needsDebug,
    };
  });

  const todayDoneCount = computedHabits.filter((h) =>
    isHabitCompleted(h.todayStatus),
  ).length;
  const weeklyAverage = Math.round(
    computedHabits.reduce((sum, h) => sum + h.ratePct, 0) /
      computedHabits.length,
  );
  const debugHabits = computedHabits.filter((h) => h.needsDebug);

  const deepWorkScenario = scheduleConflict
    ? DEEP_WORK_SCENARIOS.conflict
    : DEEP_WORK_SCENARIOS.aligned;
  const orthogonalityCheck = computeOrthogonalityViolation(
    WORKOUT_BLOCK.endMin,
    deepWorkScenario.startMin,
  );

  const selectedTrace =
    computedHabits.find((h) => h.def.id === selectedTraceHabit) ??
    computedHabits[0];

  const tabs: readonly { id: PreviewTab; label: string }[] = [
    { id: "today", label: preview.tabs.today },
    { id: "review", label: preview.tabs.review },
    { id: "coherence", label: preview.tabs.coherence },
  ];

  return (
    <section
      id="preview"
      className="border-b border-border-subtle py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <span className="inline-block rounded-full border border-accent/35 bg-accent/12 px-3 py-1 font-mono text-[11px] font-semibold tracking-wide text-accent uppercase">
            {preview.eyebrow}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
            {preview.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            {preview.subtitle}
          </p>
        </div>

        <div className="glass-surface mt-8 rounded-2xl p-4 sm:p-6">
          {/* Top Summary + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 font-mono font-semibold text-text">
                {preview.summary.todayDone}: {todayDoneCount}/
                {computedHabits.length}
              </span>
              <span className="rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 font-mono font-semibold text-accent">
                {preview.summary.weeklyAvg}: {weeklyAverage}%
              </span>
              <span
                className={`rounded-lg border px-2.5 py-1 font-mono font-semibold ${
                  antiGoalClean
                    ? "border-ok/40 bg-ok/15 text-ok-fg"
                    : "border-bad/45 bg-bad/15 text-bad-fg"
                }`}
              >
                {antiGoalClean
                  ? preview.summary.antiGoalClean
                  : preview.summary.antiGoalBreach}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-[11px] text-muted sm:inline">
                {preview.clientOnlyNote}
              </span>
              <button
                type="button"
                data-preview-reset="true"
                onClick={handleReset}
                className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-muted transition hover:border-border-hover hover:text-text"
              >
                {preview.resetBtn}
              </button>
            </div>
          </div>

          {/* Segmented Tab Bar */}
          <div
            role="tablist"
            aria-label={preview.title}
            className="mt-4 grid gap-1.5 rounded-xl border border-border-subtle bg-surface-deep p-1 sm:grid-cols-3"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`${tabIdBase}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`${tabIdBase}-panel-${tab.id}`}
                  data-preview-tab={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-10 cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                    selected
                      ? "bg-accent text-accent-ink shadow-sm"
                      : "text-muted hover:bg-hover-surface hover:text-text"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Panel 1: Today Check-in */}
          {activeTab === "today" && (
            <div
              id={`${tabIdBase}-panel-today`}
              role="tabpanel"
              aria-labelledby={`${tabIdBase}-tab-today`}
              className="mt-5 grid gap-4"
            >
              <div className="grid gap-3.5 md:grid-cols-3">
                {computedHabits.map((item) => {
                  const drawerOpen = Boolean(expandedDrawers[item.def.id]);
                  return (
                    <article
                      key={item.def.id}
                      data-preview-habit={item.def.id}
                      className="flex flex-col justify-between rounded-xl border border-border-subtle bg-surface-elevated/85 p-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-semibold text-muted uppercase">
                            {item.meta.domain}
                          </span>
                          <span className="rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-accent">
                            {item.def.krCode}
                          </span>
                        </div>

                        <h3 className="mt-1.5 text-sm font-bold text-text">
                          {item.meta.title}
                        </h3>

                        {item.def.isPrimaryInvariant && (
                          <span className="mt-1.5 inline-block rounded-md border border-purple/40 bg-purple/15 px-2 py-0.5 text-[10px] font-semibold text-purple">
                            {preview.today.primaryAnchorBadge} (≥{" "}
                            {item.def.invariantMin}/{item.def.weeklyTarget})
                          </span>
                        )}

                        {/* 7-day strip */}
                        <div className="mt-3 flex items-center justify-between gap-1">
                          {item.allDays.map((dayStatus, idx) => {
                            const dayLabel = preview.dayLabels[idx] ?? "";
                            const isTodaySlot = idx === item.allDays.length - 1;
                            return (
                              <div
                                key={`${item.def.id}-${dayLabel}`}
                                className="flex flex-col items-center gap-1"
                              >
                                <span
                                  className={`flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[9px] font-bold transition ${DOT_STATUS_STYLE[dayStatus]} ${
                                    isTodaySlot
                                      ? "ring-2 ring-accent/60 ring-offset-1 ring-offset-bg"
                                      : ""
                                  }`}
                                  title={`${dayLabel}: ${dayStatus}`}
                                >
                                  {dayStatus === "FULL"
                                    ? "✓"
                                    : dayStatus === "MVE"
                                      ? "M"
                                      : "·"}
                                </span>
                                <span
                                  className={`text-[10px] ${
                                    isTodaySlot
                                      ? "font-bold text-accent"
                                      : "text-muted"
                                  }`}
                                >
                                  {dayLabel}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                          <span>
                            {item.streak} {preview.today.streakUnit}
                          </span>
                          <span className="font-mono font-semibold text-text">
                            {item.completedCount}/{item.def.weeklyTarget} (
                            {item.ratePct}%)
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <div className="grid grid-cols-3 gap-1.5">
                          {(["FULL", "MVE", "MISSED"] as const).map(
                            (status) => {
                              const active = item.todayStatus === status;
                              const label =
                                status === "FULL"
                                  ? preview.today.actions.full
                                  : status === "MVE"
                                    ? preview.today.actions.mve
                                    : preview.today.actions.missed;
                              const activeStyle =
                                status === "FULL"
                                  ? "border-ok bg-ok text-accent-ink"
                                  : status === "MVE"
                                    ? "border-accent bg-accent text-accent-ink"
                                    : "border-bad bg-bad/90 text-white";
                              return (
                                <button
                                  key={status}
                                  type="button"
                                  aria-pressed={active}
                                  data-habit-action={`${item.def.id}-${status}`}
                                  onClick={() =>
                                    handleSetTodayStatus(item.def.id, status)
                                  }
                                  className={`min-h-9 cursor-pointer rounded-lg border px-2 py-1 text-xs font-semibold transition ${
                                    active
                                      ? activeStyle
                                      : "border-border-subtle bg-surface text-muted hover:border-border-hover hover:text-text"
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            },
                          )}
                        </div>

                        <button
                          type="button"
                          aria-expanded={drawerOpen}
                          onClick={() => toggleDrawer(item.def.id)}
                          className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-[11px] font-medium text-muted transition hover:text-text"
                        >
                          <span>{preview.today.drawerToggle}</span>
                          <span aria-hidden="true">
                            {drawerOpen ? "▴" : "▾"}
                          </span>
                        </button>

                        {drawerOpen && (
                          <div className="space-y-1.5 rounded-lg border border-border-subtle bg-surface-deep p-2.5 text-[11px] leading-relaxed">
                            <div>
                              <span className="font-semibold text-accent">
                                {preview.today.triggerLabel}:{" "}
                              </span>
                              <span className="text-muted">
                                {item.meta.trigger}
                              </span>
                            </div>
                            <div>
                              <span className="font-semibold text-ok-fg">
                                {preview.today.fullLabel}:{" "}
                              </span>
                              <span className="text-muted">
                                {item.meta.fullSpec}
                              </span>
                            </div>
                            <div>
                              <span className="font-semibold text-purple">
                                {preview.today.mveLabel}:{" "}
                              </span>
                              <span className="text-muted">
                                {item.meta.mveSpec}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Anti-Goal Interactive Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-elevated/85 p-4">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold tracking-wide text-muted uppercase">
                    {preview.today.antiGoalTitle}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-text">
                    {preview.today.antiGoalSubtitle}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={antiGoalClean}
                    onClick={() => setAntiGoalClean(true)}
                    className={`min-h-9 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      antiGoalClean
                        ? "border-ok bg-ok text-accent-ink"
                        : "border-border-subtle bg-surface text-muted hover:text-text"
                    }`}
                  >
                    {preview.today.antiGoalCleanBtn}
                  </button>
                  <button
                    type="button"
                    aria-pressed={!antiGoalClean}
                    onClick={() => setAntiGoalClean(false)}
                    className={`min-h-9 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      !antiGoalClean
                        ? "border-bad bg-bad/90 text-white"
                        : "border-border-subtle bg-surface text-muted hover:text-text"
                    }`}
                  >
                    {preview.today.antiGoalBreachBtn}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Panel 2: Weekly Review & 70% Debugger */}
          {activeTab === "review" && (
            <div
              id={`${tabIdBase}-panel-review`}
              role="tabpanel"
              aria-labelledby={`${tabIdBase}-tab-review`}
              className="mt-5 grid gap-5 lg:grid-cols-12"
            >
              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-xl border border-border-subtle bg-surface-elevated/85 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold tracking-wide text-text uppercase">
                      {preview.review.rateTitle}
                    </h3>
                    <span className="font-mono text-[11px] font-semibold text-warn-fg">
                      {preview.review.thresholdLabel}
                    </span>
                  </div>

                  <div className="mt-4 space-y-3.5">
                    {computedHabits.map((item) => {
                      const below70 = item.needsDebug;
                      return (
                        <div key={item.def.id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-text">
                              {item.meta.title}
                            </span>
                            <span
                              className={`font-mono font-bold ${
                                below70 ? "text-bad-fg" : "text-ok-fg"
                              }`}
                            >
                              {item.ratePct}%
                            </span>
                          </div>
                          <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-deep">
                            <div
                              className={`h-full rounded-full transition-all ${
                                below70 ? "bg-bad" : "bg-ok"
                              }`}
                              style={{ width: `${item.ratePct}%` }}
                            />
                            <div
                              aria-hidden="true"
                              title={preview.review.thresholdLabel}
                              className="absolute top-0 bottom-0 left-[70%] w-0.5 bg-warn"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <p className="mt-4 text-xs text-muted">
                    {preview.review.rule70Explainer}
                  </p>
                </div>

                {computedHabits
                  .filter((h) => h.def.isPrimaryInvariant)
                  .map((anchor) => {
                    const minReq = anchor.def.invariantMin ?? 2;
                    const satisfied = anchor.completedCount >= minReq;
                    return (
                      <div
                        key={anchor.def.id}
                        className={`rounded-xl border p-4 ${
                          satisfied
                            ? "border-ok/40 bg-ok/10"
                            : "border-bad/45 bg-bad/10"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold tracking-wide text-text uppercase">
                            {preview.review.invariantTitle}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                              satisfied
                                ? "bg-ok/20 text-ok-fg"
                                : "bg-bad/20 text-bad-fg"
                            }`}
                          >
                            {satisfied
                              ? preview.review.invariantOk
                              : preview.review.invariantRisk}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-muted">
                          {anchor.meta.title}:{" "}
                          <span className="font-mono font-semibold text-text">
                            {anchor.completedCount}/{anchor.def.weeklyTarget}
                          </span>{" "}
                          (min {minReq})
                        </p>
                      </div>
                    );
                  })}
              </div>

              <div className="space-y-4 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-text">
                    {preview.review.debuggerTitle}
                  </h3>
                  {debugHabits.length > 0 && (
                    <span className="rounded-full border border-warn/45 bg-warn/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-warn-fg">
                      {debugHabits.length}{" "}
                      {preview.review.debuggerRequiredBadge}
                    </span>
                  )}
                </div>

                {debugHabits.length === 0 ? (
                  <div className="rounded-xl border border-ok/40 bg-ok/10 p-5">
                    <div className="text-sm font-bold text-ok-fg">
                      {preview.review.debuggerHealthyTitle}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      {preview.review.debuggerHealthyDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setTodayStatuses(TOUGH_WEEK_TODAY_OVERRIDE)
                      }
                      className="mt-3 cursor-pointer rounded-lg border border-warn/45 bg-warn/15 px-3 py-1.5 text-xs font-semibold text-warn-fg transition hover:bg-warn/25"
                    >
                      {preview.review.simulateToughWeekBtn}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {debugHabits.map((item) => {
                      const cause = rootCauses[item.def.id];
                      const patchStatus = patchStatusMap[item.def.id];
                      const patchText =
                        customPatchText[item.def.id] ?? item.meta.defaultPatch;
                      return (
                        <div
                          key={item.def.id}
                          className="space-y-3 rounded-xl border border-warn/35 bg-surface-elevated/90 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold text-text">
                                {item.meta.title}
                              </div>
                              <div className="font-mono text-xs text-bad-fg">
                                {item.completedCount}/{item.def.weeklyTarget} (
                                {item.ratePct}% &lt; 70%)
                              </div>
                            </div>
                            <span
                              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold ${PATCH_STATUS_STYLE[patchStatus]}`}
                            >
                              {preview.review.patchStatuses[patchStatus]}
                            </span>
                          </div>

                          <div>
                            <div className="mb-1.5 text-[11px] font-semibold text-muted">
                              {preview.review.causeLabel}
                            </div>
                            <div className="grid gap-1.5 sm:grid-cols-3">
                              {ROOT_CAUSE_KEYS.map((key) => {
                                const selected = cause === key;
                                const causeInfo = preview.review.causes[key];
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() =>
                                      setRootCauses((prev) => ({
                                        ...prev,
                                        [item.def.id]: key,
                                      }))
                                    }
                                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                                      selected
                                        ? "border-accent bg-accent/15 text-accent"
                                        : "border-border-subtle bg-surface text-muted hover:text-text"
                                    }`}
                                  >
                                    {causeInfo.label}
                                  </button>
                                );
                              })}
                            </div>
                            <p className="mt-1.5 text-[11px] text-muted">
                              {preview.review.causes[cause].hint}
                            </p>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-muted">
                              {preview.review.patchLabel}
                              <input
                                type="text"
                                value={patchText}
                                placeholder={preview.review.patchPlaceholder}
                                onChange={(e) =>
                                  setCustomPatchText((prev) => ({
                                    ...prev,
                                    [item.def.id]: e.target.value,
                                  }))
                                }
                                className="mt-1 w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-text outline-none transition focus:border-accent"
                              />
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                            <span className="text-[11px] text-muted">
                              {preview.review.lifecycleLabel}:{" "}
                              <strong className="text-text">
                                {patchStatus}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPatchStatusMap((prev) => ({
                                  ...prev,
                                  [item.def.id]: nextPatchStatus(
                                    prev[item.def.id],
                                  ),
                                }))
                              }
                              className="cursor-pointer rounded-lg border border-accent/45 bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/25"
                            >
                              {preview.review.advancePatchBtn} →
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Panel 3: Coherence & Energy Orthogonality */}
          {activeTab === "coherence" && (
            <div
              id={`${tabIdBase}-panel-coherence`}
              role="tabpanel"
              aria-labelledby={`${tabIdBase}-tab-coherence`}
              className="mt-5 grid gap-5 lg:grid-cols-12"
            >
              {/* Left: Law 3 interactive buffer checker */}
              <div className="rounded-xl border border-border-subtle bg-surface-elevated/85 p-4 lg:col-span-6">
                <h3 className="text-sm font-bold text-text">
                  {preview.coherence.scheduleTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {preview.coherence.scheduleSubtitle}
                </p>

                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-ok/35 bg-ok/10 px-3.5 py-2.5 text-xs">
                    <div>
                      <div className="font-bold text-text">
                        {preview.coherence.workoutLabel}
                      </div>
                      <div className="font-mono text-muted">
                        {WORKOUT_BLOCK.label}
                      </div>
                    </div>
                    <span className="rounded-md border border-ok/40 bg-ok/15 px-2 py-0.5 font-mono text-[10px] font-bold text-ok-fg">
                      PHYSICAL · HIGH
                    </span>
                  </div>

                  <div className="flex items-center justify-between px-2 text-xs">
                    <span className="text-muted">
                      {preview.coherence.gapLabel}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                        orthogonalityCheck.violated
                          ? "border-bad/50 bg-bad/15 text-bad-fg"
                          : "border-ok/45 bg-ok/15 text-ok-fg"
                      }`}
                    >
                      {orthogonalityCheck.gapMinutes} min (min 15 min)
                    </span>
                  </div>

                  <div
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                      orthogonalityCheck.violated
                        ? "border-bad/50 bg-bad/15"
                        : "border-accent/40 bg-accent/10"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-text">
                        {preview.coherence.deepWorkLabel}
                      </div>
                      <div className="font-mono text-muted">
                        {deepWorkScenario.label}
                      </div>
                    </div>
                    <span className="rounded-md border border-purple/40 bg-purple/15 px-2 py-0.5 font-mono text-[10px] font-bold text-purple">
                      DEEP_WORK · HIGH
                    </span>
                  </div>
                </div>

                <div
                  className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    orthogonalityCheck.violated
                      ? "border-bad/50 bg-bad/15 text-bad-fg"
                      : "border-ok/40 bg-ok/15 text-ok-fg"
                  }`}
                >
                  {orthogonalityCheck.violated
                    ? preview.coherence.conflictAlert
                    : preview.coherence.alignedAlert}
                </div>

                <button
                  type="button"
                  data-preview-orthogonality-toggle="true"
                  onClick={() => setScheduleConflict((prev) => !prev)}
                  className="mt-4 w-full cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110"
                >
                  {scheduleConflict
                    ? preview.coherence.toggleFixBtn
                    : preview.coherence.toggleConflictBtn}
                </button>
              </div>

              {/* Right: 0 Orphan Lineage Explorer */}
              <div className="rounded-xl border border-border-subtle bg-surface-elevated/85 p-4 lg:col-span-6">
                <h3 className="text-sm font-bold text-text">
                  {preview.coherence.traceTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {preview.coherence.traceSubtitle}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {computedHabits.map((h) => {
                    const active = selectedTrace?.def.id === h.def.id;
                    return (
                      <button
                        key={h.def.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedTraceHabit(h.def.id)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-accent bg-accent text-accent-ink"
                            : "border-border-subtle bg-surface text-muted hover:text-text"
                        }`}
                      >
                        {h.meta.title}
                      </button>
                    );
                  })}
                </div>

                {selectedTrace && (
                  <div className="mt-4 space-y-2">
                    <div className="text-[11px] font-semibold tracking-wide text-muted uppercase">
                      {preview.coherence.traceSelectHint}
                    </div>
                    {[
                      {
                        label: preview.coherence.traceSteps.vision,
                        value: selectedTrace.meta.linkedVision,
                        tone: "border-accent/35 bg-accent/10 text-accent",
                      },
                      {
                        label: preview.coherence.traceSteps.okr,
                        value: selectedTrace.meta.linkedGoal,
                        tone: "border-purple/35 bg-purple/10 text-purple",
                      },
                      {
                        label: preview.coherence.traceSteps.kr,
                        value: selectedTrace.meta.linkedKr,
                        tone: "border-purple/35 bg-purple/10 text-purple",
                      },
                      {
                        label: preview.coherence.traceSteps.block,
                        value: selectedTrace.meta.linkedBlock,
                        tone: "border-border-subtle bg-surface text-text",
                      },
                      {
                        label: preview.coherence.traceSteps.habit,
                        value: `${selectedTrace.meta.title} (${selectedTrace.completedCount}/${selectedTrace.def.weeklyTarget})`,
                        tone: "border-ok/35 bg-ok/10 text-ok-fg",
                      },
                    ].map((step) => (
                      <div
                        key={step.label}
                        className={`rounded-xl border px-3 py-2 text-xs ${step.tone}`}
                      >
                        <div className="font-mono text-[10px] font-bold uppercase opacity-90">
                          {step.label}
                        </div>
                        <div className="mt-0.5 font-semibold text-text">
                          {step.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
