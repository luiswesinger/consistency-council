import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { z } from "zod";

export const ExecutionStatusSchema = z.enum(["FULL", "MVE", "MISSED"]);
export type ExecutionStatus = z.infer<typeof ExecutionStatusSchema>;

export const RootCauseSchema = z.enum([
  "FRICTION",
  "ENERGY_COLLISION",
  "GOAL_CONFLICT",
]);
export type RootCause = z.infer<typeof RootCauseSchema>;

export const PatchStatusSchema = z.enum(["OPEN", "APPLIED", "VERIFIED"]);
export type PatchStatus = z.infer<typeof PatchStatusSchema>;

export const DayOfWeekSchema = z.enum([
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN",
]);
export type DayOfWeek = z.infer<typeof DayOfWeekSchema>;

export const BlockCategorySchema = z.enum([
  "DEEP_WORK",
  "ACADEMIC",
  "PHYSICAL",
  "LANGUAGE",
  "RECOVERY",
]);
export type BlockCategory = z.infer<typeof BlockCategorySchema>;

export const EnergyLevelSchema = z.enum(["HIGH", "MEDIUM", "LOW"]);
export type EnergyLevel = z.infer<typeof EnergyLevelSchema>;

function isValidIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parts = value.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date")
  .refine(isValidIsoCalendarDate, "Invalid calendar date");
export type IsoDate = z.infer<typeof IsoDateSchema>;

export const TimeHhmmSchema = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Expected HH:MM 24h time");
export type TimeHhmm = z.infer<typeof TimeHhmmSchema>;

export function timeToMinutes(hhmm: string): number {
  const parts = hhmm.split(":");
  const hours = Number(parts[0] ?? 0);
  const minutes = Number(parts[1] ?? 0);
  return hours * 60 + minutes;
}

export const PrimaryInvariantConfigSchema = z
  .object({
    label: z.string().min(2).max(60),
    habit_id: z.string().regex(/^HAB-\d+$/),
    min_weekly: z.number().int().min(1).max(14),
    target_weekly: z.number().int().min(1).max(14),
  })
  .superRefine((val, ctx) => {
    if (val.target_weekly < val.min_weekly) {
      ctx.addIssue({
        code: "custom",
        path: ["target_weekly"],
        message: "primary_invariant.target_weekly must be >= min_weekly.",
      });
    }
  });
export type PrimaryInvariantConfig = z.infer<
  typeof PrimaryInvariantConfigSchema
>;

export const SystemStateSchema = z
  .object({
    cycle_id: z.string().min(3).max(80),
    start_date: IsoDateSchema,
    end_date: IsoDateSchema,
    weeks: z.number().int().gt(0).max(104),
    weekly_load_hours: z.number().int().min(0).max(80).optional(),
    academic_load_hours_per_week: z.number().int().min(0).max(80).optional(),
    primary_invariant: PrimaryInvariantConfigSchema.optional(),
  })
  .superRefine((val, ctx) => {
    if (val.end_date <= val.start_date) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "system_state.end_date must be after start_date.",
      });
    }
  });
export type SystemState = z.infer<typeof SystemStateSchema>;

export const InvariantSchema = z.object({
  id: z.string().regex(/^INV-\d+$/),
  title: z.string().min(2).max(120),
  rule: z.string().min(5).max(500),
});
export type Invariant = z.infer<typeof InvariantSchema>;

export const VisionItemSchema = z.object({
  id: z.string().regex(/^VIS-\d+$/),
  domain: z.string().min(2).max(120),
  target: z.string().min(5).max(500),
});
export type VisionItem = z.infer<typeof VisionItemSchema>;

export const AntiGoalSchema = z.object({
  id: z.string().regex(/^ANTI-\d+$/),
  target: z.string().min(2).max(120),
  rule: z.string().max(500).default(""),
});
export type AntiGoal = z.infer<typeof AntiGoalSchema>;

