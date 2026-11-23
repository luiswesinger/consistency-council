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
import { type FormEvent, useEffect, useId, useMemo, useState } from "react";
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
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
      <div className="glass-surface relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <h3 id={titleId} className="text-base font-bold text-[#eef2f6]">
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
      <form onSubmit={handleSubmit} className="grid gap-3.5">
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

        <label className="grid gap-1 text-xs text-[#7d8b9e]">
          {t.modals.blockTitleLabel}
          <input
            type="text"
            required
            minLength={2}
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.dayLabel}
            <select
              value={day}
              onChange={(e) => setDay(DayOfWeekSchema.parse(e.target.value))}
              className="rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {WEEKDAY_CODES.map((code, idx) => (
                <option key={code} value={code}>
                  {fullDayNames[idx] ?? code}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.startLabel}
            <select
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {timeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.endLabel}
            <select
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {timeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.categoryLabel}
            <select
              value={category}
              onChange={(e) =>
                setCategory(BlockCategorySchema.parse(e.target.value))
              }
              className="rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {BlockCategorySchema.options.map((cat) => (
                <option key={cat} value={cat}>
                  {t.week.categories[cat]}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.energyLabel}
            <select
              value={energyLevel}
              onChange={(e) =>
                setEnergyLevel(EnergyLevelSchema.parse(e.target.value))
              }
              className="rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {EnergyLevelSchema.options.map((en) => (
                <option key={en} value={en}>
                  {t.week.energies[en]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="grid gap-1 text-xs text-[#7d8b9e]">
          {t.modals.parentKrLabel}
          <select
            value={parentKr}
            onChange={(e) => setParentKr(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          >
            {sortedKrs.map((kr) => (
              <option key={kr.id} value={kr.id}>
                {kr.id} — {kr.title}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          {mode === "edit" && onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              disabled={isSaving}
              className="cursor-pointer rounded-xl border border-[#ef4444]/40 px-3 py-2 text-xs font-semibold text-[#fca5a5] transition hover:bg-[#ef4444]/15 disabled:opacity-50"
            >
              {t.common.delete}
            </button>
          ) : (
            <span />
          )}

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
      <form onSubmit={handleSubmit} className="grid gap-3">
        {errorMessage && (
          <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3 py-2 text-xs text-[#fecaca]">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.habitNameLabel}
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.parentKrLabel}
            <select
              value={parentKr}
              onChange={(e) => setParentKr(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {sortedKrs.map((kr) => (
                <option key={kr.id} value={kr.id}>
                  {kr.id} — {kr.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="grid gap-1 text-xs text-[#7d8b9e]">
          {t.modals.habitTriggerLabel}
          <input
            type="text"
            required
            minLength={5}
            maxLength={400}
            value={trigger}
            onChange={(e) => setTrigger(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <label className="grid gap-1 text-xs text-[#7d8b9e]">
          {t.modals.habitActionLabel}
          <input
            type="text"
            required
            minLength={5}
            maxLength={400}
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.habitDurationLabel}
            <input
              type="number"
              required
              min={1}
              max={480}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value) || 1)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.habitWeeklyDaysLabel}
            <input
              type="number"
              required
              min={1}
              max={7}
              value={weeklyTargetDays}
              onChange={(e) => setWeeklyTargetDays(Number(e.target.value) || 1)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>
        </div>

        <label className="grid gap-1 text-xs text-[#7d8b9e]">
          {t.modals.habitMveLabel}
          <input
            type="text"
            required
            minLength={3}
            maxLength={300}
            value={mve}
            onChange={(e) => setMve(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </label>

        <label className="grid gap-1 text-xs text-[#7d8b9e]">
          {t.modals.habitFrictionLabel}
          <input
            type="text"
            required
            minLength={3}
            maxLength={400}
            value={frictionDesign}
            onChange={(e) => setFrictionDesign(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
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
      <form onSubmit={handleSubmit} className="grid gap-3">
        {errorMessage && (
          <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3 py-2 text-xs text-[#fecaca]">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.krIdLabel}
            <input
              type="text"
              required
              readOnly={mode === "edit"}
              pattern="^KR \d+\.\d+$"
              value={krId}
              onChange={(e) => setKrId(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 font-mono text-sm text-[#eef2f6] outline-none read-only:opacity-60 focus:border-[#38bdf8]"
            />
          </label>

          <label className="col-span-2 grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.krTitleLabel}
            <input
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.krTarget90dLabel}
            <input
              type="number"
              required
              min={1}
              max={10000}
              value={target90d}
              onChange={(e) => setTarget90d(Number(e.target.value) || 1)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.krWeeklyTargetLabel}
            <input
              type="number"
              required
              min={1}
              max={100}
              value={weeklyTarget}
              onChange={(e) => setWeeklyTarget(Number(e.target.value) || 1)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {t.modals.krUnitLabel}
            <input
              type="text"
              required
              minLength={1}
              maxLength={40}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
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
  onSelectDate: (isoDate: IsoDate) => void;
  onClose: () => void;
}

export function CalendarPopover({
  open,
  selectedDate,
  todayIso,
  localeTag,
  onSelectDate,
  onClose,
}: CalendarPopoverProps) {
  const { t, dayLabels } = useTrackingI18n();
  const initialParts = parseIsoDateParts(selectedDate);
  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month); // 1..12

  useEffect(() => {
    if (open) {
      const p = parseIsoDateParts(selectedDate);
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  }, [open, selectedDate]);

  useEscapeClose(open, onClose);

  if (!open) return null;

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

  return (
    <div
      className="glass-surface absolute right-0 top-full z-40 mt-2 w-72 rounded-2xl p-4"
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
}
