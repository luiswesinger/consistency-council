import { describe, expect, it, vi } from "vitest";
import {
  accumulateWheelDelta,
  clampNavPillLeft,
  computeTabTransitionDir,
  createInitialNavWheelState,
  createNavWheelHandler,
  DOM_DELTA_LINE,
  DOM_DELTA_PAGE,
  DOM_DELTA_PIXEL,
  evaluateNavWheelEvent,
  findNavHitIndex,
  type NavPillRect,
  normalizeWheelDelta,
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

  it("supports 2-tab primary routes and treats secondary/admin routes as -1", () => {
    const primaryRoutes = [{ to: "/today" }, { to: "/review" }] as const;
    expect(resolveActiveTabIndex("/today", primaryRoutes)).toBe(0);
    expect(resolveActiveTabIndex("/review", primaryRoutes)).toBe(1);
    expect(resolveActiveTabIndex("/week", primaryRoutes)).toBe(-1);
    expect(resolveActiveTabIndex("/coherence", primaryRoutes)).toBe(-1);
    expect(resolveActiveTabIndex("/okrs", primaryRoutes)).toBe(-1);
    expect(resolveActiveTabIndex("/admin", primaryRoutes)).toBe(-1);

    expect(stepTabIndexByWheel(0, 12, 2, 12)).toBe(1);
    expect(stepTabIndexByWheel(1, -12, 2, 12)).toBe(0);
    expect(stepTabIndexByWheel(0, -12, 2, 12)).toBe(-1);
    expect(stepTabIndexByWheel(1, 12, 2, 12)).toBe(-1);
    expect(stepTabIndexByWheel(0, Number.NaN, 2, 12)).toBe(-1);
    expect(stepTabIndexByWheel(0, Number.POSITIVE_INFINITY, 2, 12)).toBe(-1);
  });

  it("normalizes wheel deltas across pixel, line, and page modes", () => {
    expect(normalizeWheelDelta(0, 10, DOM_DELTA_PIXEL)).toBe(10);
    expect(normalizeWheelDelta(25, 10, DOM_DELTA_PIXEL)).toBe(25);
    expect(normalizeWheelDelta(-15, 15, DOM_DELTA_PIXEL)).toBe(15); // tie goes to Y
    expect(normalizeWheelDelta(0, -0, DOM_DELTA_PIXEL)).toBe(0);
    expect(Object.is(normalizeWheelDelta(0, -0, DOM_DELTA_PIXEL), 0)).toBe(
      true,
    );
    expect(normalizeWheelDelta(Number.NaN, Number.POSITIVE_INFINITY)).toBe(0);

    expect(normalizeWheelDelta(0, 1, DOM_DELTA_LINE)).toBe(16);
    expect(normalizeWheelDelta(0, -2, DOM_DELTA_LINE)).toBe(-32);
    expect(normalizeWheelDelta(0, 1, DOM_DELTA_PAGE, 900)).toBe(900);
    expect(normalizeWheelDelta(0, -1, DOM_DELTA_PAGE, 0)).toBe(-800);
  });

  it("accumulates small trackpad deltas and resets on reversal or idle gap", () => {
    let acc = accumulateWheelDelta(0, 2, 0, 180);
    expect(acc).toBe(2);
    acc = accumulateWheelDelta(acc, 2, 20, 180);
    expect(acc).toBe(4);
    acc = accumulateWheelDelta(acc, 0, 30, 180);
    expect(acc).toBe(4);
    acc = accumulateWheelDelta(acc, -1, 40, 180); // sign reversal resets
    expect(acc).toBe(-1);
    acc = accumulateWheelDelta(acc, -2, 200, 180); // timeout resets
    expect(acc).toBe(-2);
    expect(accumulateWheelDelta(acc, 0, 200, 180)).toBe(0);
  });

  it("prevents scroll leak on nav wheel events including tiny deltas, boundaries, and non-tab routes, while skipping ctrlKey pinch-zoom", () => {
    let currentIdx = 0;
    let nowMs = 0;
    const onStep = vi.fn((nextIdx: number) => {
      currentIdx = nextIdx;
    });
    const handler = createNavWheelHandler({
      getCurrentIndex: () => currentIdx,
      tabCount: 2,
      onStep,
      getNowMs: () => nowMs,
      getPageHeight: () => 800,
    });

    const makeEvent = (
      overrides: Partial<{
        deltaX: number;
        deltaY: number;
        deltaMode: number;
        ctrlKey: boolean;
      }> = {},
    ) => ({
      deltaX: 0,
      deltaY: 0,
      deltaMode: DOM_DELTA_PIXEL,
      ctrlKey: false,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
      ...overrides,
    });

    // Tiny delta below threshold still prevents viewport scroll
    const e1 = makeEvent({ deltaY: 1 });
    expect(handler(e1)).toBe(-1);
    expect(e1.preventDefault).toHaveBeenCalledTimes(1);
    expect(e1.stopPropagation).toHaveBeenCalledTimes(1);
    expect(onStep).not.toHaveBeenCalled();

    // Negative tiny delta reverses accumulator and prevents scroll
    const e2 = makeEvent({ deltaY: -2 });
    expect(handler(e2)).toBe(-1);
    expect(e2.preventDefault).toHaveBeenCalledTimes(1);
    expect(e2.stopPropagation).toHaveBeenCalledTimes(1);

    // Boundary tab 0 scrolling up prevents scroll without switching
    const eBoundary = makeEvent({ deltaY: -20 });
    expect(handler(eBoundary)).toBe(-1);
    expect(eBoundary.preventDefault).toHaveBeenCalledTimes(1);
    expect(eBoundary.stopPropagation).toHaveBeenCalledTimes(1);

    // ctrlKey pinch-zoom must NOT preventDefault or stopPropagation or switch
    const eZoom = makeEvent({ deltaY: 50, ctrlKey: true });
    expect(handler(eZoom)).toBe(-1);
    expect(eZoom.preventDefault).not.toHaveBeenCalled();
    expect(eZoom.stopPropagation).not.toHaveBeenCalled();
    expect(onStep).not.toHaveBeenCalled();

    // Accumulation across small trackpad deltas switches 0 -> 1 at threshold (12px) even at nowMs = 0..45
    nowMs = 15;
    expect(handler(makeEvent({ deltaY: 5 }))).toBe(-1);
    nowMs = 30;
    expect(handler(makeEvent({ deltaY: 5 }))).toBe(-1);
    nowMs = 45;
    expect(handler(makeEvent({ deltaY: 3 }))).toBe(1);
    expect(onStep).toHaveBeenCalledWith(1);
    expect(currentIdx).toBe(1);

    // Momentum / opposite bounce during cooldown (160ms) is prevented and discarded
    nowMs = 100;
    const eCooldown = makeEvent({ deltaY: -30 });
    expect(handler(eCooldown)).toBe(-1);
    expect(eCooldown.preventDefault).toHaveBeenCalledTimes(1);
    expect(eCooldown.stopPropagation).toHaveBeenCalledTimes(1);
    expect(onStep).toHaveBeenCalledTimes(1);

    // After cooldown expires, DOM_DELTA_LINE event (1 * 16px >= 12px) switches 1 -> 0
    nowMs = 220;
    const eLine = makeEvent({ deltaY: -1, deltaMode: DOM_DELTA_LINE });
    expect(handler(eLine)).toBe(0);
    expect(eLine.preventDefault).toHaveBeenCalledTimes(1);
    expect(eLine.stopPropagation).toHaveBeenCalledTimes(1);
    expect(currentIdx).toBe(0);

    // DOM_DELTA_PAGE switches 0 -> 1 after cooldown
    nowMs = 400;
    const ePage = makeEvent({ deltaY: 1, deltaMode: DOM_DELTA_PAGE });
    expect(handler(ePage)).toBe(1);
    expect(ePage.preventDefault).toHaveBeenCalledTimes(1);
    expect(currentIdx).toBe(1);

    // Secondary / non-tab route (currentIdx === -1) still prevents scroll leak
    currentIdx = -1;
    nowMs = 600;
    const eSecondary = makeEvent({ deltaY: -40 });
    expect(handler(eSecondary)).toBe(-1);
    expect(eSecondary.preventDefault).toHaveBeenCalledTimes(1);
    expect(eSecondary.stopPropagation).toHaveBeenCalledTimes(1);
  });

  it("evaluateNavWheelEvent handles initial state at nowMs = 0 cleanly", () => {
    const initial = createInitialNavWheelState();
    expect(initial).toEqual({
      accumulatedDelta: 0,
      lastEventAt: null,
      lastSwitchAt: null,
    });

    const evalResult = evaluateNavWheelEvent(
      { deltaX: 0, deltaY: 20, deltaMode: DOM_DELTA_PIXEL, ctrlKey: false },
      initial,
      0,
      2,
      0,
    );
    expect(evalResult.shouldPreventDefault).toBe(true);
    expect(evalResult.nextIndex).toBe(1);
    expect(evalResult.nextState.lastSwitchAt).toBe(0);
    expect(evalResult.nextState.accumulatedDelta).toBe(0);
  });
});
