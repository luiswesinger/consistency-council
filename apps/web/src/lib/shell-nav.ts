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
): number {
  if (currentIndex < 0 || count <= 0 || Math.abs(delta) < 4) {
    return -1;
  }
  const step = delta > 0 ? 1 : -1;
  const next = Math.max(0, Math.min(count - 1, currentIndex + step));
  return next === currentIndex ? -1 : next;
}
