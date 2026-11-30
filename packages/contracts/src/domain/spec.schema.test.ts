import { describe, expect, it } from "vitest";
import {
  createDynamicStarterSpec,
  LegacyPrototypeExportSchema,
  PrototypeImportPayloadSchema,
  parseSpecYaml,
  STARTER_SPEC,
  SystemSpecSchema,
  stringifySpecYaml,
  WeeklyReviewSubmissionSchema,
} from "../index.js";

describe("Vertical Coherence domain contracts", () => {
  it("validates STARTER_SPEC cleanly", () => {
    const parsed = SystemSpecSchema.parse(STARTER_SPEC);
    expect(parsed.schema_version).toBe("2.0");
    expect(parsed.atomic_habits.length).toBeGreaterThanOrEqual(1);
    expect(parsed.weekly_schedule.length).toBeGreaterThanOrEqual(1);
  });

  it("rejects orphaned habits referencing missing key results", () => {
    const clone = structuredClone(STARTER_SPEC);
    clone.atomic_habits.push({
      id: "HAB-99",
      name: "Orphan Noise",
      parent_kr: "KR 99.9",
      trigger: "When free",
      action: "Do random thing",
      duration_min: 15,
      mve: "2 min",
      weekly_target_days: 1,
      friction_design: "none",
    });

    const result = SystemSpecSchema.safeParse(clone);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((i) =>
          i.message.includes("Orphaned habit 'HAB-99'"),
        ),
      ).toBe(true);
    }
  });

  it("rejects orphaned weekly blocks referencing missing key results", () => {
    const clone = structuredClone(STARTER_SPEC);
    clone.weekly_schedule.push({
      id: "BLK-99",
      day: "WED",
      start_time: "10:00",
      end_time: "11:00",
      title: "Orphan Block",
      parent_kr: "KR 99.1",
      category: "DEEP_WORK",
      energy_level: "MEDIUM",
    });

    const result = SystemSpecSchema.safeParse(clone);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((i) =>
          i.message.includes("Orphaned weekly block 'BLK-99'"),
        ),
      ).toBe(true);
    }
  });

  it("rejects duplicate habit IDs", () => {
    const clone = structuredClone(STARTER_SPEC);
    const first = clone.atomic_habits[0];
    if (!first) throw new Error("Expected starter habit");
    clone.atomic_habits.push({ ...first });

    const result = SystemSpecSchema.safeParse(clone);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((i) =>
          i.message.includes("Duplicate habit id"),
        ),
      ).toBe(true);
    }
  });

  it("rejects schedule blocks shorter than 15 minutes", () => {
    const clone = structuredClone(STARTER_SPEC);
    clone.weekly_schedule.push({
      id: "BLK-99",
      day: "THU",
      start_time: "10:00",
      end_time: "10:10",
      title: "Too short",
      parent_kr: "KR 1.1",
      category: "PHYSICAL",
      energy_level: "LOW",
    });

    const result = SystemSpecSchema.safeParse(clone);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((i) =>
          i.message.includes("minimum duration is 15 minutes"),
        ),
      ).toBe(true);
    }
  });

  it("rejects overlapping blocks on the same day", () => {
    const clone = structuredClone(STARTER_SPEC);
    clone.weekly_schedule.push({
      id: "BLK-99",
      day: "MON",
      start_time: "18:30",
      end_time: "19:30",
      title: "Overlap Block",
      parent_kr: "KR 2.2",
      category: "DEEP_WORK",
      energy_level: "MEDIUM",
    });

    const result = SystemSpecSchema.safeParse(clone);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((i) =>
          i.message.includes("Schedule overlap on MON"),
        ),
      ).toBe(true);
    }
  });

  it("enforces Law 3 orthogonality (HIGH DEEP_WORK <15m after HIGH PHYSICAL fails)", () => {
    const clone = structuredClone(STARTER_SPEC);
    clone.weekly_schedule.push({
      id: "BLK-99",
      day: "MON",
      start_time: "19:05",
      end_time: "20:05",
      title: "Immediate Deep Work",
      parent_kr: "KR 2.2",
      category: "DEEP_WORK",
      energy_level: "HIGH",
    });

    const failResult = SystemSpecSchema.safeParse(clone);
    expect(failResult.success).toBe(false);
    if (!failResult.success) {
      expect(
        failResult.error.issues.some((i) =>
          i.message.includes("Orthogonality violation on MON"),
        ),
      ).toBe(true);
    }

    const last = clone.weekly_schedule[clone.weekly_schedule.length - 1];
    if (!last) throw new Error("Expected added block");
    last.start_time = "19:15";
    last.end_time = "20:15";
    expect(SystemSpecSchema.safeParse(clone).success).toBe(true);
  });

  it("enforces Law 5 weekly review diagnostics when habit rate < 70%", () => {
    const failReview = WeeklyReviewSubmissionSchema.safeParse({
      weekId: "2026-W47",
      habitRates: [
        {
          habitId: "HAB-02",
          name: "Daily Walk",
          parentKr: "KR 1.2",
          completedCount: 2,
          fullCount: 2,
          mveCount: 0,
          targetDays: 6,
          ratePct: 33.3,
          needsDebug: true,
        },
      ],
      diagnostics: [],
    });
    expect(failReview.success).toBe(false);

    const passReview = WeeklyReviewSubmissionSchema.safeParse({
      weekId: "2026-W47",
      habitRates: [
        {
          habitId: "HAB-02",
          name: "Daily Walk",
          parentKr: "KR 1.2",
          completedCount: 2,
          fullCount: 2,
          mveCount: 0,
          targetDays: 6,
          ratePct: 33.3,
          needsDebug: true,
        },
      ],
      diagnostics: [
        {
          habitId: "HAB-02",
          rootCause: "FRICTION",
          systemPatch: "Put walking shoes directly next to desk",
        },
      ],
    });
    expect(passReview.success).toBe(true);
  });

  it("preserves unquoted HH:MM times like 07:30 via YAML 1.2 roundtrip", () => {
    const yamlText = stringifySpecYaml(STARTER_SPEC);
    const unquoted = yamlText.replace('"07:30"', "07:30");
    const reparsed = parseSpecYaml(unquoted);
    expect(reparsed.weekly_schedule[0]?.start_time).toBe("07:30");
  });

  it("parses legacy ../coherence-tracker v0.1.0 export bundles cleanly", () => {
    const legacyExport = {
      profile_id: "luis",
      schema_version: 6,
      exported_at: "2026-11-22T20:00:00Z",
      spec: {
        ...STARTER_SPEC,
        system_state: {
          cycle_id: "2026-Q4_LEGACY",
          start_date: "2026-11-18",
          end_date: "2027-02-18",
          weeks: 13,
          academic_load_hours_per_week: 15,
        },
      },
      daily_logs: [
        {
          log_date: "2026-11-18",
          habit_id: "HAB-01",
          status: "FULL",
          duration_min: 45,
          note: "",
          updated_at: "2026-11-18T19:00:00Z",
        },
      ],
      anti_goal_logs: [
        {
          log_date: "2026-11-18",
          anti_goal_id: "ANTI-01",
          breached: 0,
          note: "",
          updated_at: "2026-11-18T21:00:00Z",
        },
      ],
      weekly_reviews: [
        {
          week_id: "2026-W47",
          submitted_at: "2026-11-22T18:00:00Z",
          payload: {
            week_id: "2026-W47",
            habit_rates: [],
            diagnostics: [],
            master_exploration_note: "Interesting topic",
            selfcare_completed: true,
          },
        },
      ],
      system_patches: [],
    };

    expect(LegacyPrototypeExportSchema.safeParse(legacyExport).success).toBe(
      true,
    );
    expect(
      PrototypeImportPayloadSchema.safeParse({
        mode: "replace_all",
        bundle: legacyExport,
      }).success,
    ).toBe(true);
  });

  it("supports minimal habits without design fields, 0m duration, 0 anti-goals, and createDynamicStarterSpec", () => {
    const minimalSpec = SystemSpecSchema.parse({
      ...STARTER_SPEC,
      anti_goals: [],
      atomic_habits: [
        {
          id: "HAB-01",
          name: "Daily Walk",
          parent_kr: "KR 1.1",
          duration_min: 0,
          weekly_target_days: 5,
        },
      ],
      system_state: {
        ...STARTER_SPEC.system_state,
        primary_invariant: undefined,
      },
    });
    expect(minimalSpec.anti_goals).toEqual([]);
    expect(minimalSpec.atomic_habits[0]).toEqual({
      id: "HAB-01",
      name: "Daily Walk",
      parent_kr: "KR 1.1",
      trigger: "",
      action: "",
      duration_min: 0,
      mve: "",
      weekly_target_days: 5,
      friction_design: "",
    });

    const specWithSimpleAntiGoal = SystemSpecSchema.parse({
      ...minimalSpec,
      anti_goals: [{ id: "ANTI-01", target: "No late snacks" }],
    });
    expect(specWithSimpleAntiGoal.anti_goals[0]?.rule).toBe("");

    const dynamicSpec = createDynamicStarterSpec("2026-11-30");
    expect(SystemSpecSchema.safeParse(dynamicSpec).success).toBe(true);
    expect(dynamicSpec.system_state.cycle_id).toBe("STARTER-Q1");
    expect(dynamicSpec.system_state.start_date).toBe("2026-11-30");
    expect(dynamicSpec.system_state.end_date).toBe("2027-02-28");
  });
});
