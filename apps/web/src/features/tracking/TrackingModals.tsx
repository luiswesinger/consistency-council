import {
  type AtomicHabit,
  BlockCategorySchema,
  type DayOfWeek,
  DayOfWeekSchema,
  EnergyLevelSchema,
  type IsoDate,
  type KeyResult,
  type WeeklyBlock,
} from "@coherence/contracts";
import {
  type FormEvent,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  CAL_END_MIN,
  CAL_START_MIN,
  compareKrId,
  minToTime,
  parseIsoDateParts,
  timeToMin,
  validateSchedulePlacement,
  WEEKDAY_CODES,
} from "./tracking-helpers.js";
import { useTrackingI18n } from "./tracking-i18n.js";

function useEscapeClose(open: boolean, onClose: () => void): void {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);
}

function ModalShell({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { t } = useTrackingI18n();
  const titleId = useId();
  useEscapeClose(open, onClose);

  if (!open) return null;

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        aria-label={t.common.close}
        tabIndex={-1}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-transparent"
      />
      <div className="glass-surface relative z-10 max-h-[90vh] w-full max-w-lg overflow-x-hidden overflow-y-auto rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <h3
            id={titleId}
            className="min-w-0 flex-1 break-words text-base font-bold text-[#eef2f6]"
          >
            {title}
          </h3>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-xs text-[#7d8b9e] transition hover:border-white/25 hover:text-white"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modal, document.body);
  }
  return modal;
}

function buildTimeOptions(extraValues: readonly string[]): string[] {
  const set = new Set<string>();
  for (let m = CAL_START_MIN; m <= CAL_END_MIN; m += 15) {
    set.add(minToTime(m));
  }
  for (const val of extraValues) {
    if (/^\d{2}:\d{2}$/.test(val)) {
      set.add(val);
    }
  }
  return Array.from(set).sort((a, b) => timeToMin(a) - timeToMin(b));
}

export interface BlockModalProps {
  open: boolean;
  mode: "add" | "edit";
  initialBlock: WeeklyBlock;
  allBlocks: readonly WeeklyBlock[];
  keyResults: readonly KeyResult[];
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSave: (block: WeeklyBlock) => void;
  onDelete?: (() => void) | undefined;
  onDuplicate?: ((draft: WeeklyBlock) => void) | undefined;
}

export function BlockModal({
  open,
  mode,
  initialBlock,
  allBlocks,
  keyResults,
  isSaving,
  errorMessage,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
}: BlockModalProps) {
  const { t, fullDayNames } = useTrackingI18n();
  const [title, setTitle] = useState(initialBlock.title);
  const [day, setDay] = useState<DayOfWeek>(initialBlock.day);
  const [startTime, setStartTime] = useState(initialBlock.start_time);
  const [endTime, setEndTime] = useState(initialBlock.end_time);
  const [category, setCategory] = useState(initialBlock.category);
  const [energyLevel, setEnergyLevel] = useState(initialBlock.energy_level);
  const [parentKr, setParentKr] = useState(initialBlock.parent_kr);

  useEffect(() => {
    if (open) {
      setTitle(initialBlock.title);
      setDay(initialBlock.day);
      setStartTime(initialBlock.start_time);
      setEndTime(initialBlock.end_time);
      setCategory(initialBlock.category);
      setEnergyLevel(initialBlock.energy_level);
      setParentKr(initialBlock.parent_kr);
    }
  }, [open, initialBlock]);

  const sortedKrs = useMemo(
    () => [...keyResults].sort((a, b) => compareKrId(a.id, b.id)),
    [keyResults],
  );
  const timeOptions = useMemo(
    () => buildTimeOptions([startTime, endTime]),
    [startTime, endTime],
  );

  const candidate: WeeklyBlock = {
    id: initialBlock.id,
    title: title.trim() || "Block",
    day,
    start_time: startTime,
    end_time: endTime,
    category,
    energy_level: energyLevel,
    parent_kr: parentKr,
  };
  const issue = validateSchedulePlacement(allBlocks, candidate);

  const issueText =
    issue?.kind === "min_duration"
      ? t.week.errMinDuration
      : issue?.kind === "overlap"
        ? `${t.week.errOverlap} ${issue.conflictBlockId}`
        : issue?.kind === "law3_orthogonality"
          ? t.week.errLaw3
          : null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (issue || title.trim().length < 2) return;
    onSave({
      ...candidate,
      title: title.trim(),
    });
  }

  return (
    <ModalShell
      open={open}
      title={mode === "add" ? t.modals.blockAddTitle : t.modals.blockEditTitle}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="grid min-w-0 gap-3.5">
        {errorMessage && (
          <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3 py-2 text-xs text-[#fecaca]">
            {errorMessage}
          </div>
        )}
        {issueText && (
          <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3 py-2 text-xs text-[#fecaca]">
            {issueText}
          </div>
        )}

        <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
          {t.modals.blockTitleLabel}
          <input
            type="text"
            required
            minLength={2}
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
            {t.modals.dayLabel}
            <select
              value={day}
              onChange={(e) => setDay(DayOfWeekSchema.parse(e.target.value))}
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {WEEKDAY_CODES.map((code, idx) => (
                <option key={code} value={code}>
                  {fullDayNames[idx] ?? code}
                </option>
              ))}
            </select>
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
            {t.modals.startLabel}
            <select
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {timeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
            {t.modals.endLabel}
            <select
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {timeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
            {t.modals.categoryLabel}
            <select
              value={category}
              onChange={(e) =>
                setCategory(BlockCategorySchema.parse(e.target.value))
              }
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {BlockCategorySchema.options.map((cat) => (
                <option key={cat} value={cat}>
                  {t.week.categories[cat]}
                </option>
              ))}
            </select>
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
            {t.modals.energyLabel}
            <select
              value={energyLevel}
              onChange={(e) =>
                setEnergyLevel(EnergyLevelSchema.parse(e.target.value))
              }
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {EnergyLevelSchema.options.map((en) => (
                <option key={en} value={en}>
                  {t.week.energies[en]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
          {t.modals.parentKrLabel}
          <select
            value={parentKr}
            onChange={(e) => setParentKr(e.target.value)}
            className="w-full min-w-0 max-w-full truncate rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          >
            {sortedKrs.map((kr) => (
              <option key={kr.id} value={kr.id}>
                {kr.id} — {kr.title}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {mode === "edit" && onDelete && (
              <button
                type="button"
                onClick={onDelete}
                disabled={isSaving}
                className="cursor-pointer rounded-xl border border-[#ef4444]/40 px-3 py-2 text-xs font-semibold text-[#fca5a5] transition hover:bg-[#ef4444]/15 disabled:opacity-50"
              >
                {t.common.delete}
              </button>
            )}
            {mode === "edit" && onDuplicate && (
              <button
                type="button"
                onClick={() =>
                  onDuplicate({
                    ...candidate,
                    title: title.trim() || initialBlock.title,
                  })
                }
                disabled={isSaving}
                className="cursor-pointer rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/10 px-3 py-2 text-xs font-semibold text-[#38bdf8] transition hover:bg-[#38bdf8]/20 disabled:opacity-50"
              >
                {t.modals.duplicateBlock}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-xs font-semibold text-[#7d8b9e] hover:text-white"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving || issue !== null || title.trim().length < 2}
              className="cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2 text-xs font-semibold text-[#071018] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? t.common.saving : t.common.save}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

export interface HabitModalProps {
  open: boolean;
  mode: "add" | "edit";
  initialHabit: AtomicHabit;
  keyResults: readonly KeyResult[];
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSave: (habit: AtomicHabit) => void;
}

const DURATION_PRESETS = [5, 15, 30, 45, 60, 90, 120] as const;
const WEEKLY_DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

export function HabitModal({
  open,
  mode,
  initialHabit,
  keyResults,
  isSaving,
  errorMessage,
  onClose,
  onSave,
}: HabitModalProps) {
  const { t } = useTrackingI18n();
  const [name, setName] = useState(initialHabit.name);
  const [parentKr, setParentKr] = useState(initialHabit.parent_kr);
  const [trigger, setTrigger] = useState(initialHabit.trigger);
  const [action, setAction] = useState(initialHabit.action);
  const [durationMin, setDurationMin] = useState(initialHabit.duration_min);
  const [durationDraft, setDurationDraft] = useState(
    String(initialHabit.duration_min),
  );
  const [mve, setMve] = useState(initialHabit.mve);
  const [weeklyTargetDays, setWeeklyTargetDays] = useState(
    initialHabit.weekly_target_days,
  );
  const [frictionDesign, setFrictionDesign] = useState(
    initialHabit.friction_design,
  );

  useEffect(() => {
    if (open) {
      setName(initialHabit.name);
      setParentKr(initialHabit.parent_kr);
      setTrigger(initialHabit.trigger);
      setAction(initialHabit.action);
      setDurationMin(initialHabit.duration_min);
      setDurationDraft(String(initialHabit.duration_min));
      setMve(initialHabit.mve);
      setWeeklyTargetDays(initialHabit.weekly_target_days);
      setFrictionDesign(initialHabit.friction_design);
    }
  }, [open, initialHabit]);

  const sortedKrs = useMemo(
    () => [...keyResults].sort((a, b) => compareKrId(a.id, b.id)),
    [keyResults],
  );

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      id: initialHabit.id,
      name: name.trim(),
      parent_kr: parentKr,
      trigger: trigger.trim(),
      action: action.trim(),
      duration_min: Math.max(1, Math.min(480, Math.round(durationMin))),
      mve: mve.trim(),
      weekly_target_days: Math.max(
        1,
        Math.min(7, Math.round(weeklyTargetDays)),
      ),
      friction_design: frictionDesign.trim(),
    });
  }

  return (
    <ModalShell
      open={open}
      title={mode === "add" ? t.modals.habitAddTitle : t.modals.habitEditTitle}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="grid min-w-0 gap-3">
        {errorMessage && (
          <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3 py-2 text-xs text-[#fecaca]">
            {errorMessage}
          </div>
        )}

        <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
          {t.modals.habitNameLabel}
          <input
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
          {t.modals.parentKrLabel}
          <select
            value={parentKr}
            onChange={(e) => setParentKr(e.target.value)}
            className="w-full min-w-0 max-w-full truncate rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          >
            {sortedKrs.map((kr) => (
              <option key={kr.id} value={kr.id}>
                {kr.id} — {kr.title}
              </option>
            ))}
          </select>
        </label>

        <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
          {t.modals.habitTriggerLabel}
          <input
            type="text"
            required
            minLength={5}
            maxLength={400}
            value={trigger}
            onChange={(e) => setTrigger(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
          {t.modals.habitActionLabel}
          <input
            type="text"
            required
            minLength={5}
            maxLength={400}
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <div className="grid min-w-0 gap-2.5 rounded-xl border border-white/10 bg-[#161d26]/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#7d8b9e]">
              {t.modals.habitDurationLabel}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                required
                min={1}
                max={480}
                aria-label={t.modals.habitDurationLabel}
                value={durationDraft}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDurationDraft(raw);
                  const parsed = Number.parseInt(raw, 10);
                  if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 480) {
                    setDurationMin(parsed);
                  }
                }}
                onBlur={() => {
                  const parsed = Number.parseInt(durationDraft, 10);
                  const clamped = Number.isNaN(parsed)
                    ? durationMin
                    : Math.max(1, Math.min(480, parsed));
                  setDurationMin(clamped);
                  setDurationDraft(String(clamped));
                }}
                className="no-spinner w-16 rounded-lg border border-white/10 bg-[#090c10] px-2 py-1 text-right font-mono text-xs font-semibold text-[#38bdf8] outline-none focus:border-[#38bdf8]"
              />
              <span className="text-xs text-[#7d8b9e]">
                {t.modals.durationUnitShort}
              </span>
            </div>
          </div>

          <input
            type="range"
            min={5}
            max={180}
            step={5}
            aria-label={t.modals.habitDurationLabel}
            value={Math.min(180, Math.max(5, durationMin))}
            onChange={(e) => {
              const next = Number(e.target.value);
              setDurationMin(next);
              setDurationDraft(String(next));
            }}
            className="modern-slider"
          />

          <div className="flex flex-wrap gap-1.5">
            {DURATION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setDurationMin(preset);
                  setDurationDraft(String(preset));
                }}
                className={`cursor-pointer rounded-lg border px-2 py-0.5 font-mono text-[11px] font-semibold transition ${
                  durationMin === preset
                    ? "border-[#38bdf8] bg-[#38bdf8]/20 text-[#38bdf8]"
                    : "border-white/10 bg-[#090c10]/70 text-[#7d8b9e] hover:border-white/25 hover:text-white"
                }`}
              >
                {preset}m
              </button>
            ))}
          </div>
        </div>

        <div className="grid min-w-0 gap-2 rounded-xl border border-white/10 bg-[#161d26]/70 p-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#7d8b9e]">
              {t.modals.habitWeeklyDaysLabel}
            </span>
            <span className="font-mono font-semibold text-[#38bdf8]">
              {weeklyTargetDays}
              {t.modals.weeklyDaysUnitShort}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKLY_DAY_OPTIONS.map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={weeklyTargetDays === days}
                onClick={() => setWeeklyTargetDays(days)}
                className={`cursor-pointer rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
                  weeklyTargetDays === days
                    ? "border-[#38bdf8] bg-[#38bdf8]/20 text-[#38bdf8]"
                    : "border-white/10 bg-[#090c10]/70 text-[#7d8b9e] hover:border-white/25 hover:text-white"
                }`}
              >
                {days}
              </button>
            ))}
          </div>
        </div>

        <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
          {t.modals.habitMveLabel}
          <input
            type="text"
            required
            minLength={3}
            maxLength={300}
            value={mve}
            onChange={(e) => setMve(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
          {t.modals.habitFrictionLabel}
          <input
            type="text"
            required
            minLength={3}
            maxLength={400}
            value={frictionDesign}
            onChange={(e) => setFrictionDesign(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <div className="mt-2 flex justify-end gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-xs font-semibold text-[#7d8b9e] hover:text-white"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2 text-xs font-semibold text-[#071018] transition hover:brightness-110 disabled:opacity-50"
          >
            {isSaving ? t.common.saving : t.common.save}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export interface KrModalProps {
  open: boolean;
  mode: "add" | "edit";
  objectiveTitle: string;
  initialKr: KeyResult;
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSave: (kr: KeyResult) => void;
}

export function KrModal({
  open,
  mode,
  objectiveTitle,
  initialKr,
  isSaving,
  errorMessage,
  onClose,
  onSave,
}: KrModalProps) {
  const { t } = useTrackingI18n();
  const [krId, setKrId] = useState(initialKr.id);
  const [title, setTitle] = useState(initialKr.title);
  const [target90d, setTarget90d] = useState(initialKr.target_90d);
  const [weeklyTarget, setWeeklyTarget] = useState(initialKr.weekly_target);
  const [unit, setUnit] = useState(initialKr.unit);

  useEffect(() => {
    if (open) {
      setKrId(initialKr.id);
      setTitle(initialKr.title);
      setTarget90d(initialKr.target_90d);
      setWeeklyTarget(initialKr.weekly_target);
      setUnit(initialKr.unit);
    }
  }, [open, initialKr]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      id: krId.trim(),
      title: title.trim(),
      target_90d: Math.max(1, Math.min(10000, Math.round(target90d))),
      weekly_target: Math.max(1, Math.min(100, Math.round(weeklyTarget))),
      unit: unit.trim(),
    });
  }

  return (
    <ModalShell
      open={open}
      title={`${mode === "add" ? t.modals.krAddTitle : t.modals.krEditTitle} · ${objectiveTitle}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="grid min-w-0 gap-3">
        {errorMessage && (
          <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3 py-2 text-xs text-[#fecaca]">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
            {t.modals.krIdLabel}
            <input
              type="text"
              required
              readOnly={mode === "edit"}
              pattern="^KR \d+\.\d+$"
              value={krId}
              onChange={(e) => setKrId(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 font-mono text-sm text-[#eef2f6] outline-none read-only:opacity-60 focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e] sm:col-span-2">
            {t.modals.krTitleLabel}
            <input
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
            {t.modals.krTarget90dLabel}
            <input
              type="number"
              required
              min={1}
              max={10000}
              value={target90d}
              onChange={(e) => setTarget90d(Number(e.target.value) || 1)}
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
            {t.modals.krWeeklyTargetLabel}
            <input
              type="number"
              required
              min={1}
              max={100}
              value={weeklyTarget}
              onChange={(e) => setWeeklyTarget(Number(e.target.value) || 1)}
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-[#7d8b9e]">
            {t.modals.krUnitLabel}
            <input
              type="text"
              required
              minLength={1}
              maxLength={40}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>
        </div>

        <div className="mt-2 flex justify-end gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-xs font-semibold text-[#7d8b9e] hover:text-white"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2 text-xs font-semibold text-[#071018] transition hover:brightness-110 disabled:opacity-50"
          >
            {isSaving ? t.common.saving : t.common.save}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export interface ConfirmDeleteModalProps {
  open: boolean;
  itemLabel: string;
  blockedReason: string | null;
  dependencyIds?: readonly string[] | undefined;
  isDeleting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  open,
  itemLabel,
  blockedReason,
  dependencyIds,
  isDeleting,
  errorMessage,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const { t } = useTrackingI18n();

  return (
    <ModalShell open={open} title={t.modals.deleteTitle} onClose={onClose}>
      <div className="grid gap-4">
        <p className="text-sm text-[#eef2f6]">
          <span className="font-mono font-semibold text-[#38bdf8]">
            {itemLabel}
          </span>{" "}
          — {t.modals.deleteConfirmMsg}
        </p>

        {blockedReason && (
          <div className="rounded-xl border border-[#f59e0b]/50 bg-[#f59e0b]/12 p-3 text-xs text-[#fde68a]">
            <div>{blockedReason}</div>
            {dependencyIds && dependencyIds.length > 0 && (
              <div className="mt-1.5 font-mono text-[11px] text-[#fcd34d]">
                {dependencyIds.join(", ")}
              </div>
            )}
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3 py-2 text-xs text-[#fecaca]">
            {errorMessage}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-xs font-semibold text-[#7d8b9e] hover:text-white"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting || blockedReason !== null}
            className="cursor-pointer rounded-xl bg-[#ef4444] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isDeleting ? t.common.saving : t.common.delete}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export interface CalendarPopoverProps {
  open: boolean;
  selectedDate: IsoDate;
  todayIso: IsoDate;
  localeTag: string;
  highlightedWeekDates?: readonly IsoDate[] | undefined;
  anchorRef?: RefObject<HTMLElement | null> | undefined;
  onSelectDate: (isoDate: IsoDate) => void;
  onClose: () => void;
}

export function CalendarPopover({
  open,
  selectedDate,
  todayIso,
  localeTag,
  highlightedWeekDates,
  anchorRef,
  onSelectDate,
  onClose,
}: CalendarPopoverProps) {
  const { t, dayLabels } = useTrackingI18n();
  const initialParts = parseIsoDateParts(selectedDate);
  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month); // 1..12
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  );

  useEffect(() => {
    if (open) {
      const p = parseIsoDateParts(selectedDate);
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  }, [open, selectedDate]);

  useEscapeClose(open, onClose);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    function updatePosition() {
      const anchor = anchorRef?.current;
      const popoverWidth = 288; // w-72
      const estimatedHeight = 340;
      const margin = 12;

      if (!anchor) {
        setCoords({
          top: Math.max(margin, window.innerHeight * 0.2),
          left: Math.max(margin, (window.innerWidth - popoverWidth) / 2),
        });
        return;
      }

      const rect = anchor.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - margin;
      const top =
        spaceBelow >= estimatedHeight || rect.top < estimatedHeight
          ? Math.min(
              window.innerHeight - estimatedHeight - margin,
              rect.bottom + 8,
            )
          : Math.max(margin, rect.top - estimatedHeight - 8);
      const preferredLeft = rect.right - popoverWidth;
      const left = Math.max(
        margin,
        Math.min(preferredLeft, window.innerWidth - popoverWidth - margin),
      );
      setCoords({ top: Math.max(margin, top), left });
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    function handleOutsidePointerDown(e: PointerEvent) {
      if (!(e.target instanceof Node)) return;
      if (containerRef.current?.contains(e.target)) return;
      if (anchorRef?.current?.contains(e.target)) return;
      onClose();
    }
    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  const highlightedSet = new Set(highlightedWeekDates ?? []);
  const firstOfMonth = new Date(Date.UTC(viewYear, viewMonth - 1, 1));
  const leadingBlanks = (firstOfMonth.getUTCDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
  const monthLabel = firstOfMonth.toLocaleDateString(localeTag, {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });

  const cells: { key: string; iso: IsoDate | null; dayNum: number | null }[] =
    [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push({
      key: `blank-${viewYear}-${viewMonth}-${i}`,
      iso: null,
      dayNum: null,
    });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${String(viewYear).padStart(4, "0")}-${String(viewMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ key: iso, iso, dayNum: d });
  }

  function stepMonth(delta: number) {
    const dt = new Date(Date.UTC(viewYear, viewMonth - 1 + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth() + 1);
  }

  const popover = (
    <div
      ref={containerRef}
      style={
        coords
          ? { top: `${coords.top}px`, left: `${coords.left}px` }
          : undefined
      }
      className="glass-surface fixed z-[120] w-72 rounded-2xl border border-white/15 bg-[#0f151e]/95 p-4 shadow-2xl"
      role="dialog"
      aria-label={t.modals.calendarTitle}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={t.modals.prevMonth}
          onClick={() => stepMonth(-1)}
          className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-xs text-[#eef2f6] hover:border-[#38bdf8]"
        >
          ←
        </button>
        <span className="text-xs font-semibold capitalize text-[#eef2f6]">
          {monthLabel}
        </span>
        <button
          type="button"
          aria-label={t.modals.nextMonth}
          onClick={() => stepMonth(1)}
          className="cursor-pointer rounded-lg border border-white/10 bg-[#161d26] px-2.5 py-1 text-xs text-[#eef2f6] hover:border-[#38bdf8]"
        >
          →
        </button>
      </div>

      <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[#7d8b9e]">
        {dayLabels.map((lbl, idx) => (
          <div key={WEEKDAY_CODES[idx] ?? lbl}>{lbl}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          if (!cell.iso || cell.dayNum === null) {
            return <div key={cell.key} className="h-8" />;
          }
          const iso = cell.iso;
          const isSelected = iso === selectedDate;
          const isToday = iso === todayIso;
          const inHighlightedWeek = highlightedSet.has(iso);
          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => {
                onSelectDate(iso);
                onClose();
              }}
              className={`h-8 cursor-pointer rounded-lg text-xs font-medium transition ${
                isSelected
                  ? "bg-[#38bdf8] font-bold text-[#071018]"
                  : isToday
                    ? "border border-[#38bdf8]/60 bg-[#38bdf8]/15 text-[#38bdf8]"
                    : inHighlightedWeek
                      ? "bg-[#38bdf8]/10 text-[#bae6fd] hover:bg-[#38bdf8]/20"
                      : "text-[#eef2f6] hover:bg-white/10"
              }`}
            >
              {cell.dayNum}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
        <button
          type="button"
          onClick={() => {
            onSelectDate(todayIso);
            onClose();
          }}
          className="cursor-pointer rounded-lg border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-2.5 py-1 text-xs font-semibold text-[#38bdf8] hover:bg-[#38bdf8]/20"
        >
          {t.common.todayBtn}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer text-xs text-[#7d8b9e] hover:text-white"
        >
          {t.common.close}
        </button>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(popover, document.body);
  }
  return popover;
}
