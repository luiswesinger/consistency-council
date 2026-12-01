/**
 * Parses a controlled numeric draft string into a clamped integer when committing
 * on blur/submit, leaving transient empty drafts intact while typing/backspacing.
 */
export function parseClampedInt(
  raw: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const safeFallback = Math.max(min, Math.min(max, Math.round(fallback)));
  const trimmed = raw.trim();
  if (trimmed === "") {
    return safeFallback;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed)) {
    return safeFallback;
  }
  return Math.max(min, Math.min(max, parsed));
}