export const KeyResultSchema = z.object({
  id: z.string().regex(/^KR \d+\.\d+$/),
  title: z.string().min(3).max(200),
  target_90d: z.number().int().gt(0).max(10000),
  weekly_target: z.number().int().gt(0).max(100),
  unit: z.string().min(1).max(40),
});
export type KeyResult = z.infer<typeof KeyResultSchema>;

export const ObjectiveSchema = z.object({
  id: z.string().regex(/^O\d+$/),
  title: z.string().min(3).max(200),
  priority: z.number().int().min(1).max(20),
  parent_vision: z.string().regex(/^VIS-\d+$/),
  key_results: z.array(KeyResultSchema).min(1),
});
export type Objective = z.infer<typeof ObjectiveSchema>;

export const WeeklyBlockSchema = z
  .object({
    id: z.string().regex(/^BLK-\d+$/),
    day: DayOfWeekSchema,
    start_time: TimeHhmmSchema,
    end_time: TimeHhmmSchema,
    title: z.string().min(2).max(160),
    parent_kr: z.string().regex(/^KR \d+\.\d+$/),
    category: BlockCategorySchema,
    energy_level: EnergyLevelSchema,
  })
  .superRefine((blk, ctx) => {
    const duration =
      timeToMinutes(blk.end_time) - timeToMinutes(blk.start_time);
    if (duration < 15) {
      ctx.addIssue({
        code: "custom",
        path: ["end_time"],
        message: `Block '${blk.id}': minimum duration is 15 minutes (got ${duration}m).`,
      });
    }
  });
export type WeeklyBlock = z.infer<typeof WeeklyBlockSchema>;

export const AtomicHabitSchema = z.object({
  id: z.string().regex(/^HAB-\d+$/),
  name: z.string().min(2).max(120),
  parent_kr: z.string().regex(/^KR \d+\.\d+$/),
  trigger: z.string().max(400).default(""),
  action: z.string().max(400).default(""),
  duration_min: z.number().int().min(0).max(480),
  mve: z.string().max(300).default(""),
  weekly_target_days: z.number().int().min(1).max(7),
  friction_design: z.string().max(400).default(""),
});
export type AtomicHabit = z.infer<typeof AtomicHabitSchema>;

function assertUniqueIds(
  items: readonly { id: string }[],
  label: string,
  basePath: (string | number)[],
  ctx: z.RefinementCtx,
): void {
  const seen = new Set<string>();
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item) continue;
    if (seen.has(item.id)) {
      ctx.addIssue({
        code: "custom",
        path: [...basePath, i, "id"],
        message: `Duplicate ${label} id '${item.id}'.`,
      });
    }
    seen.add(item.id);
  }
}

