import type { Locale } from "@coherence/contracts";
import { useEffect, useState } from "react";
import type { SiteCopy } from "../lib/i18n.js";
import { LOCALE_LABELS, SITE_LOCALES } from "../lib/i18n.js";
import { assetUrl } from "../lib/site-config.js";
import { nextThemePreference, type ThemePreference } from "../lib/theme.js";

function ThemeIcon({ pref }: { pref: ThemePreference }) {
  if (pref === "light") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        className="h-4 w-4"
      >
        <circle cx="10" cy="10" r="3.5" />
        <path
          strokeLinecap="round"
          d="M10 2.5v2m0 11v2m7.5-7.5h-2m-11 0h-2m12.8-5.3-1.4 1.4M6.1 13.9l-1.4 1.4m10.6 0-1.4-1.4M6.1 6.1 4.7 4.7"
        />
      </svg>
    );
  }
  if (pref === "dark") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        className="h-4 w-4"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16.2 12.6A6.8 6.8 0 0 1 7.4 3.8a6.8 6.8 0 1 0 8.8 8.8Z"
        />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="h-4 w-4"
    >
      <rect x="2.5" y="3.5" width="15" height="10" rx="2" />
      <path strokeLinecap="round" d="M7 16.5h6M10 13.5v3" />
    </svg>
  );
}

export interface SiteHeaderProps {
  copy: SiteCopy;
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
  themePreference: ThemePreference;
  onThemeChange: (next: ThemePreference) => void;
  loginUrl: string | null;
}

export function SiteHeader({
  copy,
  locale,
  onLocaleChange,
  themePreference,
  onThemeChange,
  loginUrl,
}: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen || typeof window === "undefined") {
      return;
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const navLinks = [
    { href: "#preview", label: copy.nav.preview },
    { href: "#layers", label: copy.nav.layers },
    { href: "#laws", label: copy.nav.laws },
    { href: "#features", label: copy.nav.features },
    { href: "#access", label: copy.nav.access },
  ] as const;

  const nextTheme = nextThemePreference(themePreference);
  const themeAriaLabel = `${copy.theme.label}: ${copy.theme[themePreference]} → ${copy.theme[nextTheme]}`;
  const signInHref = loginUrl ?? "#access";

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="flex min-w-0 items-center gap-2.5 transition hover:opacity-90"
        >
          <img
            src={assetUrl("logo.svg")}
            alt="Consistency Council"
            className="h-8 w-8 shrink-0"
          />
          <span className="truncate text-sm font-bold tracking-wider text-text sm:text-base">
            CONSISTENCY COUNCIL
          </span>
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-muted transition hover:bg-hover-surface hover:text-text"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <fieldset
            aria-label={copy.localeLabel}
            className="inline-flex rounded-lg border border-border-subtle bg-surface p-0.5"
          >
            {SITE_LOCALES.map((loc) => {
              const active = loc === locale;
              return (
                <button
                  key={loc}
                  type="button"
                  data-site-locale={loc}
                  aria-pressed={active}
                  onClick={() => onLocaleChange(loc)}
                  className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-bold transition ${
                    active
                      ? "bg-accent text-accent-ink"
                      : "text-muted hover:text-text"
                  }`}
                >
                  {LOCALE_LABELS[loc]}
                </button>
              );
            })}
          </fieldset>

          <button
            type="button"
            data-site-theme-cycle="true"
            aria-label={themeAriaLabel}
            title={themeAriaLabel}
            onClick={() => onThemeChange(nextTheme)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface text-muted transition hover:border-accent/50 hover:text-text"
          >
            <ThemeIcon pref={themePreference} />
          </button>

          <a
            href={signInHref}
            data-site-header-signin="true"
            className="hidden min-h-9 items-center rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-ink transition hover:brightness-110 sm:inline-flex"
          >
            {copy.nav.signIn}
          </a>

          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label={
              mobileMenuOpen ? copy.nav.menuCloseLabel : copy.nav.menuOpenLabel
            }
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface text-text transition hover:border-border-hover lg:hidden"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-4 w-4"
            >
              {mobileMenuOpen ? (
                <path strokeLinecap="round" d="M5 5l10 10M15 5 5 15" />
              ) : (
                <path strokeLinecap="round" d="M3.5 6h13M3.5 10h13M3.5 14h13" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-border-subtle bg-surface/95 px-4 py-3 backdrop-blur-xl lg:hidden">
          <nav className="mx-auto grid max-w-6xl gap-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-text transition hover:bg-hover-surface"
              >
                {link.label}
              </a>
            ))}
            <a
              href={signInHref}
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 inline-flex min-h-10 items-center justify-center rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink"
            >
              {copy.nav.signIn}
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
