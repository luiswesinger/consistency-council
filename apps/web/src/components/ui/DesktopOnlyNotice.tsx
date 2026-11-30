import type { Locale } from "@coherence/contracts";
import { Link } from "react-router";
import { getBaseCopy } from "../../lib/i18n.js";

export function DesktopOnlyNotice({
  locale = "en",
}: {
  locale?: Locale | undefined;
}) {
  const copy = getBaseCopy(locale);

  return (
    <section
      data-mobile-desktop-only="true"
      className="glass-surface mx-auto mt-6 max-w-md rounded-2xl p-6 text-center"
    >
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/30 bg-accent/15 text-accent">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="h-6 w-6"
        >
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path strokeLinecap="round" d="M8 20h8M12 16v4" />
        </svg>
      </div>
      <h2 className="text-base font-bold text-text">
        {copy.mobile.desktopOnlyTitle}
      </h2>
      <p className="mt-2 text-sm text-muted">
        {copy.mobile.desktopOnlySubtitle}
      </p>
      <Link
        to="/today"
        className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:brightness-110"
      >
        {copy.mobile.backToLogging}
      </Link>
    </section>
  );
}
