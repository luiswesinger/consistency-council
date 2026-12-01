import type { Locale } from "@coherence/contracts";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
import { DesktopOnlyNotice } from "./components/ui/DesktopOnlyNotice.js";
import { IosInstallTip } from "./components/ui/IosInstallTip.js";
import { NavArrowIcon } from "./components/ui/NavArrow.js";
import { SystemGuideModal } from "./components/ui/SystemGuideModal.js";
import { ThemeSwitcher } from "./components/ui/ThemeSwitcher.js";
import {
  AdminInvitesPage,
  LoginPage,
  PreferencesModal,
  RedirectIfAuthenticated,
  RegisterPage,
  RequireAdmin,
  RequireAuth,
  ResetPasswordPage,
  useAnnouncementBanner,
  useAuthMe,
  useLogout,
} from "./features/auth/index.js";
import { AnalyticsModal, OkrsView } from "./features/dashboard/index.js";
import {
  CoherenceTreeView,
  TodayView,
  WeeklyReviewView,
  WeekScheduleView,
} from "./features/tracking/index.js";
import { getBaseCopy } from "./lib/i18n.js";
import { useAdvancedMode, useSystemGuideTrigger } from "./lib/preferences.js";
import { createQueryClient } from "./lib/query-client.js";
import {
  clampNavPillLeft,
  computeTabTransitionDir,
  createNavWheelHandler,
  findNavHitIndex,
  type NavPillRect,
  resolveActiveTabIndex,
  type TabTransitionDir,
} from "./lib/shell-nav.js";
import { useTheme } from "./lib/theme.js";
import {
  isMobileDesktopOnlyPath,
  useIsMobileViewport,
} from "./lib/viewport.js";

const PRIMARY_NAV_ROUTES = [
  { to: "/today", tabKey: "today" },
  { to: "/review", tabKey: "review" },
] as const;

const SECONDARY_NAV_ROUTES = [
  { to: "/week", tabKey: "week" },
  { to: "/coherence", tabKey: "coherence" },
  { to: "/okrs", tabKey: "okrs" },
] as const;

type PrimaryTabKey = (typeof PRIMARY_NAV_ROUTES)[number]["tabKey"];

