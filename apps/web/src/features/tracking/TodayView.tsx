import type {
  AtomicHabit,
  ExecutionStatus,
  HabitDailyItem,
  IsoDate,
  KeyResult,
  SystemSpec,
} from "@coherence/contracts";
import { useMemo, useState } from "react";
import { ApiClientError } from "../../lib/api-client.js";
import { useAuthMe } from "../auth/index.js";
import {
  CalendarPopover,
  ConfirmDeleteModal,
  HabitModal,
} from "./TrackingModals.js";
import {
  buildTodayDraftKey,
  compareKrId,
  computeMveSharePct,
  findHabitDependencies,
  formatApiError,
  formatHumanIsoDate,
  nextAvailableId,
  resolveLocalTodayIso,
  shiftIsoDate,
  WEEKDAY_CODES,
} from "./tracking-helpers.js";
import { useTrackingI18n } from "./tracking-i18n.js";
import {
  useDaily,
  useLogAntiGoal,
  useLogDaily,
  usePatches,
  useSaveSpecJson,
  useSpec,
} from "./use-tracking.js";

function priorityColor(priority: number): string {
  if (priority === 1) return "border-l-[#38bdf8]";
  if (priority === 2) return "border-l-[#a78bfa]";
  if (priority === 3) return "border-l-[#22c55e]";
  return "border-l-[#38bdf8]";
}

function dotTone(status: ExecutionStatus | null | undefined): string {
  if (status === "FULL") {
    return "border-[#22c55e]/60 bg-[#22c55e]/25 text-[#86efac]";
  }
  if (status === "MVE") {
    return "border-[#f59e0b]/60 bg-[#f59e0b]/25 text-[#fde68a]";
  }
  if (status === "MISSED") {
    return "border-[#ef4444]/60 bg-[#ef4444]/25 text-[#fca5a5]";
  }
  return "border-white/10 bg-[#161d26] text-[#7d8b9e]";
}

