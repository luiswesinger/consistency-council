import { type FormEvent, useState } from "react";
import type { SiteCopy } from "../lib/i18n.js";
import {
  type InviteResolution,
  resolveInviteInput,
} from "../lib/site-config.js";

export interface AccessSectionProps {
  copy: SiteCopy;
  appUrl: string | null;
  loginUrl: string | null;
  registerUrl: string | null;
}

export function AccessSection({
  copy,
  appUrl,
  loginUrl,
  registerUrl,
}: AccessSectionProps) {
  const { access } = copy;
  const [inviteInput, setInviteInput] = useState("");
  const [submittedResult, setSubmittedResult] =
    useState<InviteResolution | null>(null);

  const liveResolution = resolveInviteInput(inviteInput, appUrl);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const resolved = resolveInviteInput(inviteInput, appUrl);
    setSubmittedResult(resolved);
    if (resolved.kind === "url" && typeof window !== "undefined") {
      window.location.assign(resolved.href);
    }
  }

  return (
    <section
      id="access"
      className="border-b border-border-subtle py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <span className="inline-block rounded-full border border-accent/35 bg-accent/12 px-3 py-1 font-mono text-[11px] font-semibold tracking-wide text-accent uppercase">
            {access.eyebrow}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
            {access.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            {access.subtitle}
          </p>
        </div>

        {/* 3 Onboarding Steps */}
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {access.steps.map((step) => (
            <li
              key={step.step}
              className="glass-surface rounded-2xl p-5 sm:p-6"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-accent/15 font-mono text-xs font-bold text-accent">
                {step.step}
              </span>
              <h3 className="mt-3 text-base font-bold text-text">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {step.body}
              </p>
            </li>
          ))}
        </ol>

        {/* Redeem + Existing Member Split Cards */}
        <div className="mt-6 grid gap-5 lg:grid-cols-12">
          {/* Quick Redeem Form */}
          <div className="glass-surface rounded-2xl p-5 sm:p-6 lg:col-span-7">
            <h3 className="text-lg font-bold text-text">
              {access.redeem.title}
            </h3>
            <p className="mt-1 text-sm text-muted">{access.redeem.subtitle}</p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              <label className="block text-xs font-semibold text-muted">
                {access.redeem.inputLabel}
                <input
                  type="text"
                  value={inviteInput}
                  data-invite-input="true"
                  onChange={(e) => {
                    setInviteInput(e.target.value);
                    if (submittedResult) {
                      setSubmittedResult(null);
                    }
                  }}
                  placeholder={access.redeem.inputPlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2.5 text-sm text-text outline-none transition focus:border-accent"
                />
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  data-invite-submit="true"
                  className="min-h-11 cursor-pointer rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition hover:brightness-110"
                >
                  {access.redeem.submitBtn}
                </button>

                {registerUrl && (
                  <a
                    href={registerUrl}
                    data-access-register-link="true"
                    className="inline-flex min-h-11 items-center rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-xs font-semibold text-text transition hover:border-accent/50"
                  >
                    {access.redeem.registerWithoutCodeBtn} →
                  </a>
                )}
              </div>
            </form>

            {liveResolution.kind === "url" && (
              <div className="mt-3 rounded-xl border border-ok/40 bg-ok/10 px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-ok-fg">
                  {access.redeem.readyLinkPrefix}{" "}
                </span>
                <a
                  href={liveResolution.href}
                  data-invite-resolved-link="true"
                  className="break-all font-mono text-text underline hover:text-accent"
                >
                  {liveResolution.href}
                </a>
              </div>
            )}

            {submittedResult?.kind === "empty" && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-warn/45 bg-warn/15 px-3.5 py-2.5 text-xs font-medium text-warn-fg"
              >
                {access.redeem.errorEmpty}
              </p>
            )}

            {submittedResult?.kind === "invalid" && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-bad/50 bg-bad/15 px-3.5 py-2.5 text-xs font-medium text-bad-fg"
              >
                {access.redeem.errorInvalid}
              </p>
            )}

            {submittedResult?.kind === "needs_app_url" && (
              <div
                role="status"
                className="mt-3 rounded-xl border border-warn/45 bg-warn/15 px-3.5 py-2.5 text-xs text-warn-fg"
              >
                <div className="font-bold">
                  {access.redeem.needsAppUrlTitle} ({submittedResult.code})
                </div>
                <p className="mt-1 text-muted">
                  {access.redeem.needsAppUrlBody}
                </p>
              </div>
            )}

            <p className="mt-3 text-xs text-muted">
              {access.redeem.hintDefault}
            </p>
          </div>

          {/* Member Login Card */}
          <div className="glass-surface flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-5">
            <div>
              <h3 className="text-lg font-bold text-text">
                {access.member.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {access.member.subtitle}
              </p>

              {loginUrl ? (
                <a
                  href={loginUrl}
                  data-access-login-link="true"
                  className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-accent/50 bg-accent/15 px-5 py-2.5 text-sm font-semibold text-accent transition hover:bg-accent/25"
                >
                  {access.member.ctaBtn} →
                </a>
              ) : (
                <div className="mt-5 rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-3 text-xs leading-relaxed text-muted">
                  {access.member.noUrlHint}
                </div>
              )}
            </div>

            <p className="mt-6 border-t border-border-subtle pt-4 text-xs leading-relaxed text-muted">
              {access.member.resetNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
