import type { SiteCopy } from "../lib/i18n.js";
import { assetUrl } from "../lib/site-config.js";

export interface SiteFooterProps {
  copy: SiteCopy;
  loginUrl: string | null;
}

export function SiteFooter({ copy, loginUrl }: SiteFooterProps) {
  const { footer, nav } = copy;

  return (
    <footer className="py-10">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="flex items-start gap-3">
          <img
            src={assetUrl("logo.svg")}
            alt="Consistency Council"
            className="mt-0.5 h-8 w-8 shrink-0"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold tracking-wider text-text">
                CONSISTENCY COUNCIL
              </span>
              <span className="rounded-md border border-border-subtle bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-muted">
                {footer.privateBadge}
              </span>
            </div>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
              {footer.tagline}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-muted">
          <a href="#preview" className="hover:text-text">
            {nav.preview}
          </a>
          <a href="#layers" className="hover:text-text">
            {nav.layers}
          </a>
          <a href="#laws" className="hover:text-text">
            {nav.laws}
          </a>
          <a href="#access" className="hover:text-text">
            {nav.access}
          </a>
          {loginUrl && (
            <a href={loginUrl} className="text-accent hover:underline">
              {nav.signIn}
            </a>
          )}
          <a href="#top" className="hover:text-text">
            ↑ {footer.backToTop}
          </a>
        </div>
      </div>
    </footer>
  );
}
