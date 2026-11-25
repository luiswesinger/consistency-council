import type {
  BlockCategory,
  DayOfWeek,
  ExecutionStatus,
  IsoDate,
  IsoWeekId,
  KeyResult,
  SystemSpec,
  WeeklyBlock,
} from "@coherence/contracts";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiClientError } from "../../lib/api-client.js";
import { useAuthMe } from "../auth/index.js";
import { BlockModal, CalendarPopover } from "./TrackingModals.js";
import {
  buildDuplicateBlockDraft,
  CAL_END_MIN,
  CAL_START_MIN,
  computeDraggedStartMin,
  computeNowLineTopPx,
  computeResizedEndMin,
  computeScheduleAdvisories,
  computeWeeklyScheduledLoad,
  currentIsoWeekId,
  formatApiError,
  getDayLockState,
  getIsoWeekDates,
  minToTime,
  nextAvailableId,
  PX_PER_HOUR,
  resolveBlockDayStatus,
  resolveLocalMinutesOfDay,
  resolveLocalTodayIso,
  resolveWeekAnchorDate,
  type ScheduleIssue,
  shiftIsoWeekId,
  timeToMin,
  validateSchedulePlacement,
  WEEKDAY_CODES,
} from "./tracking-helpers.js";
import { useTrackingI18n } from "./tracking-i18n.js";
import { useDaily, useSaveSpecJson, useSpec } from "./use-tracking.js";

const GRID_HOURS = Array.from(
  { length: 16 },
  (_, i) => 7 + i, // 07:00 .. 22:00
);

const SLOT_START_MINS = Array.from(
  { length: (CAL_END_MIN - CAL_START_MIN) / 30 },
  (_, i) => CAL_START_MIN + i * 30,
);

function categoryAccent(cat: BlockCategory): string {
  switch (cat) {
    case "DEEP_WORK":
      return "border-l-[#38bdf8] bg-[#38bdf8]/15 text-[#e0f2fe]";
    case "ACADEMIC":
      return "border-l-[#a78bfa] bg-[#a78bfa]/15 text-[#ede9fe]";
    case "PHYSICAL":
      return "border-l-[#22c55e] bg-[#22c55e]/15 text-[#dcfce7]";
    case "LANGUAGE":
      return "border-l-[#f59e0b] bg-[#f59e0b]/15 text-[#fef3c7]";
    case "RECOVERY":
      return "border-l-[#94a3b8] bg-white/10 text-[#e2e8f0]";
  }
}

function statusPillTone(status: ExecutionStatus): string {
  switch (status) {
    case "FULL":
      return "border-[#22c55e]/60 bg-[#22c55e]/25 text-[#86efac]";
    case "MVE":
      return "border-[#f59e0b]/60 bg-[#f59e0b]/25 text-[#fde68a]";
    case "MISSED":
      return "border-[#ef4444]/60 bg-[#ef4444]/25 text-[#fca5a5]";
  }
}

function statusPillShortLabel(status: ExecutionStatus): string {
  return status === "MISSED" ? "MISS" : status;
}

