import {
  type AuthUser,
  type GetDailyResponse,
  type GetWeeklyReviewReportResponse,
  type GetWeeklyTelemetryResponse,
  type KeyResult,
  type Locale,
  LocaleSchema,
  STARTER_SPEC,
  type SystemPatchItem,
  type WeeklyBlock,
  type WeeklyReviewRecord,
} from "@coherence/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTH_QUERY_KEYS } from "../auth/use-auth.js";
import { CoherenceTreeView } from "./CoherenceTreeView.js";
import { OnboardingModal } from "./OnboardingModal.js";
import { AntiGoalLiquidSwitch, TodayView } from "./TodayView.js";
import {
  AntiGoalModal,
  BlockModal,
  CalendarPopover,
  HabitModal,
  PrimaryInvariantModal,
} from "./TrackingModals.js";
import { DAY_LABELS, getTrackingCopy } from "./tracking-i18n.js";
import { TRACKING_QUERY_KEYS } from "./use-tracking.js";
import { WeeklyReviewView } from "./WeeklyReviewView.js";
import { WeekScheduleView } from "./WeekScheduleView.js";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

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
      todayIsAutoMissed: false,
      streak: idx === 0 ? 4 : 0,
      weekDays:
        idx === 0
          ? ["FULL", "MVE", "FULL", null, null, null, null]
          : ["MISSED", null, null, null, null, null, null],
    })),
    antiGoals: STARTER_SPEC.anti_goals.map((ag, idx) => ({
      ...ag,
      breachedToday: idx === 0,
      todayNote: idx === 0 ? "Watched videos late" : "",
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

    const standardHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView, { initialStep: 3 }),
      ),
    );
    expect(standardHtml).not.toContain(copy.review.recoveryLabel);

    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView, {
          initialStep: 3,
          initialAdvancedMode: true,
        }),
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
    expect(html).toContain('data-habit-advanced="true"');
    expect(html).toContain(escapeHtml(copy.modals.habitAdvancedToggle));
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

    const addMinimalHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(HabitModal, {
          open: true,
          mode: "add",
          initialHabit: {
            id: "HAB-99",
            name: "",
            parent_kr: "KR 1.1",
            trigger: "",
            action: "",
            duration_min: 0,
            mve: "",
            weekly_target_days: 5,
            friction_design: "",
          },
          keyResults: longKrs,
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
        }),
      ),
    );
    expect(addMinimalHtml).toContain('data-habit-advanced="true"');
    expect(addMinimalHtml).toContain(copy.modals.habitDurationOptionalToggle);
    expect(addMinimalHtml).not.toContain('type="range"');

    const antiGoalHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(AntiGoalModal, {
          open: true,
          mode: "add",
          initialAntiGoal: {
            id: "ANTI-99",
            target: "",
            rule: "",
          },
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
        }),
      ),
    );
    expect(antiGoalHtml).toContain(copy.modals.antiGoalAddTitle);
    expect(antiGoalHtml).toContain(copy.modals.antiGoalTargetLabel);
    expect(antiGoalHtml).toContain(copy.modals.antiGoalRuleLabel);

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

  it("renders M3 TodayView top quick bar, 3-card KPI strip, decluttered metadata, retroactive banner, auto-missed note clearing, day-jump dots, and disabled future days", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-11T10:30:00.000Z"));

    for (const locale of LocaleSchema.options satisfies readonly Locale[]) {
      const copy = getTrackingCopy(locale);
      const labels = DAY_LABELS[locale];
      const queryClient = makeTestQueryClient();
      queryClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale }));
      queryClient.setQueryData(TRACKING_QUERY_KEYS.spec, {
        spec: STARTER_SPEC,
        version: 1,
        updatedAt: "2026-03-01T10:00:00.000Z",
      });
      const baseDaily = makeDailyResponse("2026-03-11", "2026-W11");
      const minimalDaily: GetDailyResponse = {
        ...baseDaily,
        habits: baseDaily.habits.map((h, idx) =>
          idx === 1
            ? {
                ...h,
                trigger: "",
                action: "",
                mve: "",
                friction_design: "",
                duration_min: 0,
              }
            : h,
        ),
      };
      queryClient.setQueryData(
        TRACKING_QUERY_KEYS.daily("2026-03-11"),
        minimalDaily,
      );
      queryClient.setQueryData(TRACKING_QUERY_KEYS.patches, []);

      const todayHtml = renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(TodayView),
        ),
      );

      // Standard Mode: 2-card KPI strip (Today Progress + Weekly Rate), flat habit list without technical IDs, Anti-Goal CRUD
      expect(todayHtml).toContain("grid-cols-1");
      expect(todayHtml).toContain("min-w-0");
      expect(todayHtml).toContain("grid-cols-2");
      expect(todayHtml).not.toContain("sm:grid-cols-3");
      expect(todayHtml).toContain(escapeHtml(copy.today.todayProgressLabel));
      expect(todayHtml).toContain("grid-cols-7");
      expect(todayHtml).toContain("grid-cols-3");
      expect(todayHtml).toContain("liquid-switch w-full sm:w-auto");
      expect(todayHtml).not.toContain("min-w-[180px]");
      expect(todayHtml).not.toContain(`>${copy.kpi.dateNav}<`);
      expect(todayHtml).not.toContain("HAB-01");
      // Top quick bar controls (Today button hidden when already on Today)
      const quickBarMatch = todayHtml.match(
        new RegExp(
          `<section aria-label="${escapeHtml(copy.today.quickBarLabel)}"[\\s\\S]*?</section>`,
        ),
      );
      const quickBarHtml = quickBarMatch?.[0] ?? "";
      expect(quickBarHtml).not.toBe("");
      expect(quickBarHtml).toContain(copy.today.yesterdayBtn);
      expect(quickBarHtml).not.toContain(`>${copy.common.todayBtn}<`);
      expect(quickBarHtml).toContain(copy.today.openCalendar);
      expect(todayHtml).toContain(`${copy.today.todayShort} ·`);
      expect(todayHtml).toContain("2026-03-11 · 2026-W11");
      expect(todayHtml).toContain(escapeHtml(copy.today.addAntiGoal));
      expect(todayHtml).toContain(escapeHtml(copy.today.antiGoalOptions));
      // Next-day arrow disabled on today (2026-03-11) & future quick-bar days disabled
      expect(todayHtml).toMatch(
        new RegExp(
          `<button[^>]*disabled=""[^>]*aria-label="${copy.today.nextDay}"|<button[^>]*aria-label="${copy.today.nextDay}"[^>]*disabled=""`,
        ),
      );
      expect(todayHtml).toContain("(2026-03-12)");
      // No retroactive role="status" banner when today is active
      expect(todayHtml).not.toContain('role="status"');
      // Calendar popover trigger present, no inline weekday status popover
      expect(todayHtml).toContain('aria-haspopup="dialog"');
      expect(todayHtml).not.toContain("data-weekday-popover");
      // Full-day jump weekday buttons with aria-pressed & disabled future days (Thu 2026-03-12..Sun 2026-03-15)
      expect(todayHtml).toContain(`>${labels[0]}<`);
      expect(todayHtml).toContain('aria-pressed="true"');
      expect(todayHtml).toMatch(
        /disabled=""[^>]*aria-label="[^"]*\(2026-03-12\)|aria-label="[^"]*\(2026-03-12\)[^"]*"[^>]*disabled=""/,
      );
      expect(todayHtml).toContain(`>${copy.today.detailsToggle}<`);
      expect(todayHtml).toContain("border-0 bg-transparent");
      // Only habits with non-empty design fields render a Details toggle
      const detailsCount =
        todayHtml.match(new RegExp(`>${copy.today.detailsToggle}<`, "g"))
          ?.length ?? 0;
      expect(detailsCount).toBe(minimalDaily.habits.length - 1);
      // Breached anti-goal (index 0) renders inline breach-note input, clean anti-goal does not
      expect(todayHtml).toContain('value="Watched videos late"');
      expect(todayHtml).toContain(escapeHtml(copy.today.saveBreachNote));
      if (STARTER_SPEC.anti_goals[1]) {
        expect(todayHtml).not.toContain(
          escapeHtml(
            `${copy.today.antiGoalNoteLabel}: ${STARTER_SPEC.anti_goals[1].target}`,
          ),
        );
      }

      // Advanced Mode: restores 3-card KPI strip, priority Objective grouping, and technical IDs
      const advancedHtml = renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(TodayView, { initialAdvancedMode: true }),
        ),
      );
      expect(advancedHtml).toContain("sm:grid-cols-3");
      expect(advancedHtml).toContain("HAB-01");
      expect(advancedHtml).toContain("KR 1.1");
      expect(advancedHtml).toContain(`${copy.today.priorityPrefix}1`);
      expect(advancedHtml).not.toContain(escapeHtml(copy.kpi.openPatches));
    }

    // Retroactive date + auto-missed note clearing + Today quick-bar jump button shown
    const retroClient = makeTestQueryClient();
    const copyDe = getTrackingCopy("de");
    retroClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "de" }));
    retroClient.setQueryData(TRACKING_QUERY_KEYS.spec, {
      spec: STARTER_SPEC,
      version: 1,
      updatedAt: "2026-03-01T10:00:00.000Z",
    });
    const baseRetroDaily = makeDailyResponse("2026-03-10", "2026-W11");
    const retroDaily: GetDailyResponse = {
      ...baseRetroDaily,
      habits: baseRetroDaily.habits.map((h, idx) =>
        idx === 0
          ? {
              ...h,
              todayStatus: "MISSED",
              todayDurationMin: null,
              todayNote: "auto-missed",
              todayIsAutoMissed: true,
            }
          : h,
      ),
    };
    retroClient.setQueryData(
      TRACKING_QUERY_KEYS.daily("2026-03-10"),
      retroDaily,
    );
    retroClient.setQueryData(TRACKING_QUERY_KEYS.patches, []);

    const retroHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: retroClient },
        createElement(TodayView, {
          initialDate: "2026-03-10",
          initialExpandedNoteHabitId: "HAB-01",
        }),
      ),
    );
    expect(retroHtml).toContain('role="status"');
    expect(retroHtml).toContain(copyDe.today.retroactiveBannerPrefix);
    expect(retroHtml).toContain(copyDe.today.backToTodayBtn);
    expect(retroHtml).toContain(`>${copyDe.common.todayBtn}<`);
    expect(retroHtml).toContain("2026-03-10 · 2026-W11");
    expect(retroHtml).not.toContain('value="auto-missed"');
    expect(retroHtml).not.toContain("data-weekday-popover");

    // Mon-Wed desktop review nudge when weeklyReviews is loaded & previous week is unreviewed
    retroClient.setQueryData(
      TRACKING_QUERY_KEYS.daily("2026-03-11"),
      makeDailyResponse("2026-03-11", "2026-W11"),
    );
    retroClient.setQueryData(TRACKING_QUERY_KEYS.weeklyReviews, []);
    const nudgeDesktopHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: retroClient },
        createElement(TodayView, { initialIsMobile: false }),
      ),
    );
    expect(nudgeDesktopHtml).toContain('data-review-nudge="true"');
    expect(nudgeDesktopHtml).toContain(copyDe.today.reviewNudgeTitle);
    expect(nudgeDesktopHtml).toContain("(2026-W10)");

    const nudgeMobileHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: retroClient },
        createElement(TodayView, { initialIsMobile: true }),
      ),
    );
    expect(nudgeMobileHtml).not.toContain('data-review-nudge="true"');
  });

  it("renders M3 WeeklyReviewView 4-step wizard across Steps 1-4", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-11T10:30:00.000Z"));

    const copy = getTrackingCopy("de");
    const baseSummary = makeDailyResponse(
      "2026-03-11",
      "2026-W11",
    ).weeklySummary;
    const debugTelemetry: GetWeeklyTelemetryResponse = {
      ...baseSummary,
      averageRatePct: 62,
      habitRates: baseSummary.habitRates.map((hr, idx) =>
        idx === 0
          ? {
              ...hr,
              completedCount: 1,
              fullCount: 1,
              mveCount: 0,
              targetDays: 5,
              ratePct: 20,
              needsDebug: true,
            }
          : hr,
      ),
    };

    const patches: SystemPatchItem[] = [
      {
        id: 11,
        weekId: "2026-W11",
        habitId: "HAB-01",
        rootCause: "FRICTION",
        systemPatch: "Lay out gear next to desk before sleep.",
        status: "OPEN",
        createdAt: "2026-03-11T10:00:00Z",
        updatedAt: "2026-03-11T10:00:00Z",
      },
    ];
    const reviews: WeeklyReviewRecord[] = [
      {
        weekId: "2026-W11",
        submittedAt: "2026-03-11T10:05:00Z",
        payload: {
          weekId: "2026-W11",
          habitRates: debugTelemetry.habitRates,
          diagnostics: [
            {
              habitId: "HAB-01",
              rootCause: "FRICTION",
              systemPatch: "Lay out gear next to desk before sleep.",
            },
          ],
          skippedHabits: [],
          reflectionNote: "Protected morning block worked well.",
          recoveryCompleted: true,
        },
      },
    ];

    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "de" }));
    queryClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyTelemetry("2026-W11"),
      debugTelemetry,
    );
    queryClient.setQueryData(TRACKING_QUERY_KEYS.weeklyReviews, []);
    queryClient.setQueryData(TRACKING_QUERY_KEYS.patches, patches);

    // Step 1: Overview & stepper
    const step1Html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView, { initialStep: 1 }),
      ),
    );
    expect(step1Html).toContain(escapeHtml(copy.review.step1Title));
    expect(step1Html).toContain(escapeHtml(copy.review.step2Title));
    expect(step1Html).toContain(escapeHtml(copy.review.step3Title));
    expect(step1Html).toContain(escapeHtml(copy.review.step4Title));
    expect(step1Html).toContain(copy.review.nextStepBtn);
    expect(step1Html).toContain(escapeHtml(copy.review.habitsBelow70Label));

    // Step 2 (< 70% habit present): renders 1-click Root-Cause chips + mandatory text input + skip
    const step2DebugHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView, { initialStep: 2 }),
      ),
    );
    expect(step2DebugHtml).toContain(escapeHtml(copy.review.diagnosticsTitle));
    expect(step2DebugHtml).not.toContain("<select");
    expect(step2DebugHtml).toContain('data-root-cause-chip="FRICTION"');
    expect(step2DebugHtml).toContain('aria-pressed="true"');
    expect(step2DebugHtml).toContain('type="text"');
    expect(step2DebugHtml).toContain(escapeHtml(copy.review.systemPatchMinLen));
    expect(step2DebugHtml).toContain('data-skip-habit="HAB-01"');
    expect(step2DebugHtml).toContain(escapeHtml(copy.review.skipHabitBtn));

    // Step 1 with all >= 70%: stepper collapses to 3 steps and omits Step 2
    const healthyClient = makeTestQueryClient();
    healthyClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "de" }));
    healthyClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyTelemetry("2026-W11"),
      baseSummary,
    );
    healthyClient.setQueryData(TRACKING_QUERY_KEYS.weeklyReviews, []);
    healthyClient.setQueryData(TRACKING_QUERY_KEYS.patches, []);

    const step1HealthyHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: healthyClient },
        createElement(WeeklyReviewView, { initialStep: 1 }),
      ),
    );
    expect(step1HealthyHtml).toContain("grid-cols-3");
    expect(step1HealthyHtml).not.toContain(escapeHtml(copy.review.step2Title));

    // Step 2 (all >= 70%): renders confirmation and 0 text inputs
    const step2HealthyHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: healthyClient },
        createElement(WeeklyReviewView, { initialStep: 2 }),
      ),
    );
    expect(step2HealthyHtml).toContain(escapeHtml(copy.review.allAbove70Title));
    expect(step2HealthyHtml).toContain(escapeHtml(copy.review.allAbove70Desc));
    expect(step2HealthyHtml).not.toContain('type="text"');

    // Step 3 with missing diagnostics: renders warning + jump-to-Step-2 button
    const step3WarnHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView, { initialStep: 3 }),
      ),
    );
    expect(step3WarnHtml).toContain(copy.review.diagnosticsMissingWarning);
    expect(step3WarnHtml).toContain(copy.review.jumpToDiagnosticsBtn);
    expect(step3WarnHtml).toContain(copy.review.submitBtn);

    // Step 4 without saved review (Standard Mode): Patch Lifecycle collapsed by default
    const step4StandardHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView, { initialStep: 4 }),
      ),
    );
    expect(step4StandardHtml).toContain('data-patch-lifecycle-toggle="true"');
    expect(step4StandardHtml).toContain('aria-expanded="false"');
    expect(step4StandardHtml).not.toContain("<table");

    // Step 4 without saved review (Advanced Mode): renders pending notice & expanded Patch Lifecycle table
    const step4UnsavedHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView, {
          initialStep: 4,
          initialAdvancedMode: true,
        }),
      ),
    );
    expect(step4UnsavedHtml).toContain(copy.review.recapNotSavedStatus);
    expect(step4UnsavedHtml).toContain(copy.review.jumpToWrapUpBtn);
    expect(step4UnsavedHtml).toContain('aria-expanded="true"');
    expect(step4UnsavedHtml).toContain('data-review-patches-mobile="true"');
    expect(step4UnsavedHtml).toContain("<table");
    expect(step4UnsavedHtml).toContain("<select");

    // Step 4 with saved review (Advanced Mode): renders saved recap & patch table
    const savedClient = makeTestQueryClient();
    savedClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "de" }));
    savedClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyTelemetry("2026-W11"),
      debugTelemetry,
    );
    savedClient.setQueryData(TRACKING_QUERY_KEYS.weeklyReviews, reviews);
    savedClient.setQueryData(TRACKING_QUERY_KEYS.patches, patches);

    const step4SavedHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: savedClient },
        createElement(WeeklyReviewView, {
          initialStep: 4,
          initialAdvancedMode: true,
        }),
      ),
    );
    expect(step4SavedHtml).toContain(copy.review.recapSavedStatus);
    expect(step4SavedHtml).toContain("Protected morning block worked well.");
    expect(step4SavedHtml).toContain(copy.review.weekPatchesTitle);
    expect(step4SavedHtml).toContain("<table");
    expect(step4SavedHtml).toContain("<select");

    // Step 4 with empty patches (Advanced Mode): renders table shell + noPatches row without <select>
    const emptyPatchesClient = makeTestQueryClient();
    emptyPatchesClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({ locale: "de" }),
    );
    emptyPatchesClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyTelemetry("2026-W11"),
      baseSummary,
    );
    emptyPatchesClient.setQueryData(TRACKING_QUERY_KEYS.weeklyReviews, []);
    emptyPatchesClient.setQueryData(TRACKING_QUERY_KEYS.patches, []);

    const step4EmptyPatchesHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: emptyPatchesClient },
        createElement(WeeklyReviewView, {
          initialStep: 4,
          initialAdvancedMode: true,
        }),
      ),
    );
    expect(step4EmptyPatchesHtml).toContain(
      'data-review-patches-mobile="true"',
    );
    expect(step4EmptyPatchesHtml).toContain("<table");
    expect(step4EmptyPatchesHtml).toContain(copy.review.noPatches);
    expect(step4EmptyPatchesHtml).not.toContain("<select");

    // Weekly Reports collapsible archive, skipped habit rendering, and copyable ChatGPT report window
    const skippedAndReportClient = makeTestQueryClient();
    skippedAndReportClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({ locale: "en" }),
    );
    const copyEn = getTrackingCopy("en");
    const reviewsWithSkip: WeeklyReviewRecord[] = [
      {
        weekId: "2026-W11",
        submittedAt: "2026-03-15T18:00:00Z",
        payload: {
          weekId: "2026-W11",
          habitRates: debugTelemetry.habitRates,
          diagnostics: [],
          skippedHabits: [{ habitId: "HAB-01", reason: "Recovery week" }],
          reflectionNote: "Focused on sleep.",
          recoveryCompleted: true,
        },
      },
    ];
    const reportFixture: GetWeeklyReviewReportResponse = {
      weekId: "2026-W11",
      startDate: "2026-03-09",
      endDate: "2026-03-15",
      submittedAt: "2026-03-15T18:00:00Z",
      cycleId: "STARTER-Q1",
      averageRatePct: 62,
      activeAverageRatePct: 75,
      previousWeekRatePct: 55,
      rateDeltaPct: 7,
      totalCompleted: 12,
      totalFull: 10,
      totalMve: 2,
      totalMissed: 1,
      totalDurationMin: 210,
      mveSharePct: 17,
      primaryInvariant: debugTelemetry.primaryInvariant,
      recoveryCompleted: true,
      reflectionNote: "Focused on sleep.",
      habits: [
        {
          habitId: "HAB-01",
          name: debugTelemetry.habitRates[0]?.name ?? "Habit 1",
          parentKr: "KR 1.1",
          objectiveTitle: "Objective 1",
          completedCount: 1,
          fullCount: 1,
          mveCount: 0,
          missedCount: 1,
          targetDays: 5,
          ratePct: 20,
          totalDurationMin: 45,
          weekDays: ["FULL", null, "MISSED", null, null, null, null],
          skipped: true,
          skipReason: "Recovery week",
          diagnostic: null,
          notes: [
            {
              logDate: "2026-03-09",
              status: "FULL",
              durationMin: 45,
              note: "Great deep session note",
            },
          ],
        },
      ],
      skippedHabits: [{ habitId: "HAB-01", reason: "Recovery week" }],
      breaches: [
        {
          logDate: "2026-03-12",
          antiGoalId: "ANTI-01",
          target: "No late screens",
          rule: "Off by 22:00",
          note: "Watched stream late",
        },
      ],
      patches: [],
    };
    skippedAndReportClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyTelemetry("2026-W11"),
      debugTelemetry,
    );
    skippedAndReportClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyReviews,
      reviewsWithSkip,
    );
    skippedAndReportClient.setQueryData(TRACKING_QUERY_KEYS.patches, []);
    skippedAndReportClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyReviewReport("2026-W11"),
      reportFixture,
    );

    const step2SkippedHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: skippedAndReportClient },
        createElement(WeeklyReviewView, { initialStep: 2 }),
      ),
    );
    expect(step2SkippedHtml).toContain(copyEn.review.skippedBadge);
    expect(step2SkippedHtml).toContain('value="Recovery week"');

    const step4ReportHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: skippedAndReportClient },
        createElement(WeeklyReviewView, {
          initialStep: 4,
          initialReportsOpen: true,
        }),
      ),
    );
    expect(step4ReportHtml).toContain('data-reports-archive="true"');
    expect(step4ReportHtml).toContain(copyEn.review.reportsArchiveTitle);
    expect(step4ReportHtml).not.toContain("ChatGPT");
    expect(step4ReportHtml).toContain('data-weekly-report-message="true"');
    expect(step4ReportHtml).toContain(copyEn.review.copyMessageBtn);
    expect(step4ReportHtml).toContain(copyEn.review.exportPdfBtn);
    expect(step4ReportHtml).toContain("Great deep session note");
    expect(step4ReportHtml).toContain("No late screens");
    expect(step4ReportHtml).toContain("Watched stream late");
    expect(step4ReportHtml).toContain(copyEn.review.skippedHabitsTitle);
    expect(step4ReportHtml).toContain("Recovery week");

    // 30-second OnboardingModal & TodayView trigger
    const onboardingHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: skippedAndReportClient },
        createElement(OnboardingModal, {
          open: true,
          startDateIso: "2026-11-30",
          isSaving: false,
          errorMessage: null,
          onComplete: () => {},
          onSkip: () => {},
        }),
      ),
    );
    expect(onboardingHtml).toContain('data-onboarding-modal="true"');
    expect(onboardingHtml).toContain(copyEn.onboarding.title);
    expect(onboardingHtml).toContain(copyEn.onboarding.startTrackingBtn);
    expect(onboardingHtml).toContain(copyEn.onboarding.skipForNowBtn);
    expect(onboardingHtml).toContain('aria-pressed="true"');

    const todayWithOnboardingClient = makeTestQueryClient();
    todayWithOnboardingClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({ locale: "en" }),
    );
    todayWithOnboardingClient.setQueryData(TRACKING_QUERY_KEYS.spec, {
      spec: STARTER_SPEC,
      version: 1,
      updatedAt: "2026-11-30T10:00:00.000Z",
    });
    todayWithOnboardingClient.setQueryData(
      TRACKING_QUERY_KEYS.daily("2026-03-11"),
      makeDailyResponse("2026-03-11", "2026-W11"),
    );
    todayWithOnboardingClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyReviews,
      [],
    );
    const todayOnboardingHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: todayWithOnboardingClient },
        createElement(TodayView, { initialShowOnboarding: true }),
      ),
    );
    expect(todayOnboardingHtml).toContain('data-onboarding-modal="true"');
  });

  it("renders Apple Liquid Glass nav arrows across views and YAML-free PrimaryInvariant editor in Today, Coherence & Modal", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-11T10:30:00.000Z"));

    const copy = getTrackingCopy("de");
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "de" }));
    queryClient.setQueryData(TRACKING_QUERY_KEYS.spec, {
      spec: STARTER_SPEC,
      version: 2,
      updatedAt: "2026-03-11T10:00:00.000Z",
    });
    queryClient.setQueryData(TRACKING_QUERY_KEYS.specRevisions, []);
    const dailyFixture = makeDailyResponse("2026-03-11", "2026-W11");
    queryClient.setQueryData(
      TRACKING_QUERY_KEYS.daily("2026-03-11"),
      dailyFixture,
    );
    queryClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyTelemetry("2026-W11"),
      dailyFixture.weeklySummary,
    );
    queryClient.setQueryData(TRACKING_QUERY_KEYS.weeklyReviews, []);
    queryClient.setQueryData(TRACKING_QUERY_KEYS.patches, []);

    const todayAdvHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(TodayView, { initialAdvancedMode: true }),
      ),
    );
    expect(todayAdvHtml).toContain('data-liquid-arrow="left"');
    expect(todayAdvHtml).toContain('data-liquid-arrow="right"');
    expect(todayAdvHtml).toContain("liquid-arrow-btn");
    expect(todayAdvHtml).not.toContain(">←<");
    expect(todayAdvHtml).not.toContain(">→<");
    expect(todayAdvHtml).toContain('data-edit-primary-invariant="true"');

    const weekHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeekScheduleView),
      ),
    );
    expect(weekHtml).toContain('data-liquid-arrow="left"');
    expect(weekHtml).toContain('data-liquid-arrow="right"');
    expect(weekHtml).toContain("liquid-arrow-btn");

    const reviewHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView, { initialStep: 1 }),
      ),
    );
    expect(reviewHtml).toContain('data-liquid-arrow="left"');
    expect(reviewHtml).toContain('data-liquid-arrow="right"');
    expect(reviewHtml).toContain("liquid-arrow-btn");

    const calendarHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(CalendarPopover, {
          open: true,
          selectedDate: "2026-03-11",
          todayIso: "2026-03-11",
          localeTag: "de-DE",
          onSelectDate: () => {},
          onClose: () => {},
        }),
      ),
    );
    expect(calendarHtml).toContain('data-liquid-arrow="left"');
    expect(calendarHtml).toContain('data-liquid-arrow="right"');
    expect(calendarHtml).toContain("liquid-arrow-btn--sm");

    const coherenceHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(CoherenceTreeView),
      ),
    );
    expect(coherenceHtml).toContain('data-coherence-primary-invariant="true"');
    expect(coherenceHtml).toContain('data-edit-primary-invariant="true"');

    const configuredModalHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(PrimaryInvariantModal, {
          open: true,
          initialInvariant: {
            habit_id: STARTER_SPEC.atomic_habits[0]?.id ?? "HAB-01",
            label: "Fokusblock",
            min_weekly: 4,
            target_weekly: 5,
          },
          habits: STARTER_SPEC.atomic_habits,
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
        }),
      ),
    );
    expect(configuredModalHtml).toContain(
      'data-primary-invariant-modal="true"',
    );
    expect(configuredModalHtml).toContain(
      copy.modals.primaryInvariantEditTitle,
    );
    expect(configuredModalHtml).toContain(
      'data-remove-primary-invariant="true"',
    );
    expect(configuredModalHtml).toContain('value="Fokusblock"');

    const unconfiguredModalHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(PrimaryInvariantModal, {
          open: true,
          initialInvariant: undefined,
          habits: STARTER_SPEC.atomic_habits,
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
        }),
      ),
    );
    expect(unconfiguredModalHtml).toContain(
      'data-primary-invariant-modal="true"',
    );
    expect(unconfiguredModalHtml).not.toContain(
      'data-remove-primary-invariant="true"',
    );

    // Curated contextual ConceptInfoButtons & Onboarding Guide trigger
    expect(todayAdvHtml).toContain('data-concept-info="mve"');
    expect(todayAdvHtml).toContain('data-concept-info="primaryInvariant"');
    expect(todayAdvHtml).toContain('data-concept-info="antiGoals"');
    expect(weekHtml).toContain('data-concept-info="orthogonality"');
    expect(coherenceHtml).toContain('data-concept-info="verticalCoherence"');
    expect(coherenceHtml).toContain('data-concept-info="invariants"');
    expect(coherenceHtml).toContain('data-concept-info="vision"');
    expect(coherenceHtml).toContain('data-concept-info="okrs"');

    const debugTelemetryForConcepts: GetWeeklyTelemetryResponse = {
      ...dailyFixture.weeklySummary,
      averageRatePct: 55,
      habitRates: dailyFixture.weeklySummary.habitRates.map((hr, idx) =>
        idx === 0
          ? {
              ...hr,
              completedCount: 1,
              fullCount: 1,
              mveCount: 0,
              targetDays: 5,
              ratePct: 20,
              needsDebug: true,
            }
          : hr,
      ),
    };
    const debugClient = makeTestQueryClient();
    debugClient.setQueryData(AUTH_QUERY_KEYS.me, makeUser({ locale: "de" }));
    debugClient.setQueryData(
      TRACKING_QUERY_KEYS.weeklyTelemetry("2026-W11"),
      debugTelemetryForConcepts,
    );
    debugClient.setQueryData(TRACKING_QUERY_KEYS.weeklyReviews, []);
    debugClient.setQueryData(TRACKING_QUERY_KEYS.patches, []);

    const step2ConceptsHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: debugClient },
        createElement(WeeklyReviewView, { initialStep: 2 }),
      ),
    );
    expect(step2ConceptsHtml).toContain('data-concept-info="systemPatch"');
    expect(step2ConceptsHtml).toContain('data-concept-info="rule70"');

    const step4ConceptsHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(WeeklyReviewView, { initialStep: 4 }),
      ),
    );
    expect(step4ConceptsHtml).toContain('data-concept-info="patchLifecycle"');

    const habitModalConceptHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(HabitModal, {
          open: true,
          mode: "add",
          initialHabit: {
            id: "HAB-99",
            name: "Read",
            parent_kr: "KR 1.1",
            trigger: "",
            action: "",
            duration_min: 15,
            mve: "",
            weekly_target_days: 5,
            friction_design: "",
          },
          keyResults: [],
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
        }),
      ),
    );
    expect(habitModalConceptHtml).toContain('data-concept-info="habitDesign"');
    expect(habitModalConceptHtml).toContain(
      'data-habit-template-picker="true"',
    );

    const habitEditModalHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(HabitModal, {
          open: true,
          mode: "edit",
          initialHabit: {
            id: "HAB-99",
            name: "Read",
            parent_kr: "KR 1.1",
            trigger: "",
            action: "",
            duration_min: 15,
            mve: "",
            weekly_target_days: 5,
            friction_design: "",
          },
          keyResults: [],
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
        }),
      ),
    );
    expect(habitEditModalHtml).not.toContain(
      'data-habit-template-picker="true"',
    );

    const antiGoalAddHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(AntiGoalModal, {
          open: true,
          mode: "add",
          initialAntiGoal: {
            id: "ANTI-99",
            target: "",
            rule: "",
          },
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
        }),
      ),
    );
    expect(antiGoalAddHtml).toContain('data-antigoal-template-picker="true"');

    const antiGoalEditHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(AntiGoalModal, {
          open: true,
          mode: "edit",
          initialAntiGoal: {
            id: "ANTI-01",
            target: "No phone",
            rule: "Charge outside bedroom",
          },
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
        }),
      ),
    );
    expect(antiGoalEditHtml).not.toContain(
      'data-antigoal-template-picker="true"',
    );

    const onboardingGuideHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(OnboardingModal, {
          open: true,
          startDateIso: "2026-11-30",
          isSaving: false,
          errorMessage: null,
          onComplete: () => {},
          onSkip: () => {},
        }),
      ),
    );
    expect(onboardingGuideHtml).toContain('data-onboarding-open-guide="true"');
    expect(onboardingGuideHtml).toContain(
      'data-onboarding-starter-packs="true"',
    );
    expect(onboardingGuideHtml).toContain('data-onboarding-categories="true"');
    expect(onboardingGuideHtml).toContain(
      'data-onboarding-more-antigoals="true"',
    );
    expect(onboardingGuideHtml).toContain(`${copy.onboarding.mvePrefix}:`);
    expect(onboardingGuideHtml).toContain("modal-overlay");
    expect(onboardingGuideHtml).toContain("modal-sheet");
    expect(onboardingGuideHtml).toContain('data-onboarding-body="true"');
    expect(onboardingGuideHtml).toContain("modal-scroll-body");
    expect(onboardingGuideHtml).toContain("overscroll-contain");
    expect(onboardingGuideHtml).toContain('data-onboarding-footer="true"');
    expect(onboardingGuideHtml).toContain("touch-none");
  });
});
