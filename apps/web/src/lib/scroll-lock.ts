import { useEffect } from "react";

interface SavedScrollStyles {
  htmlOverflow: string;
  htmlOverscroll: string;
  bodyOverflow: string;
  bodyOverscroll: string;
}

let activeLockCount = 0;
let savedStyles: SavedScrollStyles | null = null;
let teardownViewportSync: (() => void) | null = null;

function installViewportSync(html: HTMLElement): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const sync = () => {
    const vv = window.visualViewport;
    if (vv) {
      html.style.setProperty(
        "--modal-vp-top",
        `${Math.max(0, Math.round(vv.offsetTop))}px`,
      );
      html.style.setProperty(
        "--modal-vp-height",
        `${Math.max(200, Math.round(vv.height))}px`,
      );
      const keyboardOpen =
        window.innerHeight > 0 && vv.height < window.innerHeight * 0.78;
      if (keyboardOpen) {
        html.dataset.modalKeyboard = "1";
      } else {
        delete html.dataset.modalKeyboard;
      }
      return;
    }

    html.style.setProperty("--modal-vp-top", "0px");
    if (window.innerHeight > 0) {
      html.style.setProperty("--modal-vp-height", `${window.innerHeight}px`);
    }
    delete html.dataset.modalKeyboard;
  };

  sync();

  const vv = window.visualViewport;
  vv?.addEventListener("resize", sync);
  vv?.addEventListener("scroll", sync);
  window.addEventListener("resize", sync);

  return () => {
    vv?.removeEventListener("resize", sync);
    vv?.removeEventListener("scroll", sync);
    window.removeEventListener("resize", sync);
    html.style.removeProperty("--modal-vp-top");
    html.style.removeProperty("--modal-vp-height");
    delete html.dataset.modalKeyboard;
  };
}

/**
 * Ref-counted scroll lock for `<html>` and `<body>` paired with live
 * `visualViewport` tracking so stacked modals stay centered inside the visible
 * browser area on iOS Safari / Android Chrome and keep headers/footers clear of
 * browser toolbars and the virtual keyboard.
 */
export function acquireBodyScrollLock(): () => void {
  if (typeof document === "undefined") {
    return () => {};
  }

  const html = document.documentElement;
  const body = document.body;

  if (activeLockCount === 0) {
    savedStyles = {
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyOverscroll: body.style.overscrollBehavior,
    };
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    teardownViewportSync = installViewportSync(html);
  }

  activeLockCount += 1;
  let released = false;

  return () => {
    if (released) {
      return;
    }
    released = true;
    activeLockCount = Math.max(0, activeLockCount - 1);
    if (activeLockCount === 0) {
      teardownViewportSync?.();
      teardownViewportSync = null;
      if (savedStyles) {
        html.style.overflow = savedStyles.htmlOverflow;
        html.style.overscrollBehavior = savedStyles.htmlOverscroll;
        body.style.overflow = savedStyles.bodyOverflow;
        body.style.overscrollBehavior = savedStyles.bodyOverscroll;
        savedStyles = null;
      }
    }
  };
}

export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) {
      return;
    }
    return acquireBodyScrollLock();
  }, [locked]);
}
