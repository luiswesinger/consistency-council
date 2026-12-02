import type { SiteCopy } from "../lib/i18n.js";

export interface SystemLawsSectionProps {
  copy: SiteCopy;
}

export function SystemLawsSection({ copy }: SystemLawsSectionProps) {
  const { laws } = copy;

  return (
    <section id="laws" className="border-b border-border-subtle py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <span className="inline-block rounded-full border border-ok/35 bg-ok/12 px-3 py-1 font-mono text-[11px] font-semibold tracking-wide text-ok-fg uppercase">
            {laws.eyebrow}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
            {laws.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            {laws.subtitle}
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {laws.items.map((law) => (
            <article
              key={law.code}
              className="glass-surface flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-accent">
                    {law.code}
                  </span>
                  <span className="rounded-full border border-border-subtle bg-surface-elevated px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                    {law.badge}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-text">
                  {law.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-text/90">
                  {law.rule}
                </p>
              </div>
              <p className="mt-4 border-t border-border-subtle pt-4 text-xs leading-relaxed text-muted">
                {law.why}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
