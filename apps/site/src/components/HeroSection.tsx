import type { SiteCopy } from "../lib/i18n.js";

export interface HeroSectionProps {
  copy: SiteCopy;
  loginUrl: string | null;
  registerUrl: string | null;
}

const TONE_DOT_CLASSES: Record<"cyan" | "purple" | "ok", string> = {
  cyan: "bg-accent text-accent-ink",
  purple: "bg-purple text-accent-ink",
  ok: "bg-ok text-accent-ink",
};

const TONE_BADGE_CLASSES: Record<"cyan" | "purple" | "ok", string> = {
  cyan: "text-accent",
  purple: "text-purple",
  ok: "text-ok-fg",
};

export function HeroSection({ copy, loginUrl, registerUrl }: HeroSectionProps) {
  const { hero } = copy;
  const primaryHref = registerUrl ?? "#access";
  const signInHref = loginUrl ?? "#access";

  return (
    <section
      id="top"
      className="site-grid-bg relative overflow-hidden border-b border-border-subtle"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
        {/* Left Copy Column */}
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/35 bg-accent/12 px-3 py-1 text-[11px] font-semibold tracking-wide text-accent uppercase">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-accent"
            />
            <span>{hero.eyebrow}</span>
          </div>

          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-text sm:text-5xl sm:leading-[1.08]">
            {hero.headline}
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            {hero.subheadline}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href={primaryHref}
              data-hero-primary-cta="true"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink shadow-sm transition hover:brightness-110"
            >
              {hero.ctaPrimary}
            </a>

            <a
              href="#preview"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-subtle bg-surface px-5 py-2.5 text-sm font-semibold text-text transition hover:border-accent/50 hover:bg-surface-elevated"
            >
              {hero.ctaSecondary}
            </a>
          </div>

          <p className="mt-4 text-xs text-muted">
            {hero.ctaSignInPrefix}{" "}
            <a
              href={signInHref}
              className="font-semibold text-accent hover:underline"
            >
              {hero.ctaSignInLink} →
            </a>
          </p>

          <div className="mt-8 flex flex-wrap gap-2">
            {hero.pills.map((pill) => (
              <span
                key={pill}
                className="rounded-lg border border-border-subtle bg-surface/85 px-3 py-1.5 font-mono text-[11px] font-semibold text-muted"
              >
                {pill}
              </span>
            ))}
          </div>
        </div>

        {/* Right Architectural Spine Blueprint Card */}
        <div className="lg:col-span-6">
          <div className="glass-surface rounded-2xl p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
              <span className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
                {hero.blueprint.headerBadge}
              </span>
              <span className="rounded-full border border-ok/40 bg-ok/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ok-fg">
                {hero.blueprint.orphansBadge}
              </span>
            </div>

            <div className="relative pl-6">
              <div
                aria-hidden="true"
                className="spine-gradient absolute top-3 bottom-3 left-2.5 w-1 rounded-full opacity-90"
              />
              <ol className="grid gap-2.5">
                {hero.blueprint.nodes.map((node) => (
                  <li
                    key={node.level}
                    className="relative rounded-xl border border-border-subtle bg-surface-elevated/85 px-3.5 py-2.5"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute top-3.5 -left-[22px] flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold shadow ${TONE_DOT_CLASSES[node.tone]}`}
                    >
                      {node.level.replace("L", "")}
                    </span>
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span
                        className={`font-mono text-[10px] font-bold tracking-wide uppercase ${TONE_BADGE_CLASSES[node.tone]}`}
                      >
                        {node.tag}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-text sm:text-sm">
                      {node.title}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{node.detail}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ok/35 bg-ok/10 px-3.5 py-2.5 text-xs">
              <span className="font-medium text-text">
                {hero.blueprint.antiGoalChip.label}
              </span>
              <span className="font-mono font-semibold text-ok-fg">
                {hero.blueprint.antiGoalChip.status}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
