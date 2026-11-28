export interface NavPillRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type TabTransitionDir = "next" | "prev" | null;

export function resolveActiveTabIndex(
  pathname: string,
  routes: readonly { readonly to: string }[],
): number {
  return routes.findIndex(
    (route) => pathname === route.to || pathname.startsWith(`${route.to}/`),
  );
}

export function computeTabTransitionDir(
  prevIndex: number,
  nextIndex: number,
): TabTransitionDir {
  if (prevIndex < 0 || nextIndex < 0 || prevIndex === nextIndex) {
    return null;
  }
  return nextIndex > prevIndex ? "next" : "prev";
}

export function clampNavPillLeft(
  rawLeft: number,
  navWidth: number,
  pillWidth: number,
  padding = 4,
): number {
  const maxLeft = Math.max(padding, navWidth - pillWidth - padding);
  return Math.max(padding, Math.min(maxLeft, rawLeft));
}

export function findNavHitIndex(
  rects: readonly NavPillRect[],
  centerX: number,
  localY: number,
): number {
  if (rects.length === 0) {
    return -1;
  }

  for (let i = 0; i < rects.length; i += 1) {
    const rect = rects[i];
    if (!rect) continue;
    if (
      centerX >= rect.left &&
      centerX <= rect.left + rect.width &&
      localY >= rect.top &&
      localY <= rect.top + rect.height
    ) {
      return i;
    }
  }

  // If nav wraps onto multiple rows, match closest item in the row containing localY
  const rowCandidates: Array<{ index: number; rect: NavPillRect }> = [];
  for (let i = 0; i < rects.length; i += 1) {
    const rect = rects[i];
    if (!rect) continue;
    if (localY >= rect.top && localY <= rect.top + rect.height) {
      rowCandidates.push({ index: i, rect });
    }
  }

  if (rowCandidates.length > 0) {
    const first = rowCandidates[0];
    const last = rowCandidates[rowCandidates.length - 1];
    if (first && last) {
      const rowLeft = Math.min(...rowCandidates.map((c) => c.rect.left));
      const rowRight = Math.max(
        ...rowCandidates.map((c) => c.rect.left + c.rect.width),
      );
      if (centerX >= rowLeft && centerX <= rowRight) {
        let bestIndex = first.index;
        let bestDist = Number.POSITIVE_INFINITY;
        for (const candidate of rowCandidates) {
          const mid = candidate.rect.left + candidate.rect.width / 2;
          const dist = Math.abs(centerX - mid);
          if (dist < bestDist) {
            bestDist = dist;
            bestIndex = candidate.index;
          }
        }
        return bestIndex;
      }
    }
  }

  // Fallback for single-row nav if pointer drifts slightly above/below vertically
  for (let i = 0; i < rects.length; i += 1) {
    const rect = rects[i];
    if (!rect) continue;
    if (centerX >= rect.left && centerX <= rect.left + rect.width) {
      return i;
    }
  }

  return -1;
}

export function stepTabIndexByWheel(
  currentIndex: number,
  delta: number,
  count: number,
  threshold = 4,
): number {
  if (
    currentIndex < 0 ||
    count <= 0 ||
    !Number.isFinite(delta) ||
    Math.abs(delta) < threshold
  ) {
    return -1;
  }
  const step = delta > 0 ? 1 : -1;
  const next = Math.max(0, Math.min(count - 1, currentIndex + step));
  return next === currentIndex ? -1 : next;
}

export const DOM_DELTA_PIXEL = 0;
export const DOM_DELTA_LINE = 1;
export const DOM_DELTA_PAGE = 2;

export const WHEEL_LINE_HEIGHT_PX = 16;
export const DEFAULT_WHEEL_PAGE_HEIGHT_PX = 800;
export const DEFAULT_WHEEL_THRESHOLD_PX = 12;
export const DEFAULT_WHEEL_COOLDOWN_MS = 160;
export const DEFAULT_WHEEL_RESET_AFTER_MS = 180;

export function normalizeWheelDelta(
  deltaX: number,
  deltaY: number,
  deltaMode = DOM_DELTA_PIXEL,
  pageHeight = DEFAULT_WHEEL_PAGE_HEIGHT_PX,
): number {
  const safeX = Number.isFinite(deltaX) ? deltaX : 0;
  const safeY = Number.isFinite(deltaY) ? deltaY : 0;
  const rawDelta = Math.abs(safeY) >= Math.abs(safeX) ? safeY : safeX;
  if (rawDelta === 0) {
    return 0;
  }

  let scale = 1;
  if (deltaMode === DOM_DELTA_LINE) {
    scale = WHEEL_LINE_HEIGHT_PX;
  } else if (deltaMode === DOM_DELTA_PAGE) {
    scale =
      Number.isFinite(pageHeight) && pageHeight > 0
        ? pageHeight
        : DEFAULT_WHEEL_PAGE_HEIGHT_PX;
  }

  const scaled = rawDelta * scale;
  return scaled === 0 ? 0 : scaled;
}

export function accumulateWheelDelta(
  prevAccum: number,
  nextDelta: number,
  elapsedMs: number,
  resetAfterMs = DEFAULT_WHEEL_RESET_AFTER_MS,
): number {
  const safePrev = Number.isFinite(prevAccum) ? prevAccum : 0;
  const safeNext = Number.isFinite(nextDelta) ? nextDelta : 0;
  const timedOut =
    !Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > resetAfterMs;

  if (safeNext === 0) {
    return timedOut ? 0 : safePrev;
  }
  if (timedOut || safePrev === 0) {
    return safeNext;
  }
  if (Math.sign(safePrev) !== Math.sign(safeNext)) {
    return safeNext;
  }
  return safePrev + safeNext;
}

