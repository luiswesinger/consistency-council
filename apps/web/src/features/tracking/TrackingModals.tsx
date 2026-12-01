import {
  type AntiGoal,
  type AtomicHabit,
  BlockCategorySchema,
  type DayOfWeek,
  DayOfWeekSchema,
  EnergyLevelSchema,
  type IsoDate,
  type KeyResult,
  type PrimaryInvariantConfig,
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
import { ConceptInfoButton } from "../../components/ui/ConceptInfoButton.js";
import { LiquidArrowButton } from "../../components/ui/NavArrow.js";
import { getHelpGlossary } from "../../lib/help-glossary.js";
import { parseClampedInt } from "../../lib/number-input.js";
import { useBodyScrollLock } from "../../lib/scroll-lock.js";
import {
  getHabitCatalog,
  HABIT_CATALOG_CATEGORIES,
  type HabitCatalogCategory,
  type HabitTemplate,
} from "./habit-catalog.js";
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
  useBodyScrollLock(open);
  useEscapeClose(open, onClose);

  if (!open) return null;

  const modal = (
    <div
      className="modal-overlay z-[100]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        aria-label={t.common.close}
        tabIndex={-1}
        onClick={onClose}
        className="fixed inset-0 touch-none cursor-default bg-[var(--backdrop-bg)] backdrop-blur-sm"
      />
      <div className="glass-surface modal-sheet relative z-10 max-w-lg rounded-2xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-surface-elevated/90 px-4 py-3.5 backdrop-blur-md sm:px-6 sm:py-4">
          <h3
            id={titleId}
            className="min-w-0 flex-1 break-words text-base font-bold text-text"
          >
            {title}
          </h3>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-xs text-muted transition hover:border-border-hover hover:text-text"
          >
            ✕
          </button>
        </div>
        <div className="modal-scroll-body min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:p-6">
          {children}
        </div>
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
          <div className="rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg">
            {errorMessage}
          </div>
        )}
        {issueText && (
          <div className="rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg">
            {issueText}
          </div>
        )}

        <label className="grid min-w-0 gap-1 text-xs text-muted">
          {t.modals.blockTitleLabel}
          <input
            type="text"
            required
            minLength={2}
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-xs text-muted">
            {t.modals.dayLabel}
            <select
              value={day}
              onChange={(e) => setDay(DayOfWeekSchema.parse(e.target.value))}
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-sm text-text outline-none focus:border-accent"
            >
              {WEEKDAY_CODES.map((code, idx) => (
                <option key={code} value={code}>
                  {fullDayNames[idx] ?? code}
                </option>
              ))}
            </select>
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-muted">
            {t.modals.startLabel}
            <select
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-sm text-text outline-none focus:border-accent"
            >
              {timeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-muted">
            {t.modals.endLabel}
            <select
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-sm text-text outline-none focus:border-accent"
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
          <label className="grid min-w-0 gap-1 text-xs text-muted">
            {t.modals.categoryLabel}
            <select
              value={category}
              onChange={(e) =>
                setCategory(BlockCategorySchema.parse(e.target.value))
              }
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-sm text-text outline-none focus:border-accent"
            >
              {BlockCategorySchema.options.map((cat) => (
                <option key={cat} value={cat}>
                  {t.week.categories[cat]}
                </option>
              ))}
            </select>
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-muted">
            {t.modals.energyLabel}
            <select
              value={energyLevel}
              onChange={(e) =>
                setEnergyLevel(EnergyLevelSchema.parse(e.target.value))
              }
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-sm text-text outline-none focus:border-accent"
            >
              {EnergyLevelSchema.options.map((en) => (
                <option key={en} value={en}>
                  {t.week.energies[en]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="grid min-w-0 gap-1 text-xs text-muted">
          {t.modals.parentKrLabel}
          <select
            value={parentKr}
            onChange={(e) => setParentKr(e.target.value)}
            className="w-full min-w-0 max-w-full truncate rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-sm text-text outline-none focus:border-accent"
          >
            {sortedKrs.map((kr) => (
              <option key={kr.id} value={kr.id}>
                {kr.id} — {kr.title}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {mode === "edit" && onDelete && (
              <button
                type="button"
                onClick={onDelete}
                disabled={isSaving}
                className="cursor-pointer rounded-xl border border-bad/40 px-3 py-2 text-xs font-semibold text-bad-fg transition hover:bg-bad/15 disabled:opacity-50"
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
                className="cursor-pointer rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-semibold text-accent transition hover:bg-accent/20 disabled:opacity-50"
              >
                {t.modals.duplicateBlock}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-muted hover:text-text"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving || issue !== null || title.trim().length < 2}
              className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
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
  const { locale, t } = useTrackingI18n();
  const helpGlossary = getHelpGlossary(locale);
  const catalog = getHabitCatalog(locale);
  const [templateCategory, setTemplateCategory] =
    useState<HabitCatalogCategory>("body");
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(
    null,
  );
  const [name, setName] = useState(initialHabit.name);
  const [parentKr, setParentKr] = useState(initialHabit.parent_kr);
  const [trigger, setTrigger] = useState(initialHabit.trigger);
  const [action, setAction] = useState(initialHabit.action);
  const [trackDuration, setTrackDuration] = useState(
    initialHabit.duration_min > 0,
  );
  const [durationMin, setDurationMin] = useState(
    initialHabit.duration_min > 0 ? initialHabit.duration_min : 20,
  );
  const [durationDraft, setDurationDraft] = useState(
    String(initialHabit.duration_min > 0 ? initialHabit.duration_min : 20),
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
      setTemplateCategory("body");
      setAppliedTemplateId(null);
      setName(initialHabit.name);
      setParentKr(initialHabit.parent_kr);
      setTrigger(initialHabit.trigger);
      setAction(initialHabit.action);
      const hasDuration = initialHabit.duration_min > 0;
      setTrackDuration(hasDuration);
      setDurationMin(hasDuration ? initialHabit.duration_min : 20);
      setDurationDraft(String(hasDuration ? initialHabit.duration_min : 20));
      setMve(initialHabit.mve);
      setWeeklyTargetDays(initialHabit.weekly_target_days);
      setFrictionDesign(initialHabit.friction_design);
    }
  }, [open, initialHabit]);

  function applyHabitTemplate(tpl: HabitTemplate) {
    setName(tpl.name);
    setWeeklyTargetDays(tpl.weeklyTargetDays);
    const hasDur = tpl.durationMin > 0;
    setTrackDuration(hasDur);
    if (hasDur) {
      setDurationMin(tpl.durationMin);
      setDurationDraft(String(tpl.durationMin));
    }
    setMve(tpl.mve);
    setTrigger(tpl.trigger);
    setAction(tpl.action);
    setFrictionDesign(tpl.frictionDesign);
    setAppliedTemplateId(tpl.id);
  }

  const sortedKrs = useMemo(
    () => [...keyResults].sort((a, b) => compareKrId(a.id, b.id)),
    [keyResults],
  );

  const hasAdvancedValues =
    trigger.trim().length > 0 ||
    action.trim().length > 0 ||
    mve.trim().length > 0 ||
    frictionDesign.trim().length > 0;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      id: initialHabit.id,
      name: name.trim(),
      parent_kr: parentKr,
      trigger: trigger.trim(),
      action: action.trim(),
      duration_min: trackDuration
        ? Math.max(1, Math.min(480, Math.round(durationMin)))
        : 0,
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
          <div className="rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg">
            {errorMessage}
          </div>
        )}

        {mode === "add" && (
          <details
            data-habit-template-picker="true"
            className="rounded-xl border border-border-subtle bg-surface-elevated/50 p-3"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-accent">
              <span>{t.modals.habitTemplatePickerToggle}</span>
              <span className="rounded-md border border-border-subtle bg-bg/60 px-2 py-0.5 font-mono text-[10px] text-muted">
                {catalog.habits.length}
              </span>
            </summary>

            <div className="mt-2.5 grid gap-2 border-t border-border-subtle pt-2.5">
              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5">
                {HABIT_CATALOG_CATEGORIES.map((cat) => {
                  const active = templateCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTemplateCategory(cat)}
                      className={`shrink-0 cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                        active
                          ? "border-accent bg-accent/20 text-accent-fg"
                          : "border-border-subtle bg-bg/60 text-muted hover:text-text"
                      }`}
                    >
                      {catalog.categoryLabels[cat]}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {catalog.habits
                  .filter((h) => h.category === templateCategory)
                  .map((tpl) => {
                    const selected = appliedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyHabitTemplate(tpl)}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                          selected
                            ? "border-accent bg-accent/15 text-text"
                            : "border-border-subtle bg-surface text-text hover:border-border-hover"
                        }`}
                      >
                        <span className="min-w-0 truncate font-medium">
                          {tpl.name}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-muted">
                          {tpl.weeklyTargetDays}
                          {t.modals.weeklyDaysUnitShort}
                        </span>
                      </button>
                    );
                  })}
              </div>

              {appliedTemplateId && (
                <p className="text-[11px] text-ok-fg">
                  {t.modals.templateAppliedHint}
                </p>
              )}
            </div>
          </details>
        )}

        <label className="grid min-w-0 gap-1 text-xs text-muted">
          {t.modals.habitNameLabel}
          <input
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
          />
        </label>

        <div className="grid min-w-0 gap-2 rounded-xl border border-border-subtle bg-surface-elevated/70 p-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-muted">
              {t.modals.habitWeeklyDaysLabel}
            </span>
            <span className="font-mono font-semibold text-accent">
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
                    ? "border-accent bg-accent/20 text-accent"
                    : "border-border-subtle bg-bg/70 text-muted hover:border-border-hover hover:text-text"
                }`}
              >
                {days}
              </button>
            ))}
          </div>
        </div>

        <div className="grid min-w-0 gap-2.5 rounded-xl border border-border-subtle bg-surface-elevated/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted">
              <input
                type="checkbox"
                checked={trackDuration}
                onChange={(e) => setTrackDuration(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-accent)]"
              />
              <span>{t.modals.habitDurationOptionalToggle}</span>
            </label>
            {trackDuration && (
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
                  className="no-spinner w-16 rounded-lg border border-border-subtle bg-bg px-2 py-1 text-right font-mono text-xs font-semibold text-accent outline-none focus:border-accent"
                />
                <span className="text-xs text-muted">
                  {t.modals.durationUnitShort}
                </span>
              </div>
            )}
          </div>

          {trackDuration && (
            <>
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
                        ? "border-accent bg-accent/20 text-accent"
                        : "border-border-subtle bg-bg/70 text-muted hover:border-border-hover hover:text-text"
                    }`}
                  >
                    {preset}m
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <details
          data-habit-advanced="true"
          className="rounded-xl border border-border-subtle bg-surface-elevated/50 p-3"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-text">
            <span>{t.modals.habitAdvancedToggle}</span>
            {hasAdvancedValues && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-accent"
              />
            )}
          </summary>

          <div className="mt-3 grid min-w-0 gap-3 border-t border-border-subtle pt-3">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted">
              <span>{helpGlossary.topics.habitDesign.title}</span>
              <ConceptInfoButton topic="habitDesign" locale={locale} />
            </div>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {t.modals.parentKrLabel}
              <select
                value={parentKr}
                onChange={(e) => setParentKr(e.target.value)}
                className="w-full min-w-0 max-w-full truncate rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-sm text-text outline-none focus:border-accent"
              >
                {sortedKrs.map((kr) => (
                  <option key={kr.id} value={kr.id}>
                    {kr.id} — {kr.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {t.modals.habitMveLabel}
              <input
                type="text"
                maxLength={300}
                value={mve}
                onChange={(e) => setMve(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              />
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {t.modals.habitTriggerLabel}
              <input
                type="text"
                maxLength={400}
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              />
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {t.modals.habitActionLabel}
              <input
                type="text"
                maxLength={400}
                value={action}
                onChange={(e) => setAction(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              />
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {t.modals.habitFrictionLabel}
              <input
                type="text"
                maxLength={400}
                value={frictionDesign}
                onChange={(e) => setFrictionDesign(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              />
            </label>
          </div>
        </details>

        <div className="mt-2 flex justify-end gap-2 border-t border-border-subtle pt-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-muted hover:text-text"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
          >
            {isSaving ? t.common.saving : t.common.save}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export interface AntiGoalModalProps {
  open: boolean;
  mode: "add" | "edit";
  initialAntiGoal: AntiGoal;
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSave: (antiGoal: AntiGoal) => void;
}

export function AntiGoalModal({
  open,
  mode,
  initialAntiGoal,
  isSaving,
  errorMessage,
  onClose,
  onSave,
}: AntiGoalModalProps) {
  const { locale, t } = useTrackingI18n();
  const catalog = getHabitCatalog(locale);
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(
    null,
  );
  const [target, setTarget] = useState(initialAntiGoal.target);
  const [rule, setRule] = useState(initialAntiGoal.rule);

  useEffect(() => {
    if (open) {
      setAppliedTemplateId(null);
      setTarget(initialAntiGoal.target);
      setRule(initialAntiGoal.rule);
    }
  }, [open, initialAntiGoal]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      id: initialAntiGoal.id,
      target: target.trim(),
      rule: rule.trim(),
    });
  }

  return (
    <ModalShell
      open={open}
      title={
        mode === "add" ? t.modals.antiGoalAddTitle : t.modals.antiGoalEditTitle
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="grid min-w-0 gap-3">
        {errorMessage && (
          <div className="rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg">
            {errorMessage}
          </div>
        )}

        {mode === "add" && (
          <details
            data-antigoal-template-picker="true"
            className="rounded-xl border border-border-subtle bg-surface-elevated/50 p-3"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-warn-fg">
              <span>{t.modals.antiGoalTemplatePickerToggle}</span>
              <span className="rounded-md border border-border-subtle bg-bg/60 px-2 py-0.5 font-mono text-[10px] text-muted">
                {catalog.antiGoals.length}
              </span>
            </summary>

            <div className="mt-2.5 grid gap-2 border-t border-border-subtle pt-2.5">
              <div className="flex flex-wrap gap-1.5">
                {catalog.antiGoals.map((tpl) => {
                  const selected = appliedTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setTarget(tpl.target);
                        setRule(tpl.rule);
                        setAppliedTemplateId(tpl.id);
                      }}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-left text-[11px] font-medium transition ${
                        selected
                          ? "border-warn bg-warn/20 text-warn-fg"
                          : "border-border-subtle bg-surface text-text hover:border-border-hover"
                      }`}
                    >
                      {tpl.target}
                    </button>
                  );
                })}
              </div>

              {appliedTemplateId && (
                <p className="text-[11px] text-ok-fg">
                  {t.modals.templateAppliedHint}
                </p>
              )}
            </div>
          </details>
        )}

        <label className="grid min-w-0 gap-1 text-xs text-muted">
          {t.modals.antiGoalTargetLabel}
          <input
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
          />
        </label>

        <label className="grid min-w-0 gap-1 text-xs text-muted">
          {t.modals.antiGoalRuleLabel}
          <input
            type="text"
            maxLength={500}
            value={rule}
            onChange={(e) => setRule(e.target.value)}
            placeholder={t.modals.antiGoalRulePlaceholder}
            className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
          />
        </label>

        <div className="mt-2 flex justify-end gap-2 border-t border-border-subtle pt-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-muted hover:text-text"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
          >
            {isSaving ? t.common.saving : t.common.save}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export interface PrimaryInvariantModalProps {
  open: boolean;
  initialInvariant: PrimaryInvariantConfig | undefined;
  habits: readonly AtomicHabit[];
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSave: (next: PrimaryInvariantConfig | null) => void;
}

function resolveInitialPrimaryInvariantState(
  initialInvariant: PrimaryInvariantConfig | undefined,
  habits: readonly AtomicHabit[],
): { habitId: string; minWeekly: number; label: string } {
  const initialHabit =
    habits.find((h) => h.id === initialInvariant?.habit_id) ?? habits[0];
  const habitId = initialHabit?.id ?? "";
  const minWeekly = initialInvariant
    ? Math.max(1, Math.min(14, initialInvariant.min_weekly))
    : Math.max(1, Math.min(7, initialHabit?.weekly_target_days ?? 3));
  const label = (initialInvariant?.label ?? initialHabit?.name ?? "").slice(
    0,
    60,
  );
  return { habitId, minWeekly, label };
}

export function PrimaryInvariantModal({
  open,
  initialInvariant,
  habits,
  isSaving,
  errorMessage,
  onClose,
  onSave,
}: PrimaryInvariantModalProps) {
  const { t } = useTrackingI18n();
  const habitsRef = useRef(habits);
  habitsRef.current = habits;

  const initial = resolveInitialPrimaryInvariantState(initialInvariant, habits);
  const [habitId, setHabitId] = useState(initial.habitId);
  const [minWeekly, setMinWeekly] = useState(initial.minWeekly);
  const [minWeeklyDraft, setMinWeeklyDraft] = useState(
    String(initial.minWeekly),
  );
  const [label, setLabel] = useState(initial.label);

  useEffect(() => {
    if (!open) return;
    const reset = resolveInitialPrimaryInvariantState(
      initialInvariant,
      habitsRef.current,
    );
    setHabitId(reset.habitId);
    setMinWeekly(reset.minWeekly);
    setMinWeeklyDraft(String(reset.minWeekly));
    setLabel(reset.label);
  }, [open, initialInvariant]);

  const selectedHabit = habits.find((h) => h.id === habitId) ?? habits[0];
  const safeMinWeekly = Math.max(1, Math.min(14, Math.round(minWeekly || 1)));
  const computedTargetWeekly = Math.max(
    1,
    Math.min(
      14,
      Math.max(
        selectedHabit?.weekly_target_days ?? safeMinWeekly,
        safeMinWeekly,
      ),
    ),
  );

  function handleHabitChange(nextHabitId: string) {
    const prevHabit = selectedHabit;
    const nextHabit = habits.find((h) => h.id === nextHabitId);
    setHabitId(nextHabitId);
    if (nextHabit) {
      const trimmedLabel = label.trim();
      if (
        trimmedLabel === "" ||
        (prevHabit && trimmedLabel === prevHabit.name.slice(0, 60))
      ) {
        setLabel(nextHabit.name.slice(0, 60));
      }
      if (
        minWeekly > nextHabit.weekly_target_days &&
        nextHabit.weekly_target_days <= 7
      ) {
        const clamped = Math.max(1, nextHabit.weekly_target_days);
        setMinWeekly(clamped);
        setMinWeeklyDraft(String(clamped));
      }
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedHabit) return;
    const finalMinWeekly = parseClampedInt(minWeeklyDraft, minWeekly, 1, 14);
    const finalTargetWeekly = Math.max(
      1,
      Math.min(14, Math.max(selectedHabit.weekly_target_days, finalMinWeekly)),
    );
    const resolvedLabel = (label.trim() || selectedHabit.name.trim()).slice(
      0,
      60,
    );
    onSave({
      habit_id: selectedHabit.id,
      label: resolvedLabel,
      min_weekly: finalMinWeekly,
      target_weekly: finalTargetWeekly,
    });
  }

  return (
    <ModalShell
      open={open}
      title={t.modals.primaryInvariantEditTitle}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        data-primary-invariant-modal="true"
        className="grid min-w-0 gap-3.5"
      >
        <p className="text-xs text-muted">
          {t.modals.primaryInvariantSubtitle}
        </p>

        {errorMessage && (
          <div className="rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg">
            {errorMessage}
          </div>
        )}

        {habits.length === 0 ? (
          <div className="rounded-xl border border-border-subtle bg-surface-elevated p-3 text-xs text-muted">
            {t.modals.primaryInvariantNoHabitsHint}
          </div>
        ) : (
          <>
            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {t.modals.primaryInvariantHabitLabel}
              <select
                value={selectedHabit?.id ?? habitId}
                onChange={(e) => handleHabitChange(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              >
                {habits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.weekly_target_days}
                    {t.modals.weeklyDaysUnitShort})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid min-w-0 gap-1.5 text-xs text-muted">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{t.modals.primaryInvariantMinWeeklyLabel}</span>
                <span className="rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-accent">
                  {t.modals.primaryInvariantTargetPrefix}:{" "}
                  {computedTargetWeekly}
                  {t.modals.weeklyDaysUnitShort}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((dayCount) => {
                  const active = safeMinWeekly === dayCount;
                  return (
                    <button
                      key={dayCount}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setMinWeekly(dayCount);
                        setMinWeeklyDraft(String(dayCount));
                      }}
                      className={`min-h-8 min-w-8 cursor-pointer rounded-lg border px-2 font-mono text-xs font-semibold transition ${
                        active
                          ? "border-accent bg-accent/20 text-accent-fg"
                          : "border-border-subtle bg-surface-elevated text-muted hover:border-border-hover hover:text-text"
                      }`}
                    >
                      {dayCount}
                    </button>
                  );
                })}
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  max={14}
                  value={minWeeklyDraft}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setMinWeeklyDraft(raw);
                    const trimmed = raw.trim();
                    if (trimmed !== "") {
                      const parsed = Number.parseInt(trimmed, 10);
                      if (Number.isFinite(parsed)) {
                        setMinWeekly(Math.max(1, Math.min(14, parsed)));
                      }
                    }
                  }}
                  onBlur={() => {
                    const next = parseClampedInt(
                      minWeeklyDraft,
                      minWeekly,
                      1,
                      14,
                    );
                    setMinWeekly(next);
                    setMinWeeklyDraft(String(next));
                  }}
                  aria-label={t.modals.primaryInvariantMinWeeklyLabel}
                  className="ml-auto w-16 rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1.5 text-center font-mono text-xs text-text outline-none focus:border-accent"
                />
              </div>

              <p className="text-[11px] text-muted">
                {t.modals.primaryInvariantMinWeeklyHint}
              </p>
            </div>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {t.modals.primaryInvariantCustomLabel}
              <input
                type="text"
                maxLength={60}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={
                  selectedHabit?.name ??
                  t.modals.primaryInvariantCustomLabelPlaceholder
                }
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              />
            </label>
          </>
        )}

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
          {initialInvariant ? (
            <button
              type="button"
              data-remove-primary-invariant="true"
              disabled={isSaving}
              onClick={() => onSave(null)}
              className="cursor-pointer rounded-xl border border-bad/45 bg-bad/10 px-3 py-2 text-xs font-semibold text-bad-fg transition hover:bg-bad/20 disabled:opacity-50"
            >
              {t.modals.primaryInvariantRemoveBtn}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-muted hover:text-text"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving || !selectedHabit}
              className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
            >
              {isSaving ? t.common.saving : t.common.save}
            </button>
          </div>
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
  const [target90dInput, setTarget90dInput] = useState(
    String(initialKr.target_90d),
  );
  const [weeklyTargetInput, setWeeklyTargetInput] = useState(
    String(initialKr.weekly_target),
  );
  const [unit, setUnit] = useState(initialKr.unit);

  useEffect(() => {
    if (open) {
      setKrId(initialKr.id);
      setTitle(initialKr.title);
      setTarget90dInput(String(initialKr.target_90d));
      setWeeklyTargetInput(String(initialKr.weekly_target));
      setUnit(initialKr.unit);
    }
  }, [open, initialKr]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const finalTarget90d = parseClampedInt(
      target90dInput,
      initialKr.target_90d,
      1,
      10000,
    );
    const finalWeeklyTarget = parseClampedInt(
      weeklyTargetInput,
      initialKr.weekly_target,
      1,
      100,
    );
    onSave({
      id: krId.trim(),
      title: title.trim(),
      target_90d: finalTarget90d,
      weekly_target: finalWeeklyTarget,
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
          <div className="rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-xs text-muted">
            {t.modals.krIdLabel}
            <input
              type="text"
              required
              readOnly={mode === "edit"}
              pattern="^KR \d+\.\d+$"
              value={krId}
              onChange={(e) => setKrId(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 font-mono text-sm text-text outline-none read-only:opacity-60 focus:border-accent"
            />
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-muted sm:col-span-2">
            {t.modals.krTitleLabel}
            <input
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-xs text-muted">
            {t.modals.krTarget90dLabel}
            <input
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={10000}
              value={target90dInput}
              onChange={(e) => setTarget90dInput(e.target.value)}
              onBlur={() =>
                setTarget90dInput(
                  String(
                    parseClampedInt(
                      target90dInput,
                      initialKr.target_90d,
                      1,
                      10000,
                    ),
                  ),
                )
              }
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
            />
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-muted">
            {t.modals.krWeeklyTargetLabel}
            <input
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={100}
              value={weeklyTargetInput}
              onChange={(e) => setWeeklyTargetInput(e.target.value)}
              onBlur={() =>
                setWeeklyTargetInput(
                  String(
                    parseClampedInt(
                      weeklyTargetInput,
                      initialKr.weekly_target,
                      1,
                      100,
                    ),
                  ),
                )
              }
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
            />
          </label>

          <label className="grid min-w-0 gap-1 text-xs text-muted">
            {t.modals.krUnitLabel}
            <input
              type="text"
              required
              minLength={1}
              maxLength={40}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
            />
          </label>
        </div>

        <div className="mt-2 flex justify-end gap-2 border-t border-border-subtle pt-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-muted hover:text-text"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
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
        <p className="text-sm text-text">
          <span className="font-mono font-semibold text-accent">
            {itemLabel}
          </span>{" "}
          — {t.modals.deleteConfirmMsg}
        </p>

        {blockedReason && (
          <div className="rounded-xl border border-warn/50 bg-warn/12 p-3 text-xs text-warn-fg">
            <div>{blockedReason}</div>
            {dependencyIds && dependencyIds.length > 0 && (
              <div className="mt-1.5 font-mono text-[11px] text-warn-fg">
                {dependencyIds.join(", ")}
              </div>
            )}
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg">
            {errorMessage}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-muted hover:text-text"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting || blockedReason !== null}
            className="cursor-pointer rounded-xl bg-bad px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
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
  maxDate?: IsoDate | undefined;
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
  maxDate,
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
      const margin = 12;
      const popoverWidth = Math.min(288, window.innerWidth - margin * 2); // w-72
      const estimatedHeight = 340;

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
      className="glass-surface fixed z-[120] w-72 max-w-[calc(100vw-24px)] rounded-2xl border border-border-hover bg-surface/95 p-4 shadow-2xl"
      role="dialog"
      aria-label={t.modals.calendarTitle}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <LiquidArrowButton
          direction="left"
          size="sm"
          ariaLabel={t.modals.prevMonth}
          onClick={() => stepMonth(-1)}
        />
        <span className="text-xs font-semibold capitalize text-text">
          {monthLabel}
        </span>
        <LiquidArrowButton
          direction="right"
          size="sm"
          ariaLabel={t.modals.nextMonth}
          onClick={() => stepMonth(1)}
        />
      </div>

      <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted">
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
          const isDisabled = maxDate !== undefined && iso > maxDate;
          return (
            <button
              key={cell.key}
              type="button"
              disabled={isDisabled}
              onClick={() => {
                if (isDisabled) return;
                onSelectDate(iso);
                onClose();
              }}
              className={`h-8 cursor-pointer rounded-lg text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-35 ${
                isSelected
                  ? "bg-accent font-bold text-accent-ink"
                  : isToday
                    ? "border border-accent/60 bg-accent/15 text-accent"
                    : inHighlightedWeek
                      ? "bg-accent/10 text-accent-fg hover:bg-accent/20"
                      : "text-text hover:bg-hover-surface"
              }`}
            >
              {cell.dayNum}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5">
        <button
          type="button"
          onClick={() => {
            onSelectDate(todayIso);
            onClose();
          }}
          className="cursor-pointer rounded-lg border border-accent/40 bg-accent/12 px-2.5 py-1 text-xs font-semibold text-accent hover:bg-accent/20"
        >
          {t.common.todayBtn}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer text-xs text-muted hover:text-text"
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
