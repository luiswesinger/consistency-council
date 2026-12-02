import type { SiteCopy } from "../lib/i18n.js";

export interface VerticalLayersSectionProps {
  copy: SiteCopy;
}

const ACCENT_NODE: Record<"cyan" | "purple" | "ok", string> = {
  cyan: "bg-accent text-accent-ink",
  purple: "bg-purple text-accent-ink",
  ok: "bg-ok text-accent-ink",
};

const ACCENT_CARD: Record<"cyan" | "purple" | "ok", string> = {
  cyan: "border-accent/25 hover:border-accent/50",
  purple: "border-purple/25 hover:border-purple/50",
  ok: "border-ok/35 bg-ok/10 hover:border-ok/60",
};

export function VerticalLayersSection({ copy }: VerticalLayersSectionProps) {
  const { layers } = copy;

  return (
    <section
      id="layers"
      className="border-b border-border-subtle py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <span className="inline-block rounded-full border border-purple/35 bg-purple/12 px-3 py-1 font-mono text-[11px] font-semibold tracking-wide text-purple uppercase">
            {layers.eyebrow}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-text sm:text-4xl">
            {layers.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            {layers.subtitle}
          </p>
        </div>

        <div className="relative mt-10 pl-7 sm:pl-10">
          <div
            aria-hidden="true"
            className="spine-gradient absolute top-4 bottom-4 left-3 w-1 rounded-full sm:left-4"
          />

          <ol className="grid gap-4">
            {layers.items.map((layer) => {
              const isStandard = layer.scope === "standard";
              return (
                <li
                  key={layer.level}
                  className={`glass-surface relative rounded-2xl border p-4 transition sm:p-6 ${ACCENT_CARD[layer.accent]}`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-5 -left-8 flex h-7 w-7 items-center justify-center rounded-xl font-mono text-xs font-bold shadow sm:-left-10 sm:h-8 sm:w-8 ${ACCENT_NODE[layer.accent]}`}
                  >
                    {layer.level}
                  </span>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-muted uppercase">
                      {layer.tag}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        isStandard
                          ? "border-ok/45 bg-ok/15 text-ok-fg"
                          : "border-border-subtle bg-surface-elevated text-muted"
                      }`}
                    >
                      {isStandard ? layers.standardBadge : layers.systemBadge}
                    </span>
                  </div>

                  <h3 className="mt-2 text-lg font-bold text-text">
                    {layer.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    {layer.summary}
                  </p>
                  <p className="mt-3 rounded-xl border border-border-subtle bg-surface-deep/75 px-3 py-2 font-mono text-xs text-accent">
                    {layer.example}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="glass-surface mt-6 rounded-2xl border border-warn/35 bg-warn/10 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold tracking-wide text-warn-fg uppercase">
              {layers.antiGoalLabel}
            </span>
            <span className="rounded-md border border-warn/40 bg-warn/15 px-2 py-0.5 text-[11px] font-semibold text-warn-fg">
              {layers.standardBadge}
            </span>
          </div>
          <h3 className="mt-2 text-base font-bold text-text sm:text-lg">
            {layers.antiGoalTitle}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {layers.antiGoalDesc}
          </p>
        </div>
      </div>
    </section>
  );
}
