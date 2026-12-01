import type { Locale } from "@coherence/contracts";
import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { getHelpGlossary } from "../../lib/help-glossary.js";
import { useBodyScrollLock } from "../../lib/scroll-lock.js";

export interface SystemGuideModalProps {
  open: boolean;
  locale: Locale;
  advancedMode: boolean;
  onClose: () => void;
  onEnableAdvancedMode?: (() => void) | undefined;
}

/** 60-second visual guide explaining the 5-Layer Vertical Coherence cascade, 3 rules, and modes. */
export function SystemGuideModal({
  open,
  locale,
  advancedMode,
  onClose,
  onEnableAdvancedMode,
}: SystemGuideModalProps) {
  const titleId = useId();
  const glossary = getHelpGlossary(locale);
  const { guide } = glossary;

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const modal = (
    <div
      data-system-guide-modal="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="modal-overlay z-[130]"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={guide.doneBtn}
        onClick={onClose}
        className="fixed inset-0 touch-none cursor-default bg-[var(--backdrop-bg)] backdrop-blur-sm"
      />

      <div className="glass-surface modal-sheet relative z-10 max-w-2xl rounded-2xl border border-border-hover bg-surface/95 shadow-2xl">
        {/* Sticky Top Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border-subtle px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <span className="inline-block rounded-full border border-accent/35 bg-accent/12 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-accent uppercase">
              {guide.eyebrow}
            </span>
            <h2
              id={titleId}
              className="mt-1.5 text-base font-bold text-text sm:text-lg"
            >
              {guide.title}
            </h2>
            <p className="mt-0.5 text-xs text-muted">{guide.subtitle}</p>
          </div>
          <button
            type="button"
            data-close-system-guide="true"
            aria-label={guide.doneBtn}
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-xs text-muted transition hover:border-border-hover hover:text-text"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="modal-scroll-body min-h-0 flex-1 space-y-6 overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:p-6">
          {/* 5-Layer Vertical Coherence Cascade */}
          <section data-guide-layers="true">
            <h3 className="mb-3 text-xs font-bold tracking-wide text-accent uppercase">
              {guide.layersTitle}
            </h3>
            <div className="grid gap-2">
              {guide.layers.map((layer) => {
                const isStandard = layer.scope === "standard";
                return (
                  <div
                    key={layer.level}
                    className={`flex items-start gap-3 rounded-xl border p-3 transition ${
                      isStandard
                        ? "border-accent/40 bg-accent/10"
                        : "border-border-subtle bg-surface-elevated/70"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                        isStandard
                          ? "bg-accent text-accent-ink"
                          : "border border-border-subtle bg-surface text-accent"
                      }`}
                    >
                      {layer.level}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[11px] font-semibold text-muted">
                          {layer.tag}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                            isStandard
                              ? "border-accent/40 bg-accent/15 text-accent"
                              : "border-border-subtle bg-surface text-muted"
                          }`}
                        >
                          {isStandard
                            ? guide.standardBadge
                            : guide.superuserBadge}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-bold text-text">
                        {layer.title}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {layer.summary}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3 Core Principles */}
          <section data-guide-principles="true">
            <h3 className="mb-3 text-xs font-bold tracking-wide text-ok-fg uppercase">
              {guide.principlesTitle}
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {guide.principles.map((p) => (
                <div
                  key={p.title}
                  className="rounded-xl border border-border-subtle bg-surface-elevated/70 p-3.5"
                >
                  <div className="text-xs font-bold text-text">{p.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {p.body}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Standard vs Superuser Modes */}
          <section data-guide-modes="true">
            <h3 className="mb-3 text-xs font-bold tracking-wide text-muted uppercase">
              {guide.modesTitle}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div
                className={`rounded-xl border p-3.5 ${
                  !advancedMode
                    ? "border-accent/45 bg-accent/10"
                    : "border-border-subtle bg-surface-elevated/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text">
                    {guide.standardModeTitle}
                  </span>
                  {!advancedMode && (
                    <span className="rounded-md border border-accent/40 bg-accent/20 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                      {guide.currentModeBadge}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted">
                  {guide.standardModeDesc}
                </p>
              </div>

              <div
                className={`rounded-xl border p-3.5 ${
                  advancedMode
                    ? "border-accent/45 bg-accent/10"
                    : "border-border-subtle bg-surface-elevated/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text">
                    {guide.superuserModeTitle}
                  </span>
                  {advancedMode && (
                    <span className="rounded-md border border-accent/40 bg-accent/20 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                      {guide.currentModeBadge}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted">
                  {guide.superuserModeDesc}
                </p>
                {!advancedMode && onEnableAdvancedMode && (
                  <button
                    type="button"
                    data-guide-enable-superuser="true"
                    onClick={onEnableAdvancedMode}
                    className="mt-2.5 cursor-pointer rounded-lg border border-accent/45 bg-accent/15 px-3 py-1.5 text-[11px] font-semibold text-accent transition hover:bg-accent/25"
                  >
                    {guide.enableSuperuserBtn}
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 justify-end border-t border-border-subtle px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110"
          >
            {guide.doneBtn}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modal, document.body);
  }
  return modal;
}
