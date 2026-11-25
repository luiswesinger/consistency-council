import type { Locale } from "@coherence/contracts";

const LOCALE_OPTIONS: readonly { code: Locale; shortLabel: string }[] = [
  { code: "de", shortLabel: "DE" },
  { code: "en", shortLabel: "EN" },
  { code: "es", shortLabel: "ES" },
];

export function GuestLocaleSwitcher({
  locale,
  ariaLabel,
  onChange,
}: {
  locale: Locale;
  ariaLabel: string;
  onChange: (next: Locale) => void;
}) {
  return (
    <fieldset className="inline-flex items-center gap-0.5 rounded-lg border border-white/10 bg-[#161d26] p-0.5">
      <legend className="sr-only">{ariaLabel}</legend>
      {LOCALE_OPTIONS.map((option) => {
        const active = option.code === locale;
        return (
          <button
            key={option.code}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.code)}
            className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              active
                ? "bg-[#38bdf8] text-[#071018]"
                : "text-[#7d8b9e] hover:text-white"
            }`}
          >
            {option.shortLabel}
          </button>
        );
      })}
    </fieldset>
  );
}
