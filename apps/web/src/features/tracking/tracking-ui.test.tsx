import {
  type AuthUser,
  type GetDailyResponse,
  type GetWeeklyTelemetryResponse,
  type KeyResult,
  STARTER_SPEC,
  type WeeklyBlock,
} from "@coherence/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTH_QUERY_KEYS } from "../auth/use-auth.js";
import { AntiGoalLiquidSwitch, TodayView } from "./TodayView.js";
import { BlockModal, HabitModal } from "./TrackingModals.js";
import { getTrackingCopy } from "./tracking-i18n.js";
import { TRACKING_QUERY_KEYS } from "./use-tracking.js";
import { WeeklyReviewView } from "./WeeklyReviewView.js";
import { WeekScheduleView } from "./WeekScheduleView.js";

function makeTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Number.POSITIVE_INFINITY,
      },
    },
  });
}

function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: "user-1",
    username: "alex",
    email: "alex@example.com",
    displayName: "Alex Rivera",
    role: "member",
    timezone: "Europe/Berlin",
    locale: "de",
    isActive: true,
    createdAt: "2026-01-15T10:00:00.000Z",
    ...overrides,
  };
}

function makeDailyResponse(logDate: string, weekId: string): GetDailyResponse {
  return {
    date: logDate,
    weekId,
    habits: STARTER_SPEC.atomic_habits.map((h, idx) => ({
      ...h,
      todayStatus: idx === 0 ? "FULL" : null,
      todayDurationMin: idx === 0 ? h.duration_min : null,
      todayNote: "",
      streak: idx === 0 ? 4 : 0,
      weekDays:
        idx === 0
          ? ["FULL", "MVE", "FULL", null, null, null, null]
          : ["MISSED", null, null, null, null, null, null],
    })),
    antiGoals: STARTER_SPEC.anti_goals.map((ag, idx) => ({
      ...ag,
      breachedToday: idx === 0,
    })),
    weeklySummary: {
      weekId,
      startDate: weekId === "2026-W10" ? "2026-03-02" : "2026-03-09",
      endDate: weekId === "2026-W10" ? "2026-03-08" : "2026-03-15",
      averageRatePct: 75,
      primaryInvariant: {
        habitId: STARTER_SPEC.atomic_habits[0]?.id ?? "HAB-01",
        label: STARTER_SPEC.atomic_habits[0]?.name ?? "Core Habit",
        completedCount: 3,
        targetWeekly: 5,
        minWeekly: 4,
        invariantOk: false,
      },
      antiGoalBreaches: 1,
      habitRates: STARTER_SPEC.atomic_habits.map((h) => ({
        habitId: h.id,
        name: h.name,
        parentKr: h.parent_kr,
        completedCount: 3,
        fullCount: 2,
        mveCount: 1,
        targetDays: h.weekly_target_days,
        ratePct: 75,
        needsDebug: false,
      })),
    },
  };
}

