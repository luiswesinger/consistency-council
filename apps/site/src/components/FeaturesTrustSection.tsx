import type { SiteCopy } from "../lib/i18n.js";

export interface FeaturesTrustSectionProps {
  copy: SiteCopy;
}

export function FeaturesTrustSection({ copy }: FeaturesTrustSectionProps) {
  const { features } = copy;

  return (
    <section
      id="features"
      className="border-b border-border-subtle py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <span className="inline-block rounded-full border border-accent/35 bg-accent/12 px-3 py-1 font-mono text-[11px] font-semibold tracking-wide text-accent uppercase">
            {features.eyebrow}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
            {features.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            {features.subtitle}
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.items.map((item) => (
            <article
              key={item.title}
              className="glass-surface rounded-2xl p-5 transition hover:border-border-hover sm:p-6"
            >
              <span className="inline-block rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-accent">
                {item.tag}
              </span>
              <h3 className="mt-3 text-base font-bold text-text">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
