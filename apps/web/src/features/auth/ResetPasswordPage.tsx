import type { Locale } from "@coherence/contracts";
import { type FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ApiClientError } from "../../lib/api-client.js";
import { useAuthI18n } from "./auth-i18n.js";
import { GuestLocaleSwitcher } from "./GuestLocaleSwitcher.js";
import { useConfirmPasswordReset } from "./use-auth.js";

export function ResetPasswordPage({
  locale: explicitLocale,
}: {
  locale?: Locale | undefined;
}) {
  const [searchParams] = useSearchParams();
  const confirmReset = useConfirmPasswordReset();
  const { locale, copy, setGuestLocale } = useAuthI18n(explicitLocale);

  const [token, setToken] = useState(() => searchParams.get("token") ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 12) {
      setErrorMsg(copy.reset.errPasswordLength);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(copy.reset.errPasswordMismatch);
      return;
    }

    try {
      await confirmReset.mutateAsync({
        token: token.trim(),
        newPassword,
      });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(copy.reset.errorFallback);
      }
    }
  }

  return (
    <div className="mx-auto mt-10 max-w-md">
      <section className="glass-surface rounded-2xl p-6 sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#eef2f6]">
              {copy.reset.title}
            </h2>
            <p className="mt-1 text-xs text-[#7d8b9e]">{copy.reset.subtitle}</p>
          </div>
          <GuestLocaleSwitcher
            locale={locale}
            ariaLabel={copy.common.languageLabel}
            onChange={setGuestLocale}
          />
        </div>

        {done ? (
          <div className="grid gap-4">
            <div className="rounded-xl border border-[#22c55e]/50 bg-[#22c55e]/15 px-3.5 py-3 text-sm text-[#bbf7d0]">
              {copy.reset.successMessage}
            </div>
            <Link
              to="/login"
              className="rounded-xl bg-[#38bdf8] px-4 py-2.5 text-center text-sm font-semibold text-[#071018] transition hover:brightness-110"
            >
              {copy.reset.loginNow}
            </Link>
          </div>
        ) : (
          <>
            {errorMsg && (
              <div className="mb-4 rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3.5 py-2.5 text-sm text-[#fecaca]">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="grid gap-3.5">
              <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
                {copy.reset.tokenLabel}
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={copy.reset.tokenPlaceholder}
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 font-mono text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                />
              </label>

              <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
                {copy.reset.newPasswordLabel}
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                />
              </label>

              <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
                {copy.reset.confirmPasswordLabel}
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                />
              </label>

              <button
                type="submit"
                disabled={confirmReset.isPending}
                className="mt-1 cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2.5 text-sm font-semibold text-[#071018] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {confirmReset.isPending
                  ? copy.reset.submitting
                  : copy.reset.submit}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
