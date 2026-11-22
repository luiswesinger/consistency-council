import type { MiddlewareHandler } from "hono";
import type { AppBindings, AppContext } from "./context.js";
import { AppError } from "./errors.js";

export interface RateLimitPolicy {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  keyResolver?: (c: AppContext) => string;
}

interface BucketEntry {
  timestamps: number[];
}

export function createRateLimiter(
  policy: RateLimitPolicy,
): MiddlewareHandler<AppBindings> {
  const buckets = new Map<string, BucketEntry>();

  return async (c, next) => {
    const now = Date.now();
    const clientIp =
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
      c.req.header("x-real-ip") ||
      "local";
    const suffix = policy.keyResolver ? policy.keyResolver(c) : clientIp;
    const key = `${policy.keyPrefix}:${suffix}`;
    const cutoff = now - policy.windowMs;

    const current = buckets.get(key) ?? { timestamps: [] };
    const active = current.timestamps.filter((ts) => ts > cutoff);

    if (active.length >= policy.maxRequests) {
      throw new AppError(
        429,
        "RATE_LIMITED",
        "Too many requests. Please try again later.",
      );
    }

    active.push(now);
    buckets.set(key, { timestamps: active });
    await next();
  };
}