export interface WheelLikeEvent {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly deltaMode?: number | undefined;
  readonly ctrlKey?: boolean | undefined;
  preventDefault(): void;
  stopPropagation(): void;
}

export interface NavWheelState {
  readonly accumulatedDelta: number;
  readonly lastEventAt: number | null;
  readonly lastSwitchAt: number | null;
}

export interface NavWheelConfig {
  readonly threshold?: number | undefined;
  readonly cooldownMs?: number | undefined;
  readonly resetAfterMs?: number | undefined;
  readonly pageHeight?: number | undefined;
}

export interface NavWheelEvaluation {
  readonly shouldPreventDefault: boolean;
  readonly nextIndex: number;
  readonly nextState: NavWheelState;
}

export function createInitialNavWheelState(): NavWheelState {
  return {
    accumulatedDelta: 0,
    lastEventAt: null,
    lastSwitchAt: null,
  };
}

export function evaluateNavWheelEvent(
  event: Pick<WheelLikeEvent, "deltaX" | "deltaY" | "deltaMode" | "ctrlKey">,
  state: NavWheelState,
  currentIndex: number,
  tabCount: number,
  nowMs: number,
  config: NavWheelConfig = {},
): NavWheelEvaluation {
  if (event.ctrlKey) {
    return {
      shouldPreventDefault: false,
      nextIndex: -1,
      nextState: state,
    };
  }

  const threshold = config.threshold ?? DEFAULT_WHEEL_THRESHOLD_PX;
  const cooldownMs = config.cooldownMs ?? DEFAULT_WHEEL_COOLDOWN_MS;
  const resetAfterMs = config.resetAfterMs ?? DEFAULT_WHEEL_RESET_AFTER_MS;
  const pageHeight = config.pageHeight ?? DEFAULT_WHEEL_PAGE_HEIGHT_PX;

  if (currentIndex < 0 || tabCount <= 0) {
    return {
      shouldPreventDefault: true,
      nextIndex: -1,
      nextState: {
        accumulatedDelta: 0,
        lastEventAt: nowMs,
        lastSwitchAt: state.lastSwitchAt,
      },
    };
  }

  if (
    state.lastSwitchAt !== null &&
    nowMs >= state.lastSwitchAt &&
    nowMs - state.lastSwitchAt < cooldownMs
  ) {
    return {
      shouldPreventDefault: true,
      nextIndex: -1,
      nextState: {
        accumulatedDelta: 0,
        lastEventAt: nowMs,
        lastSwitchAt: state.lastSwitchAt,
      },
    };
  }

  const normalizedDelta = normalizeWheelDelta(
    event.deltaX,
    event.deltaY,
    event.deltaMode ?? DOM_DELTA_PIXEL,
    pageHeight,
  );
  const elapsedMs =
    state.lastEventAt === null ? 0 : Math.max(0, nowMs - state.lastEventAt);
  const accumulatedDelta = accumulateWheelDelta(
    state.accumulatedDelta,
    normalizedDelta,
    elapsedMs,
    resetAfterMs,
  );

  if (Math.abs(accumulatedDelta) < threshold) {
    return {
      shouldPreventDefault: true,
      nextIndex: -1,
      nextState: {
        accumulatedDelta,
        lastEventAt: nowMs,
        lastSwitchAt: state.lastSwitchAt,
      },
    };
  }

  const nextIndex = stepTabIndexByWheel(
    currentIndex,
    accumulatedDelta,
    tabCount,
    threshold,
  );
  if (nextIndex < 0) {
    return {
      shouldPreventDefault: true,
      nextIndex: -1,
      nextState: {
        accumulatedDelta: 0,
        lastEventAt: nowMs,
        lastSwitchAt: state.lastSwitchAt,
      },
    };
  }

  return {
    shouldPreventDefault: true,
    nextIndex,
    nextState: {
      accumulatedDelta: 0,
      lastEventAt: nowMs,
      lastSwitchAt: nowMs,
    },
  };
}

export interface NavWheelHandlerOptions extends NavWheelConfig {
  readonly getCurrentIndex: () => number;
  readonly tabCount: number;
  readonly onStep: (nextIndex: number) => void;
  readonly getNowMs?: (() => number) | undefined;
  readonly getPageHeight?: (() => number) | undefined;
}

export function createNavWheelHandler(
  options: NavWheelHandlerOptions,
): (event: WheelLikeEvent) => number {
  let state = createInitialNavWheelState();

  return (event: WheelLikeEvent): number => {
    if (!event.ctrlKey) {
      event.preventDefault();
      event.stopPropagation();
    }

    const nowMs = options.getNowMs ? options.getNowMs() : performance.now();
    const pageHeight = options.getPageHeight
      ? options.getPageHeight()
      : options.pageHeight;
    const evaluation = evaluateNavWheelEvent(
      event,
      state,
      options.getCurrentIndex(),
      options.tabCount,
      nowMs,
      {
        threshold: options.threshold,
        cooldownMs: options.cooldownMs,
        resetAfterMs: options.resetAfterMs,
        pageHeight,
      },
    );
    state = evaluation.nextState;

    if (evaluation.nextIndex >= 0) {
      options.onStep(evaluation.nextIndex);
    }

    return evaluation.nextIndex;
  };
}
