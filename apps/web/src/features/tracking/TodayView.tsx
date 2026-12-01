import type {
  AntiGoal,
  AtomicHabit,
  ExecutionStatus,
  HabitDailyItem,
  IsoDate,
  IsoWeekId,
  KeyResult,
  PrimaryInvariantConfig,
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
import { Link, useInRouterContext } from "react-router";
import { ConceptInfoButton } from "../../components/ui/ConceptInfoButton.js";
import { LiquidArrowButton } from "../../components/ui/NavArrow.js";
import { ApiClientError } from "../../lib/api-client.js";
import { useAdvancedMode } from "../../lib/preferences.js";
import { useIsMobileViewport } from "../../lib/viewport.js";
import { useAuthMe } from "../auth/index.js";
import { OnboardingModal } from "./OnboardingModal.js";
import {
  AntiGoalModal,
  CalendarPopover,
  ConfirmDeleteModal,
  HabitModal,
  PrimaryInvariantModal,
} from "./TrackingModals.js";
import {
  applyPrimaryInvariantToSpec,
  buildTodayDraftKey,
  compareKrId,
  computeMveSharePct,
  findHabitDependencies,
  formatApiError,
  formatHumanIsoDate,
  getIsoWeekDates,
  getUnreviewedPreviousWeekNudge,
  hasHabitDesignDetails,
  nextAvailableId,
  parseDurationDraft,
  parseIsoDateParts,
  removeHabitFromSpec,
  resolveHabitEditableNote,
  resolveLocalTodayIso,
  shiftIsoDate,
  shouldShowOnboarding,
  WEEKDAY_CODES,
} from "./tracking-helpers.js";
import { useTrackingI18n } from "./tracking-i18n.js";
import {
  useDaily,
  useDeleteDailyLog,
  useLogAntiGoal,
  useLogDaily,
  useSaveSpecJson,
  useSpec,
  useWeeklyReviews,
} from "./use-tracking.js";

function priorityColor(priority: number): string {
  if (priority === 1) return "border-l-accent";
  if (priority === 2) return "border-l-purple";
  if (priority === 3) return "border-l-ok";
  return "border-l-accent";
}

function dotTone(status: ExecutionStatus | null | undefined): string {
  if (status === "FULL") {
    return "border-ok/60 bg-ok/25 text-ok-fg";
  }
  if (status === "MVE") {
    return "border-warn/60 bg-warn/25 text-warn-fg";
  }
  if (status === "MISSED") {
    return "border-bad/60 bg-bad/25 text-bad-fg";
  }
  return "border-border-subtle bg-surface-elevated text-muted";
}

export interface AntiGoalLiquidSwitchProps {
  breached: boolean;
  disabled?: boolean | undefined;
  cleanLabel: string;
  breachLabel: string;
  ariaLabel: string;
  className?: string | undefined;
  onToggle: (nextBreached: boolean) => void;
}

export function AntiGoalLiquidSwitch({
  breached,
  disabled = false,
  cleanLabel,
  breachLabel,
  ariaLabel,
  className,
  onToggle,
}: AntiGoalLiquidSwitchProps) {
  const [dragPct, setDragPct] = useState<number | null>(null);
  const [pendingBreached, setPendingBreached] = useState<boolean | null>(null);
  const dragSessionRef = useRef<{
    startX: number;
    startPct: number;
    halfWidth: number;
    didDrag: boolean;
    lastPct: number;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    if (pendingBreached === null) {
      return;
    }
    if (breached === pendingBreached) {
      setPendingBreached(null);
      return;
    }
    if (typeof window === "undefined") {
      return;
    }
    const timer = window.setTimeout(() => {
      setPendingBreached(null);
    }, 1500);
    return () => {
      window.clearTimeout(timer);
    };
  }, [breached, pendingBreached]);

  const effectiveBreached = pendingBreached ?? breached;
  const visualPct = dragPct ?? (effectiveBreached ? 100 : 0);
  const showBreachTone = visualPct >= 50;

  function triggerToggle(nextBreached: boolean) {
    if (disabled || nextBreached === effectiveBreached) {
      return;
    }
    setPendingBreached(nextBreached);
    onToggle(nextBreached);
  }

  function safeReleasePointerCapture(el: HTMLButtonElement, pointerId: number) {
    try {
      if (el.hasPointerCapture?.(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore already-released pointer captures on mobile browsers.
    }
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (disabled || e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const halfWidth = Math.max(1, (rect.width - 6) / 2);
    const startPct = effectiveBreached ? 100 : 0;
    dragSessionRef.current = {
      startX: e.clientX,
      startPct,
      halfWidth,
      didDrag: false,
      lastPct: startPct,
    };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture rejection.
    }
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
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    if (session.didDrag) {
      const nextBreached = session.lastPct >= 50;
      if (nextBreached !== effectiveBreached && !disabled) {
        triggerToggle(nextBreached);
      }
      if (typeof window !== "undefined") {
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
      }
    }
    setDragPct(null);
  }

  function cancelPointerDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const session = dragSessionRef.current;
    if (!session) return;
    dragSessionRef.current = null;
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    setDragPct(null);
    if (session.didDrag && typeof window !== "undefined") {
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={effectiveBreached}
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointerDrag}
      onPointerCancel={cancelPointerDrag}
      onClick={() => {
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          return;
        }
        triggerToggle(!effectiveBreached);
      }}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (effectiveBreached) triggerToggle(false);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          if (!effectiveBreached) triggerToggle(true);
        }
      }}
      className={className ? `liquid-switch ${className}` : "liquid-switch"}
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
          !showBreachTone ? "text-ok-fg" : "text-muted"
        }`}
      >
        {cleanLabel}
      </span>
      <span
        className={`relative z-10 px-2.5 text-center text-xs font-semibold transition-colors ${
          showBreachTone ? "text-bad-fg" : "text-muted"
        }`}
      >
        {breachLabel}
      </span>
    </button>
  );
}

export interface TodayViewProps {
  initialDate?: IsoDate | undefined;
  initialExpandedNoteHabitId?: string | undefined;
  initialAdvancedMode?: boolean | undefined;
  initialIsMobile?: boolean | undefined;
  initialShowOnboarding?: boolean | undefined;
}

function readOnboardingDismissed(userId: string | undefined): boolean {
  if (typeof window === "undefined" || !userId) {
    return true;
  }
  try {
    return (
      window.localStorage.getItem(`coherence.onboardingDismissed.${userId}`) ===
      "1"
    );
  } catch {
    return false;
  }
}

export function TodayView({
  initialDate,
  initialExpandedNoteHabitId,
  initialAdvancedMode,
  initialIsMobile,
  initialShowOnboarding,
}: TodayViewProps) {
  const { data: user } = useAuthMe();
  const { enabled: advancedMode } = useAdvancedMode(initialAdvancedMode);
  const isMobile = useIsMobileViewport(initialIsMobile);
  const inRouter = useInRouterContext();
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
  const [antiGoalNoteDrafts, setAntiGoalNoteDrafts] = useState<
    Record<string, string>
  >({});
  const [savedAntiGoalNoteKey, setSavedAntiGoalNoteKey] = useState<
    string | null
  >(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [habitModalState, setHabitModalState] = useState<{
    open: boolean;
    mode: "add" | "edit";
    habit: AtomicHabit;
  } | null>(null);
  const [antiGoalModalState, setAntiGoalModalState] = useState<{
    open: boolean;
    mode: "add" | "edit";
    antiGoal: AntiGoal;
  } | null>(null);
  const [primaryInvariantModalOpen, setPrimaryInvariantModalOpen] =
    useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "habit"; habit: AtomicHabit }
    | { kind: "antiGoal"; antiGoal: AntiGoal }
    | null
  >(null);
  const [dismissedNudgeWeek, setDismissedNudgeWeek] =
    useState<IsoWeekId | null>(null);
  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(() =>
    readOnboardingDismissed(user?.id),
  );
  const calendarBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setOnboardingDismissed(readOnboardingDismissed(user?.id));
  }, [user?.id]);

  const dailyQuery = useDaily(selectedDate);
  const specQuery = useSpec();
  const reviewsQuery = useWeeklyReviews();

  const logDailyMutation = useLogDaily();
  const deleteDailyLogMutation = useDeleteDailyLog();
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
    if (nextDate > localTodayIso) {
      return;
    }
    const dir =
      nextDate > selectedDate
        ? "next"
        : nextDate < selectedDate
          ? "prev"
          : null;
    setSwipeDir(dir);
    setManualDate(resetToToday || nextDate === localTodayIso ? null : nextDate);
    setOpenMenuId(null);
  }

  const spec = specQuery.data?.spec;
  const daily = dailyQuery.data;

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
      <div className="glass-surface rounded-2xl p-6 text-sm text-muted">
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
        <h2 className="text-base font-bold text-text">
          {t.common.noSpecTitle}
        </h2>
        <p className="mt-1 text-sm text-muted">{t.common.noSpecDesc}</p>
      </div>
    );
  }

  if (dailyQuery.error || specQuery.error || !daily || !spec) {
    return (
      <div className="rounded-2xl border border-bad/50 bg-bad/15 p-6 text-sm text-bad-fg">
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
  const completedTodayCount = daily.habits.filter(
    (h) => h.todayStatus === "FULL" || h.todayStatus === "MVE",
  ).length;
  const totalTodayCount = daily.habits.length;
  const todayPct =
    totalTodayCount > 0
      ? Math.round((completedTodayCount / totalTodayCount) * 100)
      : 0;
  const allDoneToday =
    totalTodayCount > 0 && completedTodayCount === totalTodayCount;

  async function handleLogHabit(
    habit: HabitDailyItem,
    status: ExecutionStatus,
    explicitDuration?: number | null,
    explicitNote?: string,
  ): Promise<boolean> {
    setErrorBanner(null);
    if (
      explicitDuration === undefined &&
      explicitNote === undefined &&
      habit.todayStatus === status
    ) {
      try {
        await deleteDailyLogMutation.mutateAsync({
          logDate: selectedDate,
          habitId: habit.id,
        });
        return true;
      } catch (err) {
        setErrorBanner(formatApiError(err, t.common.errorLoad));
        return false;
      }
    }

    const draftKey = buildTodayDraftKey(selectedDate, habit.id);
    const wasDrawerOpen = Boolean(expandedNotes[draftKey]);
    const hadTypedDraftNote = (noteDrafts[draftKey]?.trim().length ?? 0) > 0;
    const note =
      explicitNote ?? noteDrafts[draftKey] ?? resolveHabitEditableNote(habit);
    const fallbackDuration =
      habit.todayDurationMin ??
      (habit.duration_min > 0 ? habit.duration_min : null);
    const durationMin =
      explicitDuration !== undefined
        ? explicitDuration
        : status === "MISSED"
          ? null
          : wasDrawerOpen && durationDrafts[draftKey] !== undefined
            ? parseDurationDraft(durationDrafts[draftKey], fallbackDuration)
            : fallbackDuration;

    try {
      await logDailyMutation.mutateAsync({
        logDate: selectedDate,
        habitId: habit.id,
        status,
        note,
        ...(durationMin !== undefined ? { durationMin } : {}),
      });
      if (wasDrawerOpen && explicitNote === undefined && hadTypedDraftNote) {
        setExpandedNotes((prev) => ({ ...prev, [draftKey]: false }));
      }
      return true;
    } catch (err) {
      setErrorBanner(formatApiError(err, t.common.errorLoad));
      return false;
    }
  }

  async function handleSaveNoteDuration(habit: HabitDailyItem) {
    const draftKey = buildTodayDraftKey(selectedDate, habit.id);
    const note = noteDrafts[draftKey] ?? resolveHabitEditableNote(habit);
    const parsedDuration = parseDurationDraft(
      durationDrafts[draftKey],
      habit.todayDurationMin,
    );
    const statusToSave = habit.todayStatus ?? "FULL";
    const ok = await handleLogHabit(habit, statusToSave, parsedDuration, note);
    if (ok) {
      setExpandedNotes((prev) => ({ ...prev, [draftKey]: false }));
    }
  }

  async function handleLogAntiGoal(
    antiGoalId: string,
    breached: boolean,
    explicitNote?: string,
  ) {
    setErrorBanner(null);
    const agDraftKey = buildTodayDraftKey(selectedDate, antiGoalId);
    const existingAg = daily?.antiGoals.find((a) => a.id === antiGoalId);
    const noteToSave = breached
      ? (
          explicitNote ??
          antiGoalNoteDrafts[agDraftKey] ??
          existingAg?.todayNote ??
          ""
        ).trim()
      : "";

    try {
      await logAntiGoalMutation.mutateAsync({
        logDate: selectedDate,
        antiGoalId,
        breached,
        note: noteToSave,
      });
      if (!breached) {
        setAntiGoalNoteDrafts((prev) => ({ ...prev, [agDraftKey]: "" }));
        setSavedAntiGoalNoteKey(null);
      } else if (explicitNote !== undefined) {
        setSavedAntiGoalNoteKey(agDraftKey);
      }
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
        duration_min: 0,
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

  function openAddAntiGoalModal() {
    if (!spec) return;
    const newId = nextAvailableId(
      spec.anti_goals.map((a) => a.id),
      "ANTI-",
    );
    setModalError(null);
    setAntiGoalModalState({
      open: true,
      mode: "add",
      antiGoal: {
        id: newId,
        target: "",
        rule: "",
      },
    });
  }

  function openEditAntiGoalModal(antiGoal: AntiGoal) {
    setModalError(null);
    setAntiGoalModalState({
      open: true,
      mode: "edit",
      antiGoal,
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

  async function handleSaveAntiGoalModal(updatedAntiGoal: AntiGoal) {
    if (!spec || !antiGoalModalState) return;
    setModalError(null);
    const nextAntiGoals =
      antiGoalModalState.mode === "add"
        ? [...spec.anti_goals, updatedAntiGoal]
        : spec.anti_goals.map((a) =>
            a.id === updatedAntiGoal.id ? updatedAntiGoal : a,
          );
    const nextSpec: SystemSpec = {
      ...spec,
      anti_goals: nextAntiGoals,
    };
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
      setModalError(null);
      setAntiGoalModalState(null);
    } catch (err) {
      setModalError(formatApiError(err, t.common.errorLoad));
    }
  }

  async function handleSavePrimaryInvariant(
    nextInvariant: PrimaryInvariantConfig | null,
  ) {
    if (!spec) return;
    setModalError(null);
    const nextSpec = applyPrimaryInvariantToSpec(spec, nextInvariant);
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
      setModalError(null);
      setPrimaryInvariantModalOpen(false);
    } catch (err) {
      setModalError(formatApiError(err, t.common.errorLoad));
    }
  }

  async function handleConfirmDelete() {
    if (!spec || !deleteTarget) return;
    setModalError(null);
    const nextSpec: SystemSpec =
      deleteTarget.kind === "habit"
        ? removeHabitFromSpec(spec, deleteTarget.habit.id)
        : {
            ...spec,
            anti_goals: spec.anti_goals.filter(
              (a) => a.id !== deleteTarget.antiGoal.id,
            ),
          };
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
      setModalError(null);
      setDeleteTarget(null);
    } catch (err) {
      setModalError(formatApiError(err, t.common.errorLoad));
    }
  }

  async function handleCompleteOnboarding(nextSpec: SystemSpec) {
    setModalError(null);
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
      setOnboardingDismissed(true);
    } catch (err) {
      setModalError(formatApiError(err, t.common.errorLoad));
    }
  }

  function handleSkipOnboarding() {
    setOnboardingDismissed(true);
    if (typeof window !== "undefined" && user?.id) {
      try {
        window.localStorage.setItem(
          `coherence.onboardingDismissed.${user.id}`,
          "1",
        );
      } catch {
        // Ignore storage errors.
      }
    }
  }

  const deleteDeps =
    deleteTarget?.kind === "habit"
      ? findHabitDependencies(spec, deleteTarget.habit.id)
      : null;
  const deleteBlockedReason =
    deleteTarget?.kind === "habit" && deleteDeps?.isLastHabit
      ? t.modals.deleteBlockedLastHabit
      : null;

  const isTodaySelected = selectedDate === localTodayIso;
  const isYesterdaySelected = selectedDate === yesterdayIso;
  const activeDateHuman = formatHumanIsoDate(selectedDate, localeTag);
  const activeDateLead = isTodaySelected
    ? `${t.today.todayShort} · ${activeDateHuman}`
    : isYesterdaySelected
      ? `${t.today.yesterdayShort} · ${activeDateHuman}`
      : activeDateHuman;

  function renderHabitCard(habit: HabitDailyItem, priority = 1) {
    const draftKey = buildTodayDraftKey(selectedDate, habit.id);
    const showDetails = Boolean(expandedDetails[habit.id]);
    const showNoteEditor = Boolean(expandedNotes[draftKey]);
    const isMenuOpen = openMenuId === habit.id;
    const hasOpenPopover = isMenuOpen;
    const editableNote = resolveHabitEditableNote(habit);
    const hasNoteOrDuration =
      editableNote.trim().length > 0 ||
      (habit.todayDurationMin !== null && habit.todayDurationMin > 0);
    const habitActionDisabled =
      logDailyMutation.isPending ||
      deleteDailyLogMutation.isPending ||
      dailyQuery.isPlaceholderData;
    const hasDesignDetails = hasHabitDesignDetails(habit);

    return (
      <article
        key={habit.id}
        className={`glass-surface relative w-full min-w-0 rounded-2xl border-l-4 p-3.5 sm:p-4 ${
          advancedMode ? priorityColor(priority) : "border-l-accent"
        } ${hasOpenPopover ? "z-50" : ""}`}
      >
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-2 sm:flex sm:flex-wrap sm:items-start sm:justify-between sm:gap-3">
          <div className="min-w-0 sm:flex-1">
            <h4 className="break-words text-[15px] font-bold leading-snug text-text">
              {habit.name}
            </h4>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              {habit.streak > 0 && (
                <span className="rounded-md border border-ok/40 bg-ok/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-ok-fg">
                  {habit.streak} {t.today.streakDays}
                </span>
              )}
              <span className="text-xs text-muted">
                {habit.weekly_target_days}
                {t.today.targetPerWeek}
              </span>
              {advancedMode && (
                <>
                  <span className="border-0 font-mono text-[11px] text-muted/65">
                    {habit.parent_kr}
                  </span>
                  <span className="font-mono text-[10px] text-muted/75 opacity-65">
                    {habit.id}
                  </span>
                </>
              )}
            </div>
          </div>

          <div
            ref={isMenuOpen ? openMenuWrapRef : null}
            className="kebab-wrap col-start-2 row-start-1 justify-self-end sm:order-3"
          >
            <button
              type="button"
              aria-label={t.today.habitOptions}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              onClick={() => {
                setOpenMenuId((prev) => (prev === habit.id ? null : habit.id));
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
                    setDeleteTarget({ kind: "habit", habit });
                  }}
                >
                  {t.common.delete}
                </button>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="col-span-2 flex flex-wrap items-center gap-1.5 sm:order-2 sm:col-auto sm:ml-auto">
            {hasDesignDetails && (
              <button
                type="button"
                aria-expanded={showDetails}
                onClick={() =>
                  setExpandedDetails((prev) => ({
                    ...prev,
                    [habit.id]: !prev[habit.id],
                  }))
                }
                className="cursor-pointer rounded-lg border-0 bg-transparent px-2 py-1 text-[11px] font-medium text-muted/80 transition hover:bg-hover-surface hover:text-text"
              >
                {t.today.detailsToggle}
              </button>
            )}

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
                        : habit.duration_min > 0
                          ? String(habit.duration_min)
                          : "",
                  }));
                } else {
                  setNoteDrafts((prev) => {
                    const next = { ...prev };
                    delete next[draftKey];
                    return next;
                  });
                  setDurationDrafts((prev) => {
                    const next = { ...prev };
                    delete next[draftKey];
                    return next;
                  });
                }
                setExpandedNotes((prev) => ({
                  ...prev,
                  [draftKey]: !prev[draftKey],
                }));
              }}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] transition ${
                hasNoteOrDuration
                  ? "border-accent/40 bg-accent/12 text-accent-fg"
                  : "border-border-subtle bg-surface-elevated text-muted hover:border-border-hover hover:text-text"
              }`}
            >
              {t.today.noteDurationToggle}
            </button>

            {habit.todayDurationMin !== null && habit.todayDurationMin > 0 && (
              <span className="ml-auto font-mono text-xs text-muted sm:hidden">
                {habit.todayDurationMin}m
              </span>
            )}
          </div>
        </div>

        {/* 7-day retroactive day-jump strip (full-width row) */}
        <div className="mt-2.5 grid w-full min-w-0 grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
          {habit.weekDays.map((st, idx) => {
            const dayCode = WEEKDAY_CODES[idx] ?? `DAY-${idx}`;
            const dayLabel = dayLabels[idx] ?? dayCode;
            const fullDayName = fullDayNames[idx] ?? dayLabel;
            const dayDate = weekDates[idx];
            if (!dayDate) {
              return (
                <span
                  key={dayCode}
                  className={`inline-flex h-9 w-full min-w-0 sm:h-6 sm:w-auto sm:min-w-7 items-center justify-center rounded-md border px-1 text-[10px] font-semibold ${dotTone(st)}`}
                >
                  {dayLabel}
                </span>
              );
            }
            const isSelectedDay = dayDate === selectedDate;
            const isFutureDay = dayDate > localTodayIso;
            const statusLabel =
              st === "FULL"
                ? t.today.fullBtn
                : st === "MVE"
                  ? t.today.mveBtn
                  : st === "MISSED"
                    ? t.today.missedBtn
                    : t.common.none;

            return (
              <button
                key={dayCode}
                type="button"
                disabled={isFutureDay}
                aria-pressed={isSelectedDay}
                aria-label={`${fullDayName} (${dayDate}) — ${statusLabel}`}
                title={`${fullDayName} (${dayDate}): ${statusLabel}`}
                onClick={() => {
                  if (!isFutureDay) {
                    selectDateWithDirection(dayDate, dayDate === localTodayIso);
                  }
                }}
                className={`inline-flex h-9 w-full min-w-0 sm:h-6 sm:w-auto sm:min-w-7 cursor-pointer items-center justify-center rounded-md border px-1 text-[10px] font-semibold transition hover:border-accent/70 disabled:cursor-not-allowed disabled:opacity-40 ${dotTone(st)} ${
                  isSelectedDay
                    ? "ring-1 ring-accent ring-offset-1 ring-offset-surface"
                    : ""
                }`}
              >
                {dayLabel}
              </button>
            );
          })}
        </div>

        {/* Execution status buttons */}
        <div className="mt-3 grid w-full min-w-0 grid-cols-3 gap-1.5 border-t border-border-subtle pt-3 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <button
            type="button"
            disabled={habitActionDisabled}
            aria-pressed={habit.todayStatus === "FULL"}
            title={
              habit.todayStatus === "FULL" ? t.today.undoStatusHint : undefined
            }
            onClick={() => void handleLogHabit(habit, "FULL")}
            className={`flex min-h-11 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-1.5 text-center text-xs font-semibold leading-tight transition disabled:opacity-50 sm:min-h-0 sm:w-auto sm:flex-row sm:gap-1 sm:px-3.5 ${
              habit.todayStatus === "FULL"
                ? "border-ok bg-ok/20 text-ok-fg"
                : "border-border-subtle bg-surface-elevated text-text hover:border-ok/60"
            }`}
          >
            <span>{t.today.fullBtn}</span>
            {habit.duration_min > 0 && (
              <span className="text-[10px] opacity-80 sm:text-xs sm:opacity-100">
                ({habit.duration_min}m)
              </span>
            )}
          </button>
          <button
            type="button"
            disabled={habitActionDisabled}
            aria-pressed={habit.todayStatus === "MVE"}
            title={
              habit.todayStatus === "MVE" ? t.today.undoStatusHint : undefined
            }
            onClick={() => void handleLogHabit(habit, "MVE")}
            className={`flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-center rounded-xl border px-1.5 py-1.5 text-center text-xs font-semibold leading-tight transition disabled:opacity-50 sm:min-h-0 sm:w-auto sm:px-3.5 ${
              habit.todayStatus === "MVE"
                ? "border-warn bg-warn/20 text-warn-fg"
                : "border-border-subtle bg-surface-elevated text-text hover:border-warn/60"
            }`}
          >
            {t.today.mveBtn}
          </button>
          <button
            type="button"
            disabled={habitActionDisabled}
            aria-pressed={habit.todayStatus === "MISSED"}
            title={
              habit.todayStatus === "MISSED"
                ? t.today.undoStatusHint
                : undefined
            }
            onClick={() => void handleLogHabit(habit, "MISSED")}
            className={`flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-center rounded-xl border px-1.5 py-1.5 text-center text-xs font-semibold leading-tight transition disabled:opacity-50 sm:min-h-0 sm:w-auto sm:px-3.5 ${
              habit.todayStatus === "MISSED"
                ? "border-bad bg-bad/20 text-bad-fg"
                : "border-border-subtle bg-surface-elevated text-muted hover:border-bad/60 hover:text-text"
            }`}
          >
            {t.today.missedBtn}
          </button>

          {habit.todayDurationMin !== null && habit.todayDurationMin > 0 && (
            <span className="hidden font-mono text-xs text-muted sm:ml-auto sm:inline">
              {habit.todayDurationMin}m
            </span>
          )}
        </div>

        {/* Expandable Trigger / Action / MVE / Friction drawer */}
        {showDetails && hasDesignDetails && (
          <div className="mt-3 grid min-w-0 grid-cols-1 gap-2 rounded-xl border border-border-subtle bg-bg/60 p-3 text-xs sm:grid-cols-2">
            {habit.trigger.trim().length > 0 && (
              <div className="min-w-0 break-words">
                <span className="font-semibold text-accent">
                  {t.today.trigger}:{" "}
                </span>
                <span className="text-text">{habit.trigger}</span>
              </div>
            )}
            {habit.action.trim().length > 0 && (
              <div className="min-w-0 break-words">
                <span className="font-semibold text-ok">
                  {t.today.action}:{" "}
                </span>
                <span className="text-text">{habit.action}</span>
              </div>
            )}
            {habit.mve.trim().length > 0 && (
              <div className="min-w-0 break-words">
                <span className="font-semibold text-warn">{t.today.mve}: </span>
                <span className="text-text">{habit.mve}</span>
              </div>
            )}
            {habit.friction_design.trim().length > 0 && (
              <div className="min-w-0 break-words">
                <span className="font-semibold text-purple">
                  {t.today.friction}:{" "}
                </span>
                <span className="text-text">{habit.friction_design}</span>
              </div>
            )}
          </div>
        )}

        {/* Expandable Note & Duration drawer */}
        {showNoteEditor &&
          (() => {
            const rawDurationDraft = durationDrafts[draftKey];
            const parsedMin = Number(
              rawDurationDraft !== undefined
                ? rawDurationDraft
                : habit.duration_min,
            );
            const currentMin = Number.isFinite(parsedMin)
              ? Math.max(0, Math.min(720, Math.round(parsedMin)))
              : habit.duration_min;
            const sliderMax = Math.max(180, habit.duration_min * 2, currentMin);
            const sliderPct =
              sliderMax > 0 ? Math.min(100, (currentMin / sliderMax) * 100) : 0;
            const durationBadge =
              currentMin >= 60
                ? `${Math.floor(currentMin / 60)}h ${currentMin % 60 > 0 ? `${currentMin % 60}m` : ""}`.trim()
                : `${currentMin} min`;
            const presetValues = Array.from(
              new Set([0, 15, 30, habit.duration_min, 60, 90, 120]),
            )
              .filter((v) => v <= sliderMax)
              .sort((a, b) => a - b);

            const setMin = (next: number) => {
              const clamped = Math.max(0, Math.min(720, Math.round(next)));
              setDurationDrafts((prev) => ({
                ...prev,
                [draftKey]: String(clamped),
              }));
            };

            return (
              <div className="mt-3 grid min-w-0 grid-cols-1 gap-3.5 rounded-xl border border-border-subtle bg-bg/65 p-3.5">
                <div className="grid min-w-0 grid-cols-1 gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted">
                      {t.today.durationLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="-5 min"
                        onClick={() => setMin(currentMin - 5)}
                        className="flex h-8 w-8 sm:h-6 sm:w-6 cursor-pointer items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-xs font-bold text-text transition hover:border-accent hover:text-accent"
                      >
                        −
                      </button>
                      <span className="min-w-[64px] rounded-md border border-accent/40 bg-accent/15 px-2 py-0.5 text-center font-mono text-xs font-bold text-accent-fg">
                        {durationBadge}
                      </span>
                      <button
                        type="button"
                        aria-label="+5 min"
                        onClick={() => setMin(currentMin + 5)}
                        className="flex h-8 w-8 sm:h-6 sm:w-6 cursor-pointer items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-xs font-bold text-text transition hover:border-accent hover:text-accent"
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
                    onChange={(e) => setMin(Number(e.target.value))}
                    style={{ "--slider-pct": `${sliderPct}%` } as CSSProperties}
                    className="liquid-slider"
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    {presetValues.map((val) => {
                      const isSelected = currentMin === val;
                      const isPlanned = val > 0 && val === habit.duration_min;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setMin(val)}
                          className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] transition ${
                            isSelected
                              ? "border-accent bg-accent/20 font-semibold text-accent-fg"
                              : "border-border-subtle bg-surface-elevated text-muted hover:border-border-hover hover:text-text"
                          }`}
                        >
                          {val}m{isPlanned ? " ★" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-4">
                  <label className="grid min-w-0 grid-cols-1 gap-1 text-xs text-muted sm:col-span-3">
                    {t.today.noteLabel}
                    <input
                      type="text"
                      maxLength={500}
                      value={noteDrafts[draftKey] ?? editableNote}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [draftKey]: e.target.value,
                        }))
                      }
                      placeholder={t.today.notePlaceholder}
                      className="w-full min-w-0 rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1.5 text-xs text-text outline-none focus:border-accent"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={habitActionDisabled}
                      onClick={() => void handleSaveNoteDuration(habit)}
                      className="w-full cursor-pointer rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink hover:brightness-110 disabled:opacity-50"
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
  }

  const nudgeWeekId = reviewsQuery.isSuccess
    ? getUnreviewedPreviousWeekNudge({
        localTodayIso,
        userCreatedAt: user?.createdAt,
        reviews: reviewsQuery.data,
        isMobile,
      })
    : null;
  const isNudgePersistedDismissed =
    nudgeWeekId !== null &&
    typeof window !== "undefined" &&
    (() => {
      try {
        return (
          window.localStorage.getItem(
            `coherence.reviewNudgeDismissed.${nudgeWeekId}`,
          ) === "1"
        );
      } catch {
        return false;
      }
    })();
  const showReviewNudge =
    nudgeWeekId !== null &&
    dismissedNudgeWeek !== nudgeWeekId &&
    !isNudgePersistedDismissed;
  const showOnboarding =
    initialShowOnboarding !== undefined
      ? initialShowOnboarding
      : typeof window !== "undefined" &&
        specQuery.data !== undefined &&
        shouldShowOnboarding({
          spec: specQuery.data.spec,
          specVersion: specQuery.data.version,
          dismissed: onboardingDismissed,
        });

  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-4 sm:gap-6">
      {errorBanner && (
        <div className="rounded-xl border border-bad/60 bg-bad/15 px-4 py-3 text-sm text-bad-fg">
          {errorBanner}
        </div>
      )}

      {showReviewNudge && nudgeWeekId && (
        <aside
          data-review-nudge="true"
          className="glass-surface flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 text-xs"
        >
          <div className="min-w-0 flex-1">
            <span className="font-semibold text-text">
              {t.today.reviewNudgeTitle}
            </span>{" "}
            <span className="font-mono text-accent">({nudgeWeekId})</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {inRouter ? (
              <Link
                to="/review"
                className="rounded-lg bg-accent px-3 py-1.5 font-semibold text-accent-ink transition hover:brightness-110"
              >
                {t.today.reviewNudgeCta}
              </Link>
            ) : (
              <a
                href="/review"
                className="rounded-lg bg-accent px-3 py-1.5 font-semibold text-accent-ink transition hover:brightness-110"
              >
                {t.today.reviewNudgeCta}
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setDismissedNudgeWeek(nudgeWeekId);
                if (typeof window !== "undefined") {
                  try {
                    window.localStorage.setItem(
                      `coherence.reviewNudgeDismissed.${nudgeWeekId}`,
                      "1",
                    );
                  } catch {
                    // Ignore storage errors.
                  }
                }
              }}
              className="cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1.5 text-muted transition hover:text-text"
            >
              {t.today.reviewNudgeDismiss}
            </button>
          </div>
        </aside>
      )}

      {/* Top 7-Day Quick Bar */}
      <section
        aria-label={t.today.quickBarLabel}
        className="glass-surface relative flex w-full min-w-0 flex-col gap-2 rounded-2xl p-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-3.5 sm:py-2.5"
      >
        <div className="grid w-full min-w-0 grid-cols-7 gap-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-1">
          {weekDates.map((iso, idx) => {
            const dayCode = WEEKDAY_CODES[idx] ?? `DAY-${idx}`;
            const dayLabel = dayLabels[idx] ?? dayCode;
            const fullDayName = fullDayNames[idx] ?? dayLabel;
            const dayNum = parseIsoDateParts(iso).day;
            const isSelected = iso === selectedDate;
            const isToday = iso === localTodayIso;
            const isYesterday = iso === yesterdayIso;
            const isFuture = iso > localTodayIso;

            return (
              <button
                key={iso}
                type="button"
                disabled={isFuture}
                aria-pressed={isSelected}
                aria-label={`${fullDayName} (${iso})${isToday ? ` · ${t.today.todayShort}` : isYesterday ? ` · ${t.today.yesterdayShort}` : ""}`}
                onClick={() => selectDateWithDirection(iso, isToday)}
                className={`relative flex min-h-11 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex sm:min-h-0 sm:w-auto sm:flex-row sm:gap-1 sm:px-2 sm:py-1 ${
                  isSelected
                    ? "border-accent bg-accent/20 text-accent-fg"
                    : isToday
                      ? "border-accent/40 bg-surface-elevated text-text hover:border-accent"
                      : "border-border-subtle bg-surface-elevated text-muted hover:border-border-hover hover:text-text"
                }`}
              >
                <span className="text-[10px] leading-none opacity-80 sm:text-xs sm:opacity-100">
                  {dayLabel}
                </span>
                <span className="text-xs font-bold leading-none sm:font-semibold">
                  {dayNum}
                  <span className="hidden sm:inline">.</span>
                </span>
                {(isToday || isYesterday) && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full sm:static ${
                      isToday ? "bg-accent" : "bg-warn/80"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div
          className={`grid w-full min-w-0 ${
            isTodaySelected
              ? "grid-cols-[auto_1fr_auto_auto]"
              : "grid-cols-[auto_1fr_1fr_auto_auto]"
          } items-center gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-1.5`}
        >
          <LiquidArrowButton
            direction="left"
            ariaLabel={t.today.prevDay}
            onClick={() =>
              selectDateWithDirection(shiftIsoDate(selectedDate, -1))
            }
          />
          <button
            type="button"
            aria-pressed={isYesterdaySelected}
            onClick={() => selectDateWithDirection(yesterdayIso)}
            className={`min-h-9 w-full truncate cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition sm:min-h-0 sm:w-auto ${
              isYesterdaySelected
                ? "border-warn/70 bg-warn/20 text-warn-fg"
                : "border-border-subtle bg-surface-elevated text-text hover:border-warn/50"
            }`}
          >
            {t.today.yesterdayBtn}
          </button>
          {!isTodaySelected && (
            <button
              type="button"
              onClick={() => selectDateWithDirection(localTodayIso, true)}
              className="min-h-9 w-full truncate cursor-pointer rounded-lg border border-accent/40 bg-accent/12 px-2.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/20 sm:min-h-0 sm:w-auto"
            >
              {t.common.todayBtn}
            </button>
          )}
          <LiquidArrowButton
            direction="right"
            disabled={selectedDate >= localTodayIso}
            ariaLabel={t.today.nextDay}
            onClick={() =>
              selectDateWithDirection(shiftIsoDate(selectedDate, 1))
            }
          />
          <button
            ref={calendarBtnRef}
            type="button"
            aria-label={t.today.openCalendar}
            aria-haspopup="dialog"
            aria-expanded={calendarOpen}
            onClick={() => setCalendarOpen((v) => !v)}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-text transition hover:border-accent sm:min-h-0"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="h-3.5 w-3.5 text-muted"
            >
              <rect x="2" y="3" width="12" height="11" rx="2" />
              <line x1="2" y1="6.5" x2="14" y2="6.5" />
              <line x1="5" y1="1.5" x2="5" y2="4" />
              <line x1="11" y1="1.5" x2="11" y2="4" />
            </svg>
            <span className="hidden sm:inline">{t.today.openCalendar}</span>
          </button>
        </div>

        <CalendarPopover
          open={calendarOpen}
          selectedDate={selectedDate}
          todayIso={localTodayIso}
          maxDate={localTodayIso}
          localeTag={localeTag}
          highlightedWeekDates={weekDates}
          anchorRef={calendarBtnRef}
          onSelectDate={(iso) => selectDateWithDirection(iso)}
          onClose={() => setCalendarOpen(false)}
        />
      </section>

      {/* KPI Strip */}
      <section
        className={`grid w-full min-w-0 grid-cols-2 gap-2.5 sm:gap-3 ${
          advancedMode ? "sm:grid-cols-3" : ""
        }`}
      >
        <div className="glass-surface min-w-0 rounded-2xl p-3.5 sm:p-4">
          <div className="text-xs font-medium leading-snug text-muted break-words">
            {t.today.todayProgressLabel}
          </div>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
            <span
              className={`text-xl font-bold tabular-nums sm:text-2xl ${
                allDoneToday ? "text-ok" : "text-text"
              }`}
            >
              {completedTodayCount} / {totalTodayCount}
            </span>
            {allDoneToday && (
              <span className="rounded-md border border-ok/40 bg-ok/15 px-2 py-0.5 text-[11px] font-semibold text-ok-fg">
                {t.today.allDoneBadge}
              </span>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-hover-surface">
            <div
              className={`h-full rounded-full transition-all ${
                allDoneToday ? "bg-ok" : "bg-accent"
              }`}
              style={{ width: `${todayPct}%` }}
            />
          </div>
        </div>

        <div className="glass-surface min-w-0 rounded-2xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-medium leading-snug text-muted break-words">
              {t.kpi.weeklyRate} ({summary.weekId})
            </span>
            <ConceptInfoButton topic="mve" />
          </div>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
            <span
              className={`text-xl font-bold sm:text-2xl ${
                summary.averageRatePct >= 70 ? "text-ok" : "text-warn"
              }`}
            >
              {summary.averageRatePct}%
            </span>
            {mveSharePct !== null && (
              <span className="rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] text-muted">
                {t.kpi.fullLabel} {100 - mveSharePct}% · {t.kpi.mveShareLabel}{" "}
                {mveSharePct}%
              </span>
            )}
          </div>
        </div>

        {advancedMode && (
          <div className="glass-surface col-span-2 min-w-0 rounded-2xl p-3.5 sm:col-span-1 sm:p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1 text-xs font-medium leading-snug text-muted">
                <span className="min-w-0 break-words">
                  {summary.primaryInvariant
                    ? `${summary.primaryInvariant.label} (${t.kpi.invariantMinPrefix} ${summary.primaryInvariant.minWeekly})`
                    : t.kpi.primaryInvariant}
                </span>
                <ConceptInfoButton topic="primaryInvariant" />
              </div>
              {spec && (
                <button
                  type="button"
                  data-edit-primary-invariant="true"
                  aria-label={t.modals.primaryInvariantEditAria}
                  title={t.modals.primaryInvariantEditAria}
                  onClick={() => {
                    setModalError(null);
                    setPrimaryInvariantModalOpen(true);
                  }}
                  className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-muted transition hover:border-accent hover:text-accent"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5"
                  >
                    <path d="M11.5 2.5a1.41 1.41 0 0 1 2 2L5 13l-2.5.5.5-2.5 8.5-8.5Z" />
                  </svg>
                </button>
              )}
            </div>
            <div className="mt-1">
              {summary.primaryInvariant ? (
                <span
                  className={`text-xl font-bold sm:text-2xl ${
                    summary.primaryInvariant.invariantOk
                      ? "text-ok"
                      : "text-bad"
                  }`}
                >
                  {summary.primaryInvariant.completedCount} /{" "}
                  {summary.primaryInvariant.targetWeekly}
                </span>
              ) : (
                <span className="text-sm font-medium text-muted">
                  {t.common.notConfigured}
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      <div
        key={selectedDate}
        className={`grid w-full min-w-0 grid-cols-1 gap-5 sm:gap-6 ${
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
            className="flex min-w-0 flex-col gap-2 rounded-2xl border border-warn/45 bg-warn/12 px-3.5 py-3 text-xs text-warn-fg sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4"
          >
            <span className="min-w-0 break-words font-semibold">
              {selectedDate > localTodayIso
                ? t.today.futureBannerPrefix
                : t.today.retroactiveBannerPrefix}
              : {activeDateHuman} ({selectedDate})
            </span>
            <button
              type="button"
              onClick={() => selectDateWithDirection(localTodayIso, true)}
              className="w-full shrink-0 cursor-pointer rounded-lg border border-accent/50 bg-accent/20 px-3 py-1.5 font-semibold text-accent-fg transition hover:bg-accent/30 sm:w-auto sm:py-1"
            >
              {t.today.backToTodayBtn}
            </button>
          </div>
        )}

        {/* Habits Header */}
        <div className="flex items-start justify-between gap-2.5 sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2 className="text-base font-bold text-text">{t.today.title}</h2>
              <span className="text-sm font-semibold text-accent">
                {activeDateLead}
              </span>
            </div>
            <p
              className={`font-mono text-xs text-muted transition-opacity ${
                dailyQuery.isFetching ? "opacity-60" : ""
              }`}
            >
              {selectedDate} · {daily.weekId}
            </p>
          </div>
          <button
            type="button"
            onClick={openAddHabitModal}
            className="shrink-0 cursor-pointer whitespace-nowrap rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110 sm:px-3.5"
          >
            {t.today.addHabit}
          </button>
        </div>

        {/* Habits List (flat in Standard Mode, objective-grouped in Advanced Mode) */}
        {daily.habits.length === 0 ? (
          <div className="glass-surface rounded-2xl p-6 text-sm text-muted">
            {t.today.noHabits}
          </div>
        ) : advancedMode ? (
          <div className="grid min-w-0 grid-cols-1 gap-5">
            {groupedHabits.map(({ objective, items }) => (
              <section
                key={objective.id}
                className="grid min-w-0 grid-cols-1 gap-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-bold text-accent">
                    {t.today.priorityPrefix}
                    {objective.priority}
                  </span>
                  <h3 className="min-w-0 break-words text-sm font-semibold text-text">
                    {objective.title}
                  </h3>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-3">
                  {items.map((habit) =>
                    renderHabitCard(habit, objective.priority),
                  )}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-3">
            {daily.habits.map((habit) => renderHabitCard(habit, 1))}
          </div>
        )}

        {/* Anti-Goals Card */}
        <section className="glass-surface w-full min-w-0 rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-text">
                {t.today.antiGoalsTitle}
              </h3>
              <ConceptInfoButton topic="antiGoals" />
            </div>
            <button
              type="button"
              onClick={openAddAntiGoalModal}
              className="cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-accent transition hover:border-accent/60"
            >
              {t.today.addAntiGoal}
            </button>
          </div>
          {daily.antiGoals.length === 0 ? (
            <p className="text-xs text-muted">{t.today.noAntiGoals}</p>
          ) : (
            <div className="grid min-w-0 grid-cols-1 gap-2.5">
              {daily.antiGoals.map((ag) => {
                const agDraftKey = buildTodayDraftKey(selectedDate, ag.id);
                const agNoteVal =
                  antiGoalNoteDrafts[agDraftKey] ?? ag.todayNote;
                const isBreachSaved = savedAntiGoalNoteKey === agDraftKey;
                const isMenuOpen = openMenuId === ag.id;

                return (
                  <div
                    key={ag.id}
                    className={`relative grid min-w-0 grid-cols-1 gap-2.5 rounded-xl border border-border-subtle bg-surface-elevated/70 px-3 py-2.5 sm:px-3.5 ${
                      isMenuOpen ? "z-50" : ""
                    }`}
                  >
                    <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="break-words text-sm font-semibold text-text">
                            {ag.target}
                          </span>
                          {advancedMode && (
                            <span className="font-mono text-[10px] text-muted opacity-60">
                              {ag.id}
                            </span>
                          )}
                        </div>
                        {ag.rule.trim().length > 0 && (
                          <p className="mt-0.5 break-words text-xs text-muted">
                            {ag.rule}
                          </p>
                        )}
                      </div>
                      <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
                        <AntiGoalLiquidSwitch
                          breached={ag.breachedToday}
                          disabled={dailyQuery.isPlaceholderData}
                          cleanLabel={t.today.antiGoalClean}
                          breachLabel={t.today.antiGoalBreach}
                          ariaLabel={`${t.today.antiGoalSwitchLabel}: ${ag.target}`}
                          className="w-full sm:w-auto"
                          onToggle={(nextBreached) =>
                            void handleLogAntiGoal(ag.id, nextBreached)
                          }
                        />
                        <div
                          ref={isMenuOpen ? openMenuWrapRef : null}
                          className="kebab-wrap shrink-0"
                        >
                          <button
                            type="button"
                            aria-label={t.today.antiGoalOptions}
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={() =>
                              setOpenMenuId((prev) =>
                                prev === ag.id ? null : ag.id,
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
                                  openEditAntiGoalModal(ag);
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
                                  setDeleteTarget({
                                    kind: "antiGoal",
                                    antiGoal: ag,
                                  });
                                }}
                              >
                                {t.common.delete}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {ag.breachedToday && (
                      <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-bad/35 bg-bg/60 p-2 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          maxLength={500}
                          aria-label={`${t.today.antiGoalNoteLabel}: ${ag.target}`}
                          value={agNoteVal}
                          onChange={(e) => {
                            setSavedAntiGoalNoteKey(null);
                            setAntiGoalNoteDrafts((prev) => ({
                              ...prev,
                              [agDraftKey]: e.target.value,
                            }));
                          }}
                          placeholder={t.today.antiGoalNotePlaceholder}
                          className="w-full min-w-0 rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1.5 text-xs text-text outline-none focus:border-accent sm:flex-1"
                        />
                        <button
                          type="button"
                          disabled={
                            logAntiGoalMutation.isPending ||
                            dailyQuery.isPlaceholderData
                          }
                          onClick={() =>
                            void handleLogAntiGoal(ag.id, true, agNoteVal)
                          }
                          className="min-h-9 w-full shrink-0 cursor-pointer rounded-lg border border-bad/45 bg-bad/20 px-3 py-1.5 text-xs font-semibold text-bad-fg transition hover:bg-bad/30 disabled:opacity-50 sm:min-h-0 sm:w-auto"
                        >
                          {isBreachSaved
                            ? `✓ ${t.today.breachNoteSaved}`
                            : t.today.saveBreachNote}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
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

      {antiGoalModalState && (
        <AntiGoalModal
          open={antiGoalModalState.open}
          mode={antiGoalModalState.mode}
          initialAntiGoal={antiGoalModalState.antiGoal}
          isSaving={saveSpecJsonMutation.isPending}
          errorMessage={modalError}
          onClose={() => {
            setModalError(null);
            setAntiGoalModalState(null);
          }}
          onSave={(ag) => void handleSaveAntiGoalModal(ag)}
        />
      )}

      {primaryInvariantModalOpen && spec && (
        <PrimaryInvariantModal
          open={true}
          initialInvariant={spec.system_state.primary_invariant}
          habits={spec.atomic_habits}
          isSaving={saveSpecJsonMutation.isPending}
          errorMessage={modalError}
          onClose={() => {
            setModalError(null);
            setPrimaryInvariantModalOpen(false);
          }}
          onSave={(next) => void handleSavePrimaryInvariant(next)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          open={true}
          itemLabel={
            deleteTarget.kind === "habit"
              ? advancedMode
                ? `${deleteTarget.habit.id} · ${deleteTarget.habit.name}`
                : deleteTarget.habit.name
              : advancedMode
                ? `${deleteTarget.antiGoal.id} · ${deleteTarget.antiGoal.target}`
                : deleteTarget.antiGoal.target
          }
          blockedReason={deleteBlockedReason}
          isDeleting={saveSpecJsonMutation.isPending}
          errorMessage={modalError}
          onClose={() => {
            setModalError(null);
            setDeleteTarget(null);
          }}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}

      {showOnboarding && (
        <OnboardingModal
          open={true}
          startDateIso={localTodayIso}
          isSaving={saveSpecJsonMutation.isPending}
          errorMessage={modalError}
          onComplete={(nextSpec) => void handleCompleteOnboarding(nextSpec)}
          onSkip={handleSkipOnboarding}
        />
      )}
    </div>
  );
}
