import type { Locale } from "@coherence/contracts";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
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
import { createQueryClient } from "./lib/query-client.js";
import {
  clampNavPillLeft,
  computeTabTransitionDir,
  findNavHitIndex,
  type NavPillRect,
  resolveActiveTabIndex,
  stepTabIndexByWheel,
  type TabTransitionDir,
} from "./lib/shell-nav.js";

const NAV_ROUTES = [
  { to: "/today", tabKey: "today" },
  { to: "/week", tabKey: "week" },
  { to: "/coherence", tabKey: "coherence" },
  { to: "/review", tabKey: "review" },
  { to: "/okrs", tabKey: "okrs" },
] as const;

type TabKey = (typeof NAV_ROUTES)[number]["tabKey"];

export function AuthenticatedShell({
  initialPreferencesOpen = false,
  initialAnalyticsOpen = false,
}: {
  initialPreferencesOpen?: boolean | undefined;
  initialAnalyticsOpen?: boolean | undefined;
}) {
  const { data: user } = useAuthMe();
  const { data: announcementBanner } = useAnnouncementBanner();
  const [dismissedBanner, setDismissedBanner] = useState<string | null>(null);
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const [preferencesOpen, setPreferencesOpen] = useState(
    initialPreferencesOpen,
  );
  const [analyticsOpen, setAnalyticsOpen] = useState(initialAnalyticsOpen);

  const locale: Locale = user?.locale ?? "de";
  const copy = getBaseCopy(locale);

  const activeTabIndex = resolveActiveTabIndex(location.pathname, NAV_ROUTES);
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
  const tabLinkRefs = useRef<Partial<Record<TabKey, HTMLAnchorElement | null>>>(
    {},
  );
  const [pillStyle, setPillStyle] = useState<NavPillRect | null>(null);
  const [dragPill, setDragPill] = useState<NavPillRect | null>(null);
  const suppressNextClickRef = useRef(false);
  const lastWheelRef = useRef(0);
  const activeTabIndexRef = useRef(activeTabIndex);
  activeTabIndexRef.current = activeTabIndex;

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    let cancelled = false;
    function syncPill() {
      if (cancelled) return;
      const activeRoute =
        activeTabIndex >= 0 ? NAV_ROUTES[activeTabIndex] : undefined;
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
      for (const item of NAV_ROUTES) {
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

    function handleWheel(e: WheelEvent) {
      const currentIdx = activeTabIndexRef.current;
      if (currentIdx < 0) return;

      const delta =
        Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 4) return;
      e.preventDefault();

      const now = performance.now();
      if (now - lastWheelRef.current < 110) return;
      const nextIdx = stepTabIndexByWheel(currentIdx, delta, NAV_ROUTES.length);
      if (nextIdx < 0) return;
      const targetRoute = NAV_ROUTES[nextIdx];
      if (!targetRoute) return;
      lastWheelRef.current = now;
      navigate(targetRoute.to);
    }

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
      return NAV_ROUTES.map((item) => {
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
        const matchedRoute = NAV_ROUTES[matchedIdx];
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
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="Consistency Council" className="h-8 w-8" />
          <h1 className="text-base font-bold tracking-wider">
            CONSISTENCY COUNCIL
          </h1>
        </div>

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
          {NAV_ROUTES.map((item) => (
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
                      ? "text-white"
                      : "bg-white/15 text-white"
                    : "text-[#7d8b9e] hover:text-white"
                }`
              }
            >
              {copy.tabs[item.tabKey]}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 text-xs">
          {user && (
            <button
              type="button"
              onClick={() => setPreferencesOpen(true)}
              aria-label={copy.nav.editPreferences}
              title={copy.nav.editPreferences}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#11161d] px-3 py-1.5 font-medium text-[#eef2f6] transition hover:border-[#38bdf8]/50 hover:text-white"
            >
              <span>{user.displayName}</span>
              <span className="text-[#7d8b9e]" aria-hidden="true">
                ⚙
              </span>
            </button>
          )}
          {user?.role === "admin" && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `rounded-lg border px-3 py-1.5 font-medium transition ${
                  isActive || location.pathname.startsWith("/admin")
                    ? "border-[#38bdf8] bg-[#38bdf8]/15 text-[#38bdf8]"
                    : "border-white/10 bg-[#11161d] text-[#eef2f6] hover:border-[#38bdf8]/50"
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
            className="cursor-pointer rounded-lg border border-white/10 bg-[#11161d] px-3 py-1.5 font-medium text-[#7d8b9e] transition hover:border-white/25 hover:text-white"
          >
            {copy.nav.logout}
          </button>
        </div>
      </header>

      {announcementBanner && dismissedBanner !== announcementBanner && (
        <div
          role="status"
          className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-4 py-2.5 text-xs text-[#bae6fd]"
        >
          <span>{announcementBanner}</span>
          <button
            type="button"
            aria-label="Close announcement"
            onClick={() => setDismissedBanner(announcementBanner)}
            className="cursor-pointer rounded-md px-1.5 py-0.5 text-[#7d8b9e] hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      <main className="overflow-x-clip pb-24">
        <div key={location.pathname} className={stageClass}>
          <Outlet />
        </div>
      </main>

      <div className="bottom-dock" aria-hidden="true" />

      <button
        type="button"
        onClick={() => setAnalyticsOpen(true)}
        className="fab-analytics fixed right-6 bottom-6 z-40 flex cursor-pointer items-center gap-2 rounded-full border border-[#38bdf8]/40 bg-[#161d26]/95 px-4 py-2.5 text-xs font-semibold text-[#38bdf8] hover:border-[#38bdf8] hover:bg-[#38bdf8]/15"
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
      />

      <PreferencesModal
        open={preferencesOpen}
        onClose={() => setPreferencesOpen(false)}
      />
    </div>
  );
}

export function AppRoutes() {
  return (
    <div className="min-h-screen bg-[#090c10] px-4 py-6 text-[#eef2f6] sm:px-8">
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
              <Route path="/admin/invites" element={<AdminInvitesPage />} />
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
