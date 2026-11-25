import { type Locale, LocaleSchema } from "@coherence/contracts";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiClientError } from "../../lib/api-client.js";
import { useAuthI18n } from "./auth-i18n.js";
import { GuestLocaleSwitcher } from "./GuestLocaleSwitcher.js";
import { getBrowserTimezone } from "./preferences-helpers.js";
import { useCheckInvite, useRegister } from "./use-auth.js";

const LOCALE_OPTIONS: readonly Locale[] = ["de", "en", "es"];

export function RegisterPage({
  locale: explicitLocale,
}: {
  locale?: Locale | undefined;
}) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const registerMutation = useRegister();
  const {
    locale: activeLocale,
    copy,
    setGuestLocale,
  } = useAuthI18n(explicitLocale);

  const [inviteCode, setInviteCode] = useState(
    () => searchParams.get("code") ?? "",
  );
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [locale, setLocale] = useState<Locale>(activeLocale);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setLocale(activeLocale);
  }, [activeLocale]);

  const inviteCheck = useCheckInvite(inviteCode);
  const inviteInfo = inviteCheck.data;

  function handleLocaleChange(next: Locale) {
    setLocale(next);
    setGuestLocale(next);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 12) {
      setErrorMsg(copy.register.errPasswordLength);
      return;
    }
    if (password !== passwordConfirm) {
      setErrorMsg(copy.register.errPasswordMismatch);
      return;
    }

    try {
      await registerMutation.mutateAsync({
        inviteCode: inviteCode.trim(),
        username: username.trim().toLowerCase(),
        displayName: displayName.trim(),
        ...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
        password,
        timezone: getBrowserTimezone(),
        locale,
      });
      navigate("/today", { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(copy.register.errorFallback);
      }
    }
  }

  return (
    <div className="mx-auto mt-8 max-w-md">
      <section className="glass-surface rounded-2xl p-6 sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#eef2f6]">
              {copy.register.title}
            </h2>
            <p className="mt-1 text-xs text-[#7d8b9e]">
              {copy.register.subtitle}
            </p>
          </div>
          <GuestLocaleSwitcher
            locale={locale}
            ariaLabel={copy.common.languageLabel}
            onChange={handleLocaleChange}
          />
        </div>

        {inviteCode.trim().length >= 16 && inviteCheck.isFetching && (
          <div className="mb-4 rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-xs text-[#7d8b9e]">
            {copy.register.checkingInvite}
          </div>
        )}

        {inviteInfo?.valid && (
          <div className="mb-4 rounded-xl border border-[#22c55e]/50 bg-[#22c55e]/12 px-3.5 py-2.5 text-xs text-[#bbf7d0]">
            {copy.register.inviteValidPrefix}{" "}
            <strong>{inviteInfo.label}</strong>
            {inviteInfo.requiresEmailMatch && (
              <span className="mt-1 block text-[#fcd34d]">
                {copy.register.inviteEmailRequiredNote}
              </span>
            )}
          </div>
        )}

        {inviteInfo && !inviteInfo.valid && (
          <div className="mb-4 rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3.5 py-2.5 text-xs text-[#fecaca]">
            {copy.register.inviteInvalid}
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3.5 py-2.5 text-sm text-[#fecaca]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-3.5">
          <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
            {copy.register.inviteCodeLabel}
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder={copy.register.inviteCodePlaceholder}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 font-mono text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
              {copy.register.usernameLabel}
              <input
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={copy.register.usernamePlaceholder}
                className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              />
            </label>

            <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
              {copy.register.displayNameLabel}
              <input
                type="text"
                autoComplete="name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={copy.register.displayNamePlaceholder}
                className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              />
            </label>
          </div>

          <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
            {inviteInfo?.requiresEmailMatch
              ? copy.register.emailRequiredLabel
              : copy.register.emailOptionalLabel}
            <input
              type="email"
              autoComplete="email"
              required={inviteInfo?.requiresEmailMatch ?? false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={copy.register.emailPlaceholder}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
            {copy.register.localeLabel}
            <select
              value={locale}
              onChange={(e) => {
                const parsed = LocaleSchema.safeParse(e.target.value);
                if (parsed.success) {
                  handleLocaleChange(parsed.data);
                }
              }}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {copy.common.localeNames[opt]}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
            {copy.register.passwordLabel}
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={copy.register.passwordPlaceholder}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
            {copy.register.confirmPasswordLabel}
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              placeholder={copy.register.confirmPasswordPlaceholder}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="mt-1 cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2.5 text-sm font-semibold text-[#071018] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {registerMutation.isPending
              ? copy.register.submitting
              : copy.register.submit}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-[#7d8b9e]">
          <span>{copy.register.alreadyRegistered}</span>
          <Link
            to="/login"
            className="font-medium text-[#38bdf8] hover:underline"
          >
            {copy.register.loginLink}
          </Link>
        </div>
      </section>
    </div>
  );
}
