import type { Locale } from "@coherence/contracts";
import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useAuthI18n } from "./auth-i18n.js";
import { useAuthMe } from "./use-auth.js";

export function AuthLoadingScreen({ locale }: { locale?: Locale | undefined }) {
  const { copy } = useAuthI18n(locale);
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="glass-surface rounded-2xl px-6 py-4 text-sm text-[#7d8b9e]">
        {copy.guard.checkingSession}
      </div>
    </div>
  );
}

export function RequireAuth({
  children,
  locale,
}: {
  children?: ReactNode;
  locale?: Locale | undefined;
}) {
  const { data: user, isPending } = useAuthMe();
  const location = useLocation();

  if (isPending) {
    return <AuthLoadingScreen locale={locale} />;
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

export function RequireAdmin({
  children,
  locale,
}: {
  children?: ReactNode;
  locale?: Locale | undefined;
}) {
  const { data: user, isPending } = useAuthMe();

  if (isPending) {
    return <AuthLoadingScreen locale={locale} />;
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
  locale,
}: {
  children?: ReactNode;
  locale?: Locale | undefined;
}) {
  const { data: user, isPending } = useAuthMe();

  if (isPending) {
    return <AuthLoadingScreen locale={locale} />;
  }

  if (user) {
    return <Navigate to="/today" replace />;
  }

  return children ?? <Outlet />;
}
