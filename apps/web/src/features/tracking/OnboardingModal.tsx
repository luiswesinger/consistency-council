import type { IsoDate, SystemSpec } from "@coherence/contracts";
import { type FormEvent, useId, useState } from "react";
import { createPortal } from "react-dom";
import { NavArrowIcon } from "../../components/ui/NavArrow.js";
import { getHelpGlossary } from "../../lib/help-glossary.js";
import { openSystemGuide } from "../../lib/preferences.js";
import { buildOnboardingSpec } from "./tracking-helpers.js";
import {
  ONBOARDING_ANTIGOAL_PRESETS,
  ONBOARDING_HABIT_PRESETS,
  useTrackingI18n,
} from "./tracking-i18n.js";

export interface OnboardingModalProps {
  open: boolean;
  startDateIso: IsoDate;
  isSaving: boolean;
  errorMessage: string | null;
  onComplete: (spec: SystemSpec) => void;
  onSkip: () => void;
}

const TARGET_DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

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
  const habitPresets = ONBOARDING_HABIT_PRESETS[locale];
  const antiGoalPresets = ONBOARDING_ANTIGOAL_PRESETS[locale];

  const [selectedHabits, setSelectedHabits] = useState<
    Array<{ name: string; weeklyTargetDays: number; durationMin: number }>
  >(() =>
    habitPresets.slice(0, 2).map((p) => ({
      name: p.name,
      weeklyTargetDays: p.weeklyTargetDays,
      durationMin: p.durationMin,
    })),
  );
  const [customHabitName, setCustomHabitName] = useState("");
  const [selectedAntiGoals, setSelectedAntiGoals] = useState<
    Array<{ target: string; rule: string }>
  >([]);
  const [customAntiGoal, setCustomAntiGoal] = useState("");

  if (!open) {
    return null;
  }

  function isHabitSelected(name: string): boolean {
    const key = name.trim().toLowerCase();
    return selectedHabits.some((h) => h.name.trim().toLowerCase() === key);
  }

  function togglePresetHabit(preset: {
    name: string;
    weeklyTargetDays: number;
    durationMin: number;
  }) {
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
            },
          ],
    );
  }

  function handleAddCustomHabit() {
    const clean = customHabitName.trim();
    if (clean.length < 2) return;
    if (!isHabitSelected(clean)) {
      setSelectedHabits((prev) => [
        ...prev,
        { name: clean.slice(0, 120), weeklyTargetDays: 5, durationMin: 0 },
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
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[var(--backdrop-bg)] p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="glass-surface relative z-10 max-h-[90vh] w-full max-w-xl overflow-x-hidden overflow-y-auto rounded-2xl p-4 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-border-subtle pb-3">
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

        <form onSubmit={handleSubmit} className="grid min-w-0 gap-5">
          {errorMessage && (
            <div className="rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg">
              {errorMessage}
            </div>
          )}

          {/* Section 1: Habits */}
          <div className="grid min-w-0 gap-2.5">
            <h3 className="text-xs font-semibold text-text">
              {t.onboarding.habitsStepTitle}
            </h3>

            <div className="flex flex-wrap gap-1.5">
              {habitPresets.map((preset) => {
                const selected = isHabitSelected(preset.name);
                return (
                  <button
                    key={preset.name}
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
                    <span className="min-w-0 flex-1 truncate font-medium text-text">
                      {h.name}
                    </span>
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
              {antiGoalPresets.map((preset) => {
                const selected = isAntiGoalSelected(preset.target);
                return (
                  <button
                    key={preset.target}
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

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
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
