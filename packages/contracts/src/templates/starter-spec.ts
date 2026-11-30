import type { IsoDate, SystemSpec } from "../domain/spec.schema.js";

function shiftUtcIsoDate(isoDate: IsoDate, deltaDays: number): IsoDate {
  const [yStr, mStr, dStr] = isoDate.split("-");
  const y = Number(yStr ?? 2026);
  const m = Number(mStr ?? 1);
  const d = Number(dStr ?? 1);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = String(dt.getUTCFullYear()).padStart(4, "0");
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const STARTER_SPEC: SystemSpec = {
  schema_version: "2.0",
  system_state: {
    cycle_id: "STARTER-Q1",
    start_date: "2026-01-01",
    end_date: "2026-03-31",
    weeks: 13,
    weekly_load_hours: 40,
    primary_invariant: {
      label: "Movement",
      habit_id: "HAB-01",
      min_weekly: 2,
      target_weekly: 3,
    },
  },
  layer_1_invariants: [
    {
      id: "INV-1",
      title: "Movement Baseline",
      rule: "Complete at least 2 workouts per week, even during busy weeks.",
    },
    {
      id: "INV-2",
      title: "Weekly Review",
      rule: "Review weekly completion every Sunday and patch anything below 70%.",
    },
  ],
  layer_2_vision: [
    {
      id: "VIS-1",
      domain: "Health & Energy",
      target:
        "Stay active, build consistent strength, and protect daily recovery.",
    },
    {
      id: "VIS-2",
      domain: "Learning & Focus",
      target: "Build steady deep-work and reading habits without burnout.",
    },
  ],
  anti_goals: [
    {
      id: "ANTI-01",
      target: "Mindless Scrolling",
      rule: "Keep recreational weekday scrolling under 20 minutes per day.",
    },
    {
      id: "ANTI-02",
      target: "Late-Night Screens",
      rule: "No stimulating screens during the final 30 minutes before sleep.",
    },
  ],
  objectives: [
    {
      id: "O1",
      title: "Health & Energy",
      priority: 1,
      parent_vision: "VIS-1",
      key_results: [
        {
          id: "KR 1.1",
          title: "Complete 3 workouts per week",
          target_90d: 36,
          weekly_target: 3,
          unit: "sessions",
        },
        {
          id: "KR 1.2",
          title: "Daily 20-minute outdoor walk",
          target_90d: 75,
          weekly_target: 6,
          unit: "days",
        },
      ],
    },
    {
      id: "O2",
      title: "Learning & Reading",
      priority: 2,
      parent_vision: "VIS-2",
      key_results: [
        {
          id: "KR 2.1",
          title: "Read for 20 minutes",
          target_90d: 65,
          weekly_target: 5,
          unit: "days",
        },
        {
          id: "KR 2.2",
          title: "Focused skill practice",
          target_90d: 36,
          weekly_target: 3,
          unit: "sessions",
        },
      ],
    },
    {
      id: "O3",
      title: "Clarity & Recovery",
      priority: 3,
      parent_vision: "VIS-1",
      key_results: [
        {
          id: "KR 3.1",
          title: "Sunday weekly review & reset",
          target_90d: 12,
          weekly_target: 1,
          unit: "weeks",
        },
      ],
    },
  ],
  weekly_schedule: [
    {
      id: "BLK-01",
      day: "MON",
      start_time: "07:30",
      end_time: "08:00",
      title: "Morning Walk",
      parent_kr: "KR 1.2",
      category: "PHYSICAL",
      energy_level: "LOW",
    },
    {
      id: "BLK-02",
      day: "MON",
      start_time: "18:00",
      end_time: "19:00",
      title: "Workout",
      parent_kr: "KR 1.1",
      category: "PHYSICAL",
      energy_level: "HIGH",
    },
    {
      id: "BLK-03",
      day: "TUE",
      start_time: "19:00",
      end_time: "20:00",
      title: "Skill Practice",
      parent_kr: "KR 2.2",
      category: "DEEP_WORK",
      energy_level: "MEDIUM",
    },
    {
      id: "BLK-04",
      day: "SUN",
      start_time: "18:00",
      end_time: "18:30",
      title: "Weekly Review",
      parent_kr: "KR 3.1",
      category: "DEEP_WORK",
      energy_level: "MEDIUM",
    },
  ],
  atomic_habits: [
    {
      id: "HAB-01",
      name: "Workout",
      parent_kr: "KR 1.1",
      trigger: "After finishing work on Mon/Wed/Fri",
      action: "Change into workout clothes and train for 45 minutes.",
      duration_min: 45,
      mve: "15 minutes of bodyweight movement at home",
      weekly_target_days: 3,
      friction_design: "Pack workout gear the evening before.",
    },
    {
      id: "HAB-02",
      name: "Daily Walk",
      parent_kr: "KR 1.2",
      trigger: "Right after lunch",
      action: "Walk outside for 20 minutes without phone scrolling.",
      duration_min: 20,
      mve: "10 minutes around the block",
      weekly_target_days: 6,
      friction_design: "Keep walking shoes ready by the door.",
    },
    {
      id: "HAB-03",
      name: "Read Book",
      parent_kr: "KR 2.1",
      trigger: "When getting into bed",
      action: "Read a physical book or e-reader for 20 minutes.",
      duration_min: 20,
      mve: "Read 2 pages",
      weekly_target_days: 5,
      friction_design: "Leave book on pillow and charge phone elsewhere.",
    },
    {
      id: "HAB-04",
      name: "Skill Practice",
      parent_kr: "KR 2.2",
      trigger: "At 19:00 on scheduled focus days",
      action: "Practice one focused topic for 45 minutes.",
      duration_min: 45,
      mve: "10 minutes of review notes",
      weekly_target_days: 3,
      friction_design: "Keep workspace clear with next task noted.",
    },
    {
      id: "HAB-05",
      name: "Weekly Review",
      parent_kr: "KR 3.1",
      trigger: "Sunday at 18:00",
      action:
        "Review weekly habit rates and create system patches if below 70%.",
      duration_min: 20,
      mve: "Check rates and write one adjustment",
      weekly_target_days: 1,
      friction_design: "Recurring Sunday calendar reminder.",
    },
  ],
};

export function createDynamicStarterSpec(startDateIso?: IsoDate): SystemSpec {
  const startDate = startDateIso ?? new Date().toISOString().slice(0, 10);
  const cloned = structuredClone(STARTER_SPEC);
  return {
    ...cloned,
    system_state: {
      ...cloned.system_state,
      start_date: startDate,
      end_date: shiftUtcIsoDate(startDate, 90),
    },
  };
}