export function TodayView() {
  const { data: user } = useAuthMe();
  const { t, localeTag, dayLabels } = useTrackingI18n();
  const localTodayIso = useMemo(
    () => resolveLocalTodayIso(user?.timezone),
    [user?.timezone],
  );
  const [manualDate, setManualDate] = useState<IsoDate | null>(null);
  const selectedDate = manualDate ?? localTodayIso;

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [expandedDetails, setExpandedDetails] = useState<
    Record<string, boolean>
  >({});
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>(
    {},
  );
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [durationDrafts, setDurationDrafts] = useState<Record<string, string>>(
    {},
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [habitModalState, setHabitModalState] = useState<{
    open: boolean;
    mode: "add" | "edit";
    habit: AtomicHabit;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AtomicHabit | null>(null);

  const dailyQuery = useDaily(selectedDate);
  const specQuery = useSpec();
  const patchesQuery = usePatches();

  const logDailyMutation = useLogDaily();
  const logAntiGoalMutation = useLogAntiGoal();
  const saveSpecJsonMutation = useSaveSpecJson();

  const spec = specQuery.data?.spec;
  const daily = dailyQuery.data;
  const patches = patchesQuery.data ?? [];

  const allKeyResults = useMemo<KeyResult[]>(() => {
    if (!spec) return [];
    return spec.objectives.flatMap((o) => o.key_results);
  }, [spec]);

  const groupedHabits = useMemo(() => {
    if (!daily || !spec) return [];
    const krToObjectiveId = new Map<string, string>();
    for (const obj of spec.objectives) {
      for (const kr of obj.key_results) {
        krToObjectiveId.set(kr.id, obj.id);
      }
    }

    const sortedObjectives = [...spec.objectives].sort(
      (a, b) => a.priority - b.priority,
    );

    const groups = sortedObjectives.map((obj) => {
      const items = daily.habits
        .filter((h) => krToObjectiveId.get(h.parent_kr) === obj.id)
        .sort(
          (a, b) =>
            compareKrId(a.parent_kr, b.parent_kr) || a.id.localeCompare(b.id),
        );
      return { objective: obj, items };
    });

    return groups.filter((g) => g.items.length > 0);
  }, [daily, spec]);

  if (dailyQuery.isLoading || specQuery.isLoading) {
    return (
      <div className="glass-surface rounded-2xl p-6 text-sm text-[#7d8b9e]">
        {t.common.loading}
      </div>
    );
  }

  const isMissingSpec =
    (dailyQuery.error instanceof ApiClientError &&
      dailyQuery.error.status === 404) ||
    (specQuery.error instanceof ApiClientError &&
      specQuery.error.status === 404);

  if (isMissingSpec) {
    return (
      <div className="glass-surface rounded-2xl p-6">
        <h2 className="text-base font-bold text-[#eef2f6]">
          {t.common.noSpecTitle}
        </h2>
        <p className="mt-1 text-sm text-[#7d8b9e]">{t.common.noSpecDesc}</p>
      </div>
    );
  }

  if (dailyQuery.error || specQuery.error || !daily || !spec) {
    return (
      <div className="rounded-2xl border border-[#ef4444]/50 bg-[#ef4444]/15 p-6 text-sm text-[#fecaca]">
        {formatApiError(
          dailyQuery.error ?? specQuery.error,
          t.common.errorLoad,
        )}
      </div>
    );
  }

  const summary = daily.weeklySummary;
  const totalFull = summary.habitRates.reduce((acc, h) => acc + h.fullCount, 0);
  const totalMve = summary.habitRates.reduce((acc, h) => acc + h.mveCount, 0);
  const mveSharePct = computeMveSharePct(totalFull, totalMve);
  const openPatchesCount = patches.filter((p) => p.status === "OPEN").length;

  async function handleLogHabit(
    habit: HabitDailyItem,
    status: ExecutionStatus,
    explicitDuration?: number | null,
    explicitNote?: string,
  ): Promise<boolean> {
    setErrorBanner(null);
    const note = explicitNote ?? habit.todayNote;
    const durationMin =
      explicitDuration !== undefined
        ? explicitDuration
        : status === "MISSED"
          ? null
          : (habit.todayDurationMin ?? habit.duration_min);

    try {
      await logDailyMutation.mutateAsync({
        logDate: selectedDate,
        habitId: habit.id,
        status,
        note,
        ...(durationMin !== undefined ? { durationMin } : {}),
      });
      return true;
    } catch (err) {
      setErrorBanner(formatApiError(err, t.common.errorLoad));
      return false;
    }
  }

  async function handleSaveNoteDuration(habit: HabitDailyItem) {
    const draftKey = buildTodayDraftKey(selectedDate, habit.id);
    const note = noteDrafts[draftKey] ?? habit.todayNote;
    const rawDuration = durationDrafts[draftKey];
    let parsedDuration: number | null = habit.todayDurationMin;
    if (rawDuration !== undefined) {
      const trimmed = rawDuration.trim();
      if (trimmed === "") {
        parsedDuration = null;
      } else {
        const n = Number.parseInt(trimmed, 10);
        if (!Number.isNaN(n)) {
          parsedDuration = Math.max(0, Math.min(720, n));
        }
      }
    }
    const statusToSave = habit.todayStatus ?? "FULL";
    const ok = await handleLogHabit(habit, statusToSave, parsedDuration, note);
    if (ok) {
      setExpandedNotes((prev) => ({ ...prev, [draftKey]: false }));
    }
  }

  async function handleLogAntiGoal(antiGoalId: string, breached: boolean) {
    setErrorBanner(null);
    try {
      await logAntiGoalMutation.mutateAsync({
        logDate: selectedDate,
        antiGoalId,
        breached,
        note: "",
      });
    } catch (err) {
      setErrorBanner(formatApiError(err, t.common.errorLoad));
    }
  }

  function openAddHabitModal() {
    if (!spec) return;
    const defaultKr = allKeyResults[0]?.id ?? "KR 1.1";
    const newId = nextAvailableId(
      spec.atomic_habits.map((h) => h.id),
      "HAB-",
    );
    setModalError(null);
    setHabitModalState({
      open: true,
      mode: "add",
      habit: {
        id: newId,
        name: "",
        parent_kr: defaultKr,
        trigger: "",
        action: "",
        duration_min: 20,
        mve: "",
        weekly_target_days: 5,
        friction_design: "",
      },
    });
  }

  function openEditHabitModal(habit: AtomicHabit) {
    setModalError(null);
    setHabitModalState({
      open: true,
      mode: "edit",
      habit,
    });
  }

  async function handleSaveHabitModal(updatedHabit: AtomicHabit) {
    if (!spec || !habitModalState) return;
    setModalError(null);
    const nextHabits =
      habitModalState.mode === "add"
        ? [...spec.atomic_habits, updatedHabit]
        : spec.atomic_habits.map((h) =>
            h.id === updatedHabit.id ? updatedHabit : h,
          );
    const nextSpec: SystemSpec = {
      ...spec,
      atomic_habits: nextHabits,
    };
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
      setModalError(null);
      setHabitModalState(null);
    } catch (err) {
      setModalError(formatApiError(err, t.common.errorLoad));
    }
  }

  async function handleConfirmDeleteHabit() {
    if (!spec || !deleteTarget) return;
    setModalError(null);
    const nextSpec: SystemSpec = {
      ...spec,
      atomic_habits: spec.atomic_habits.filter((h) => h.id !== deleteTarget.id),
    };
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
      setModalError(null);
      setDeleteTarget(null);
    } catch (err) {
      setModalError(formatApiError(err, t.common.errorLoad));
    }
  }

  const deleteDeps = deleteTarget
    ? findHabitDependencies(spec, deleteTarget.id)
    : null;
  const deleteBlockedReason = deleteDeps
    ? deleteDeps.isLastHabit
      ? t.modals.deleteBlockedLastHabit
      : deleteDeps.isPrimaryInvariant
        ? t.modals.deleteBlockedPrimaryInvariant
        : null
    : null;

  return (
    <div className="grid gap-6">
      {errorBanner && (
        <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-4 py-3 text-sm text-[#fecaca]">
          {errorBanner}
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-surface rounded-2xl p-4">
          <div className="text-xs font-medium text-[#7d8b9e]">
            {t.kpi.weeklyRate} ({summary.weekId})
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              className={`text-2xl font-bold ${
                summary.averageRatePct >= 70
                  ? "text-[#22c55e]"
                  : "text-[#f59e0b]"
              }`}
            >
              {summary.averageRatePct}%
            </span>
            {mveSharePct !== null && (
              <span className="rounded-md border border-white/10 bg-[#161d26] px-2 py-0.5 text-[11px] text-[#7d8b9e]">
                {t.kpi.fullLabel} {100 - mveSharePct}% · {t.kpi.mveShareLabel}{" "}
                {mveSharePct}%
              </span>
            )}
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-4">
          <div className="text-xs font-medium text-[#7d8b9e]">
            {summary.primaryInvariant
              ? `${summary.primaryInvariant.label} (${t.kpi.invariantMinPrefix} ${summary.primaryInvariant.minWeekly})`
              : t.kpi.primaryInvariant}
          </div>
          <div className="mt-1">
            {summary.primaryInvariant ? (
              <span
                className={`text-2xl font-bold ${
                  summary.primaryInvariant.invariantOk
                    ? "text-[#22c55e]"
                    : "text-[#ef4444]"
                }`}
              >
                {summary.primaryInvariant.completedCount} /{" "}
                {summary.primaryInvariant.targetWeekly}
              </span>
            ) : (
              <span className="text-sm font-medium text-[#7d8b9e]">
                {t.common.notConfigured}
              </span>
            )}
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-4">
          <div className="text-xs font-medium text-[#7d8b9e]">
            {t.kpi.openPatches}
          </div>
          <div className="mt-1">
            <span
              className={`text-2xl font-bold ${
                openPatchesCount === 0 ? "text-[#22c55e]" : "text-[#f59e0b]"
              }`}
            >
              {openPatchesCount}
            </span>
          </div>
        </div>

        <div className="glass-surface relative rounded-2xl p-4">
          <div className="text-xs font-medium text-[#7d8b9e]">
            {t.kpi.dateNav}
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-1.5">
            <button
              type="button"
              aria-label={t.today.prevDay}
              onClick={() => setManualDate(shiftIsoDate(selectedDate, -1))}
              className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8]"
            >
              ←
            </button>
            <button
              type="button"
              aria-label={t.today.openCalendar}
              onClick={() => setCalendarOpen((v) => !v)}
              className="flex-1 cursor-pointer truncate rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-center text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8]"
            >
              {formatHumanIsoDate(selectedDate, localeTag)}
            </button>
            <button
              type="button"
              aria-label={t.today.nextDay}
              onClick={() => setManualDate(shiftIsoDate(selectedDate, 1))}
              className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8]"
            >
              →
            </button>
          </div>
          {selectedDate !== localTodayIso && (
            <button
              type="button"
              onClick={() => setManualDate(null)}
              className="mt-2 w-full cursor-pointer rounded-lg border border-[#38bdf8]/40 bg-[#38bdf8]/12 py-0.5 text-[11px] font-semibold text-[#38bdf8] hover:bg-[#38bdf8]/20"
            >
              {t.common.todayBtn}
            </button>
          )}
          <CalendarPopover
            open={calendarOpen}
            selectedDate={selectedDate}
            todayIso={localTodayIso}
            localeTag={localeTag}
            onSelectDate={(iso) => setManualDate(iso)}
            onClose={() => setCalendarOpen(false)}
          />
        </div>
      </section>

      {/* Habits Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#eef2f6]">
            {t.today.title}
          </h2>
          <p className="font-mono text-xs text-[#7d8b9e]">
            {selectedDate} · {daily.weekId}
          </p>
        </div>
        <button
          type="button"
          onClick={openAddHabitModal}
          className="cursor-pointer rounded-xl bg-[#38bdf8] px-3.5 py-2 text-xs font-semibold text-[#071018] transition hover:brightness-110"
        >
          {t.today.addHabit}
        </button>
      </div>

      {/* Priority-Grouped Habits */}
      {groupedHabits.length === 0 ? (
        <div className="glass-surface rounded-2xl p-6 text-sm text-[#7d8b9e]">
          {t.today.noHabits}
        </div>
      ) : (
        <div className="grid gap-5">
          {groupedHabits.map(({ objective, items }) => (
            <section key={objective.id} className="grid gap-3">
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-white/10 bg-[#161d26] px-2 py-0.5 font-mono text-[11px] font-bold text-[#38bdf8]">
                  {t.today.priorityPrefix}
                  {objective.priority}
                </span>
                <h3 className="text-sm font-semibold text-[#eef2f6]">
                  {objective.title}
                </h3>
              </div>

              <div className="grid gap-3">
                {items.map((habit) => {
                  const draftKey = buildTodayDraftKey(selectedDate, habit.id);
                  const showDetails = Boolean(expandedDetails[habit.id]);
                  const showNoteEditor = Boolean(expandedNotes[draftKey]);
                  const hasNoteOrDuration =
                    habit.todayNote.trim().length > 0 ||
                    habit.todayDurationMin !== null;

                  return (
                    <article
                      key={habit.id}
                      className={`glass-surface rounded-2xl border-l-4 p-4 ${priorityColor(objective.priority)}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-[#7d8b9e]">
                              {habit.id}
                            </span>
                            <h4 className="text-sm font-bold text-[#eef2f6]">
                              {habit.name}
                            </h4>
                            <span className="rounded-md border border-white/10 bg-[#161d26] px-2 py-0.5 font-mono text-[11px] text-[#7d8b9e]">
                              {habit.parent_kr}
                            </span>
                            <span className="text-xs text-[#7d8b9e]">
                              {habit.weekly_target_days}
                              {t.today.targetPerWeek}
                            </span>
                            {habit.streak > 0 && (
                              <span className="rounded-md border border-[#22c55e]/40 bg-[#22c55e]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#86efac]">
                                {habit.streak} {t.today.streakDays}
                              </span>
                            )}
                          </div>

                          {/* 7-day dots */}
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            {habit.weekDays.map((st, idx) => {
                              const dayCode =
                                WEEKDAY_CODES[idx] ?? `DAY-${idx}`;
                              return (
                                <span
                                  key={dayCode}
                                  title={`${dayLabels[idx] ?? dayCode}: ${st ?? "-"}`}
                                  className={`inline-flex h-6 min-w-7 items-center justify-center rounded-md border px-1 text-[10px] font-semibold ${dotTone(st)}`}
                                >
                                  {dayLabels[idx] ?? dayCode}
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDetails((prev) => ({
                                ...prev,
                                [habit.id]: !prev[habit.id],
                              }))
                            }
                            className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-[11px] text-[#7d8b9e] hover:border-white/25 hover:text-white"
                          >
                            {t.today.detailsToggle}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (!showNoteEditor) {
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [draftKey]: habit.todayNote,
                                }));
                                setDurationDrafts((prev) => ({
                                  ...prev,
                                  [draftKey]:
                                    habit.todayDurationMin !== null
                                      ? String(habit.todayDurationMin)
                                      : String(habit.duration_min),
                                }));
                              }
                              setExpandedNotes((prev) => ({
                                ...prev,
                                [draftKey]: !prev[draftKey],
                              }));
                            }}
                            className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] transition ${
                              hasNoteOrDuration
                                ? "border-[#38bdf8]/40 bg-[#38bdf8]/12 text-[#bae6fd]"
                                : "border-white/10 bg-[#161d26] text-[#7d8b9e] hover:border-white/25 hover:text-white"
                            }`}
                          >
                            {t.today.noteDurationToggle}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditHabitModal(habit)}
                            className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-[11px] text-[#7d8b9e] hover:border-[#38bdf8] hover:text-white"
                          >
                            {t.common.edit}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              setDeleteTarget(habit);
                            }}
                            className="cursor-pointer rounded-lg border border-[#ef4444]/30 bg-[#161d26] px-2.5 py-1 text-[11px] text-[#fca5a5] hover:bg-[#ef4444]/15"
                          >
                            {t.common.delete}
                          </button>
                        </div>
                      </div>

                      {/* Execution status buttons */}
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
                        <button
                          type="button"
                          disabled={logDailyMutation.isPending}
                          onClick={() => void handleLogHabit(habit, "FULL")}
                          className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                            habit.todayStatus === "FULL"
                              ? "border-[#22c55e] bg-[#22c55e]/20 text-[#86efac]"
                              : "border-white/10 bg-[#161d26] text-[#eef2f6] hover:border-[#22c55e]/60"
                          }`}
                        >
                          {t.today.fullBtn} ({habit.duration_min}m)
                        </button>
                        <button
                          type="button"
                          disabled={logDailyMutation.isPending}
                          onClick={() => void handleLogHabit(habit, "MVE")}
                          className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                            habit.todayStatus === "MVE"
                              ? "border-[#f59e0b] bg-[#f59e0b]/20 text-[#fde68a]"
                              : "border-white/10 bg-[#161d26] text-[#eef2f6] hover:border-[#f59e0b]/60"
                          }`}
                        >
                          {t.today.mveBtn}
                        </button>
                        <button
                          type="button"
                          disabled={logDailyMutation.isPending}
                          onClick={() => void handleLogHabit(habit, "MISSED")}
                          className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                            habit.todayStatus === "MISSED"
                              ? "border-[#ef4444] bg-[#ef4444]/20 text-[#fca5a5]"
                              : "border-white/10 bg-[#161d26] text-[#7d8b9e] hover:border-[#ef4444]/60 hover:text-white"
                          }`}
                        >
                          {t.today.missedBtn}
                        </button>

                        {habit.todayDurationMin !== null && (
                          <span className="ml-auto font-mono text-xs text-[#7d8b9e]">
                            {habit.todayDurationMin}m
                          </span>
                        )}
                      </div>

                      {/* Expandable Trigger / Action / MVE / Friction drawer */}
                      {showDetails && (
                        <div className="mt-3 grid gap-2 rounded-xl border border-white/10 bg-[#090c10]/60 p-3 text-xs sm:grid-cols-2">
                          <div>
                            <span className="font-semibold text-[#38bdf8]">
                              {t.today.trigger}:{" "}
                            </span>
                            <span className="text-[#eef2f6]">
                              {habit.trigger}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold text-[#22c55e]">
                              {t.today.action}:{" "}
                            </span>
                            <span className="text-[#eef2f6]">
                              {habit.action}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold text-[#f59e0b]">
                              {t.today.mve}:{" "}
                            </span>
                            <span className="text-[#eef2f6]">{habit.mve}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-[#a78bfa]">
                              {t.today.friction}:{" "}
                            </span>
                            <span className="text-[#eef2f6]">
                              {habit.friction_design}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Expandable Note & Duration drawer */}
                      {showNoteEditor && (
                        <div className="mt-3 grid gap-3 rounded-xl border border-white/10 bg-[#090c10]/60 p-3 sm:grid-cols-4">
                          <label className="grid gap-1 text-xs text-[#7d8b9e]">
                            {t.today.durationLabel}
                            <input
                              type="number"
                              min={0}
                              max={720}
                              value={durationDrafts[draftKey] ?? ""}
                              onChange={(e) =>
                                setDurationDrafts((prev) => ({
                                  ...prev,
                                  [draftKey]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1.5 text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                            />
                          </label>
                          <label className="grid gap-1 text-xs text-[#7d8b9e] sm:col-span-2">
                            {t.today.noteLabel}
                            <input
                              type="text"
                              maxLength={500}
                              value={noteDrafts[draftKey] ?? ""}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [draftKey]: e.target.value,
                                }))
                              }
                              placeholder={t.today.notePlaceholder}
                              className="rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1.5 text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                            />
                          </label>
                          <div className="flex items-end">
                            <button
                              type="button"
                              disabled={logDailyMutation.isPending}
                              onClick={() => void handleSaveNoteDuration(habit)}
                              className="w-full cursor-pointer rounded-lg bg-[#38bdf8] px-3 py-1.5 text-xs font-semibold text-[#071018] hover:brightness-110"
                            >
                              {t.today.saveLog}
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Anti-Goals Card */}
      <section className="glass-surface rounded-2xl p-5">
        <h3 className="mb-3 text-sm font-bold text-[#eef2f6]">
          {t.today.antiGoalsTitle}
        </h3>
        <div className="grid gap-2.5">
          {daily.antiGoals.map((ag) => (
            <div
              key={ag.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#161d26]/70 px-3.5 py-2.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-[#7d8b9e]">
                    {ag.id}
                  </span>
                  <span className="text-sm font-semibold text-[#eef2f6]">
                    {ag.target}
                  </span>
                </div>
                <p className="text-xs text-[#7d8b9e]">{ag.rule}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={logAntiGoalMutation.isPending}
                  onClick={() => void handleLogAntiGoal(ag.id, false)}
                  className={`cursor-pointer rounded-lg border px-3 py-1 text-xs font-semibold ${
                    !ag.breachedToday
                      ? "border-[#22c55e] bg-[#22c55e]/20 text-[#86efac]"
                      : "border-white/10 bg-[#11161d] text-[#7d8b9e]"
                  }`}
                >
                  {t.today.antiGoalClean}
                </button>
                <button
                  type="button"
                  disabled={logAntiGoalMutation.isPending}
                  onClick={() => void handleLogAntiGoal(ag.id, true)}
                  className={`cursor-pointer rounded-lg border px-3 py-1 text-xs font-semibold ${
                    ag.breachedToday
                      ? "border-[#ef4444] bg-[#ef4444]/20 text-[#fca5a5]"
                      : "border-white/10 bg-[#11161d] text-[#7d8b9e] hover:border-[#ef4444]/50"
                  }`}
                >
                  {t.today.antiGoalBreach}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {habitModalState && (
        <HabitModal
          open={habitModalState.open}
          mode={habitModalState.mode}
          initialHabit={habitModalState.habit}
          keyResults={allKeyResults}
          isSaving={saveSpecJsonMutation.isPending}
          errorMessage={modalError}
          onClose={() => {
            setModalError(null);
            setHabitModalState(null);
          }}
          onSave={(h) => void handleSaveHabitModal(h)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          open={true}
          itemLabel={`${deleteTarget.id} · ${deleteTarget.name}`}
          blockedReason={deleteBlockedReason}
          isDeleting={saveSpecJsonMutation.isPending}
          errorMessage={modalError}
          onClose={() => {
            setModalError(null);
            setDeleteTarget(null);
          }}
          onConfirm={() => void handleConfirmDeleteHabit()}
        />
      )}
    </div>
  );
}
