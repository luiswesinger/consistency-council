import type {
  AtomicHabit,
  ExecutionStatus,
  HabitDailyItem,
  IsoDate,
  KeyResult,
  SystemSpec,
} from "@coherence/contracts";
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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

export interface AntiGoalLiquidSwitchProps {
  breached: boolean;
  disabled?: boolean | undefined;
  cleanLabel: string;
  breachLabel: string;
  ariaLabel: string;
  onToggle: (nextBreached: boolean) => void;
}

export function AntiGoalLiquidSwitch({
  breached,
  disabled = false,
  cleanLabel,
  breachLabel,
  ariaLabel,
  onToggle,
}: AntiGoalLiquidSwitchProps) {
  const [dragPct, setDragPct] = useState<number | null>(null);
  const dragSessionRef = useRef<{
    startX: number;
    startPct: number;
    halfWidth: number;
    didDrag: boolean;
    lastPct: number;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const visualPct = dragPct ?? (breached ? 100 : 0);
  const showBreachTone = visualPct >= 50;

  function handlePointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (disabled || e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const halfWidth = Math.max(1, (rect.width - 6) / 2);
    const startPct = breached ? 100 : 0;
    dragSessionRef.current = {
      startX: e.clientX,
      startPct,
      halfWidth,
      didDrag: false,
      lastPct: startPct,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const session = dragSessionRef.current;
    if (!session) return;
    const dx = e.clientX - session.startX;
    if (!session.didDrag && Math.abs(dx) < 6) return;
    session.didDrag = true;
    suppressNextClickRef.current = true;
    const nextPct = Math.max(
      0,
      Math.min(100, session.startPct + (dx / session.halfWidth) * 100),
    );
    session.lastPct = nextPct;
    setDragPct(nextPct);
  }

  function finishPointerDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const session = dragSessionRef.current;
    if (!session) return;
    dragSessionRef.current = null;
    setDragPct(null);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (session.didDrag) {
      const nextBreached = session.lastPct >= 50;
      if (nextBreached !== breached && !disabled) {
        onToggle(nextBreached);
      }
      if (typeof window !== "undefined") {
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
      }
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={breached}
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointerDrag}
      onPointerCancel={finishPointerDrag}
      onClick={() => {
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          return;
        }
        if (!disabled) {
          onToggle(!breached);
        }
      }}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (breached) onToggle(false);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          if (!breached) onToggle(true);
        }
      }}
      className="liquid-switch"
    >
      <span
        aria-hidden="true"
        className={`liquid-switch-thumb ${dragPct !== null ? "is-dragging" : ""} ${
          showBreachTone ? "is-breach" : "is-clean"
        }`}
        style={{ transform: `translateX(${visualPct}%)` }}
      />
      <span
        className={`relative z-10 px-2.5 text-center text-xs font-semibold transition-colors ${
          !showBreachTone ? "text-[#86efac]" : "text-[#7d8b9e]"
        }`}
      >
        {cleanLabel}
      </span>
      <span
        className={`relative z-10 px-2.5 text-center text-xs font-semibold transition-colors ${
          showBreachTone ? "text-[#fca5a5]" : "text-[#7d8b9e]"
        }`}
      >
        {breachLabel}
      </span>
    </button>
  );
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
  const [swipeDir, setSwipeDir] = useState<"next" | "prev" | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const openMenuWrapRef = useRef<HTMLDivElement | null>(null);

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
  const calendarBtnRef = useRef<HTMLButtonElement | null>(null);

  const dailyQuery = useDaily(selectedDate);
  const specQuery = useSpec();
  const patchesQuery = usePatches();

  const logDailyMutation = useLogDaily();
  const logAntiGoalMutation = useLogAntiGoal();
  const saveSpecJsonMutation = useSaveSpecJson();

  useEffect(() => {
    if (openMenuId === null || typeof document === "undefined") {
      return;
    }
    function handleOutsidePointerDown(e: PointerEvent) {
      if (
        e.target instanceof Node &&
        openMenuWrapRef.current &&
        !openMenuWrapRef.current.contains(e.target)
      ) {
        setOpenMenuId(null);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenMenuId(null);
      }
    }
    document.addEventListener("pointerdown", handleOutsidePointerDown);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [openMenuId]);

  function selectDateWithDirection(nextDate: IsoDate, resetToToday = false) {
    const dir =
      nextDate > selectedDate
        ? "next"
        : nextDate < selectedDate
          ? "prev"
          : null;
    setSwipeDir(dir);
    setManualDate(resetToToday ? null : nextDate);
    setOpenMenuId(null);
  }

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
              onClick={() =>
                selectDateWithDirection(shiftIsoDate(selectedDate, -1))
              }
              className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8]"
            >
              ←
            </button>
            <button
              ref={calendarBtnRef}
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
              onClick={() =>
                selectDateWithDirection(shiftIsoDate(selectedDate, 1))
              }
              className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8]"
            >
              →
            </button>
          </div>
          {selectedDate !== localTodayIso && (
            <button
              type="button"
              onClick={() => selectDateWithDirection(localTodayIso, true)}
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
            anchorRef={calendarBtnRef}
            onSelectDate={(iso) => selectDateWithDirection(iso)}
            onClose={() => setCalendarOpen(false)}
          />
        </div>
      </section>

      <div
        key={selectedDate}
        className={`grid gap-6 ${
          swipeDir === "next"
            ? "swipe-next"
            : swipeDir === "prev"
              ? "swipe-prev"
              : ""
        }`}
      >
        {/* Habits Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#eef2f6]">
              {t.today.title}
            </h2>
            <p
              className={`font-mono text-xs text-[#7d8b9e] transition-opacity ${
                dailyQuery.isFetching ? "opacity-60" : ""
              }`}
            >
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
                    const isMenuOpen = openMenuId === habit.id;
                    const hasNoteOrDuration =
                      habit.todayNote.trim().length > 0 ||
                      habit.todayDurationMin !== null;
                    const habitActionDisabled =
                      logDailyMutation.isPending ||
                      dailyQuery.isPlaceholderData;

                    return (
                      <article
                        key={habit.id}
                        className={`glass-surface relative rounded-2xl border-l-4 p-4 ${priorityColor(objective.priority)} ${
                          isMenuOpen ? "z-20" : ""
                        }`}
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

                            <div
                              ref={isMenuOpen ? openMenuWrapRef : null}
                              className="kebab-wrap"
                            >
                              <button
                                type="button"
                                aria-label={t.today.habitOptions}
                                aria-haspopup="menu"
                                aria-expanded={isMenuOpen}
                                onClick={() =>
                                  setOpenMenuId((prev) =>
                                    prev === habit.id ? null : habit.id,
                                  )
                                }
                                className="kebab-btn"
                              >
                                ⋮
                              </button>
                              {isMenuOpen && (
                                <div className="kebab-menu" role="menu">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      openEditHabitModal(habit);
                                    }}
                                  >
                                    {t.common.edit}
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="danger"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setModalError(null);
                                      setDeleteTarget(habit);
                                    }}
                                  >
                                    {t.common.delete}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Execution status buttons */}
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
                          <button
                            type="button"
                            disabled={habitActionDisabled}
                            onClick={() => void handleLogHabit(habit, "FULL")}
                            className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                              habit.todayStatus === "FULL"
                                ? "border-[#22c55e] bg-[#22c55e]/20 text-[#86efac]"
                                : "border-white/10 bg-[#161d26] text-[#eef2f6] hover:border-[#22c55e]/60"
                            }`}
                          >
                            {t.today.fullBtn} ({habit.duration_min}m)
                          </button>
                          <button
                            type="button"
                            disabled={habitActionDisabled}
                            onClick={() => void handleLogHabit(habit, "MVE")}
                            className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                              habit.todayStatus === "MVE"
                                ? "border-[#f59e0b] bg-[#f59e0b]/20 text-[#fde68a]"
                                : "border-white/10 bg-[#161d26] text-[#eef2f6] hover:border-[#f59e0b]/60"
                            }`}
                          >
                            {t.today.mveBtn}
                          </button>
                          <button
                            type="button"
                            disabled={habitActionDisabled}
                            onClick={() => void handleLogHabit(habit, "MISSED")}
                            className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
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
                              <span className="text-[#eef2f6]">
                                {habit.mve}
                              </span>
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
                        {showNoteEditor &&
                          (() => {
                            const parsedMin = Number(
                              durationDrafts[draftKey] ?? habit.duration_min,
                            );
                            const currentMin = Number.isFinite(parsedMin)
                              ? Math.max(
                                  0,
                                  Math.min(720, Math.round(parsedMin)),
                                )
                              : habit.duration_min;
                            const sliderMax = Math.max(
                              180,
                              habit.duration_min * 2,
                              currentMin,
                            );
                            const sliderPct =
                              sliderMax > 0
                                ? Math.min(100, (currentMin / sliderMax) * 100)
                                : 0;
                            const durationBadge =
                              currentMin >= 60
                                ? `${Math.floor(currentMin / 60)}h ${currentMin % 60 > 0 ? `${currentMin % 60}m` : ""}`.trim()
                                : `${currentMin} min`;
                            const presetValues = Array.from(
                              new Set([
                                0,
                                15,
                                30,
                                habit.duration_min,
                                60,
                                90,
                                120,
                              ]),
                            )
                              .filter((v) => v <= sliderMax)
                              .sort((a, b) => a - b);

                            const setMin = (next: number) => {
                              const clamped = Math.max(
                                0,
                                Math.min(720, Math.round(next)),
                              );
                              setDurationDrafts((prev) => ({
                                ...prev,
                                [draftKey]: String(clamped),
                              }));
                            };

                            return (
                              <div className="mt-3 grid gap-3.5 rounded-xl border border-white/10 bg-[#090c10]/65 p-3.5">
                                <div className="grid gap-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-[#7d8b9e]">
                                      {t.today.durationLabel}
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        aria-label="-5 min"
                                        onClick={() => setMin(currentMin - 5)}
                                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#161d26] text-xs font-bold text-[#eef2f6] transition hover:border-[#38bdf8] hover:text-[#38bdf8]"
                                      >
                                        −
                                      </button>
                                      <span className="min-w-[64px] rounded-md border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-2 py-0.5 text-center font-mono text-xs font-bold text-[#bae6fd]">
                                        {durationBadge}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label="+5 min"
                                        onClick={() => setMin(currentMin + 5)}
                                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#161d26] text-xs font-bold text-[#eef2f6] transition hover:border-[#38bdf8] hover:text-[#38bdf8]"
                                      >
                                        +
                                      </button>
                                    </div>
                                  </div>

                                  <input
                                    type="range"
                                    aria-label={t.today.durationLabel}
                                    min={0}
                                    max={sliderMax}
                                    step={5}
                                    value={currentMin}
                                    onChange={(e) =>
                                      setMin(Number(e.target.value))
                                    }
                                    style={
                                      {
                                        "--slider-pct": `${sliderPct}%`,
                                      } as CSSProperties
                                    }
                                    className="liquid-slider"
                                  />

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {presetValues.map((val) => {
                                      const isSelected = currentMin === val;
                                      const isPlanned =
                                        val === habit.duration_min;
                                      return (
                                        <button
                                          key={val}
                                          type="button"
                                          onClick={() => setMin(val)}
                                          className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] transition ${
                                            isSelected
                                              ? "border-[#38bdf8] bg-[#38bdf8]/20 font-semibold text-[#bae6fd]"
                                              : "border-white/10 bg-[#161d26] text-[#7d8b9e] hover:border-white/25 hover:text-[#eef2f6]"
                                          }`}
                                        >
                                          {val}m{isPlanned ? " ★" : ""}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="grid gap-2 sm:grid-cols-4">
                                  <label className="grid gap-1 text-xs text-[#7d8b9e] sm:col-span-3">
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
                                      disabled={habitActionDisabled}
                                      onClick={() =>
                                        void handleSaveNoteDuration(habit)
                                      }
                                      className="w-full cursor-pointer rounded-lg bg-[#38bdf8] px-3 py-1.5 text-xs font-semibold text-[#071018] hover:brightness-110 disabled:opacity-50"
                                    >
                                      {t.today.saveLog}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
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
                <div className="min-w-0 flex-1">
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
                <AntiGoalLiquidSwitch
                  breached={ag.breachedToday}
                  disabled={
                    logAntiGoalMutation.isPending ||
                    dailyQuery.isPlaceholderData
                  }
                  cleanLabel={t.today.antiGoalClean}
                  breachLabel={t.today.antiGoalBreach}
                  ariaLabel={`${t.today.antiGoalSwitchLabel}: ${ag.target}`}
                  onToggle={(nextBreached) =>
                    void handleLogAntiGoal(ag.id, nextBreached)
                  }
                />
              </div>
            ))}
          </div>
        </section>
      </div>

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
