import { useEffect, useState } from "react";

export const MOBILE_BREAKPOINT_PX = 768;

export const MOBILE_DESKTOP_ONLY_PREFIXES = [
  "/review",
  "/week",
  "/coherence",
  "/okrs",
] as const;

export function isMobileViewportWidth(width: number): boolean {
  return Number.isFinite(width) && width < MOBILE_BREAKPOINT_PX;
}

export function isMobileDesktopOnlyPath(pathname: string): boolean {
  const clean = pathname.trim().toLowerCase();
  return MOBILE_DESKTOP_ONLY_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

export function readIsMobileViewport(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (typeof window.matchMedia === "function") {
    return window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX - 1}px)`)
      .matches;
  }
  return isMobileViewportWidth(window.innerWidth);
}

export function useIsMobileViewport(initialMobile?: boolean): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    initialMobile !== undefined ? initialMobile : readIsMobileViewport(),
  );

  useEffect(() => {
    if (initialMobile !== undefined || typeof window === "undefined") {
      return;
    }

    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX - 1}px)`)
        : null;

    const sync = () => {
      setIsMobile(readIsMobileViewport());
    };
    sync();

    if (media?.addEventListener) {
      const onChange = (ev: MediaQueryListEvent) => setIsMobile(ev.matches);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    }

    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [initialMobile]);

  return isMobile;
}

export function isIosSafariNonStandalone(
  userAgent: string,
  isStandalone: boolean,
): boolean {
  if (isStandalone) {
    return false;
  }
  const isIosDevice = /iPhone|iPad|iPod/i.test(userAgent);
  const isSafari = /Safari/i.test(userAgent);
  const isAlternativeIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(userAgent);
  return isIosDevice && isSafari && !isAlternativeIosBrowser;
}

export function detectIosSafariNonStandalone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const navWithStandalone = navigator as Navigator & {
    standalone?: boolean;
  };
  const isStandalone =
    navWithStandalone.standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches === true;
  return isIosSafariNonStandalone(navigator.userAgent, isStandalone);
}
