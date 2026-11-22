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
import { BASE_I18N } from "./lib/i18n.js";
import { createQueryClient } from "./lib/query-client.js";

const NAV_ITEMS = [
  { to: "/today", label: BASE_I18N.de.tabs.today },
  { to: "/week", label: BASE_I18N.de.tabs.week },
  { to: "/coherence", label: BASE_I18N.de.tabs.coherence },
  { to: "/review", label: BASE_I18N.de.tabs.review },
  { to: "/okrs", label: BASE_I18N.de.tabs.okrs },
] as const;

function AuthenticatedShell() {
  const { data: user } = useAuthMe();
  const logout = useLogout();
  const navigate = useNavigate();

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
          {NAV_ITEMS.map((item) => (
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
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 text-xs">
          {user && (
            <span className="rounded-lg border border-white/10 bg-[#11161d] px-3 py-1.5 font-medium text-[#eef2f6]">
              {user.displayName}
            </span>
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
              {BASE_I18N.de.nav.invites}
            </NavLink>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={logout.isPending}
            className="cursor-pointer rounded-lg border border-white/10 bg-[#11161d] px-3 py-1.5 font-medium text-[#7d8b9e] transition hover:border-white/25 hover:text-white"
          >
            Abmelden
          </button>
        </div>
      </header>

      <main>
        <Outlet />
      </main>
    </div>
  );
}

export function App() {
  const [queryClient] = useState(() => createQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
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
      </BrowserRouter>
    </QueryClientProvider>
  );
}
