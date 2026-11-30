import { describe, expect, it } from "vitest";
import {
  isIosSafariNonStandalone,
  isMobileDesktopOnlyPath,
  isMobileViewportWidth,
  MOBILE_BREAKPOINT_PX,
} from "./viewport.js";

describe("viewport & mobile shell routing helpers", () => {
  it("classifies widths below 768px as mobile (covering iPhone SE through Pro Max)", () => {
    expect(isMobileViewportWidth(320)).toBe(true);
    expect(isMobileViewportWidth(375)).toBe(true);
    expect(isMobileViewportWidth(390)).toBe(true);
    expect(isMobileViewportWidth(430)).toBe(true);
    expect(isMobileViewportWidth(MOBILE_BREAKPOINT_PX - 1)).toBe(true);
    expect(isMobileViewportWidth(MOBILE_BREAKPOINT_PX)).toBe(false);
    expect(isMobileViewportWidth(1280)).toBe(false);
  });

  it("restricts week, coherence, and okrs on mobile while allowing today, review, and admin", () => {
    expect(isMobileDesktopOnlyPath("/review")).toBe(false);
    expect(isMobileDesktopOnlyPath("/review/2026-W11")).toBe(false);
    expect(isMobileDesktopOnlyPath("/week")).toBe(true);
    expect(isMobileDesktopOnlyPath("/coherence")).toBe(true);
    expect(isMobileDesktopOnlyPath("/okrs")).toBe(true);

    expect(isMobileDesktopOnlyPath("/today")).toBe(false);
    expect(isMobileDesktopOnlyPath("/admin")).toBe(false);
    expect(isMobileDesktopOnlyPath("/admin/invites")).toBe(false);
    expect(isMobileDesktopOnlyPath("/login")).toBe(false);
  });

  it("detects non-standalone iOS Safari accurately", () => {
    const iphoneSafariUa =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
    const iphoneChromeUa =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
    const iphoneFirefoxUa =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/132.0 Mobile/15E148 Safari/605.1.15";
    const macSafariUa =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
    const androidChromeUa =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

    expect(isIosSafariNonStandalone(iphoneSafariUa, false)).toBe(true);
    expect(isIosSafariNonStandalone(iphoneSafariUa, true)).toBe(false);
    expect(isIosSafariNonStandalone(iphoneChromeUa, false)).toBe(false);
    expect(isIosSafariNonStandalone(iphoneFirefoxUa, false)).toBe(false);
    expect(isIosSafariNonStandalone(macSafariUa, false)).toBe(false);
    expect(isIosSafariNonStandalone(androidChromeUa, false)).toBe(false);
  });
});