export function WeekScheduleView({
  initialWeekId,
}: {
  initialWeekId?: IsoWeekId | undefined;
}) {
  const { data: user } = useAuthMe();
  const { t, localeTag, fullDayNames } = useTrackingI18n();
  const localTodayIso = useMemo(
    () => resolveLocalTodayIso(user?.timezone),
    [user?.timezone],
  );
  const currentWeekId = useMemo(
    () => currentIsoWeekId(localTodayIso),
    [localTodayIso],
  );
  const [manualWeekId, setManualWeekId] = useState<IsoWeekId | null>(
    initialWeekId ?? null,
  );
  const selectedWeekId = manualWeekId ?? currentWeekId;
  const weekDates = useMemo(
    () => getIsoWeekDates(selectedWeekId),
    [selectedWeekId],
  );
  const anchorDate = useMemo(
    () => resolveWeekAnchorDate(selectedWeekId, localTodayIso),
    [selectedWeekId, localTodayIso],
  );

  const [unlockedPastDates, setUnlockedPastDates] = useState<
    Record<string, boolean>
  >({});
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [nowInstant, setNowInstant] = useState<Date>(() => new Date());

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const timer = window.setInterval(() => {
      setNowInstant(new Date());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const specQuery = useSpec();
  const dailyQuery = useDaily(anchorDate);
  const saveSpecJsonMutation = useSaveSpecJson();

  const colRefs = useRef<Partial<Record<DayOfWeek, HTMLElement | null>>>({});
  const [dragState, setDragState] = useState<{
    blockId: string;
    grabOffsetPx: number;
    durationMin: number;
  } | null>(null);
  const [dropPreview, setDropPreview] = useState<{
    day: DayOfWeek;
    startMin: number;
    durationMin: number;
    issue: ScheduleIssue | null;
  } | null>(null);
  const [resizePreview, setResizePreview] = useState<{
    blockId: string;
    endMin: number;
    issue: ScheduleIssue | null;
  } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [blockModalState, setBlockModalState] = useState<{
    open: boolean;
    mode: "add" | "edit";
    block: WeeklyBlock;
  } | null>(null);
  const calendarBtnRef = useRef<HTMLButtonElement | null>(null);

  const spec = specQuery.data?.spec;
  const daily = dailyQuery.data;
  const weekDaily = daily?.weekId === selectedWeekId ? daily : undefined;

  const allKeyResults = useMemo<KeyResult[]>(() => {
    if (!spec) return [];
    return spec.objectives.flatMap((o) => o.key_results);
  }, [spec]);

  const advisories = useMemo(
    () => (spec ? computeScheduleAdvisories(spec) : []),
    [spec],
  );
  const scheduledLoad = useMemo(
    () => (spec ? computeWeeklyScheduledLoad(spec) : null),
    [spec],
  );
  const nowMin = useMemo(
    () => resolveLocalMinutesOfDay(user?.timezone, nowInstant),
    [user?.timezone, nowInstant],
  );
  const nowTopPx = useMemo(() => computeNowLineTopPx(nowMin), [nowMin]);

  if (specQuery.isLoading) {
    return (
      <div className="glass-surface rounded-2xl p-6 text-sm text-[#7d8b9e]">
        {t.common.loading}
      </div>
    );
  }

  if (
    specQuery.error instanceof ApiClientError &&
    specQuery.error.status === 404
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

  if (specQuery.error || !spec) {
    return (
      <div className="rounded-2xl border border-[#ef4444]/50 bg-[#ef4444]/15 p-6 text-sm text-[#fecaca]">
        {formatApiError(specQuery.error, t.common.errorLoad)}
      </div>
    );
  }

  function selectWeek(nextWeekId: IsoWeekId | null) {
    setManualWeekId(nextWeekId);
    setUnlockedPastDates({});
    setErrorBanner(null);
  }

  function togglePastDayUnlock(isoDate: IsoDate) {
    setUnlockedPastDates((prev) => ({
      ...prev,
      [isoDate]: !prev[isoDate],
    }));
  }

  function formatIssue(issue: ScheduleIssue): string {
    if (issue.kind === "min_duration") return t.week.errMinDuration;
    if (issue.kind === "overlap") {
      return `${t.week.errOverlap} ${issue.conflictBlockId}`;
    }
    return t.week.errLaw3;
  }

  async function commitBlockCandidate(candidate: WeeklyBlock) {
    if (!spec) return;
    const issue = validateSchedulePlacement(spec.weekly_schedule, candidate);
    if (issue) {
      setErrorBanner(formatIssue(issue));
      return;
    }
    setErrorBanner(null);
    const nextSpec: SystemSpec = {
      ...spec,
      weekly_schedule: spec.weekly_schedule.map((b) =>
        b.id === candidate.id ? candidate : b,
      ),
    };
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
    } catch (err) {
      setErrorBanner(formatApiError(err, t.common.errorLoad));
    }
  }

  function startBlockResize(
    block: WeeklyBlock,
    colDay: DayOfWeek,
    startMin: number,
    originalEndMin: number,
  ) {
    if (!spec || typeof window === "undefined") return;
    const colEl = colRefs.current[colDay];
    if (!colEl) return;
    const colTopPx = colEl.getBoundingClientRect().top;
    const activeSchedule = spec.weekly_schedule;
    let latestEndMin = originalEndMin;
    let latestIssue: ScheduleIssue | null = null;

    setErrorBanner(null);
    setResizePreview({
      blockId: block.id,
      endMin: originalEndMin,
      issue: null,
    });

    function handlePointerMove(ev: PointerEvent) {
      const nextEnd = computeResizedEndMin(ev.clientY, colTopPx, startMin);
      latestEndMin = nextEnd;
      const candidate: WeeklyBlock = {
        ...block,
        end_time: minToTime(nextEnd),
      };
      latestIssue = validateSchedulePlacement(activeSchedule, candidate);
      setResizePreview({
        blockId: block.id,
        endMin: nextEnd,
        issue: latestIssue,
      });
    }

    function handlePointerUp() {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      setResizePreview(null);

      if (latestIssue) {
        setErrorBanner(formatIssue(latestIssue));
        return;
      }
      if (latestEndMin !== originalEndMin) {
        void commitBlockCandidate({
          ...block,
          end_time: minToTime(latestEndMin),
        });
      }
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  }

  function openAddBlockModal(day: DayOfWeek = "MON", startMin = 9 * 60) {
    if (!spec) return;
    const clampedStart = Math.min(
      CAL_END_MIN - 60,
      Math.max(CAL_START_MIN, startMin),
    );
    const defaultKr = allKeyResults[0]?.id ?? "KR 1.1";
    const newId = nextAvailableId(
      spec.weekly_schedule.map((b) => b.id),
      "BLK-",
    );
    setModalError(null);
    setBlockModalState({
      open: true,
      mode: "add",
      block: {
        id: newId,
        day,
        start_time: minToTime(clampedStart),
        end_time: minToTime(clampedStart + 60),
        title: "",
        parent_kr: defaultKr,
        category: "DEEP_WORK",
        energy_level: "MEDIUM",
      },
    });
  }

  function openEditBlockModal(block: WeeklyBlock) {
    setModalError(null);
    setBlockModalState({
      open: true,
      mode: "edit",
      block,
    });
  }

  async function handleSaveBlockModal(savedBlock: WeeklyBlock) {
    if (!spec || !blockModalState) return;
    setModalError(null);
    const nextSchedule =
      blockModalState.mode === "add"
        ? [...spec.weekly_schedule, savedBlock]
        : spec.weekly_schedule.map((b) =>
            b.id === savedBlock.id ? savedBlock : b,
          );
    const nextSpec: SystemSpec = {
      ...spec,
      weekly_schedule: nextSchedule,
    };
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
      setModalError(null);
      setBlockModalState(null);
    } catch (err) {
      setModalError(formatApiError(err, t.common.errorLoad));
    }
  }

  async function handleDeleteBlock(blockId: string) {
    if (!spec) return;
    setModalError(null);
    const nextSpec: SystemSpec = {
      ...spec,
      weekly_schedule: spec.weekly_schedule.filter((b) => b.id !== blockId),
    };
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
      setModalError(null);
      setBlockModalState(null);
    } catch (err) {
      setModalError(formatApiError(err, t.common.errorLoad));
    }
  }

  async function handleDropOnColumn(
    colDay: DayOfWeek,
    colTopPx: number,
    clientY: number,
  ) {
    if (!spec || !dragState) return;
    const draggedBlock = spec.weekly_schedule.find(
      (b) => b.id === dragState.blockId,
    );
    setDragState(null);
    setDropPreview(null);
    if (!draggedBlock) return;

    const startMin = computeDraggedStartMin(
      clientY,
      colTopPx,
      dragState.grabOffsetPx,
      dragState.durationMin,
    );
    const candidate: WeeklyBlock = {
      ...draggedBlock,
      day: colDay,
      start_time: minToTime(startMin),
      end_time: minToTime(startMin + dragState.durationMin),
    };

    const issue = validateSchedulePlacement(spec.weekly_schedule, candidate);
    if (issue) {
      setErrorBanner(formatIssue(issue));
      return;
    }

    setErrorBanner(null);
    const nextSpec: SystemSpec = {
      ...spec,
      weekly_schedule: spec.weekly_schedule.map((b) =>
        b.id === candidate.id ? candidate : b,
      ),
    };
    try {
      await saveSpecJsonMutation.mutateAsync(nextSpec);
    } catch (err) {
      setErrorBanner(formatApiError(err, t.common.errorLoad));
    }
  }

  const totalGridHeightPx = ((CAL_END_MIN - CAL_START_MIN) / 60) * PX_PER_HOUR;
  const weekRangeLabel =
    weekDates[0] && weekDates[6]
      ? `${weekDates[0].slice(5)} – ${weekDates[6].slice(5)}`
      : "";
  const isHistoricalWeek = selectedWeekId < currentWeekId;
  const activeValidationIssue =
    dropPreview?.issue ?? resizePreview?.issue ?? null;

  return (
    <div className="grid gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[#eef2f6]">
              {t.week.title}
            </h2>
            <span className="rounded-md border border-[#22c55e]/40 bg-[#22c55e]/12 px-2 py-0.5 text-[11px] font-semibold text-[#86efac]">
              {t.week.statusPlanned}
            </span>
            {scheduledLoad && (
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                  scheduledLoad.isOverBudget
                    ? "border-[#f59e0b]/50 bg-[#f59e0b]/15 text-[#fde68a]"
                    : "border-white/10 bg-[#161d26] text-[#bae6fd]"
                }`}
              >
                {t.week.scheduledLoad}: {scheduledLoad.scheduledHours}h
                {scheduledLoad.budgetHours !== null
                  ? ` / ${scheduledLoad.budgetHours}h`
                  : ""}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#7d8b9e]">
            {selectedWeekId} · {t.week.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              aria-label={t.week.prevWeek}
              onClick={() => selectWeek(shiftIsoWeekId(selectedWeekId, -1))}
              className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-1.5 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8]"
            >
              ←
            </button>
            <button
              ref={calendarBtnRef}
              type="button"
              aria-label={t.week.jumpToWeek}
              onClick={() => setCalendarOpen((v) => !v)}
              className="cursor-pointer rounded-xl border border-white/10 bg-[#11161d] px-3 py-1.5 font-mono text-xs font-bold text-[#38bdf8] hover:border-[#38bdf8]/60"
            >
              {selectedWeekId}
              {weekRangeLabel ? ` · ${weekRangeLabel}` : ""}
            </button>
            <button
              type="button"
              aria-label={t.week.nextWeek}
              onClick={() => selectWeek(shiftIsoWeekId(selectedWeekId, 1))}
              className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-1.5 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8]"
            >
              →
            </button>

            <CalendarPopover
              open={calendarOpen}
              selectedDate={anchorDate}
              todayIso={localTodayIso}
              localeTag={localeTag}
              highlightedWeekDates={weekDates}
              anchorRef={calendarBtnRef}
              onSelectDate={(iso) => selectWeek(currentIsoWeekId(iso))}
              onClose={() => setCalendarOpen(false)}
            />
          </div>

          {selectedWeekId !== currentWeekId && (
            <button
              type="button"
              onClick={() => selectWeek(null)}
              className="cursor-pointer rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-3 py-1.5 text-xs font-semibold text-[#38bdf8] hover:bg-[#38bdf8]/20"
            >
              {t.week.currentWeek}
            </button>
          )}

          <button
            type="button"
            onClick={() => openAddBlockModal("MON", 9 * 60)}
            className="cursor-pointer rounded-xl bg-[#38bdf8] px-3.5 py-2 text-xs font-semibold text-[#071018] transition hover:brightness-110"
          >
            {t.week.addBlock}
          </button>
        </div>
      </div>

      {isHistoricalWeek && (
        <div className="rounded-xl border border-[#38bdf8]/35 bg-[#38bdf8]/10 px-4 py-2 text-xs text-[#bae6fd]">
          {t.week.historicalUnlockedBanner}
        </div>
      )}

      {/* Live drag/resize validation error or save error */}
      {(errorBanner || activeValidationIssue) && (
        <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-4 py-2.5 text-xs text-[#fecaca]">
          {activeValidationIssue
            ? formatIssue(activeValidationIssue)
            : errorBanner}
        </div>
      )}

      {/* Non-blocking advisory warnings */}
      {advisories.length > 0 && (
        <div className="rounded-2xl border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-4">
          <div className="mb-1.5 text-xs font-bold text-[#fde68a]">
            {t.week.advisoriesTitle}
          </div>
          <ul className="grid gap-1 text-xs text-[#fcd34d]">
            {advisories.map((adv) => {
              if (adv.kind === "ultradian_gap") {
                return (
                  <li
                    key={`adv-ultra-${adv.day}-${adv.firstBlockId}-${adv.secondBlockId}`}
                  >
                    • [{adv.day}] {t.week.advisoryUltradian} ({adv.firstBlockId}{" "}
                    → {adv.secondBlockId}, {adv.gapMin}m)
                  </li>
                );
              }
              if (adv.kind === "weekly_load_exceeded") {
                return (
                  <li key="adv-load">
                    • {t.week.advisoryWeeklyLoad}: {adv.scheduledHours}h /{" "}
                    {adv.budgetHours}h
                  </li>
                );
              }
              return (
                <li key={`adv-late-${adv.day}-${adv.blockId}`}>
                  • [{adv.day}] {t.week.advisoryLateHigh}: {adv.blockId} (
                  {adv.startTime})
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* 7-day Calendar Grid */}
      <section className="glass-surface overflow-x-auto rounded-2xl p-4">
        <div className="min-w-[820px]">
          {/* Day Headers */}
          <div className="mb-2 grid grid-cols-[56px_repeat(7,minmax(0,1fr))] gap-1.5">
            <div />
            {WEEKDAY_CODES.map((dayCode, idx) => {
              const isoDate = weekDates[idx];
              const dayState = getDayLockState({
                isoDate,
                localTodayIso,
                selectedWeekId,
                currentWeekId,
                unlockedDates: unlockedPastDates,
              });
              const canTogglePastUnlock =
                dayState.isPast && !isHistoricalWeek && Boolean(isoDate);
              const isManuallyUnlocked = Boolean(
                isoDate && unlockedPastDates[isoDate],
              );
              const dayBlocks = spec.weekly_schedule.filter(
                (b) => b.day === dayCode,
              );
              const doneCount = weekDaily
                ? weekDaily.habits.filter((h) => {
                    const st = h.weekDays[idx];
                    return st === "FULL" || st === "MVE";
                  }).length
                : 0;
              const totalHabits = weekDaily?.habits.length ?? 0;

              return (
                <div
                  key={dayCode}
                  data-day-locked={dayState.isLocked ? "true" : "false"}
                  className={`rounded-xl border px-2 py-2 text-center transition ${
                    dayState.isToday
                      ? "border-[#38bdf8]/60 bg-[#38bdf8]/12"
                      : "border-white/8 bg-[#161d26]/70"
                  } ${dayState.isDimmed ? "opacity-50 saturate-50" : ""}`}
                >
                  <div className="flex items-center justify-center gap-1">
                    <span className="text-xs font-bold text-[#eef2f6]">
                      {fullDayNames[idx] ?? dayCode}
                    </span>
                    {canTogglePastUnlock && isoDate && (
                      <button
                        type="button"
                        aria-pressed={isManuallyUnlocked}
                        aria-label={
                          isManuallyUnlocked
                            ? t.week.lockPastDay
                            : t.week.unlockPastDay
                        }
                        title={
                          isManuallyUnlocked
                            ? t.week.lockPastDay
                            : t.week.unlockPastDay
                        }
                        onClick={() => togglePastDayUnlock(isoDate)}
                        className={`cursor-pointer rounded px-1 py-0.5 text-[10px] leading-none transition ${
                          isManuallyUnlocked
                            ? "border border-[#38bdf8]/50 bg-[#38bdf8]/15 text-[#38bdf8]"
                            : "border border-white/15 bg-[#090c10]/60 text-[#7d8b9e] hover:border-[#38bdf8]/50 hover:text-white"
                        }`}
                      >
                        {isManuallyUnlocked ? "🔓" : "🔒"}
                      </button>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[10px] text-[#7d8b9e]">
                    {isoDate && (
                      <span className="font-mono">{isoDate.slice(5)}</span>
                    )}
                    <span className="rounded bg-white/10 px-1.5 py-0.2 font-mono text-[10px] text-[#eef2f6]">
                      {dayBlocks.length}B
                    </span>
                    {totalHabits > 0 && isoDate && isoDate <= localTodayIso && (
                      <span className="rounded bg-[#22c55e]/15 px-1.5 py-0.2 font-mono text-[10px] text-[#86efac]">
                        {doneCount}/{totalHabits}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Grid Body */}
          <div
            className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))] gap-1.5"
            style={{ height: `${totalGridHeightPx}px` }}
          >
            {/* Time Axis */}
            <div className="relative select-none">
              {GRID_HOURS.map((hour) => {
                const topPx = (hour - 7) * PX_PER_HOUR;
                return (
                  <div
                    key={hour}
                    style={{ top: `${topPx}px` }}
                    className="absolute right-2 -translate-y-1/2 font-mono text-[10px] text-[#7d8b9e]"
                  >
                    {String(hour).padStart(2, "0")}:00
                  </div>
                );
              })}
            </div>

            {/* 7 Day Columns */}
            {WEEKDAY_CODES.map((dayCode, dayIdx) => {
              const isoDate = weekDates[dayIdx];
              const dayState = getDayLockState({
                isoDate,
                localTodayIso,
                selectedWeekId,
                currentWeekId,
                unlockedDates: unlockedPastDates,
              });
              const colBlocks = spec.weekly_schedule.filter(
                (b) => b.day === dayCode,
              );

              return (
                <section
                  key={dayCode}
                  ref={(el) => {
                    colRefs.current[dayCode] = el;
                  }}
                  aria-label={fullDayNames[dayIdx] ?? dayCode}
                  data-col-locked={dayState.isLocked ? "true" : "false"}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dayState.isLocked || !dragState || !spec) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const startMin = computeDraggedStartMin(
                      e.clientY,
                      rect.top,
                      dragState.grabOffsetPx,
                      dragState.durationMin,
                    );
                    const draggedBlock = spec.weekly_schedule.find(
                      (b) => b.id === dragState.blockId,
                    );
                    if (!draggedBlock) return;
                    const candidate: WeeklyBlock = {
                      ...draggedBlock,
                      day: dayCode,
                      start_time: minToTime(startMin),
                      end_time: minToTime(startMin + dragState.durationMin),
                    };
                    const issue = validateSchedulePlacement(
                      spec.weekly_schedule,
                      candidate,
                    );
                    setDropPreview({
                      day: dayCode,
                      startMin,
                      durationMin: dragState.durationMin,
                      issue,
                    });
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dayState.isLocked) {
                      setDragState(null);
                      setDropPreview(null);
                      return;
                    }
                    const rect = e.currentTarget.getBoundingClientRect();
                    void handleDropOnColumn(dayCode, rect.top, e.clientY);
                  }}
                  className={`relative rounded-xl border transition ${
                    dayState.isToday
                      ? "border-[#38bdf8]/35 bg-[#38bdf8]/[0.03]"
                      : "border-white/8 bg-[#11161d]/70"
                  } ${dayState.isDimmed ? "opacity-50 saturate-50" : ""}`}
                >
                  {/* Hour horizontal lines */}
                  {GRID_HOURS.map((hour) => {
                    const topPx = (hour - 7) * PX_PER_HOUR;
                    return (
                      <div
                        key={hour}
                        style={{ top: `${topPx}px` }}
                        className="pointer-events-none absolute inset-x-0 border-t border-white/[0.05]"
                      />
                    );
                  })}

                  {/* Current-Time ("Now") Indicator */}
                  {dayState.isToday && nowTopPx !== null && (
                    <div
                      aria-hidden="true"
                      data-now-line="true"
                      style={{ top: `${nowTopPx}px` }}
                      className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                    >
                      <span className="h-2 w-2 -translate-x-1 rounded-full bg-[#ef4444]" />
                      <span className="h-0.5 flex-1 bg-[#ef4444]" />
                    </div>
                  )}

                  {/* Accessible click-to-add 30m slot buttons */}
                  {SLOT_START_MINS.map((slotMin) => {
                    const topPx =
                      ((slotMin - CAL_START_MIN) / 60) * PX_PER_HOUR;
                    const heightPx = PX_PER_HOUR / 2;
                    return (
                      <button
                        key={slotMin}
                        type="button"
                        disabled={dayState.isLocked}
                        aria-label={`${dayCode} ${minToTime(slotMin)} ${t.week.clickToAdd}`}
                        onClick={() => openAddBlockModal(dayCode, slotMin)}
                        style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                        className="absolute inset-x-0 z-0 cursor-pointer bg-transparent transition hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:hover:bg-transparent"
                      />
                    );
                  })}

                  {/* Drag Ghost Preview */}
                  {dropPreview && dropPreview.day === dayCode && (
                    <div
                      style={{
                        top: `${((dropPreview.startMin - CAL_START_MIN) / 60) * PX_PER_HOUR}px`,
                        height: `${(dropPreview.durationMin / 60) * PX_PER_HOUR}px`,
                      }}
                      className={`pointer-events-none absolute inset-x-1 z-20 rounded-lg border p-1.5 text-[10px] font-semibold ${
                        dropPreview.issue
                          ? "border-dashed border-[#ef4444] bg-[#ef4444]/25 text-[#fecaca]"
                          : "border-[#38bdf8] bg-[#38bdf8]/25 text-[#e0f2fe]"
                      }`}
                    >
                      {minToTime(dropPreview.startMin)} –{" "}
                      {minToTime(
                        dropPreview.startMin + dropPreview.durationMin,
                      )}
                    </div>
                  )}

                  {/* Scheduled Blocks */}
                  {colBlocks.map((blk) => {
                    const startMin = timeToMin(blk.start_time);
                    const baseEndMin = timeToMin(blk.end_time);
                    const isResizing = resizePreview?.blockId === blk.id;
                    const effectiveEndMin =
                      isResizing && resizePreview
                        ? resizePreview.endMin
                        : baseEndMin;
                    const clampedStart = Math.max(CAL_START_MIN, startMin);
                    const clampedEnd = Math.min(CAL_END_MIN, effectiveEndMin);
                    const topPx =
                      ((clampedStart - CAL_START_MIN) / 60) * PX_PER_HOUR;
                    const heightPx = Math.max(
                      18,
                      ((clampedEnd - clampedStart) / 60) * PX_PER_HOUR,
                    );
                    const isDragging = dragState?.blockId === blk.id;
                    const dayStatus =
                      weekDaily && isoDate && isoDate <= localTodayIso
                        ? resolveBlockDayStatus(blk, weekDaily.habits, dayIdx)
                        : null;

                    return (
                      <div
                        key={blk.id}
                        style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                        className={`absolute inset-x-1 z-10 flex flex-col overflow-hidden rounded-lg border border-white/10 border-l-4 transition ${categoryAccent(blk.category)} ${
                          isDragging ? "opacity-45" : ""
                        } ${
                          isResizing && resizePreview?.issue
                            ? "ring-1 ring-[#ef4444]"
                            : ""
                        }`}
                      >
                        <button
                          type="button"
                          draggable={!dayState.isLocked}
                          onDragStart={(e) => {
                            if (dayState.isLocked) return;
                            const rect =
                              e.currentTarget.getBoundingClientRect();
                            const grabOffsetPx = e.clientY - rect.top;
                            const durationMin = Math.max(
                              15,
                              baseEndMin - startMin,
                            );
                            e.dataTransfer.setData("text/plain", blk.id);
                            e.dataTransfer.effectAllowed = "move";
                            setErrorBanner(null);
                            setDragState({
                              blockId: blk.id,
                              grabOffsetPx,
                              durationMin,
                            });
                          }}
                          onDragEnd={() => {
                            setDragState(null);
                            setDropPreview(null);
                          }}
                          onClick={() => openEditBlockModal(blk)}
                          className={`flex min-h-0 flex-1 flex-col px-2 py-1 text-left transition hover:brightness-115 ${
                            dayState.isLocked
                              ? "cursor-pointer"
                              : "cursor-grab active:cursor-grabbing"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-mono text-[10px] opacity-85">
                            <span className="truncate">
                              {blk.start_time}–
                              {isResizing
                                ? minToTime(effectiveEndMin)
                                : blk.end_time}
                            </span>
                            <span className="flex shrink-0 items-center gap-1">
                              {dayStatus && (
                                <span
                                  className={`rounded border px-1 py-0 text-[9px] font-bold leading-tight ${statusPillTone(dayStatus)}`}
                                >
                                  {statusPillShortLabel(dayStatus)}
                                </span>
                              )}
                              <span>{blk.energy_level}</span>
                            </span>
                          </div>
                          <div className="truncate text-xs font-semibold leading-tight">
                            {blk.title}
                          </div>
                        </button>
                        {!dayState.isLocked && (
                          <hr
                            tabIndex={0}
                            aria-orientation="horizontal"
                            aria-label={`${blk.title} — ${t.week.resizeHandle}`}
                            aria-valuemin={startMin + 15}
                            aria-valuemax={CAL_END_MIN}
                            aria-valuenow={effectiveEndMin}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              startBlockResize(
                                blk,
                                dayCode,
                                startMin,
                                baseEndMin,
                              );
                            }}
                            onKeyDown={(e) => {
                              if (
                                e.key === "ArrowUp" ||
                                e.key === "ArrowDown"
                              ) {
                                e.preventDefault();
                                const delta = e.key === "ArrowDown" ? 15 : -15;
                                const nextEnd = Math.max(
                                  Math.min(CAL_END_MIN, startMin + 15),
                                  Math.min(CAL_END_MIN, baseEndMin + delta),
                                );
                                if (nextEnd !== baseEndMin) {
                                  void commitBlockCandidate({
                                    ...blk,
                                    end_time: minToTime(nextEnd),
                                  });
                                }
                              }
                            }}
                            className="m-0 h-2 w-full shrink-0 cursor-ns-resize border-0 bg-transparent transition hover:bg-white/25"
                          />
                        )}
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>
        </div>
      </section>

      {blockModalState && (
        <BlockModal
          open={blockModalState.open}
          mode={blockModalState.mode}
          initialBlock={blockModalState.block}
          allBlocks={spec.weekly_schedule}
          keyResults={allKeyResults}
          isSaving={saveSpecJsonMutation.isPending}
          errorMessage={modalError}
          onClose={() => {
            setModalError(null);
            setBlockModalState(null);
          }}
          onSave={(blk) => void handleSaveBlockModal(blk)}
          onDelete={
            blockModalState.mode === "edit"
              ? () => void handleDeleteBlock(blockModalState.block.id)
              : undefined
          }
          onDuplicate={
            blockModalState.mode === "edit"
              ? (draft) => {
                  setModalError(null);
                  setBlockModalState({
                    open: true,
                    mode: "add",
                    block: buildDuplicateBlockDraft(
                      spec.weekly_schedule,
                      draft,
                      t.modals.copySuffix,
                    ),
                  });
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
