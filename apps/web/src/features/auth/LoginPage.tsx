import type { Locale } from "@coherence/contracts";
import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ApiClientError } from "../../lib/api-client.js";
import { useAuthI18n } from "./auth-i18n.js";
import { GuestLocaleSwitcher } from "./GuestLocaleSwitcher.js";
import { useLogin } from "./use-auth.js";

function getRedirectTarget(state: unknown): string {
  if (
    typeof state === "object" &&
    state !== null &&
    "from" in state &&
    typeof state.from === "string" &&
    state.from.startsWith("/") &&
    !state.from.startsWith("//")
  ) {
    return state.from;
  }
  return "/today";
}

export function LoginPage({
  locale: explicitLocale,
}: {
  locale?: Locale | undefined;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const loginMutation = useLogin();
  const { locale, copy, setGuestLocale } = useAuthI18n(explicitLocale);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const redirectTarget = getRedirectTarget(location.state);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    try {
      await loginMutation.mutateAsync({
        username: username.trim().toLowerCase(),
        password,
      });
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(copy.login.errorFallback);
      }
    }
  }

  return (
    <div className="mx-auto mt-10 max-w-md">
      <section className="glass-surface rounded-2xl p-6 sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.svg"
              alt="Consistency Council"
              className="h-9 w-9"
            />
            <div>
              <h2 className="text-lg font-bold text-[#eef2f6]">
                {copy.login.title}
              </h2>
              <p className="text-xs text-[#7d8b9e]">{copy.login.subtitle}</p>
            </div>
          </div>
          <GuestLocaleSwitcher
            locale={locale}
            ariaLabel={copy.common.languageLabel}
            onChange={setGuestLocale}
          />
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3.5 py-2.5 text-sm text-[#fecaca]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-4">
          <label className="grid gap-1.5 text-xs font-medium text-[#7d8b9e]">
            {copy.login.usernameLabel}
            <input
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={copy.login.usernamePlaceholder}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2.5 text-sm text-[#eef2f6] outline-none transition focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-medium text-[#7d8b9e]">
            {copy.login.passwordLabel}
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={copy.login.passwordPlaceholder}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2.5 text-sm text-[#eef2f6] outline-none transition focus:border-[#38bdf8]"
            />
          </label>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="mt-1 cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2.5 text-sm font-semibold text-[#071018] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loginMutation.isPending
              ? copy.login.submitting
              : copy.login.submit}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-[#7d8b9e]">
          <span>{copy.login.invitePrompt}</span>
          <Link
            to="/register"
            className="font-medium text-[#38bdf8] hover:underline"
          >
            {copy.login.registerLink}
          </Link>
        </div>
      </section>
    </div>
  );
}
