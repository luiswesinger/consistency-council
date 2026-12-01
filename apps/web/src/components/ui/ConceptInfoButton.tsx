import type { Locale } from "@coherence/contracts";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuthMe } from "../../features/auth/use-auth.js";
import { getHelpGlossary, type HelpTopicId } from "../../lib/help-glossary.js";
import { openSystemGuide, useHelpHints } from "../../lib/preferences.js";
import { useBodyScrollLock } from "../../lib/scroll-lock.js";
import { NavArrowIcon } from "./NavArrow.js";

export interface ConceptInfoButtonProps {
  topic: HelpTopicId;
  locale?: Locale | undefined;
  className?: string | undefined;
  forceShow?: boolean | undefined;
  initialOpen?: boolean | undefined;
}

/**
 * Curated, borderless-at-rest Liquid Glass (i) button that reveals a crisp
 * explanation popover for Vertical Coherence & tracking concepts on tap/click.
 */
export function ConceptInfoButton({
  topic,
  locale: localeProp,
  className,
  forceShow = false,
  initialOpen = false,
}: ConceptInfoButtonProps) {
  const { data: user } = useAuthMe();
  const locale: Locale = localeProp ?? user?.locale ?? "en";
  const { enabled: helpHintsEnabled } = useHelpHints();
  const [open, setOpen] = useState(initialOpen);
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  );
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();

  useBodyScrollLock(open && isMobileLayout);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }
    function handleOutsidePointerDown(e: PointerEvent) {
      if (!(e.target instanceof Node)) return;
      if (popoverRef.current?.contains(e.target)) return;
      if (btnRef.current?.contains(e.target)) return;
      setOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    function updatePosition() {
      const mobile = window.innerWidth < 640;
      setIsMobileLayout(mobile);
      if (mobile) {
        setCoords(null);
        return;
      }

      const margin = 12;
      const popoverWidth = Math.min(304, window.innerWidth - margin * 2);
      const estimatedHeight = 250;
      const anchor = btnRef.current;

      if (!anchor) {
        setCoords({
          top: Math.max(margin, window.innerHeight * 0.2),
          left: Math.max(margin, (window.innerWidth - popoverWidth) / 2),
        });
        return;
      }

      const rect = anchor.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom - margin;
      const top =
        spaceBelow >= estimatedHeight || rect.top < estimatedHeight
          ? Math.min(
              window.innerHeight - estimatedHeight - margin,
              rect.bottom + 8,
            )
          : Math.max(margin, rect.top - estimatedHeight - 8);
      const preferredLeft = rect.left - 8;
      const left = Math.max(
        margin,
        Math.min(preferredLeft, window.innerWidth - popoverWidth - margin),
      );
      setCoords({ top: Math.max(margin, top), left });
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  if (!helpHintsEnabled && !forceShow) {
    return null;
  }

  const glossary = getHelpGlossary(locale);
  const entry = glossary.topics[topic];

  const popoverCard = open ? (
    <div
      ref={popoverRef}
      data-concept-popover={topic}
      role="dialog"
      aria-labelledby={titleId}
      style={
        !isMobileLayout && coords
          ? { top: `${coords.top}px`, left: `${coords.left}px` }
          : undefined
      }
      className={
        isMobileLayout
          ? "glass-surface modal-sheet relative z-10 max-w-sm rounded-2xl border border-border-hover bg-surface/95 p-4 shadow-2xl"
          : "glass-surface fixed z-[125] w-[304px] max-w-[calc(100vw-24px)] rounded-2xl border border-border-hover bg-surface/95 p-4 shadow-2xl"
      }
    >
      <div className="mb-2.5 flex shrink-0 items-start justify-between gap-2">
        <h4 id={titleId} className="text-xs font-bold leading-snug text-text">
          {entry.title}
        </h4>
        <button
          type="button"
          aria-label={glossary.ui.closeLabel}
          onClick={() => setOpen(false)}
          className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-[11px] text-muted transition hover:border-border-hover hover:text-text"
        >
          ✕
        </button>
      </div>

      <div
        className={
          isMobileLayout
            ? "modal-scroll-body min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain text-xs leading-relaxed"
            : "grid gap-2 text-xs leading-relaxed"
        }
      >
        <div>
          <span className="font-semibold text-accent">
            {glossary.ui.whatLabel}:{" "}
          </span>
          <span className="text-text">{entry.what}</span>
        </div>
        <div>
          <span className="font-semibold text-ok-fg">
            {glossary.ui.whyLabel}:{" "}
          </span>
          <span className="text-muted">{entry.why}</span>
        </div>
        <div className="rounded-xl border border-accent/25 bg-accent/10 px-3 py-2 text-[11px] text-text">
          <span className="font-semibold text-accent">
            {glossary.ui.exampleLabel}:{" "}
          </span>
          <span>{entry.example}</span>
        </div>
      </div>

      <div className="mt-3 shrink-0 border-t border-border-subtle pt-2.5">
        <button
          type="button"
          data-open-system-guide="true"
          onClick={() => {
            setOpen(false);
            openSystemGuide();
          }}
          className="inline-flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-[11px] font-semibold text-accent transition hover:bg-hover-surface"
        >
          <span>{glossary.ui.openGuideLink}</span>
          <NavArrowIcon direction="right" size="sm" />
        </button>
      </div>
    </div>
  ) : null;

  const popoverNode =
    open && popoverCard ? (
      isMobileLayout ? (
        <div className="modal-overlay z-[125]">
          <button
            type="button"
            tabIndex={-1}
            aria-label={glossary.ui.closeLabel}
            onClick={() => setOpen(false)}
            className="fixed inset-0 touch-none cursor-default bg-[var(--backdrop-bg)] backdrop-blur-[2px]"
          />
          {popoverCard}
        </div>
      ) : (
        popoverCard
      )
    ) : null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        data-concept-info={topic}
        aria-label={`${glossary.ui.infoAriaPrefix}: ${entry.title}`}
        title={entry.title}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`liquid-info-btn shrink-0 ${className ?? ""}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-3.5 w-3.5"
        >
          <circle cx="10" cy="10" r="7.25" />
          <path d="M10 9.5v4.25" strokeWidth="1.9" />
          <circle cx="10" cy="6.6" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      </button>
      {popoverNode &&
        (typeof document !== "undefined"
          ? createPortal(popoverNode, document.body)
          : popoverNode)}
    </>
  );
}
