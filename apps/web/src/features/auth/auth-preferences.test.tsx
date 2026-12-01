import {
  type AdminUserSummary,
  type AuthUser,
  type InviteItem,
  type Locale,
  LocaleSchema,
  UpdatePreferencesRequestSchema,
  type UserReferralsResponse,
} from "@coherence/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { AuthenticatedShell } from "../../App.js";
import { IosInstallTip } from "../../components/ui/IosInstallTip.js";
import { ApiClientError } from "../../lib/api-client.js";
import { BASE_I18N } from "../../lib/i18n.js";
import { DASHBOARD_I18N } from "../dashboard/i18n.js";
import { OkrsView } from "../dashboard/OkrsView.js";
import { AdminInvitesPage } from "./AdminInvitesPage.js";
import { AuthLoadingScreen } from "./AuthGuard.js";
import { AUTH_I18N, type AuthCopy, getAuthCopy } from "./auth-i18n.js";
import { LoginPage } from "./LoginPage.js";
import {
  PreferencesModal,
  PreferencesModalContent,
} from "./PreferencesModal.js";
import {
  formatPreferencesApiError,
  getBrowserTimezone,
  getSupportedTimezones,
  invalidateNonAuthQueries,
  isValidIanaTimezone,
  normalizeAndValidatePreferences,
} from "./preferences-helpers.js";
import { RegisterPage } from "./RegisterPage.js";
import { ResetPasswordPage } from "./ResetPasswordPage.js";
import { AUTH_QUERY_KEYS } from "./use-auth.js";

function collectLeafStrings(obj: unknown): string[] {
  if (typeof obj === "string") {
    return [obj];
  }
  if (obj && typeof obj === "object") {
    return Object.values(obj).flatMap((v) => collectLeafStrings(v));
  }
  return [];
}

function collectKeys(obj: unknown, prefix = ""): string[] {
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    return Object.entries(obj).flatMap(([key, val]) => {
      const next = prefix ? `${prefix}.${key}` : key;
      return typeof val === "string" ? [next] : collectKeys(val, next);
    });
  }
  return [];
}

