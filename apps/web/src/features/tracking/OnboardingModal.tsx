import type { IsoDate, SystemSpec } from "@coherence/contracts";
import { type FormEvent, useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { NavArrowIcon } from "../../components/ui/NavArrow.js";
import { getHelpGlossary } from "../../lib/help-glossary.js";
import { openSystemGuide } from "../../lib/preferences.js";
import { useBodyScrollLock } from "../../lib/scroll-lock.js";
import {
  getHabitCatalog,
  getHighlightHabits,
  HABIT_CATALOG_CATEGORIES,
  type HabitCatalogCategory,
  type StarterPackTemplate,
} from "./habit-catalog.js";
import { buildOnboardingSpec } from "./tracking-helpers.js";
import { useTrackingI18n } from "./tracking-i18n.js";

export interface OnboardingModalProps {
  open: boolean;
  startDateIso: IsoDate;
  isSaving: boolean;
  errorMessage: string | null;
  onComplete: (spec: SystemSpec) => void;
  onSkip: () => void;
}

interface OnboardingHabitSelection {
  name: string;
  weeklyTargetDays: number;
  durationMin: number;
  mve: string;
  trigger: string;
  action: string;
  frictionDesign: string;
}

const TARGET_DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;
const COMPACT_ANTIGOAL_COUNT = 5;

export function OnboardingModal({
  open,
  startDateIso,
  isSaving,
  errorMessage,
  onComplete,
  onSkip,
}: OnboardingModalProps) {
  const { locale, t } = useTrackingI18n();
  const titleId = useId();
  const catalog = getHabitCatalog(locale);
  const highlightHabits = getHighlightHabits(locale);

  const [activeCategory, setActiveCategory] = useState<
    "highlights" | HabitCatalogCategory
  >("highlights");
  const [activePackId, setActivePackId] = useState<string | null>(null);
  const [showAllAntiGoals, setShowAllAntiGoals] = useState(false);

  const [selectedHabits, setSelectedHabits] = useState<
    OnboardingHabitSelection[]
  >(() =>
    highlightHabits.slice(0, 2).map((p) => ({
      name: p.name,
      weeklyTargetDays: p.weeklyTargetDays,
      durationMin: p.durationMin,
      mve: p.mve,
      trigger: p.trigger,
      action: p.action,
      frictionDesign: p.frictionDesign,
    })),
  );
  const [customHabitName, setCustomHabitName] = useState("");
  const [selectedAntiGoals, setSelectedAntiGoals] = useState<
    Array<{ target: string; rule: string }>
  >([]);
  const [customAntiGoal, setCustomAntiGoal] = useState("");

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open || typeof window === "undefined") {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onSkip();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onSkip]);

  if (!open) {
    return null;
  }

  const visibleHabitPresets =
    activeCategory === "highlights"
      ? highlightHabits
      : catalog.habits.filter((h) => h.category === activeCategory);

  const visibleAntiGoals = showAllAntiGoals
    ? catalog.antiGoals
    : catalog.antiGoals.slice(0, COMPACT_ANTIGOAL_COUNT);

  function isHabitSelected(name: string): boolean {
    const key = name.trim().toLowerCase();
    return selectedHabits.some((h) => h.name.trim().toLowerCase() === key);
  }

  function applyStarterPack(pack: StarterPackTemplate) {
    const resolvedHabits = pack.habitIds
      .map((id) => catalog.habits.find((h) => h.id === id))
      .filter((h): h is NonNullable<typeof h> => h !== undefined)
      .map((h) => ({
        name: h.name,
        weeklyTargetDays: h.weeklyTargetDays,
        durationMin: h.durationMin,
        mve: h.mve,
        trigger: h.trigger,
        action: h.action,
        frictionDesign: h.frictionDesign,
      }));
    const resolvedAntiGoals = pack.antiGoalIds
      .map((id) => catalog.antiGoals.find((ag) => ag.id === id))
      .filter((ag): ag is NonNullable<typeof ag> => ag !== undefined)
      .map((ag) => ({ target: ag.target, rule: ag.rule }));

    if (resolvedHabits.length > 0) {
      setSelectedHabits(resolvedHabits);
    }
    setSelectedAntiGoals(resolvedAntiGoals);
    setActivePackId(pack.id);
  }

  function togglePresetHabit(preset: {
    name: string;
    weeklyTargetDays: number;
    durationMin: number;
    mve: string;
    trigger: string;
    action: string;
    frictionDesign: string;
  }) {
    setActivePackId(null);
    const key = preset.name.trim().toLowerCase();
    setSelectedHabits((prev) =>
      prev.some((h) => h.name.trim().toLowerCase() === key)
        ? prev.filter((h) => h.name.trim().toLowerCase() !== key)
        : [
            ...prev,
            {
              name: preset.name,
              weeklyTargetDays: preset.weeklyTargetDays,
              durationMin: preset.durationMin,
              mve: preset.mve,
              trigger: preset.trigger,
              action: preset.action,
              frictionDesign: preset.frictionDesign,
            },
          ],
    );
  }

  function handleAddCustomHabit() {
    const clean = customHabitName.trim();
    if (clean.length < 2) return;
    setActivePackId(null);
    if (!isHabitSelected(clean)) {
      setSelectedHabits((prev) => [
        ...prev,
        {
          name: clean.slice(0, 120),
          weeklyTargetDays: 5,
          durationMin: 0,
          mve: "",
          trigger: "",
          action: "",
          frictionDesign: "",
        },
      ]);
    }
    setCustomHabitName("");
  }

  function isAntiGoalSelected(target: string): boolean {
    const key = target.trim().toLowerCase();
    return selectedAntiGoals.some(
      (ag) => ag.target.trim().toLowerCase() === key,
    );
  }

  function togglePresetAntiGoal(preset: { target: string; rule: string }) {
    setActivePackId(null);
    const key = preset.target.trim().toLowerCase();
    setSelectedAntiGoals((prev) =>
      prev.some((ag) => ag.target.trim().toLowerCase() === key)
        ? prev.filter((ag) => ag.target.trim().toLowerCase() !== key)
        : [...prev, { target: preset.target, rule: preset.rule }],
    );
  }

  function handleAddCustomAntiGoal() {
    const clean = customAntiGoal.trim();
    if (clean.length < 2) return;
    setActivePackId(null);
    if (!isAntiGoalSelected(clean)) {
      setSelectedAntiGoals((prev) => [
        ...prev,
        { target: clean.slice(0, 120), rule: "" },
      ]);
    }
    setCustomAntiGoal("");
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (selectedHabits.length === 0) return;
    const spec = buildOnboardingSpec({
      habits: selectedHabits,
      antiGoals: selectedAntiGoals,
      startDateIso,
      locale,
    });
    onComplete(spec);
  }

  const modal = (
    <div
      data-onboarding-modal="true"
      className="modal-overlay z-[110]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={t.common.close}
        onClick={onSkip}
        className="fixed inset-0 touch-none cursor-default bg-[var(--backdrop-bg)] backdrop-blur-sm"
      />

      <div className="glass-surface modal-sheet relative z-10 max-w-2xl rounded-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border-subtle bg-surface-elevated/90 px-4 py-3.5 backdrop-blur-md sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-bold text-text">
              {t.onboarding.title}
            </h2>
            <p className="mt-0.5 text-xs text-muted">{t.onboarding.subtitle}</p>
            <button
              type="button"
              data-onboarding-open-guide="true"
              onClick={() => openSystemGuide()}
              className="mt-1.5 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-accent transition hover:underline"
            >
              <span>{getHelpGlossary(locale).ui.openGuideLink}</span>
              <NavArrowIcon direction="right" size="sm" />
            </button>
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onSkip}
            className="shrink-0 cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-xs text-muted transition hover:text-text"
          >
            ✕
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div
            data-onboarding-body="true"
            className="modal-scroll-body min-h-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:p-6"
          >
            {errorMessage && (
              <div className="rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg">
                {errorMessage}
              </div>
            )}

            {/* Starter Packs */}
            <div className="grid min-w-0 gap-2">
              <h3 className="text-xs font-semibold text-text">
                {t.onboarding.starterPacksTitle}
              </h3>
              <div
                data-onboarding-starter-packs="true"
                className="grid grid-cols-1 gap-2 sm:grid-cols-2"
              >
                {catalog.starterPacks.map((pack) => {
                  const isActive = activePackId === pack.id;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => applyStarterPack(pack)}
                      className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                        isActive
                          ? "border-accent bg-accent/15"
                          : "border-border-subtle bg-surface-elevated/65 hover:border-border-hover"
                      }`}
                    >
                      <div className="text-xs font-semibold text-text">
                        {pack.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted">
                        {pack.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 1: Browse & Select Habits */}
            <div className="grid min-w-0 gap-2.5 border-t border-border-subtle pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-text">
                  {t.onboarding.habitsStepTitle}
                </h3>
                <span className="text-[11px] text-muted">
                  {t.onboarding.browseCategoriesTitle}
                </span>
              </div>

              {/* Category Tabs */}
              <div
                data-onboarding-categories="true"
                className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1"
              >
                <button
                  type="button"
                  aria-pressed={activeCategory === "highlights"}
                  onClick={() => setActiveCategory("highlights")}
                  className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    activeCategory === "highlights"
                      ? "border-accent bg-accent/20 text-accent-fg"
                      : "border-border-subtle bg-surface-elevated text-muted hover:text-text"
                  }`}
                >
                  {catalog.highlightsLabel}
                </button>
                {HABIT_CATALOG_CATEGORIES.map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveCategory(cat)}
                      className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? "border-accent bg-accent/20 text-accent-fg"
                          : "border-border-subtle bg-surface-elevated text-muted hover:text-text"
                      }`}
                    >
                      {catalog.categoryLabels[cat]}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {visibleHabitPresets.map((preset) => {
                  const selected = isHabitSelected(preset.name);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => togglePresetHabit(preset)}
                      className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                        selected
                          ? "border-accent bg-accent/20 font-semibold text-accent-fg"
                          : "border-border-subtle bg-surface-elevated text-text hover:border-border-hover"
                      }`}
                    >
                      {selected ? "✓ " : "+ "}
                      {preset.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={120}
                  value={customHabitName}
                  onChange={(e) => setCustomHabitName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomHabit();
                    }
                  }}
                  placeholder={t.onboarding.customHabitPlaceholder}
                  className="min-w-0 flex-1 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-text outline-none focus:border-accent"
                />
                <button
                  type="button"
                  disabled={customHabitName.trim().length < 2}
                  onClick={handleAddCustomHabit}
                  className="shrink-0 cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-accent transition hover:border-accent/60 disabled:opacity-45"
                >
                  {t.onboarding.addCustomBtn}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-semibold text-muted">
                  {t.onboarding.selectedHabitsTitle} ({selectedHabits.length})
                </span>
                <span className="rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[10px] text-muted">
                  {t.onboarding.sweetSpotBadge}
                </span>
              </div>

              {selectedHabits.length >= 6 && (
                <div
                  data-onboarding-sweet-spot-warn="true"
                  className="rounded-xl border border-warn/45 bg-warn/12 px-3 py-2 text-[11px] text-warn-fg"
                >
                  {t.onboarding.tooManyHabitsWarn}
                </div>
              )}

              {selectedHabits.length === 0 ? (
                <p className="text-xs text-warn-fg">
                  {t.onboarding.atLeastOneHabitHint}
                </p>
              ) : (
                <div className="grid gap-1.5 rounded-xl border border-border-subtle bg-bg/50 p-2.5">
                  {selectedHabits.map((h) => (
                    <div
                      key={h.name}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-elevated/70 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-text">
                          {h.name}
                        </div>
                        {h.mve && (
                          <div className="truncate text-[10px] text-muted">
                            {t.onboarding.mvePrefix}: {h.mve}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`${h.name} ${t.onboarding.weeklyDaysShort}`}
                          value={h.weeklyTargetDays}
                          onChange={(e) => {
                            const nextDays = Number(e.target.value);
                            setSelectedHabits((prev) =>
                              prev.map((item) =>
                                item.name === h.name
                                  ? { ...item, weeklyTargetDays: nextDays }
                                  : item,
                              ),
                            );
                          }}
                          className="rounded-lg border border-border-subtle bg-bg px-2 py-1 font-mono text-[11px] text-accent outline-none focus:border-accent"
                        >
                          {TARGET_DAY_OPTIONS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                              {t.onboarding.weeklyDaysShort}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          aria-label={`${t.common.delete} ${h.name}`}
                          onClick={() =>
                            setSelectedHabits((prev) =>
                              prev.filter((item) => item.name !== h.name),
                            )
                          }
                          className="cursor-pointer rounded-md px-1.5 py-0.5 text-xs text-muted hover:text-bad-fg"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section 2: Optional Anti-Goals */}
            <div className="grid min-w-0 gap-2.5 border-t border-border-subtle pt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-text">
                  {t.onboarding.antiGoalsStepTitle}
                </h3>
                <span className="text-[11px] text-muted">
                  {t.onboarding.antiGoalsOptionalHint}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {visibleAntiGoals.map((preset) => {
                  const selected = isAntiGoalSelected(preset.target);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => togglePresetAntiGoal(preset)}
                      className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                        selected
                          ? "border-warn bg-warn/20 font-semibold text-warn-fg"
                          : "border-border-subtle bg-surface-elevated text-text hover:border-border-hover"
                      }`}
                    >
                      {selected ? "✓ " : "+ "}
                      {preset.target}
                    </button>
                  );
                })}
                {catalog.antiGoals.length > COMPACT_ANTIGOAL_COUNT && (
                  <button
                    type="button"
                    data-onboarding-more-antigoals="true"
                    onClick={() => setShowAllAntiGoals((prev) => !prev)}
                    className="cursor-pointer rounded-xl border border-border-subtle bg-bg/60 px-2.5 py-1.5 text-[11px] font-semibold text-accent transition hover:border-accent/50"
                  >
                    {showAllAntiGoals
                      ? t.onboarding.fewerAntiGoalsBtn
                      : `+${catalog.antiGoals.length - COMPACT_ANTIGOAL_COUNT} ${t.onboarding.moreAntiGoalsBtn}`}
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={120}
                  value={customAntiGoal}
                  onChange={(e) => setCustomAntiGoal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomAntiGoal();
                    }
                  }}
                  placeholder={t.onboarding.customAntiGoalPlaceholder}
                  className="min-w-0 flex-1 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-text outline-none focus:border-accent"
                />
                <button
                  type="button"
                  disabled={customAntiGoal.trim().length < 2}
                  onClick={handleAddCustomAntiGoal}
                  className="shrink-0 cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-text transition hover:border-accent/60 disabled:opacity-45"
                >
                  {t.onboarding.addCustomBtn}
                </button>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div
            data-onboarding-footer="true"
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-surface-elevated/90 px-4 py-3 sm:px-6"
          >
            <button
              type="button"
              disabled={isSaving}
              onClick={onSkip}
              className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-muted transition hover:text-text disabled:opacity-50"
            >
              {t.onboarding.skipForNowBtn}
            </button>
            <button
              type="submit"
              disabled={isSaving || selectedHabits.length === 0}
              className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? t.common.saving : t.onboarding.startTrackingBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modal, document.body);
  }
  return modal;
}
