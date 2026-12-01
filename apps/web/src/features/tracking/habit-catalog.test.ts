import {
  type Locale,
  LocaleSchema,
  SystemSpecSchema,
} from "@coherence/contracts";
import { describe, expect, it } from "vitest";
import {
  getHabitCatalog,
  getHighlightHabits,
  HABIT_CATALOG,
  HABIT_CATALOG_CATEGORIES,
} from "./habit-catalog.js";
import { buildOnboardingSpec } from "./tracking-helpers.js";

describe("habit-catalog", () => {
  it("keeps full parity across de, en, and es for categories, 24 habits, 10 anti-goals, and 4 starter packs", () => {
    const baseHabitIds = HABIT_CATALOG.de.habits.map((h) => h.id);
    const baseAntiGoalIds = HABIT_CATALOG.de.antiGoals.map((a) => a.id);
    const basePackIds = HABIT_CATALOG.de.starterPacks.map((p) => p.id);

    expect(baseHabitIds).toHaveLength(24);
    expect(new Set(baseHabitIds).size).toBe(24);
    expect(baseAntiGoalIds).toHaveLength(10);
    expect(new Set(baseAntiGoalIds).size).toBe(10);
    expect(basePackIds).toHaveLength(4);

    for (const locale of LocaleSchema.options satisfies readonly Locale[]) {
      const catalog = getHabitCatalog(locale);
      expect(Object.keys(catalog.categoryLabels).sort()).toEqual(
        [...HABIT_CATALOG_CATEGORIES].sort(),
      );
      expect(catalog.highlightsLabel.trim().length).toBeGreaterThan(0);
      expect(catalog.habits.map((h) => h.id)).toEqual(baseHabitIds);
      expect(catalog.antiGoals.map((a) => a.id)).toEqual(baseAntiGoalIds);
      expect(catalog.starterPacks.map((p) => p.id)).toEqual(basePackIds);

      const highlights = getHighlightHabits(locale);
      expect(highlights).toHaveLength(HABIT_CATALOG_CATEGORIES.length);
      expect(new Set(highlights.map((h) => h.category)).size).toBe(
        HABIT_CATALOG_CATEGORIES.length,
      );

      for (const h of catalog.habits) {
        expect(h.name.trim().length).toBeGreaterThanOrEqual(2);
        expect(h.weeklyTargetDays).toBeGreaterThanOrEqual(1);
        expect(h.weeklyTargetDays).toBeLessThanOrEqual(7);
        expect(h.durationMin).toBeGreaterThanOrEqual(0);
        expect(h.durationMin).toBeLessThanOrEqual(480);
        expect(h.mve.trim().length).toBeGreaterThan(0);
        expect(h.trigger.trim().length).toBeGreaterThan(0);
        expect(h.action.trim().length).toBeGreaterThan(0);
        expect(h.frictionDesign.trim().length).toBeGreaterThan(0);
      }

      for (const ag of catalog.antiGoals) {
        expect(ag.target.trim().length).toBeGreaterThanOrEqual(2);
        expect(ag.rule.trim().length).toBeGreaterThan(0);
      }

      for (const pack of catalog.starterPacks) {
        expect(pack.title.trim().length).toBeGreaterThan(0);
        expect(pack.subtitle.trim().length).toBeGreaterThan(0);
        const packHabits = pack.habitIds.map((id) => {
          const found = catalog.habits.find((h) => h.id === id);
          if (!found) {
            throw new Error(`Missing habit template '${id}' in '${locale}'.`);
          }
          return found;
        });
        const packAntiGoals = pack.antiGoalIds.map((id) => {
          const found = catalog.antiGoals.find((a) => a.id === id);
          if (!found) {
            throw new Error(
              `Missing anti-goal template '${id}' in '${locale}'.`,
            );
          }
          return found;
        });
        const built = buildOnboardingSpec({
          habits: packHabits,
          antiGoals: packAntiGoals,
          startDateIso: "2026-12-01",
          locale,
        });
        expect(SystemSpecSchema.safeParse(built).success).toBe(true);
      }
    }
  });
});
