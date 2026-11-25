import { describe, expect, it } from "vitest";
import {
  clampNavPillLeft,
  computeTabTransitionDir,
  findNavHitIndex,
  type NavPillRect,
  resolveActiveTabIndex,
  stepTabIndexByWheel,
} from "./shell-nav.js";

const SAMPLE_ROUTES = [
  { to: "/today" },
  { to: "/week" },
  { to: "/coherence" },
  { to: "/review" },
  { to: "/okrs" },
] as const;

describe("shell-nav helpers", () => {
  it("resolves active tab index and returns -1 for non-tab routes", () => {
    expect(resolveActiveTabIndex("/today", SAMPLE_ROUTES)).toBe(0);
    expect(resolveActiveTabIndex("/week", SAMPLE_ROUTES)).toBe(1);
    expect(resolveActiveTabIndex("/okrs", SAMPLE_ROUTES)).toBe(4);
    expect(resolveActiveTabIndex("/admin/invites", SAMPLE_ROUTES)).toBe(-1);
    expect(resolveActiveTabIndex("/unknown", SAMPLE_ROUTES)).toBe(-1);
  });

  it("computes directional tab transition only across valid distinct tab indices", () => {
    expect(computeTabTransitionDir(0, 2)).toBe("next");
    expect(computeTabTransitionDir(3, 1)).toBe("prev");
    expect(computeTabTransitionDir(2, 2)).toBeNull();
    expect(computeTabTransitionDir(-1, 2)).toBeNull();
    expect(computeTabTransitionDir(2, -1)).toBeNull();
  });

  it("clamps nav pill left coordinate safely inside nav bounds", () => {
    expect(clampNavPillLeft(-20, 420, 80, 4)).toBe(4);
    expect(clampNavPillLeft(150, 420, 80, 4)).toBe(150);
    expect(clampNavPillLeft(400, 420, 80, 4)).toBe(336);
    expect(clampNavPillLeft(50, 60, 80, 4)).toBe(4);
  });

  it("hit-tests single-row and wrapped multi-row tab rects cleanly", () => {
    const singleRow: NavPillRect[] = [
      { left: 4, top: 4, width: 70, height: 32 },
      { left: 78, top: 4, width: 70, height: 32 },
      { left: 152, top: 4, width: 90, height: 32 },
    ];
    expect(findNavHitIndex(singleRow, 30, 20)).toBe(0);
    expect(findNavHitIndex(singleRow, 77, 20)).toBe(1); // inside 4px gap, closer to tab 1
    expect(findNavHitIndex(singleRow, 180, -5)).toBe(2); // slight vertical drift above single row
    expect(findNavHitIndex(singleRow, 500, 20)).toBe(-1);
    expect(findNavHitIndex([], 10, 10)).toBe(-1);

    const wrappedRows: NavPillRect[] = [
      { left: 4, top: 4, width: 80, height: 32 },
      { left: 88, top: 4, width: 80, height: 32 },
      { left: 4, top: 40, width: 90, height: 32 },
    ];
    expect(findNavHitIndex(wrappedRows, 40, 15)).toBe(0);
    expect(findNavHitIndex(wrappedRows, 40, 52)).toBe(2);
  });

  it("steps tab index by wheel with deadzone and boundary clamping", () => {
    expect(stepTabIndexByWheel(1, 20, 5)).toBe(2);
    expect(stepTabIndexByWheel(1, -20, 5)).toBe(0);
    expect(stepTabIndexByWheel(0, -20, 5)).toBe(-1); // already at start
    expect(stepTabIndexByWheel(4, 20, 5)).toBe(-1); // already at end
    expect(stepTabIndexByWheel(2, 2, 5)).toBe(-1); // below deadzone
    expect(stepTabIndexByWheel(-1, 20, 5)).toBe(-1); // non-tab route
  });
});
