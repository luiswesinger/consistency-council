import { describe, expect, it } from "vitest";
import {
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

  it("restricts review, week, coherence, and okrs on mobile while allowing today and admin", () => {
    expect(isMobileDesktopOnlyPath("/review")).toBe(true);
    expect(isMobileDesktopOnlyPath("/review/2026-W11")).toBe(true);
    expect(isMobileDesktopOnlyPath("/week")).toBe(true);
    expect(isMobileDesktopOnlyPath("/coherence")).toBe(true);
    expect(isMobileDesktopOnlyPath("/okrs")).toBe(true);

    expect(isMobileDesktopOnlyPath("/today")).toBe(false);
    expect(isMobileDesktopOnlyPath("/admin")).toBe(false);
    expect(isMobileDesktopOnlyPath("/admin/invites")).toBe(false);
    expect(isMobileDesktopOnlyPath("/login")).toBe(false);
  });
});