describe("Node SSR (renderToStaticMarkup) for M5 tracking UI polish", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders TodayView with kebab menu (no inline Edit/Delete buttons) and AntiGoalLiquidSwitch", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-11T10:30:00.000Z"));

    const copy = getTrackingCopy("de");
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "de" }));
    queryClient.setQueryData(TRACKING_QUERY_KEYS.spec, {
      spec: STARTER_SPEC,
      version: 1,
      updatedAt: "2026-03-01T10:00:00.000Z",
    });
    queryClient.setQueryData(
      TRACKING_QUERY_KEYS.daily("2026-03-11"),
      makeDailyResponse("2026-03-11", "2026-W11"),
    );
    queryClient.setQueryData(TRACKING_QUERY_KEYS.patches, []);

    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(TodayView),
      ),
    );

    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain(copy.today.habitOptions);
    expect(html).not.toContain(`>${copy.common.edit}<`);
    expect(html).not.toContain(`>${copy.common.delete}<`);
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain("2026-03-11 · 2026-W11");

    const cleanSwitchHtml = renderToStaticMarkup(
      createElement(AntiGoalLiquidSwitch, {
        breached: false,
        cleanLabel: copy.today.antiGoalClean,
        breachLabel: copy.today.antiGoalBreach,
        ariaLabel: "Toggle anti-goal",
        onToggle: () => {},
      }),
    );
    expect(cleanSwitchHtml).toContain('role="switch"');
    expect(cleanSwitchHtml).toContain('aria-checked="false"');
    expect(cleanSwitchHtml).toContain("is-clean");

    const breachSwitchHtml = renderToStaticMarkup(
      createElement(AntiGoalLiquidSwitch, {
        breached: true,
        cleanLabel: copy.today.antiGoalClean,
        breachLabel: copy.today.antiGoalBreach,
        ariaLabel: "Toggle anti-goal",
        onToggle: () => {},
      }),
    );
    expect(breachSwitchHtml).toContain('aria-checked="true"');
    expect(breachSwitchHtml).toContain("is-breach");
  });

  it("renders WeekScheduleView with week nav, dimmed past days, Now line, status pills, and historical auto-unlock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-11T10:30:00.000Z")); // Wed 11:30 CET

    const copy = getTrackingCopy("en");
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "en" }));
    queryClient.setQueryData(TRACKING_QUERY_KEYS.spec, {
      spec: STARTER_SPEC,
      version: 1,
      updatedAt: "2026-03-01T10:00:00.000Z",
    });
    queryClient.setQueryData(
      TRACKING_QUERY_KEYS.daily("2026-03-11"),
      makeDailyResponse("2026-03-11", "2026-W11"),
    );
    queryClient.setQueryData(
      TRACKING_QUERY_KEYS.daily("2026-03-02"),
      makeDailyResponse("2026-03-02", "2026-W10"),
    );

    const currentWeekHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeekScheduleView),
      ),
    );

    expect(currentWeekHtml).toContain("2026-W11");
    expect(currentWeekHtml).toContain(copy.week.prevWeek);
    expect(currentWeekHtml).toContain(copy.week.nextWeek);
    expect(currentWeekHtml).toContain(copy.week.scheduledLoad);
    expect(currentWeekHtml).toContain('data-now-line="true"');
    expect(currentWeekHtml).toContain('aria-orientation="horizontal"');
    // MON & TUE (2026-03-09, 2026-03-10) are past -> locked & dimmed; WED..SUN unlocked -> 2 locked headers, 5 unlocked
    expect(currentWeekHtml.match(/data-day-locked="true"/g)?.length ?? 0).toBe(
      2,
    );
    expect(currentWeekHtml.match(/data-day-locked="false"/g)?.length ?? 0).toBe(
      5,
    );
    expect(currentWeekHtml).toContain(copy.week.unlockPastDay);

    const pastWeekHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeekScheduleView, { initialWeekId: "2026-W10" }),
      ),
    );

    expect(pastWeekHtml).toContain("2026-W10");
    expect(pastWeekHtml).toContain(copy.week.currentWeek);
    expect(pastWeekHtml).toContain(copy.week.historicalUnlockedBanner);
    expect(pastWeekHtml.match(/data-day-locked="true"/g)?.length ?? 0).toBe(0);
    expect(pastWeekHtml.match(/data-day-locked="false"/g)?.length ?? 0).toBe(7);
  });

  it("renders WeeklyReviewView with styled Liquid-Glass recovery toggle card and sr-only checkbox", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-11T10:30:00.000Z"));

    const copy = getTrackingCopy("de");
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "de" }));
    const telemetry: GetWeeklyTelemetryResponse = makeDailyResponse(
      "2026-03-11",
      "2026-W11",
    ).weeklySummary;
    queryClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyTelemetry("2026-W11"),
      telemetry,
    );
    queryClient.setQueryData(TRACKING_QUERY_KEYS.weeklyReviews, []);
    queryClient.setQueryData(TRACKING_QUERY_KEYS.patches, []);

    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView),
      ),
    );

    expect(html).toContain('type="checkbox"');
    expect(html).toContain("sr-only peer");
    expect(html).toContain(copy.review.recoveryLabel);
    expect(html).toContain(copy.review.recoveryDoneHint);
  });

  it("renders HabitModal with overflow-x-hidden, full-width truncated KR select, duration range slider & presets, and 1-7 segmented buttons", () => {
    const copy = getTrackingCopy("de");
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "de" }));

    const longKrs: KeyResult[] = [
      {
        id: "KR 1.1",
        title:
          "Sehr langer Key Result Titel mit mehr als einhundertzwanzig Zeichen um horizontales Überlaufen im Modal sicher zu verhindern und abzuschneiden",
        target_90d: 90,
        weekly_target: 5,
        unit: "sessions",
      },
    ];

    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(HabitModal, {
          open: true,
          mode: "edit",
          initialHabit: STARTER_SPEC.atomic_habits[0] ?? {
            id: "HAB-01",
            name: "Focus",
            parent_kr: "KR 1.1",
            trigger: "Morning",
            action: "Start timer",
            duration_min: 30,
            mve: "5 min",
            weekly_target_days: 5,
            friction_design: "Desk clean",
          },
          keyResults: longKrs,
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
        }),
      ),
    );

    expect(html).toContain("overflow-x-hidden");
    expect(html).toContain("w-full min-w-0 max-w-full truncate");
    expect(html).toContain('type="range"');
    expect(html).toContain('min="5"');
    expect(html).toContain('max="180"');
    expect(html).toContain('step="5"');
    expect(html).toContain("modern-slider");
    expect(html).toContain("15m");
    expect(html).toContain("120m");
    expect(html).toContain("aria-pressed");
    expect(html).toContain(copy.modals.habitDurationLabel);

    const sampleBlock: WeeklyBlock = STARTER_SPEC.weekly_schedule[0] ?? {
      id: "BLK-01",
      day: "MON",
      start_time: "09:00",
      end_time: "10:00",
      title: "Deep Work",
      parent_kr: "KR 1.1",
      category: "DEEP_WORK",
      energy_level: "HIGH",
    };
    const blockEditHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(BlockModal, {
          open: true,
          mode: "edit",
          initialBlock: sampleBlock,
          allBlocks: [sampleBlock],
          keyResults: longKrs,
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
          onDelete: () => {},
          onDuplicate: () => {},
        }),
      ),
    );
    expect(blockEditHtml).toContain(copy.modals.duplicateBlock);
    expect(blockEditHtml).toContain("w-full min-w-0 max-w-full truncate");
  });
});