export const SystemSpecSchema = z
  .object({
    schema_version: z.enum(["1.0", "2.0"]).default("2.0"),
    system_state: SystemStateSchema,
    layer_1_invariants: z.array(InvariantSchema).min(1),
    layer_2_vision: z.array(VisionItemSchema).min(1),
    anti_goals: z.array(AntiGoalSchema).default([]),
    objectives: z.array(ObjectiveSchema).min(1),
    weekly_schedule: z.array(WeeklyBlockSchema).default([]),
    atomic_habits: z.array(AtomicHabitSchema).min(1),
  })
  .superRefine((spec, ctx) => {
    assertUniqueIds(
      spec.layer_1_invariants,
      "invariant",
      ["layer_1_invariants"],
      ctx,
    );
    assertUniqueIds(spec.layer_2_vision, "vision", ["layer_2_vision"], ctx);
    assertUniqueIds(spec.anti_goals, "anti_goal", ["anti_goals"], ctx);
    assertUniqueIds(spec.objectives, "objective", ["objectives"], ctx);
    assertUniqueIds(
      spec.weekly_schedule,
      "weekly_block",
      ["weekly_schedule"],
      ctx,
    );
    assertUniqueIds(spec.atomic_habits, "habit", ["atomic_habits"], ctx);

    const visionIds = new Set(spec.layer_2_vision.map((v) => v.id));
    const krIds = new Set<string>();

    for (let oi = 0; oi < spec.objectives.length; oi += 1) {
      const obj = spec.objectives[oi];
      if (!obj) continue;
      if (!visionIds.has(obj.parent_vision)) {
        ctx.addIssue({
          code: "custom",
          path: ["objectives", oi, "parent_vision"],
          message: `Objective '${obj.id}' references unknown parent_vision '${obj.parent_vision}'.`,
        });
      }
      for (let ki = 0; ki < obj.key_results.length; ki += 1) {
        const kr = obj.key_results[ki];
        if (!kr) continue;
        if (krIds.has(kr.id)) {
          ctx.addIssue({
            code: "custom",
            path: ["objectives", oi, "key_results", ki, "id"],
            message: `Duplicate Key Result id '${kr.id}'.`,
          });
        }
        krIds.add(kr.id);
      }
    }

    const habitIds = new Set<string>();
    for (let hi = 0; hi < spec.atomic_habits.length; hi += 1) {
      const habit = spec.atomic_habits[hi];
      if (!habit) continue;
      habitIds.add(habit.id);
      if (!krIds.has(habit.parent_kr)) {
        ctx.addIssue({
          code: "custom",
          path: ["atomic_habits", hi, "parent_kr"],
          message: `Orphaned habit '${habit.id}' (${habit.name}): parent_kr '${habit.parent_kr}' does not exist in any Objective Key Result.`,
        });
      }
    }

    if (
      spec.system_state.primary_invariant &&
      !habitIds.has(spec.system_state.primary_invariant.habit_id)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["system_state", "primary_invariant", "habit_id"],
        message: `Primary invariant references unknown habit '${spec.system_state.primary_invariant.habit_id}'.`,
      });
    }

    const byDay = new Map<DayOfWeek, WeeklyBlock[]>();
    for (let bi = 0; bi < spec.weekly_schedule.length; bi += 1) {
      const blk = spec.weekly_schedule[bi];
      if (!blk) continue;
      if (!krIds.has(blk.parent_kr)) {
        ctx.addIssue({
          code: "custom",
          path: ["weekly_schedule", bi, "parent_kr"],
          message: `Orphaned weekly block '${blk.id}' (${blk.title}): parent_kr '${blk.parent_kr}' does not exist in any Objective Key Result.`,
        });
      }
      const list = byDay.get(blk.day) ?? [];
      list.push(blk);
      byDay.set(blk.day, list);
    }

    for (const [day, blocks] of byDay.entries()) {
      const ordered = [...blocks].sort(
        (a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time),
      );
      for (let i = 1; i < ordered.length; i += 1) {
        const prev = ordered[i - 1];
        const curr = ordered[i];
        if (!prev || !curr) continue;
        const prevEnd = timeToMinutes(prev.end_time);
        const currStart = timeToMinutes(curr.start_time);

        if (currStart < prevEnd) {
          ctx.addIssue({
            code: "custom",
            path: ["weekly_schedule"],
            message: `Schedule overlap on ${day}: '${prev.id}' (${prev.start_time}-${prev.end_time}) overlaps with '${curr.id}' (${curr.start_time}-${curr.end_time}).`,
          });
        }

        if (
          prev.category === "PHYSICAL" &&
          prev.energy_level === "HIGH" &&
          curr.category === "DEEP_WORK" &&
          curr.energy_level === "HIGH" &&
          currStart - prevEnd < 15
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["weekly_schedule"],
            message: `Orthogonality violation on ${day}: HIGH-energy DEEP_WORK '${curr.id}' immediately follows HIGH-energy PHYSICAL '${prev.id}' without >= 15m recovery.`,
          });
        }
      }
    }
  });
export type SystemSpec = z.infer<typeof SystemSpecSchema>;

export function parseSpecYaml(rawYaml: string): SystemSpec {
  const parsed: unknown = parseYaml(rawYaml, { version: "1.2" });
  return SystemSpecSchema.parse(parsed);
}

export function stringifySpecYaml(spec: SystemSpec): string {
  return stringifyYaml(spec, { version: "1.2", lineWidth: 100 });
}
