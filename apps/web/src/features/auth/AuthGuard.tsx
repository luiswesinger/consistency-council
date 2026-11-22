import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useAuthMe } from "./use-auth.js";

function AuthLoadingScreen() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="glass-surface rounded-2xl px-6 py-4 text-sm text-[#7d8b9e]">
        Sitzung wird geprüft...
      </div>
    </div>
  );
}

export function RequireAuth({ children }: { children?: ReactNode }) {
  const { data: user, isPending } = useAuthMe();
  const location = useLocation();

  if (isPending) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{ from: `${location.pathname}${location.search}` }}
        replace
      />
    );
  }

  return children ?? <Outlet />;
}

export function RequireAdmin({ children }: { children?: ReactNode }) {
  const { data: user, isPending } = useAuthMe();

  if (isPending) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/today" replace />;
  }

  return children ?? <Outlet />;
}

export function RedirectIfAuthenticated({
  children,
}: {
  children?: ReactNode;
}) {
  const { data: user, isPending } = useAuthMe();

  if (isPending) {
    return <AuthLoadingScreen />;
  }

  if (user) {
    return <Navigate to="/today" replace />;
  }

  return children ?? <Outlet />;
}