function decodeBasicHtmlEntities(html: string): string {
  return html.replaceAll("&amp;", "&").replaceAll("&#x27;", "'");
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

describe("AUTH_I18N dictionary parity", () => {
  it("has complete non-empty key parity across de, en, and es", () => {
    const deKeys = collectKeys(AUTH_I18N.de).sort();
    expect(deKeys.length).toBeGreaterThan(0);

    for (const locale of LocaleSchema.options) {
      const dict: AuthCopy = AUTH_I18N[locale];
      expect(collectKeys(dict).sort()).toEqual(deKeys);
      const strings = collectLeafStrings(dict);
      expect(strings.length).toBe(deKeys.length);
      expect(strings.every((s) => s.trim().length > 0)).toBe(true);
    }
  });

  it("getAuthCopy defaults to en and resolves all supported locales", () => {
    expect(getAuthCopy()).toEqual(AUTH_I18N.en);
    for (const locale of LocaleSchema.options satisfies readonly Locale[]) {
      expect(getAuthCopy(locale)).toEqual(AUTH_I18N[locale]);
    }
  });
});

describe("Preferences validation, normalization & error helpers", () => {
  it("validates IANA timezones and filters malformed or empty strings", () => {
    expect(isValidIanaTimezone("UTC")).toBe(true);
    expect(isValidIanaTimezone("Europe/Berlin")).toBe(true);
    expect(isValidIanaTimezone("  America/New_York  ")).toBe(true);
    expect(isValidIanaTimezone("Asia/Tokyo")).toBe(true);

    expect(isValidIanaTimezone("")).toBe(false);
    expect(isValidIanaTimezone("   ")).toBe(false);
    expect(isValidIanaTimezone("A")).toBe(false);
    expect(isValidIanaTimezone("Mars/Olympus")).toBe(false);
    expect(isValidIanaTimezone("Invalid/Zone")).toBe(false);
    expect(isValidIanaTimezone("X".repeat(65))).toBe(false);
  });

  it("provides browser timezone fallback and sorted supported timezones", () => {
    expect(isValidIanaTimezone(getBrowserTimezone())).toBe(true);
    const zones = getSupportedTimezones(["America/Mexico_City", "Bad/Zone"]);
    expect(zones).toContain("America/Mexico_City");
    expect(zones).toContain("Europe/Berlin");
    expect(zones).not.toContain("Bad/Zone");
    const sorted = [...zones].sort((a, b) => a.localeCompare(b));
    expect(zones).toEqual(sorted);
  });

  it("normalizes inputs and validates against UpdatePreferencesRequestSchema", () => {
    const user = makeUser({
      displayName: "Alex Rivera",
      timezone: "Europe/Berlin",
      locale: "de",
    });

    const unchanged = normalizeAndValidatePreferences(
      {
        displayName: "  Alex Rivera  ",
        timezone: "  Europe/Berlin ",
        locale: "de",
      },
      user,
    );
    expect(unchanged).toEqual({
      ok: true,
      payload: {},
      normalized: {
        displayName: "Alex Rivera",
        timezone: "Europe/Berlin",
        locale: "de",
      },
      hasChanges: false,
    });

    const changed = normalizeAndValidatePreferences(
      {
        displayName: "  Alex M.  ",
        timezone: "  America/New_York ",
        locale: "en",
      },
      user,
    );
    expect(changed.ok).toBe(true);
    if (changed.ok) {
      expect(changed.hasChanges).toBe(true);
      expect(changed.payload).toEqual({
        displayName: "Alex M.",
        timezone: "America/New_York",
        locale: "en",
      });
      expect("undefined" in Object.values(changed.payload)).toBe(false);
      expect(
        UpdatePreferencesRequestSchema.safeParse(changed.payload).success,
      ).toBe(true);
    }

    const partialDiff = normalizeAndValidatePreferences(
      {
        displayName: "Alex Rivera",
        timezone: "America/Los_Angeles",
        locale: "es",
      },
      { ...user, timezone: "America/Los_Angeles" },
    );
    expect(partialDiff.ok).toBe(true);
    if (partialDiff.ok) {
      expect(partialDiff.payload).toEqual({
        locale: "es",
        timezone: "America/Los_Angeles",
      });
      expect("displayName" in partialDiff.payload).toBe(false);
    }
  });

  it("rejects invalid displayName, empty/invalid timezone, and unsupported locale", () => {
    expect(
      normalizeAndValidatePreferences({
        displayName: " A ",
        timezone: "Europe/Berlin",
        locale: "de",
      }),
    ).toEqual({ ok: false, errorCode: "displayNameLength" });

    expect(
      normalizeAndValidatePreferences({
        displayName: "X".repeat(61),
        timezone: "Europe/Berlin",
        locale: "de",
      }),
    ).toEqual({ ok: false, errorCode: "displayNameLength" });

    expect(
      normalizeAndValidatePreferences({
        displayName: "Alex",
        timezone: "   ",
        locale: "en",
      }),
    ).toEqual({ ok: false, errorCode: "timezoneInvalid" });

    expect(
      normalizeAndValidatePreferences({
        displayName: "Alex",
        timezone: "Mars/Olympus",
        locale: "en",
      }),
    ).toEqual({ ok: false, errorCode: "timezoneInvalid" });

    expect(
      normalizeAndValidatePreferences({
        displayName: "Alex",
        timezone: "UTC",
        locale: "fr",
      }),
    ).toEqual({ ok: false, errorCode: "localeInvalid" });
  });

  it("formats ApiClientError with details and falls back cleanly on unknown errors", () => {
    const err422 = new ApiClientError(
      422,
      "VALIDATION_ERROR",
      "Invalid request payload",
      [{ path: ["timezone"], message: "Invalid timezone 'Mars/Olympus'." }],
    );
    expect(formatPreferencesApiError(err422, "Fallback")).toBe(
      "Invalid request payload (timezone: Invalid timezone 'Mars/Olympus'.)",
    );

    const err401 = new ApiClientError(
      401,
      "UNAUTHORIZED",
      "Authentication required",
    );
    expect(formatPreferencesApiError(err401, "Fallback")).toBe(
      "Authentication required",
    );

    expect(
      formatPreferencesApiError(new Error("Network down"), "Fallback"),
    ).toBe("Network down");
    expect(formatPreferencesApiError("unexpected", "Fallback")).toBe(
      "Fallback",
    );
  });

  it("invalidates non-auth queries while preserving auth queries intact", async () => {
    const queryClient = makeTestQueryClient();
    const updatedUser = makeUser({
      locale: "en",
      timezone: "America/New_York",
    });

    queryClient.setQueryData(AUTH_QUERY_KEYS.me, updatedUser);
    queryClient.setQueryData(AUTH_QUERY_KEYS.users, { users: [updatedUser] });
    queryClient.setQueryData(["tracking", "daily", "2026-02-14"], { logs: [] });
    queryClient.setQueryData(["dashboard", "okrs"], { items: [] });

    await invalidateNonAuthQueries(queryClient);

    expect(queryClient.getQueryData(AUTH_QUERY_KEYS.me)).toEqual(updatedUser);
    expect(queryClient.getQueryState(AUTH_QUERY_KEYS.me)?.isInvalidated).toBe(
      false,
    );
    expect(
      queryClient.getQueryState(AUTH_QUERY_KEYS.users)?.isInvalidated,
    ).toBe(false);
    expect(
      queryClient.getQueryState(["tracking", "daily", "2026-02-14"])
        ?.isInvalidated,
    ).toBe(true);
    expect(
      queryClient.getQueryState(["dashboard", "okrs"])?.isInvalidated,
    ).toBe(true);
  });
});

describe("Node SSR (renderToStaticMarkup) for shell, PreferencesModal, and auth pages", () => {
  it("renders AuthenticatedShell dynamically in de, en, and es with role-gated invites", () => {
    for (const locale of LocaleSchema.options) {
      const base = BASE_I18N[locale];
      const adminClient = makeTestQueryClient();
      adminClient.setQueryData(
        AUTH_QUERY_KEYS.me,
        makeUser({ locale, role: "admin", displayName: "Luis Admin" }),
      );

      const adminHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: adminClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/today"] },
              createElement(
                Routes,
                null,
                createElement(
                  Route,
                  {
                    element: createElement(AuthenticatedShell, {
                      initialAdvancedMode: true,
                    }),
                  },
                  createElement(Route, {
                    path: "/today",
                    element: createElement("div", null, "today-stub"),
                  }),
                ),
              ),
            ),
          ),
        ),
      );

      const standardAdminHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: adminClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/today"] },
              createElement(
                Routes,
                null,
                createElement(
                  Route,
                  { element: createElement(AuthenticatedShell) },
                  createElement(Route, {
                    path: "/today",
                    element: createElement("div", null, "today-stub"),
                  }),
                ),
              ),
            ),
          ),
        ),
      );
      expect(standardAdminHtml).not.toContain(base.nav.systemPlan);

      const navMatch = adminHtml.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/);
      const navHtml = navMatch?.[0] ?? "";
      expect(navHtml).not.toBe("");
      expect(navHtml.match(/<a\b/g)?.length ?? 0).toBe(2);
      expect(navHtml).toContain(base.tabs.today);
      expect(navHtml).toContain(base.tabs.review);
      expect(navHtml).not.toContain(base.tabs.week);
      expect(navHtml).not.toContain(base.tabs.coherence);
      expect(navHtml).not.toContain(base.tabs.okrs);
      expect(navHtml).not.toContain('href="/week"');
      expect(navHtml).not.toContain('href="/coherence"');
      expect(navHtml).not.toContain('href="/okrs"');

      expect(adminHtml).toContain(base.nav.systemPlan);
      expect(adminHtml).toContain('aria-haspopup="menu"');
      expect(adminHtml).toContain('aria-expanded="false"');
      expect(adminHtml).toContain('data-active="false"');
      expect(adminHtml).not.toContain('role="menu"');
      expect(adminHtml).not.toContain('href="/week"');
      expect(adminHtml).not.toContain('href="/coherence"');
      expect(adminHtml).not.toContain('href="/okrs"');
      expect(adminHtml).not.toContain(base.tabs.week);
      expect(adminHtml).not.toContain(base.tabs.coherence);
      expect(adminHtml).not.toContain(base.tabs.okrs);

      expect(adminHtml).toContain(base.nav.invites);
      expect(adminHtml).toContain(base.nav.logout);
      expect(adminHtml).toContain(base.nav.editPreferences);
      expect(adminHtml).toContain(base.nav.analytics);
      expect(adminHtml).toContain("liquid-nav");
      expect(adminHtml).toContain("tab-stage");
      expect(adminHtml).toContain("bottom-dock");
      expect(adminHtml).toContain("fab-analytics");
      expect(adminHtml).toContain("Luis Admin");
      if (locale !== "de") {
        expect(adminHtml).not.toContain("Abmelden");
        expect(adminHtml).not.toContain("Einladungen");
      }

      const memberClient = makeTestQueryClient();
      memberClient.setQueryData(
        AUTH_QUERY_KEYS.me,
        makeUser({ locale, role: "member", displayName: "Mia Member" }),
      );

      const memberHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: memberClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/today"] },
              createElement(
                Routes,
                null,
                createElement(
                  Route,
                  { element: createElement(AuthenticatedShell) },
                  createElement(Route, {
                    path: "/today",
                    element: createElement("div", null, "today-stub"),
                  }),
                ),
              ),
            ),
          ),
        ),
      );

      expect(memberHtml).toContain("Mia Member");
      expect(memberHtml).not.toContain(base.nav.systemPlan);
      expect(memberHtml).toContain(base.nav.logout);
      expect(memberHtml).not.toContain("/admin/invites");
    }
  });

  it("renders open System / Plan dropdown with secondary routes in de, en, and es while keeping 2 primary nav tabs", () => {
    for (const locale of LocaleSchema.options) {
      const base = BASE_I18N[locale];
      const queryClient = makeTestQueryClient();
      queryClient.setQueryData(
        AUTH_QUERY_KEYS.me,
        makeUser({ locale, role: "member", displayName: "Mia Member" }),
      );

      const html = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/today"] },
              createElement(
                Routes,
                null,
                createElement(
                  Route,
                  {
                    element: createElement(AuthenticatedShell, {
                      initialSystemMenuOpen: true,
                      initialAdvancedMode: true,
                    }),
                  },
                  createElement(Route, {
                    path: "/today",
                    element: createElement("div", null, "today-stub"),
                  }),
                ),
              ),
            ),
          ),
        ),
      );

      const navMatch = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/);
      const navHtml = navMatch?.[0] ?? "";
      expect(navHtml.match(/<a\b/g)?.length ?? 0).toBe(2);
      expect(navHtml).toContain(base.tabs.today);
      expect(navHtml).toContain(base.tabs.review);

      expect(html).toContain('aria-expanded="true"');
      expect(html).toContain('role="menu"');
      expect(html).toContain('role="menuitem"');
      expect(html).toContain('href="/week"');
      expect(html).toContain('href="/coherence"');
      expect(html).toContain('href="/okrs"');
      expect(html).toContain(base.tabs.week);
      expect(html).toContain(base.tabs.coherence);
      expect(html).toContain(base.tabs.okrs);
    }
  });

  it("highlights the System / Plan trigger on secondary routes without activating a primary nav pill", () => {
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({ locale: "en", role: "member", displayName: "Mia Member" }),
    );

    for (const route of ["/week", "/coherence", "/okrs"] as const) {
      const html = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(
              MemoryRouter,
              { initialEntries: [route] },
              createElement(
                Routes,
                null,
                createElement(
                  Route,
                  { element: createElement(AuthenticatedShell) },
                  createElement(Route, {
                    path: route,
                    element: createElement("div", null, `${route}-stub`),
                  }),
                ),
              ),
            ),
          ),
        ),
      );

      expect(html).toContain('aria-current="page"');
      expect(html).toContain('data-active="true"');
      expect(html).toContain("border-accent");
      const navMatch = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/);
      const navHtml = navMatch?.[0] ?? "";
      expect(navHtml).not.toContain("nav-pill");
    }
  });

  it("renders PreferencesModal inline inside AuthenticatedShell with ThemeSwitcher and Admin System shortcut", () => {
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({
        locale: "en",
        role: "admin",
        displayName: "Elena",
        timezone: "Europe/Madrid",
      }),
    );

    const html = decodeBasicHtmlEntities(
      renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(
            MemoryRouter,
            { initialEntries: ["/today"] },
            createElement(
              Routes,
              null,
              createElement(
                Route,
                {
                  element: createElement(AuthenticatedShell, {
                    initialPreferencesOpen: true,
                  }),
                },
                createElement(Route, {
                  path: "/today",
                  element: createElement("div", null, "today-stub"),
                }),
              ),
            ),
          ),
        ),
      ),
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain(AUTH_I18N.en.preferences.title);
    expect(html).toContain(AUTH_I18N.en.preferences.themeLabel);
    expect(html).toContain('data-theme-toggle="segmented"');
    expect(html).toContain('data-advanced-mode-toggle="true"');
    expect(html).toContain('data-preferences-backup="true"');
    expect(html).toContain(AUTH_I18N.en.preferences.backupExportBtn);
    expect(html).toContain(AUTH_I18N.en.preferences.openAdminSystem);
    expect(html).toContain(AUTH_I18N.en.preferences.openAdminInvites);
    expect(html).not.toContain('data-preferences-open-review="true"');
    expect(html).toContain("Europe/Madrid");
  });

  it("focuses mobile shell on daily logging + analytics and gates desktop-only routes", () => {
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({ locale: "en", role: "admin", displayName: "Mia Mobile" }),
    );

    const mobileTodayHtml = decodeBasicHtmlEntities(
      renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(
            MemoryRouter,
            { initialEntries: ["/today"] },
            createElement(
              Routes,
              null,
              createElement(
                Route,
                {
                  element: createElement(AuthenticatedShell, {
                    initialMobile: true,
                  }),
                },
                createElement(Route, {
                  path: "/today",
                  element: createElement("div", null, "today-mobile-stub"),
                }),
              ),
            ),
          ),
        ),
      ),
    );

    expect(mobileTodayHtml).toContain(BASE_I18N.en.mobile.loggingModeBadge);
    expect(mobileTodayHtml).toContain("today-mobile-stub");
    expect(mobileTodayHtml).not.toContain('role="menu"');
    expect(mobileTodayHtml).not.toContain(BASE_I18N.en.nav.systemPlan);
    expect(mobileTodayHtml).not.toContain("liquid-nav");
    expect(mobileTodayHtml).toContain("fab-analytics");
    expect(mobileTodayHtml).toContain('data-theme-toggle="cycle"');
    expect(mobileTodayHtml).toContain('data-mobile-admin-invites="true"');
    expect(mobileTodayHtml).toContain('href="/admin/invites"');

    for (const desktopRoute of ["/week", "/coherence", "/okrs"] as const) {
      const gatedHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(
              MemoryRouter,
              { initialEntries: [desktopRoute] },
              createElement(
                Routes,
                null,
                createElement(
                  Route,
                  {
                    element: createElement(AuthenticatedShell, {
                      initialMobile: true,
                    }),
                  },
                  createElement(Route, {
                    path: desktopRoute,
                    element: createElement("div", null, "desktop-view-hidden"),
                  }),
                ),
              ),
            ),
          ),
        ),
      );

      expect(gatedHtml).toContain('data-mobile-desktop-only="true"');
      expect(gatedHtml).toContain(BASE_I18N.en.mobile.desktopOnlyTitle);
      expect(gatedHtml).toContain(BASE_I18N.en.mobile.backToLogging);
      expect(gatedHtml).toContain('href="/today"');
      expect(gatedHtml).not.toContain("desktop-view-hidden");
      expect(gatedHtml).not.toContain("fab-analytics");
    }
  });

  it("supports mobile invite navigation, admin back-to-today controls, and initialTab selection", () => {
    const memberClient = makeTestQueryClient();
    memberClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({ locale: "en", role: "member", displayName: "Sam Member" }),
    );
    const memberTodayHtml = decodeBasicHtmlEntities(
      renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: memberClient },
          createElement(
            MemoryRouter,
            { initialEntries: ["/today"] },
            createElement(
              Routes,
              null,
              createElement(
                Route,
                {
                  element: createElement(AuthenticatedShell, {
                    initialMobile: true,
                  }),
                },
                createElement(Route, {
                  path: "/today",
                  element: createElement("div", null, "member-today"),
                }),
              ),
            ),
          ),
        ),
      ),
    );
    expect(memberTodayHtml).not.toContain('data-mobile-admin-invites="true"');
    expect(memberTodayHtml).not.toContain('data-mobile-admin-back="true"');

    const adminClient = makeTestQueryClient();
    adminClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({ locale: "en", role: "admin", displayName: "Mia Admin" }),
    );

    for (const [routePath, tab] of [
      ["/admin", "overview"],
      ["/admin/invites", "invites"],
    ] as const) {
      const mobileAdminHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: adminClient },
            createElement(
              MemoryRouter,
              { initialEntries: [routePath] },
              createElement(
                Routes,
                null,
                createElement(
                  Route,
                  {
                    element: createElement(AuthenticatedShell, {
                      initialMobile: true,
                    }),
                  },
                  createElement(Route, {
                    path: routePath,
                    element: createElement(AdminInvitesPage, {
                      locale: "en",
                      initialTab: tab,
                    }),
                  }),
                ),
              ),
            ),
          ),
        ),
      );

      expect(mobileAdminHtml).toContain('data-mobile-admin-back="true"');
      expect(mobileAdminHtml).toContain(BASE_I18N.en.nav.backToToday);
      expect(mobileAdminHtml).toContain('href="/today"');
      expect(mobileAdminHtml).toContain('data-admin-back-to-today="true"');
      expect(mobileAdminHtml).toContain(AUTH_I18N.en.admin.backToTodayBtn);
      expect(mobileAdminHtml).not.toContain("fab-analytics");
      if (tab === "invites") {
        expect(mobileAdminHtml).toContain(AUTH_I18N.en.admin.createTitle);
      }

      const desktopAdminHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: adminClient },
            createElement(
              MemoryRouter,
              { initialEntries: [routePath] },
              createElement(
                Routes,
                null,
                createElement(
                  Route,
                  {
                    element: createElement(AuthenticatedShell, {
                      initialMobile: false,
                    }),
                  },
                  createElement(Route, {
                    path: routePath,
                    element: createElement(AdminInvitesPage, {
                      locale: "en",
                      initialTab: tab,
                    }),
                  }),
                ),
              ),
            ),
          ),
        ),
      );
      expect(desktopAdminHtml).not.toContain("fab-analytics");
      expect(desktopAdminHtml).toContain('data-header-system-guide="true"');
    }

    const standaloneInvitesHtml = decodeBasicHtmlEntities(
      renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: adminClient },
          createElement(AdminInvitesPage, {
            locale: "en",
            initialTab: "invites",
          }),
        ),
      ),
    );
    expect(standaloneInvitesHtml).toContain('href="/today"');
    expect(standaloneInvitesHtml).toContain('data-admin-back-to-today="true"');
    expect(standaloneInvitesHtml).toContain(AUTH_I18N.en.admin.createTitle);
  });

  it("exposes Weekly Review on mobile inside settings and renders /review with back-to-today header navigation", () => {
    const memberClient = makeTestQueryClient();
    memberClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({ locale: "en", role: "member", displayName: "Mia Mobile" }),
    );

    const mobilePrefsHtml = decodeBasicHtmlEntities(
      renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: memberClient },
          createElement(
            MemoryRouter,
            { initialEntries: ["/today"] },
            createElement(
              Routes,
              null,
              createElement(
                Route,
                {
                  element: createElement(AuthenticatedShell, {
                    initialMobile: true,
                    initialPreferencesOpen: true,
                  }),
                },
                createElement(Route, {
                  path: "/today",
                  element: createElement("div", null, "today-stub"),
                }),
              ),
            ),
          ),
        ),
      ),
    );
    expect(mobilePrefsHtml).toContain('data-preferences-open-review="true"');
    expect(mobilePrefsHtml).toContain("modal-overlay");
    expect(mobilePrefsHtml).toContain("modal-sheet");
    expect(mobilePrefsHtml).toContain('data-preferences-footer="true"');
    expect(mobilePrefsHtml).toContain('form="');
    expect(mobilePrefsHtml).toContain('data-help-hints-toggle="true"');
    expect(mobilePrefsHtml).toContain('data-preferences-open-guide="true"');
    expect(mobilePrefsHtml).toContain(AUTH_I18N.en.preferences.helpHintsLabel);
    expect(mobilePrefsHtml).toContain(AUTH_I18N.en.preferences.openSystemGuide);
    expect(mobilePrefsHtml).toContain(
      AUTH_I18N.en.preferences.openWeeklyReview,
    );
    expect(mobilePrefsHtml).toContain(
      AUTH_I18N.en.preferences.openWeeklyReviewHint,
    );

    for (const role of ["member", "admin"] as const) {
      const reviewClient = makeTestQueryClient();
      reviewClient.setQueryData(
        AUTH_QUERY_KEYS.me,
        makeUser({ locale: "en", role, displayName: "Mia Mobile" }),
      );
      const mobileReviewHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: reviewClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/review"] },
              createElement(
                Routes,
                null,
                createElement(
                  Route,
                  {
                    element: createElement(AuthenticatedShell, {
                      initialMobile: true,
                    }),
                  },
                  createElement(Route, {
                    path: "/review",
                    element: createElement("div", null, "review-mobile-stub"),
                  }),
                ),
              ),
            ),
          ),
        ),
      );

      expect(mobileReviewHtml).toContain("review-mobile-stub");
      expect(mobileReviewHtml).not.toContain('data-mobile-desktop-only="true"');
      expect(mobileReviewHtml).toContain('data-mobile-back-to-today="true"');
      expect(mobileReviewHtml).toContain('href="/today"');
      expect(mobileReviewHtml).toContain(BASE_I18N.en.tabs.review);
    }
  });

  it("renders exactly one global Analytics FAB on /okrs and opens AnalyticsModal when initialAnalyticsOpen is true", () => {
    const queryClient = makeTestQueryClient();
    queryClient.setQueryData(
      AUTH_QUERY_KEYS.me,
      makeUser({
        locale: "en",
        displayName: "Elena",
        timezone: "Europe/Berlin",
      }),
    );
    queryClient.setQueryData(["okrs", "progress"], []);
    queryClient.setQueryData(["analytics", "trends"], []);
    queryClient.setQueryData(["tracking", "reviews"], []);
    queryClient.setQueryData(["tracking", "spec"], null);

    const okrsHtml = decodeBasicHtmlEntities(
      renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(
            MemoryRouter,
            { initialEntries: ["/okrs"] },
            createElement(
              Routes,
              null,
              createElement(
                Route,
                { element: createElement(AuthenticatedShell) },
                createElement(Route, {
                  path: "/okrs",
                  element: createElement(OkrsView),
                }),
              ),
            ),
          ),
        ),
      ),
    );

    expect(okrsHtml.match(/fab-analytics/g)?.length ?? 0).toBe(1);
    expect(okrsHtml).toContain(BASE_I18N.en.nav.analytics);
    expect(okrsHtml).toContain('data-concept-info="okrs"');

    const analyticsOpenHtml = decodeBasicHtmlEntities(
      renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(
            MemoryRouter,
            { initialEntries: ["/today"] },
            createElement(
              Routes,
              null,
              createElement(
                Route,
                {
                  element: createElement(AuthenticatedShell, {
                    initialAnalyticsOpen: true,
                  }),
                },
                createElement(Route, {
                  path: "/today",
                  element: createElement("div", null, "today-stub"),
                }),
              ),
            ),
          ),
        ),
      ),
    );

    expect(analyticsOpenHtml).toContain('role="dialog"');
    expect(analyticsOpenHtml).toContain(DASHBOARD_I18N.en.analytics.modalTitle);
  });

  it("renders PreferencesModal and PreferencesModalContent cleanly in open/closed and error states", () => {
    const user = makeUser({
      displayName: "Carlos",
      timezone: "America/Mexico_City",
      locale: "es",
    });

    const closedHtml = renderToStaticMarkup(
      createElement(PreferencesModal, {
        open: false,
        user,
        onClose: () => {},
      }),
    );
    expect(closedHtml).toBe("");

    for (const locale of LocaleSchema.options) {
      const copy = AUTH_I18N[locale];
      const openHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(PreferencesModalContent, {
            open: true,
            user: { ...user, locale },
            isSaving: false,
            errorMessage: null,
            onClose: () => {},
            onSave: () => {},
          }),
        ),
      );
      expect(openHtml).toContain('role="dialog"');
      expect(openHtml).toContain('aria-modal="true"');
      expect(openHtml).toContain("glass-surface");
      expect(openHtml).toContain('data-advanced-mode-toggle="true"');
      expect(openHtml).toContain(copy.preferences.title);
      expect(openHtml).toContain(copy.preferences.detectTimezone);
      expect(openHtml).toContain(copy.preferences.save);
      expect(openHtml).toContain("@alex");
      expect(openHtml).toContain("America/Mexico_City");
    }

    const errorHtml = renderToStaticMarkup(
      createElement(PreferencesModal, {
        open: true,
        user,
        errorMessage: "Invalid timezone 'Mars/Olympus'.",
        onClose: () => {},
        onSave: () => {},
      }),
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain("Invalid timezone &#x27;Mars/Olympus&#x27;.");

    const availableReferrals: UserReferralsResponse = {
      quota: 2,
      usedCount: 0,
      remainingCount: 2,
      unlimited: false,
      quotaRequestedAt: null,
      registrationEnabled: true,
      invites: [],
    };
    const refsAvailableHtml = decodeBasicHtmlEntities(
      renderToStaticMarkup(
        createElement(PreferencesModalContent, {
          open: true,
          user: { ...user, locale: "en", role: "member" },
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
          referrals: availableReferrals,
          onCreateReferral: async () => {
            throw new Error("noop");
          },
        }),
      ),
    );
    expect(refsAvailableHtml).toContain('data-preferences-referrals="true"');
    expect(refsAvailableHtml).toContain(
      AUTH_I18N.en.preferences.referralsTitle,
    );
    expect(refsAvailableHtml).toContain("2 / 2");

    const exhaustedReferrals: UserReferralsResponse = {
      quota: 2,
      usedCount: 2,
      remainingCount: 0,
      unlimited: false,
      quotaRequestedAt: null,
      registrationEnabled: true,
      invites: [],
    };
    const refsExhaustedHtml = decodeBasicHtmlEntities(
      renderToStaticMarkup(
        createElement(PreferencesModalContent, {
          open: true,
          user: { ...user, locale: "en", role: "member" },
          isSaving: false,
          errorMessage: null,
          onClose: () => {},
          onSave: () => {},
          referrals: exhaustedReferrals,
          onRequestMoreReferrals: async () => {},
        }),
      ),
    );
    expect(refsExhaustedHtml).toContain('data-referrals-request-more="true"');
    expect(refsExhaustedHtml).toContain(
      AUTH_I18N.en.preferences.referralsRequestMoreBtn,
    );
  });

  it("renders AuthLoadingScreen, AdminInvitesPage, LoginPage, RegisterPage, and ResetPasswordPage in de, en, es", () => {
    for (const locale of LocaleSchema.options) {
      const copy = AUTH_I18N[locale];
      const queryClient = makeTestQueryClient();
      const adminUser = makeUser({ role: "admin", locale });
      const sampleInvite: InviteItem = {
        id: "inv-1",
        label: "Family Invite",
        allowedEmail: null,
        role: "member",
        maxUses: 1,
        usesCount: 0,
        expiresAt: "2027-01-01T00:00:00.000Z",
        revokedAt: null,
        createdAt: "2026-02-01T00:00:00.000Z",
      };

      const adminSummary: AdminUserSummary = {
        ...adminUser,
        activeSessionsCount: 1,
        lastSeenAt: "2026-11-30T10:00:00.000Z",
        inviteQuota: 2,
        invitesUsedCount: 0,
        inviteQuotaRequestedAt: null,
      };
      const memberSummary: AdminUserSummary = {
        ...makeUser({
          id: "user-2",
          username: "mia",
          displayName: "Mia Member",
          role: "member",
          locale,
        }),
        activeSessionsCount: 1,
        lastSeenAt: "2026-11-30T09:00:00.000Z",
        inviteQuota: 2,
        invitesUsedCount: 2,
        inviteQuotaRequestedAt: "2026-11-30T11:00:00.000Z",
      };

      queryClient.setQueryData(AUTH_QUERY_KEYS.me, adminUser);
      queryClient.setQueryData(AUTH_QUERY_KEYS.invites, {
        invites: [sampleInvite],
      });
      queryClient.setQueryData(AUTH_QUERY_KEYS.users, {
        users: [adminSummary, memberSummary],
      });

      const guardHtml = renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(AuthLoadingScreen, { locale }),
        ),
      );
      expect(guardHtml).toContain(copy.guard.checkingSession);

      const adminOverviewHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(AdminInvitesPage, { locale, initialTab: "overview" }),
          ),
        ),
      );
      expect(adminOverviewHtml).toContain(copy.admin.dashboardTitle);
      expect(adminOverviewHtml).toContain(copy.admin.systemInfoTitle);

      const adminInvitesHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(AdminInvitesPage, { locale, initialTab: "invites" }),
          ),
        ),
      );
      expect(adminInvitesHtml).toContain(copy.admin.createTitle);
      expect(adminInvitesHtml).toContain(copy.admin.invitesTitle);
      expect(adminInvitesHtml).toContain(copy.admin.statusActive);
      expect(adminInvitesHtml).toContain(copy.admin.validityPermanent);
      expect(adminInvitesHtml).toContain("Family Invite");
      expect(adminInvitesHtml).toContain('data-admin-invites-mobile="true"');
      expect(adminInvitesHtml).toContain('data-admin-invites-desktop="true"');

      const adminUsersHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(AdminInvitesPage, { locale, initialTab: "users" }),
          ),
        ),
      );
      expect(adminUsersHtml).toContain(copy.admin.accountsTitle);
      expect(adminUsersHtml).toContain('data-admin-users-mobile="true"');
      expect(adminUsersHtml).toContain('data-admin-users-desktop="true"');
      expect(adminUsersHtml).toContain('data-admin-user-quota="true"');
      expect(adminUsersHtml).toContain('data-admin-quota-request="true"');
      expect(adminUsersHtml).toContain(copy.admin.colInviteQuota);
      expect(adminUsersHtml).toContain(copy.admin.quotaUnlimitedBadge);
      expect(adminUsersHtml).toContain(copy.admin.quotaRequestedBadge);
      expect(adminUsersHtml).toContain(copy.admin.quotaApprovePlusTwo);
      expect(adminUsersHtml).toContain("md:hidden");
      expect(adminUsersHtml).toContain("hidden overflow-x-auto md:block");

      const adminSettingsHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(AdminInvitesPage, { locale, initialTab: "settings" }),
          ),
        ),
      );
      expect(adminSettingsHtml).toContain(copy.admin.settingsTitle);
      expect(adminSettingsHtml).toContain(
        copy.admin.settingDefaultInviteQuotaLabel,
      );
      expect(adminSettingsHtml).toContain(
        copy.admin.settingDefaultInviteQuotaHint,
      );

      const guestClient = makeTestQueryClient();
      guestClient.setQueryData(AUTH_QUERY_KEYS.me, null);

      const loginHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: guestClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/login"] },
              createElement(LoginPage, { locale }),
            ),
          ),
        ),
      );
      expect(loginHtml).toContain(copy.login.title);
      expect(loginHtml).toContain(copy.login.registerLink);
      expect(loginHtml).toContain(copy.login.forgotPasswordHint);
      expect(loginHtml).toContain('data-theme-toggle="cycle"');
      expect(loginHtml).toContain("DE");
      expect(loginHtml).toContain("EN");
      expect(loginHtml).toContain("ES");

      const registerHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: guestClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/register?code=samplecode12345678"] },
              createElement(RegisterPage, { locale }),
            ),
          ),
        ),
      );
      expect(registerHtml).toContain(copy.register.title);
      expect(registerHtml).toContain(copy.register.submit);
      expect(registerHtml).toContain(copy.register.usernameHint);
      expect(registerHtml).not.toContain('autoComplete="name"');
      expect(registerHtml).not.toContain("<select");
      expect(registerHtml).not.toContain('type="email"');
      expect(registerHtml).toContain('data-theme-toggle="cycle"');
      expect(registerHtml).toContain("samplecode12345678");

      const validInviteClient = makeTestQueryClient();
      validInviteClient.setQueryData(AUTH_QUERY_KEYS.me, null);
      validInviteClient.setQueryData(
        AUTH_QUERY_KEYS.inviteCheck("validcode12345678"),
        { valid: true, label: "Friends", requiresEmailMatch: false },
      );
      const validInviteHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: validInviteClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/register?code=validcode12345678"] },
              createElement(RegisterPage, { locale }),
            ),
          ),
        ),
      );
      expect(validInviteHtml).toContain(copy.register.changeInviteCodeBtn);
      expect(validInviteHtml).not.toContain(copy.register.inviteCodeLabel);
      expect(validInviteHtml).not.toContain('type="email"');

      const emailInviteClient = makeTestQueryClient();
      emailInviteClient.setQueryData(AUTH_QUERY_KEYS.me, null);
      emailInviteClient.setQueryData(
        AUTH_QUERY_KEYS.inviteCheck("emailcode12345678"),
        { valid: true, label: "Private", requiresEmailMatch: true },
      );
      const emailInviteHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: emailInviteClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/register?code=emailcode12345678"] },
              createElement(RegisterPage, { locale }),
            ),
          ),
        ),
      );
      expect(emailInviteHtml).toContain('type="email"');
      expect(emailInviteHtml).toContain(copy.register.emailRequiredLabel);

      const iosTipVisibleHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(IosInstallTip, { locale, initialVisible: true }),
        ),
      );
      expect(iosTipVisibleHtml).toContain('data-ios-install-tip="true"');
      expect(iosTipVisibleHtml).toContain(
        BASE_I18N[locale].mobile.iosInstallTitle,
      );
      expect(
        renderToStaticMarkup(
          createElement(IosInstallTip, { locale, initialVisible: false }),
        ),
      ).toBe("");

      const resetHtml = decodeBasicHtmlEntities(
        renderToStaticMarkup(
          createElement(
            QueryClientProvider,
            { client: guestClient },
            createElement(
              MemoryRouter,
              { initialEntries: ["/reset-password?token=resettoken12345678"] },
              createElement(ResetPasswordPage, { locale }),
            ),
          ),
        ),
      );
      expect(resetHtml).toContain(copy.reset.title);
      expect(resetHtml).toContain(copy.reset.submit);
      expect(resetHtml).toContain('data-theme-toggle="cycle"');
      expect(resetHtml).toContain("resettoken12345678");
    }
  });
});
