import type { Locale } from "@coherence/contracts";
import { useEffect, useState } from "react";
import { getBaseCopy } from "../../lib/i18n.js";
import { detectIosSafariNonStandalone } from "../../lib/viewport.js";

export const IOS_INSTALL_DISMISSED_KEY = "coherence.iosInstallDismissed";

function readIosTipDismissed(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  try {
    return window.localStorage.getItem(IOS_INSTALL_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export interface IosInstallTipProps {
  locale: Locale;
  initialVisible?: boolean | undefined;
}

export function IosInstallTip({ locale, initialVisible }: IosInstallTipProps) {
  const [visible, setVisible] = useState<boolean>(() =>
    initialVisible !== undefined ? initialVisible : false,
  );

  useEffect(() => {
    if (initialVisible !== undefined) {
      return;
    }
    if (detectIosSafariNonStandalone() && !readIosTipDismissed()) {
      setVisible(true);
    }
  }, [initialVisible]);

  if (!visible) {
    return null;
  }

  const copy = getBaseCopy(locale).mobile;

  function handleDismiss() {
    setVisible(false);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(IOS_INSTALL_DISMISSED_KEY, "1");
      } catch {
        // Ignore storage errors.
      }
    }
  }

  return (
    <aside
      data-ios-install-tip="true"
      className="glass-surface mb-4 flex min-w-0 items-start justify-between gap-3 rounded-2xl border border-accent/35 bg-accent/10 px-3.5 py-2.5 text-xs"
    >
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-text">{copy.iosInstallTitle}</div>
        <p className="mt-0.5 text-[11px] leading-snug text-muted">
          {copy.iosInstallHint}
        </p>
      </div>
      <button
        type="button"
        aria-label={copy.iosInstallDismiss}
        onClick={handleDismiss}
        className="shrink-0 cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2 py-1 text-[11px] text-muted transition hover:text-text"
      >
        ✕
      </button>
    </aside>
  );
}
