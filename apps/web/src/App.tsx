import type { Locale } from "@coherence/contracts";
import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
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
  useAuthMe,
  useLogout,
} from "./features/auth/index.js";
import { OkrsView } from "./features/dashboard/index.js";
import {
  CoherenceTreeView,
  TodayView,
  WeeklyReviewView,
  WeekScheduleView,
} from "./features/tracking/index.js";
import { getBaseCopy } from "./lib/i18n.js";
import { createQueryClient } from "./lib/query-client.js";

const NAV_ROUTES = [
  { to: "/today", tabKey: "today" },
  { to: "/week", tabKey: "week" },
  { to: "/coherence", tabKey: "coherence" },
  { to: "/review", tabKey: "review" },
  { to: "/okrs", tabKey: "okrs" },
] as const;

export function AuthenticatedShell({
  initialPreferencesOpen = false,
}: {
  initialPreferencesOpen?: boolean | undefined;
}) {
  const { data: user } = useAuthMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const [preferencesOpen, setPreferencesOpen] = useState(
    initialPreferencesOpen,
  );

  const locale: Locale = user?.locale ?? "de";
  const copy = getBaseCopy(locale);

  async function handleLogout() {
    await logout.mutateAsync();
    navigate("/login", { replace: true });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="Coherence" className="h-8 w-8" />
          <h1 className="text-base font-bold tracking-wider">COHERENCE</h1>
        </div>

        <nav className="glass-surface flex flex-wrap gap-1 rounded-xl p-1">
          {NAV_ROUTES.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                  isActive
                    ? "bg-white/15 text-white"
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
              to="/admin/invites"
              className={({ isActive }) =>
                `rounded-lg border px-3 py-1.5 font-medium transition ${
                  isActive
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

      <main>
        <Outlet />
      </main>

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