export function AuthenticatedShell({
  initialPreferencesOpen = false,
  initialAnalyticsOpen = false,
  initialSystemMenuOpen = false,
  initialMobile,
  initialAdvancedMode,
}: {
  initialPreferencesOpen?: boolean | undefined;
  initialAnalyticsOpen?: boolean | undefined;
  initialSystemMenuOpen?: boolean | undefined;
  initialMobile?: boolean | undefined;
  initialAdvancedMode?: boolean | undefined;
}) {
  const { data: user } = useAuthMe();
  const { enabled: advancedMode, setAdvancedMode } =
    useAdvancedMode(initialAdvancedMode);
  const { data: announcementBanner } = useAnnouncementBanner();
  const [dismissedBanner, setDismissedBanner] = useState<string | null>(null);
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const [preferencesOpen, setPreferencesOpen] = useState(
    initialPreferencesOpen,
  );
  const [analyticsOpen, setAnalyticsOpen] = useState(initialAnalyticsOpen);
  const [systemGuideOpen, setSystemGuideOpen] = useState(false);
  useSystemGuideTrigger(() => setSystemGuideOpen(true));
  const [systemMenuOpen, setSystemMenuOpen] = useState(initialSystemMenuOpen);
  const systemMenuId = useId();
  const systemMenuWrapRef = useRef<HTMLDivElement | null>(null);
  const systemMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const pendingSystemMenuFocusRef = useRef<"first" | "last" | null>(null);
  const prevPathnameRef = useRef(location.pathname);

  const locale: Locale = user?.locale ?? "en";
  const copy = getBaseCopy(locale);
  const isMobile = useIsMobileViewport(initialMobile);
  const { preference: themePref, setTheme } = useTheme();
  const showDesktopOnlyNotice =
    isMobile && isMobileDesktopOnlyPath(location.pathname);
  const isAdminRoute = location.pathname.startsWith("/admin");
  const isMobileAdminRoute = isAdminRoute;
  const isMobileReviewRoute = location.pathname.startsWith("/review");
  const isMobileSubRoute = isMobileAdminRoute || isMobileReviewRoute;
  const showAnalyticsFab = !isAdminRoute && !showDesktopOnlyNotice;

  useEffect(() => {
    if (isAdminRoute) {
      setAnalyticsOpen(false);
    }
  }, [isAdminRoute]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const activeTabIndex = resolveActiveTabIndex(
    location.pathname,
    PRIMARY_NAV_ROUTES,
  );
  const isSecondaryRouteActive =
    resolveActiveTabIndex(location.pathname, SECONDARY_NAV_ROUTES) >= 0;
  const [tabStage, setTabStage] = useState<{
    pathname: string;
    index: number;
    dir: TabTransitionDir;
  }>(() => ({
    pathname: location.pathname,
    index: activeTabIndex,
    dir: null,
  }));

  if (tabStage.pathname !== location.pathname) {
    setTabStage({
      pathname: location.pathname,
      index: activeTabIndex,
      dir: computeTabTransitionDir(tabStage.index, activeTabIndex),
    });
  }

  const navRef = useRef<HTMLElement | null>(null);
  const tabLinkRefs = useRef<
    Partial<Record<PrimaryTabKey, HTMLAnchorElement | null>>
  >({});
  const [pillStyle, setPillStyle] = useState<NavPillRect | null>(null);
  const [dragPill, setDragPill] = useState<NavPillRect | null>(null);
  const suppressNextClickRef = useRef(false);
  const activeTabIndexRef = useRef(activeTabIndex);
  activeTabIndexRef.current = activeTabIndex;

  useEffect(() => {
    if (prevPathnameRef.current !== location.pathname) {
      prevPathnameRef.current = location.pathname;
      setSystemMenuOpen(false);
    }
  }, [location.pathname]);

  function focusSystemMenuItem(target: "first" | "last") {
    const wrap = systemMenuWrapRef.current;
    if (!wrap) return;
    const items = Array.from(
      wrap.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    );
    if (items.length === 0) return;
    const item = target === "last" ? items[items.length - 1] : items[0];
    item?.focus();
  }

  useEffect(() => {
    if (!systemMenuOpen || typeof document === "undefined") {
      return;
    }

    const pendingTarget = pendingSystemMenuFocusRef.current;
    if (pendingTarget !== null) {
      pendingSystemMenuFocusRef.current = null;
      const wrap = systemMenuWrapRef.current;
      if (wrap) {
        const items = Array.from(
          wrap.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        );
        const item =
          pendingTarget === "last" ? items[items.length - 1] : items[0];
        item?.focus();
      }
    }

    let tabTimer: number | null = null;

    function handleOutsidePointerDown(e: PointerEvent) {
      if (
        e.target instanceof Node &&
        systemMenuWrapRef.current &&
        !systemMenuWrapRef.current.contains(e.target)
      ) {
        setSystemMenuOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSystemMenuOpen(false);
        systemMenuBtnRef.current?.focus();
      } else if (e.key === "Tab") {
        tabTimer = window.setTimeout(() => {
          const active = document.activeElement;
          if (
            active instanceof Node &&
            systemMenuWrapRef.current &&
            !systemMenuWrapRef.current.contains(active)
          ) {
            setSystemMenuOpen(false);
          }
        }, 0);
      }
    }

    function handleFocusIn(e: FocusEvent) {
      if (
        e.target instanceof Node &&
        systemMenuWrapRef.current &&
        !systemMenuWrapRef.current.contains(e.target)
      ) {
        setSystemMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    document.addEventListener("focusin", handleFocusIn);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      if (tabTimer !== null) {
        window.clearTimeout(tabTimer);
      }
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
      document.removeEventListener("focusin", handleFocusIn);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [systemMenuOpen]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    let cancelled = false;
    function syncPill() {
      if (cancelled) return;
      const activeRoute =
        activeTabIndex >= 0 ? PRIMARY_NAV_ROUTES[activeTabIndex] : undefined;
      const activeEl = activeRoute
        ? tabLinkRefs.current[activeRoute.tabKey]
        : null;
      if (!activeEl) {
        setPillStyle(null);
        return;
      }
      setPillStyle({
        left: activeEl.offsetLeft,
        top: activeEl.offsetTop,
        width: activeEl.offsetWidth,
        height: activeEl.offsetHeight,
      });
    }

    syncPill();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => syncPill());
      if (navRef.current) {
        ro.observe(navRef.current);
      }
      for (const item of PRIMARY_NAV_ROUTES) {
        const el = tabLinkRefs.current[item.tabKey];
        if (el) {
          ro.observe(el);
        }
      }
    }

    window.addEventListener("resize", syncPill);
    void document.fonts?.ready.then(() => {
      syncPill();
    });

    return () => {
      cancelled = true;
      ro?.disconnect();
      window.removeEventListener("resize", syncPill);
    };
  }, [activeTabIndex]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const navEl = navRef.current;
    if (!navEl) {
      return;
    }

    const handleWheel = createNavWheelHandler({
      getCurrentIndex: () => activeTabIndexRef.current,
      tabCount: PRIMARY_NAV_ROUTES.length,
      getPageHeight: () => window.innerHeight,
      onStep: (nextIdx) => {
        const targetRoute = PRIMARY_NAV_ROUTES[nextIdx];
        if (targetRoute) {
          navigate(targetRoute.to);
        }
      },
    });

    navEl.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      navEl.removeEventListener("wheel", handleWheel);
    };
  }, [navigate]);

  function handleNavPointerDown(e: ReactPointerEvent<HTMLElement>) {
    if (e.button !== 0 || !navRef.current || !pillStyle || activeTabIndex < 0) {
      return;
    }

    const navEl = navRef.current;
    const navRect = navEl.getBoundingClientRect();
    const startX = e.clientX;
    const startLeft = pillStyle.left;
    const startTop = pillStyle.top;
    const currentWidth = pillStyle.width;
    const currentHeight = pillStyle.height;
    let didDrag = false;
    let lastNavIdx = activeTabIndex;

    function measureTabRects(): NavPillRect[] {
      return PRIMARY_NAV_ROUTES.map((item) => {
        const el = tabLinkRefs.current[item.tabKey];
        if (!el) {
          return { left: 0, top: 0, width: 0, height: 0 };
        }
        return {
          left: el.offsetLeft,
          top: el.offsetTop,
          width: el.offsetWidth,
          height: el.offsetHeight,
        };
      });
    }

    function handlePointerMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      if (!didDrag && Math.abs(dx) < 5) {
        return;
      }
      didDrag = true;
      suppressNextClickRef.current = true;

      const nextLeft = clampNavPillLeft(
        startLeft + dx,
        navRect.width,
        currentWidth,
        4,
      );
      const localY = ev.clientY - navRect.top;
      const rects = measureTabRects();
      const matchedIdx = findNavHitIndex(
        rects,
        nextLeft + currentWidth / 2,
        localY,
      );
      const matchedRect = matchedIdx >= 0 ? rects[matchedIdx] : undefined;

      setDragPill({
        left: nextLeft,
        top: matchedRect?.top ?? startTop,
        width: matchedRect?.width ?? currentWidth,
        height: matchedRect?.height ?? currentHeight,
      });

      if (matchedIdx >= 0 && matchedIdx !== lastNavIdx) {
        const matchedRoute = PRIMARY_NAV_ROUTES[matchedIdx];
        if (matchedRoute) {
          lastNavIdx = matchedIdx;
          navigate(matchedRoute.to);
        }
      }
    }

    function handlePointerUp() {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      setDragPill(null);
      if (didDrag) {
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
      }
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  }

  async function handleLogout() {
    await logout.mutateAsync();
    navigate("/login", { replace: true });
  }

  const activePill = activeTabIndex >= 0 ? (dragPill ?? pillStyle) : null;
  const stageClass =
    tabStage.dir === "next"
      ? "tab-stage dir-next"
      : tabStage.dir === "prev"
        ? "tab-stage dir-prev"
        : "tab-stage";

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl">
      <header className="relative z-30 mb-5 flex items-center justify-between gap-2 border-b border-border-subtle pb-3.5 sm:mb-6 sm:flex-wrap sm:gap-4 sm:pb-4">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <Link
            to="/today"
            className="flex min-w-0 items-center gap-1.5 transition hover:opacity-90 sm:gap-3"
          >
            <img
              src="/logo.svg"
              alt="Consistency Council"
              className="h-7 w-7 shrink-0 sm:h-8 sm:w-8"
            />
            <h1 className="truncate text-sm font-bold tracking-wider sm:text-base">
              <span className="sm:hidden">Council</span>
              <span className="hidden sm:inline">CONSISTENCY COUNCIL</span>
            </h1>
          </Link>
          {isMobile && (
            <span className="shrink-0 rounded-md border border-accent/40 bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-accent uppercase sm:px-2">
              {isMobileReviewRoute
                ? copy.tabs.review
                : copy.mobile.loggingModeBadge}
            </span>
          )}
        </div>

        {!isMobile && (
          <nav
            ref={navRef}
            onPointerDown={handleNavPointerDown}
            onClickCapture={(e) => {
              if (suppressNextClickRef.current) {
                e.preventDefault();
                e.stopPropagation();
                suppressNextClickRef.current = false;
              }
            }}
            className="glass-surface liquid-nav flex flex-wrap gap-1 rounded-xl p-1"
          >
            {activePill && (
              <div
                aria-hidden="true"
                className={`nav-pill ${dragPill ? "is-dragging" : ""}`}
                style={{
                  left: `${activePill.left}px`,
                  top: `${activePill.top}px`,
                  width: `${activePill.width}px`,
                  height: `${activePill.height}px`,
                }}
              />
            )}
            {PRIMARY_NAV_ROUTES.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                draggable={false}
                ref={(el) => {
                  tabLinkRefs.current[item.tabKey] = el;
                }}
                className={({ isActive }) =>
                  `liquid-nav-item rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                    isActive
                      ? activePill
                        ? "text-text"
                        : "bg-hover-surface text-text"
                      : "text-muted hover:text-text"
                  }`
                }
              >
                {copy.tabs[item.tabKey]}
              </NavLink>
            ))}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-1.5 text-xs sm:flex-wrap sm:gap-2">
          {!isMobile && (advancedMode || isSecondaryRouteActive) && (
            <div ref={systemMenuWrapRef} className="relative">
              <button
                ref={systemMenuBtnRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={systemMenuOpen}
                aria-controls={systemMenuId}
                aria-current={isSecondaryRouteActive ? "page" : undefined}
                data-active={isSecondaryRouteActive ? "true" : "false"}
                title={copy.nav.systemPlanMenu}
                onClick={() => setSystemMenuOpen((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    const target = e.key === "ArrowUp" ? "last" : "first";
                    if (!systemMenuOpen) {
                      pendingSystemMenuFocusRef.current = target;
                      setSystemMenuOpen(true);
                    } else {
                      focusSystemMenuItem(target);
                    }
                  }
                }}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium transition ${
                  isSecondaryRouteActive
                    ? "border-accent bg-accent/15 text-accent"
                    : "border-border-subtle bg-surface text-muted hover:border-border-hover hover:text-text"
                }`}
              >
                <span>{copy.nav.systemPlan}</span>
                <span
                  aria-hidden="true"
                  className={`text-[10px] transition-transform ${
                    systemMenuOpen ? "rotate-180" : ""
                  }`}
                >
                  ▾
                </span>
              </button>

              {systemMenuOpen && (
                <div
                  id={systemMenuId}
                  role="menu"
                  aria-label={copy.nav.systemPlanMenu}
                  onKeyDown={(e) => {
                    const items = Array.from(
                      e.currentTarget.querySelectorAll<HTMLElement>(
                        '[role="menuitem"]',
                      ),
                    );
                    if (items.length === 0) return;
                    const currentIdx =
                      document.activeElement instanceof HTMLElement
                        ? items.indexOf(document.activeElement)
                        : -1;
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      const nextIdx =
                        currentIdx >= 0 ? (currentIdx + 1) % items.length : 0;
                      items[nextIdx]?.focus();
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      const prevIdx =
                        currentIdx >= 0
                          ? (currentIdx - 1 + items.length) % items.length
                          : items.length - 1;
                      items[prevIdx]?.focus();
                    } else if (e.key === "Home") {
                      e.preventDefault();
                      items[0]?.focus();
                    } else if (e.key === "End") {
                      e.preventDefault();
                      items[items.length - 1]?.focus();
                    }
                  }}
                  className="system-menu left-0 grid gap-0.5 sm:left-auto sm:right-0"
                >
                  {SECONDARY_NAV_ROUTES.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setSystemMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex w-full items-center rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                          isActive
                            ? "bg-accent/15 font-semibold text-accent"
                            : "text-text hover:bg-hover-surface"
                        }`
                      }
                    >
                      {copy.tabs[item.tabKey]}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            data-header-system-guide="true"
            aria-label={copy.nav.systemGuide}
            title={copy.nav.systemGuide}
            onClick={() => setSystemGuideOpen(true)}
            className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface font-mono text-xs font-bold text-muted transition hover:border-accent/50 hover:text-accent sm:inline-flex"
          >
            ?
          </button>

          <ThemeSwitcher
            variant="cycle"
            preference={themePref}
            onChange={setTheme}
            labels={copy.theme}
          />

          {user && (
            <button
              type="button"
              onClick={() => setPreferencesOpen(true)}
              aria-label={copy.nav.editPreferences}
              title={copy.nav.editPreferences}
              className="flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2 py-1.5 font-medium text-text transition hover:border-accent/50 sm:min-w-0 sm:px-3"
            >
              <span className="hidden max-w-[140px] truncate sm:inline sm:max-w-none">
                {user.displayName}
              </span>
              <span
                className="text-sm text-muted sm:text-xs"
                aria-hidden="true"
              >
                ⚙
              </span>
            </button>
          )}
          {isMobile && isMobileSubRoute && (
            <NavLink
              to="/today"
              data-mobile-back-to-today="true"
              {...(isMobileAdminRoute
                ? { "data-mobile-admin-back": "true" }
                : {})}
              aria-label={copy.nav.backToToday}
              title={copy.nav.backToToday}
              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-accent/50 bg-accent/15 px-2.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/25"
            >
              <NavArrowIcon direction="left" size="sm" />
              <span>{copy.tabs.today}</span>
            </NavLink>
          )}
          {isMobile &&
            user?.role === "admin" &&
            !location.pathname.startsWith("/admin") && (
              <NavLink
                to="/admin/invites"
                data-mobile-admin-invites="true"
                aria-label={copy.nav.mobileInvitesBtn}
                title={copy.nav.mobileInvitesBtn}
                className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-lg border border-accent/40 bg-accent/12 px-2 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/20"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  className="h-4 w-4"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-8 10a5 5 0 0 1 10 0M15.5 7v5M13 9.5h5"
                  />
                </svg>
              </NavLink>
            )}
          {!isMobile && user?.role === "admin" && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `rounded-lg border px-3 py-1.5 font-medium transition ${
                  isActive || location.pathname.startsWith("/admin")
                    ? "border-accent bg-accent/15 text-accent"
                    : "border-border-subtle bg-surface text-text hover:border-accent/50"
                }`
              }
            >
              {copy.nav.invites}
            </NavLink>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={logout.isPending}
            className="min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 font-medium text-muted transition hover:border-border-hover hover:text-text sm:px-3"
          >
            {copy.nav.logout}
          </button>
        </div>
      </header>

      {announcementBanner && dismissedBanner !== announcementBanner && (
        <div
          role="status"
          className="mb-5 flex min-w-0 items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accent/12 px-4 py-2.5 text-xs text-accent-fg"
        >
          <span className="min-w-0 flex-1 break-words">
            {announcementBanner}
          </span>
          <button
            type="button"
            aria-label="Close announcement"
            onClick={() => setDismissedBanner(announcementBanner)}
            className="shrink-0 cursor-pointer rounded-md px-1.5 py-0.5 text-muted hover:bg-hover-surface hover:text-text"
          >
            ✕
          </button>
        </div>
      )}

      <main className="w-full min-w-0 overflow-x-clip pb-28 sm:pb-24">
        {isMobile && !showDesktopOnlyNotice && (
          <IosInstallTip locale={locale} />
        )}
        <div key={location.pathname} className={`w-full min-w-0 ${stageClass}`}>
          {showDesktopOnlyNotice ? (
            <DesktopOnlyNotice locale={locale} />
          ) : (
            <Outlet />
          )}
        </div>
      </main>

      <div className="bottom-dock" aria-hidden="true" />

      {showAnalyticsFab && (
        <>
          <button
            type="button"
            onClick={() => setAnalyticsOpen(true)}
            className="fab-analytics fixed z-40 flex cursor-pointer items-center gap-2 rounded-full border border-accent/40 px-4 py-2.5 text-xs font-semibold text-accent hover:border-accent hover:bg-accent/15"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
            >
              <path d="M3 16.5a1 1 0 0 1-1-1v-4a1 1 0 1 1 2 0v4a1 1 0 0 1-1 1Zm5 0a1 1 0 0 1-1-1v-8a1 1 0 1 1 2 0v8a1 1 0 0 1-1 1Zm5 0a1 1 0 0 1-1-1v-5a1 1 0 1 1 2 0v5a1 1 0 0 1-1 1Zm5 0a1 1 0 0 1-1-1v-11a1 1 0 1 1 2 0v11a1 1 0 0 1-1 1Z" />
            </svg>
            <span>{copy.nav.analytics}</span>
          </button>

          <AnalyticsModal
            open={analyticsOpen}
            onClose={() => setAnalyticsOpen(false)}
            advancedMode={advancedMode}
          />
        </>
      )}

      <PreferencesModal
        open={preferencesOpen}
        onClose={() => setPreferencesOpen(false)}
        onOpenAdmin={
          user?.role === "admin" ? () => navigate("/admin") : undefined
        }
        onOpenInvites={
          user?.role === "admin" ? () => navigate("/admin/invites") : undefined
        }
        onOpenReview={isMobile ? () => navigate("/review") : undefined}
      />

      <SystemGuideModal
        open={systemGuideOpen}
        locale={locale}
        advancedMode={advancedMode}
        onClose={() => setSystemGuideOpen(false)}
        onEnableAdvancedMode={() => {
          setAdvancedMode(true);
          setSystemGuideOpen(false);
        }}
      />
    </div>
  );
}

export function AppRoutes() {
  return (
    <div className="safe-app-shell min-h-screen w-full overflow-x-clip bg-bg text-text">
      <Routes>
        <Route element={<RedirectIfAuthenticated />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<RequireAuth />}>
          <Route element={<AuthenticatedShell />}>
            <Route path="/today" element={<TodayView />} />
            <Route path="/week" element={<WeekScheduleView />} />
            <Route path="/coherence" element={<CoherenceTreeView />} />
            <Route path="/review" element={<WeeklyReviewView />} />
            <Route path="/okrs" element={<OkrsView />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminInvitesPage />} />
              <Route
                path="/admin/invites"
                element={<AdminInvitesPage initialTab="invites" />}
              />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/today" replace />} />
      </Routes>
    </div>
  );
}

export function App() {
  const [queryClient] = useState(() => createQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
