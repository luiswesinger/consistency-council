import type { Locale } from "@coherence/contracts";
import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ThemeSwitcher } from "../../components/ui/ThemeSwitcher.js";
import { ApiClientError } from "../../lib/api-client.js";
import { getBaseCopy } from "../../lib/i18n.js";
import { useTheme } from "../../lib/theme.js";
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
  const { preference: themePref, setTheme } = useTheme();
  const baseCopy = getBaseCopy(locale);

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
    <div className="mx-auto mt-6 w-full min-w-0 max-w-md sm:mt-10">
      <section className="glass-surface rounded-2xl p-5 sm:p-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.svg"
              alt="Consistency Council"
              className="h-9 w-9"
            />
            <div>
              <h2 className="text-lg font-bold text-text">
                {copy.login.title}
              </h2>
              <p className="text-xs text-muted">{copy.login.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeSwitcher
              preference={themePref}
              onChange={setTheme}
              labels={baseCopy.theme}
              variant="cycle"
            />
            <GuestLocaleSwitcher
              locale={locale}
              ariaLabel={copy.common.languageLabel}
              onChange={setGuestLocale}
            />
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-bad/60 bg-bad/15 px-3.5 py-2.5 text-sm text-bad-fg">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4">
          <label className="grid min-w-0 grid-cols-1 gap-1.5 text-xs font-medium text-muted">
            {copy.login.usernameLabel}
            <input
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={copy.login.usernamePlaceholder}
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2.5 text-sm text-text outline-none transition focus:border-accent"
            />
          </label>

          <label className="grid min-w-0 grid-cols-1 gap-1.5 text-xs font-medium text-muted">
            {copy.login.passwordLabel}
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={copy.login.passwordPlaceholder}
              className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2.5 text-sm text-text outline-none transition focus:border-accent"
            />
          </label>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="mt-1 min-h-11 cursor-pointer rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loginMutation.isPending
              ? copy.login.submitting
              : copy.login.submit}
          </button>
        </form>

        <p className="mt-3 text-center text-[11px] text-muted">
          {copy.login.forgotPasswordHint}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4 text-xs text-muted">
          <span>{copy.login.invitePrompt}</span>
          <Link
            to="/register"
            className="font-medium text-accent hover:underline"
          >
            {copy.login.registerLink}
          </Link>
        </div>
      </section>
    </div>
  );
}
