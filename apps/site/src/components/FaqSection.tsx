import { useState } from "react";
import type { SiteCopy } from "../lib/i18n.js";

export interface FaqSectionProps {
  copy: SiteCopy;
}

export function FaqSection({ copy }: FaqSectionProps) {
  const { faq } = copy;
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="border-b border-border-subtle py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="inline-block rounded-full border border-border-subtle bg-surface px-3 py-1 font-mono text-[11px] font-semibold tracking-wide text-muted uppercase">
            {faq.eyebrow}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
            {faq.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            {faq.subtitle}
          </p>
        </div>

        <div className="mt-8 space-y-3">
          {faq.items.map((item, idx) => {
            const expanded = openIndex === idx;
            return (
              <div
                key={item.question}
                className="glass-surface overflow-hidden rounded-2xl"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() =>
                    setOpenIndex((prev) => (prev === idx ? null : idx))
                  }
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-text transition hover:bg-hover-surface sm:text-base"
                >
                  <span>{item.question}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 font-mono text-base text-accent"
                  >
                    {expanded ? "−" : "+"}
                  </span>
                </button>
                {expanded && (
                  <div className="border-t border-border-subtle px-5 py-4 text-sm leading-relaxed text-muted">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
