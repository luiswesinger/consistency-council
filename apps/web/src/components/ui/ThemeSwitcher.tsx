import {
  nextThemePreference,
  THEME_OPTIONS,
  type ThemePreference,
} from "../../lib/theme.js";

export interface ThemeSwitcherLabels {
  label: string;
  dark: string;
  light: string;
  system: string;
}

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

export function ThemeSwitcher({
  preference,
  onChange,
  labels,
  variant = "cycle",
}: {
  preference: ThemePreference;
  onChange: (next: ThemePreference) => void;
  labels: ThemeSwitcherLabels;
  variant?: "segmented" | "cycle" | undefined;
}) {
  if (variant === "cycle") {
    const activeLabel = labels[preference];
    const nextPref = nextThemePreference(preference);
    const nextLabel = labels[nextPref];
    const ariaText = `${labels.label}: ${activeLabel} → ${nextLabel}`;

    return (
      <button
        type="button"
        data-theme-toggle="cycle"
        data-theme-preference={preference}
        aria-label={ariaText}
        title={ariaText}
        onClick={() => onChange(nextPref)}
        className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-accent/50 hover:text-text"
      >
        <ThemeIcon pref={preference} />
      </button>
    );
  }

  return (
    <fieldset
      data-theme-toggle="segmented"
      className="grid grid-cols-3 gap-1 rounded-xl border border-border-subtle bg-surface-elevated p-1"
    >
      <legend className="sr-only">{labels.label}</legend>
      {THEME_OPTIONS.map((option) => {
        const active = option === preference;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option)}
            className={`inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              active
                ? "bg-accent text-accent-ink shadow-sm"
                : "text-muted hover:bg-hover-surface hover:text-text"
            }`}
          >
            <ThemeIcon pref={option} />
            <span>{labels[option]}</span>
          </button>
        );
      })}
    </fieldset>
  );
}
