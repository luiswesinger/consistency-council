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
  useLayoutEffect,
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
  buildWeekdayPopoverLogPayload,
  compareKrId,
  computeMveSharePct,
  computePopoverViewportShiftPx,
  findHabitDependencies,
  formatApiError,
  formatHumanIsoDate,
  getIsoWeekDates,
  nextAvailableId,
  parseIsoDateParts,
  resolveDayPopoverAlignment,
  resolveHabitEditableNote,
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

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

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

export interface TodayViewProps {
  initialDate?: IsoDate | undefined;
  initialWeekdayPopover?: { habitId: string; dayIndex: number } | undefined;
  initialExpandedNoteHabitId?: string | undefined;
}

export function TodayView({
  initialDate,
  initialWeekdayPopover,
  initialExpandedNoteHabitId,
}: TodayViewProps) {
  const { data: user } = useAuthMe();
  const { t, localeTag, dayLabels, fullDayNames } = useTrackingI18n();
  const localTodayIso = useMemo(
    () => resolveLocalTodayIso(user?.timezone),
    [user?.timezone],
  );
  const yesterdayIso = useMemo(
    () => shiftIsoDate(localTodayIso, -1),
    [localTodayIso],
  );
  const [manualDate, setManualDate] = useState<IsoDate | null>(
    () => initialDate ?? null,
  );
  const selectedDate = manualDate ?? localTodayIso;
  const [swipeDir, setSwipeDir] = useState<"next" | "prev" | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const openMenuWrapRef = useRef<HTMLDivElement | null>(null);
  const [openDayPopover, setOpenDayPopover] = useState<{
    habitId: string;
    dayIndex: number;
  } | null>(() => initialWeekdayPopover ?? null);
  const openDayPopoverWrapRef = useRef<HTMLDivElement | null>(null);
  const openDayTriggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverDialogRef = useRef<HTMLDivElement | null>(null);
  const activePopoverKey = openDayPopover
    ? `${openDayPopover.habitId}:${openDayPopover.dayIndex}`
    : "";
  const [popoverShiftState, setPopoverShiftState] = useState<{
    key: string;
    shiftPx: number;
  }>({ key: "", shiftPx: 0 });
  const popoverShiftPx =
    activePopoverKey !== "" && popoverShiftState.key === activePopoverKey
      ? popoverShiftState.shiftPx
      : 0;

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [expandedDetails, setExpandedDetails] = useState<
    Record<string, boolean>
  >({});
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>(
    () =>
      initialExpandedNoteHabitId
        ? {
            [buildTodayDraftKey(
              initialDate ?? localTodayIso,
              initialExpandedNoteHabitId,
            )]: true,
          }
        : {},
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

  useEffect(() => {
    if (openDayPopover === null || typeof document === "undefined") {
      return;
    }
    let tabTimer: number | null = null;
    function handleOutsidePointerDown(e: PointerEvent) {
      if (
        e.target instanceof Node &&
        openDayPopoverWrapRef.current &&
        !openDayPopoverWrapRef.current.contains(e.target)
      ) {
        setOpenDayPopover(null);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenDayPopover(null);
        openDayTriggerRef.current?.focus();
      } else if (e.key === "Tab") {
        tabTimer = window.setTimeout(() => {
          const active = document.activeElement;
          if (
            active instanceof Node &&
            openDayPopoverWrapRef.current &&
            !openDayPopoverWrapRef.current.contains(active)
          ) {
            setOpenDayPopover(null);
          }
        }, 0);
      }
    }
    function handleFocusIn(e: FocusEvent) {
      if (
        e.target instanceof Node &&
        openDayPopoverWrapRef.current &&
        !openDayPopoverWrapRef.current.contains(e.target)
      ) {
        setOpenDayPopover(null);
      }
    }
    document.addEventListener("pointerdown", handleOutsidePointerDown);
    document.addEventListener("focusin", handleFocusIn);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      if (tabTimer !== null) {
        window.clearTimeout(tabTimer);
      }
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
      document.removeEventListener("focusin", handleFocusIn);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openDayPopover]);

  useIsomorphicLayoutEffect(() => {
    if (!activePopoverKey || typeof window === "undefined") {
      return;
    }
    function recomputeShift() {
      const el = popoverDialogRef.current;
      if (!el) return;
      const prevTransform = el.style.transform;
      el.style.transform = "";
      const rect = el.getBoundingClientRect();
      el.style.transform = prevTransform;
      const nextShift = Math.round(
        computePopoverViewportShiftPx(
          rect.left,
          rect.right,
          window.innerWidth,
          8,
        ),
      );
      setPopoverShiftState((prev) =>
        prev.key === activePopoverKey && prev.shiftPx === nextShift
          ? prev
          : { key: activePopoverKey, shiftPx: nextShift },
      );
    }
    recomputeShift();
    window.addEventListener("resize", recomputeShift);
    return () => {
      window.removeEventListener("resize", recomputeShift);
    };
  }, [activePopoverKey]);

  function selectDateWithDirection(nextDate: IsoDate, resetToToday = false) {
    const dir =
      nextDate > selectedDate
        ? "next"
        : nextDate < selectedDate
          ? "prev"
          : null;
    setSwipeDir(dir);
    setManualDate(resetToToday || nextDate === localTodayIso ? null : nextDate);
    setOpenMenuId(null);
    setOpenDayPopover(null);
  }

  const spec = specQuery.data?.spec;
  const daily = dailyQuery.data;
  const patches = patchesQuery.data ?? [];

  const weekDates = useMemo(
    () => (daily ? getIsoWeekDates(daily.weekId) : []),
    [daily],
  );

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
    const note = explicitNote ?? resolveHabitEditableNote(habit);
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

  async function handlePopoverLogHabit(
    habit: HabitDailyItem,
    dayIndex: number,
    targetDate: IsoDate,
    status: ExecutionStatus,
  ) {
    setErrorBanner(null);
    setOpenDayPopover(null);
    try {
      await logDailyMutation.mutateAsync(
        buildWeekdayPopoverLogPayload({
          habit,
          dayIndex,
          targetDate,
          selectedDate,
          status,
        }),
      );
    } catch (err) {
      setErrorBanner(formatApiError(err, t.common.errorLoad));
    }
  }

  async function handleSaveNoteDuration(habit: HabitDailyItem) {
    const draftKey = buildTodayDraftKey(selectedDate, habit.id);
    const note = noteDrafts[draftKey] ?? resolveHabitEditableNote(habit);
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

  const isTodaySelected = selectedDate === localTodayIso;
  const isYesterdaySelected = selectedDate === yesterdayIso;
  const activeDateHuman = formatHumanIsoDate(selectedDate, localeTag);
  const activeDateLead = isTodaySelected
    ? `${t.today.todayShort} · ${activeDateHuman}`
    : isYesterdaySelected
      ? `${t.today.yesterdayShort} · ${activeDateHuman}`
      : activeDateHuman;

  return (
    <div className="grid gap-6">
      {errorBanner && (
        <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-4 py-3 text-sm text-[#fecaca]">
          {errorBanner}
        </div>
      )}

      {/* Top 7-Day Quick Bar */}
      <section
        aria-label={t.today.quickBarLabel}
        className="glass-surface relative flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label={t.today.prevDay}
            onClick={() =>
              selectDateWithDirection(shiftIsoDate(selectedDate, -1))
            }
            className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1.5 text-xs font-semibold text-[#eef2f6] transition hover:border-[#38bdf8]"
          >
            ←
          </button>

          <div className="flex flex-wrap items-center gap-1">
            {weekDates.map((iso, idx) => {
              const dayCode = WEEKDAY_CODES[idx] ?? `DAY-${idx}`;
              const dayLabel = dayLabels[idx] ?? dayCode;
              const fullDayName = fullDayNames[idx] ?? dayLabel;
              const dayNum = parseIsoDateParts(iso).day;
              const isSelected = iso === selectedDate;
              const isToday = iso === localTodayIso;
              const isYesterday = iso === yesterdayIso;

              return (
                <button
                  key={iso}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${fullDayName} (${iso})${isToday ? ` · ${t.today.todayShort}` : isYesterday ? ` · ${t.today.yesterdayShort}` : ""}`}
                  onClick={() => selectDateWithDirection(iso)}
                  className={`relative inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition ${
                    isSelected
                      ? "border-[#38bdf8] bg-[#38bdf8]/20 text-[#bae6fd]"
                      : isToday
                        ? "border-[#38bdf8]/40 bg-[#161d26] text-[#eef2f6] hover:border-[#38bdf8]"
                        : "border-white/10 bg-[#161d26] text-[#7d8b9e] hover:border-white/25 hover:text-[#eef2f6]"
                  }`}
                >
                  {dayLabel} {dayNum}.
                  {(isToday || isYesterday) && (
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        isToday ? "bg-[#38bdf8]" : "bg-[#f59e0b]/80"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label={t.today.nextDay}
            onClick={() =>
              selectDateWithDirection(shiftIsoDate(selectedDate, 1))
            }
            className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1.5 text-xs font-semibold text-[#eef2f6] transition hover:border-[#38bdf8]"
          >
            →
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={isYesterdaySelected}
            onClick={() => selectDateWithDirection(yesterdayIso)}
            className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              isYesterdaySelected
                ? "border-[#f59e0b]/70 bg-[#f59e0b]/20 text-[#fde68a]"
                : "border-white/10 bg-[#161d26] text-[#eef2f6] hover:border-[#f59e0b]/50"
            }`}
          >
            {t.today.yesterdayBtn}
          </button>
          <button
            type="button"
            aria-pressed={isTodaySelected}
            onClick={() => selectDateWithDirection(localTodayIso, true)}
            className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              isTodaySelected
                ? "border-[#38bdf8] bg-[#38bdf8]/20 text-[#bae6fd]"
                : "border-[#38bdf8]/40 bg-[#38bdf8]/12 text-[#38bdf8] hover:bg-[#38bdf8]/20"
            }`}
          >
            {t.common.todayBtn}
          </button>
          <button
            ref={calendarBtnRef}
            type="button"
            aria-label={t.today.openCalendar}
            aria-haspopup="dialog"
            aria-expanded={calendarOpen}
            onClick={() => setCalendarOpen((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1.5 text-xs font-semibold text-[#eef2f6] transition hover:border-[#38bdf8]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="h-3.5 w-3.5 text-[#7d8b9e]"
            >
              <rect x="2" y="3" width="12" height="11" rx="2" />
              <line x1="2" y1="6.5" x2="14" y2="6.5" />
              <line x1="5" y1="1.5" x2="5" y2="4" />
              <line x1="11" y1="1.5" x2="11" y2="4" />
            </svg>
            <span>{t.today.openCalendar}</span>
          </button>
        </div>

        <CalendarPopover
          open={calendarOpen}
          selectedDate={selectedDate}
          todayIso={localTodayIso}
          localeTag={localeTag}
          highlightedWeekDates={weekDates}
          anchorRef={calendarBtnRef}
          onSelectDate={(iso) => selectDateWithDirection(iso)}
          onClose={() => setCalendarOpen(false)}
        />
      </section>

      {/* KPI Strip */}
      <section className="grid gap-3 sm:grid-cols-3">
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
        {!isTodaySelected && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f59e0b]/45 bg-[#f59e0b]/12 px-4 py-3 text-xs text-[#fde68a]"
          >
            <span className="font-semibold">
              {selectedDate > localTodayIso
                ? t.today.futureBannerPrefix
                : t.today.retroactiveBannerPrefix}
              : {activeDateHuman} ({selectedDate})
            </span>
            <button
              type="button"
              onClick={() => selectDateWithDirection(localTodayIso, true)}
              className="cursor-pointer rounded-lg border border-[#38bdf8]/50 bg-[#38bdf8]/20 px-3 py-1 font-semibold text-[#bae6fd] transition hover:bg-[#38bdf8]/30"
            >
              {t.today.backToTodayBtn}
            </button>
          </div>
        )}

        {/* Habits Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-base font-bold text-[#eef2f6]">
                {t.today.title}
              </h2>
              <span className="text-sm font-semibold text-[#38bdf8]">
                {activeDateLead}
              </span>
            </div>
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
                    const hasOpenPopover =
                      isMenuOpen || openDayPopover?.habitId === habit.id;
                    const editableNote = resolveHabitEditableNote(habit);
                    const hasNoteOrDuration =
                      editableNote.trim().length > 0 ||
                      habit.todayDurationMin !== null;
                    const habitActionDisabled =
                      logDailyMutation.isPending ||
                      dailyQuery.isPlaceholderData;

                    return (
                      <article
                        key={habit.id}
                        className={`glass-surface relative rounded-2xl border-l-4 p-4 ${priorityColor(objective.priority)} ${
                          hasOpenPopover ? "z-50" : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-[15px] font-bold text-[#eef2f6]">
                                {habit.name}
                              </h4>
                              {habit.streak > 0 && (
                                <span className="rounded-md border border-[#22c55e]/40 bg-[#22c55e]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#86efac]">
                                  {habit.streak} {t.today.streakDays}
                                </span>
                              )}
                              <span className="text-xs text-[#7d8b9e]">
                                {habit.weekly_target_days}
                                {t.today.targetPerWeek}
                              </span>
                              <span className="border-0 font-mono text-[11px] text-[#7d8b9e]/65">
                                {habit.parent_kr}
                              </span>
                              <span className="font-mono text-[10px] text-[#7d8b9e]/75 opacity-65">
                                {habit.id}
                              </span>
                            </div>
                          </div>

                          {/* Controls */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              aria-expanded={showDetails}
                              onClick={() =>
                                setExpandedDetails((prev) => ({
                                  ...prev,
                                  [habit.id]: !prev[habit.id],
                                }))
                              }
                              className="cursor-pointer rounded-lg border-0 bg-transparent px-2 py-1 text-[11px] font-medium text-[#7d8b9e]/80 transition hover:bg-white/5 hover:text-[#eef2f6]"
                            >
                              {t.today.detailsToggle}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (!showNoteEditor) {
                                  setNoteDrafts((prev) => ({
                                    ...prev,
                                    [draftKey]: editableNote,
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
                                onClick={() => {
                                  setOpenDayPopover(null);
                                  setOpenMenuId((prev) =>
                                    prev === habit.id ? null : habit.id,
                                  );
                                }}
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

                        {/* 7-day interactive weekday popover strip (full-width row) */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {habit.weekDays.map((st, idx) => {
                            const dayCode = WEEKDAY_CODES[idx] ?? `DAY-${idx}`;
                            const dayLabel = dayLabels[idx] ?? dayCode;
                            const fullDayName = fullDayNames[idx] ?? dayLabel;
                            const dayDate = weekDates[idx];
                            if (!dayDate) {
                              return (
                                <span
                                  key={dayCode}
                                  className={`inline-flex h-6 min-w-7 items-center justify-center rounded-md border px-1 text-[10px] font-semibold ${dotTone(st)}`}
                                >
                                  {dayLabel}
                                </span>
                              );
                            }
                            const isThisDayPopoverOpen =
                              openDayPopover?.habitId === habit.id &&
                              openDayPopover.dayIndex === idx;
                            const isSelectedDay = dayDate === selectedDate;
                            const isFutureDay =
                              dayDate > localTodayIso && st === null;
                            const align = resolveDayPopoverAlignment(idx);
                            const statusLabel =
                              st === "FULL"
                                ? t.today.fullBtn
                                : st === "MVE"
                                  ? t.today.mveBtn
                                  : st === "MISSED"
                                    ? t.today.missedBtn
                                    : t.common.none;

                            return (
                              <div
                                key={dayCode}
                                ref={
                                  isThisDayPopoverOpen
                                    ? openDayPopoverWrapRef
                                    : null
                                }
                                className="relative"
                              >
                                <button
                                  ref={
                                    isThisDayPopoverOpen
                                      ? openDayTriggerRef
                                      : null
                                  }
                                  type="button"
                                  disabled={habitActionDisabled}
                                  aria-haspopup="dialog"
                                  aria-expanded={isThisDayPopoverOpen}
                                  aria-label={`${fullDayName} (${dayDate}) — ${statusLabel}`}
                                  title={`${fullDayName} (${dayDate}): ${statusLabel}`}
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setOpenDayPopover((prev) =>
                                      prev?.habitId === habit.id &&
                                      prev.dayIndex === idx
                                        ? null
                                        : {
                                            habitId: habit.id,
                                            dayIndex: idx,
                                          },
                                    );
                                  }}
                                  className={`inline-flex h-6 min-w-7 cursor-pointer items-center justify-center rounded-md border px-1 text-[10px] font-semibold transition hover:border-[#38bdf8]/70 disabled:cursor-not-allowed disabled:opacity-50 ${dotTone(st)} ${
                                    isSelectedDay
                                      ? "ring-1 ring-[#38bdf8] ring-offset-1 ring-offset-[#11161d]"
                                      : isFutureDay
                                        ? "opacity-75"
                                        : ""
                                  }`}
                                >
                                  {dayLabel}
                                </button>
                                {isThisDayPopoverOpen && (
                                  <div
                                    ref={popoverDialogRef}
                                    role="dialog"
                                    data-weekday-popover="true"
                                    aria-label={`${t.today.selectWeekdayStatus}: ${fullDayName} (${dayDate})`}
                                    style={
                                      popoverShiftPx !== 0
                                        ? {
                                            transform: `translateX(${popoverShiftPx}px)`,
                                          }
                                        : undefined
                                    }
                                    className={`absolute top-[calc(100%+6px)] z-50 flex w-max items-center gap-1 rounded-xl border border-white/15 bg-[#141a23]/95 p-1.5 shadow-2xl backdrop-blur-xl ${
                                      align === "right" ? "right-0" : "left-0"
                                    }`}
                                  >
                                    {(
                                      [
                                        {
                                          status: "FULL" as const,
                                          label: t.today.fullBtn,
                                          tone:
                                            st === "FULL"
                                              ? "border-[#22c55e] bg-[#22c55e]/25 text-[#86efac]"
                                              : "border-white/10 bg-[#161d26] text-[#eef2f6] hover:border-[#22c55e]/60",
                                        },
                                        {
                                          status: "MVE" as const,
                                          label: t.today.mveBtn,
                                          tone:
                                            st === "MVE"
                                              ? "border-[#f59e0b] bg-[#f59e0b]/25 text-[#fde68a]"
                                              : "border-white/10 bg-[#161d26] text-[#eef2f6] hover:border-[#f59e0b]/60",
                                        },
                                        {
                                          status: "MISSED" as const,
                                          label: t.today.missedBtn,
                                          tone:
                                            st === "MISSED"
                                              ? "border-[#ef4444] bg-[#ef4444]/25 text-[#fca5a5]"
                                              : "border-white/10 bg-[#161d26] text-[#7d8b9e] hover:border-[#ef4444]/60 hover:text-white",
                                        },
                                      ] as const
                                    ).map((opt) => (
                                      <button
                                        key={opt.status}
                                        type="button"
                                        disabled={habitActionDisabled}
                                        aria-pressed={st === opt.status}
                                        onClick={() =>
                                          void handlePopoverLogHabit(
                                            habit,
                                            idx,
                                            dayDate,
                                            opt.status,
                                          )
                                        }
                                        className={`cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${opt.tone}`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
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
                                      value={
                                        noteDrafts[draftKey] ?? editableNote
                                      }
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
                    <span className="text-sm font-semibold text-[#eef2f6]">
                      {ag.target}
                    </span>
                    <span className="font-mono text-[10px] text-[#7d8b9e] opacity-60">
                      {ag.id}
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
