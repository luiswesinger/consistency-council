import type { MiddlewareHandler } from "hono";
import type { AppBindings, AppContext } from "./context.js";
import { AppError } from "./errors.js";

export interface RateLimitPolicy {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  trustProxy?: boolean;
  keyResolver?: (c: AppContext) => string;
}

interface BucketEntry {
  timestamps: number[];
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, BucketEntry>();

  constructor(
    private readonly windowMs: number,
    private readonly maxRequests: number,
  ) {}

  consume(key: string): void {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const current = this.buckets.get(key) ?? { timestamps: [] };
    const active = current.timestamps.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      throw new AppError(
        429,
        "RATE_LIMITED",
        "Too many requests. Please try again later.",
      );
    }

    active.push(now);
    this.buckets.set(key, { timestamps: active });
  }
}

export function extractClientIp(c: AppContext, trustProxy: boolean): string {
  if (trustProxy) {
    const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
    const realIp = c.req.header("x-real-ip")?.trim();
    if (realIp) return realIp;
  }
  return "local";
}

export function createRateLimiter(
  policy: RateLimitPolicy,
): MiddlewareHandler<AppBindings> {
  const limiter = new SlidingWindowRateLimiter(
    policy.windowMs,
    policy.maxRequests,
  );
  const trustProxy = policy.trustProxy === true;

  return async (c, next) => {
    const suffix = policy.keyResolver
      ? policy.keyResolver(c)
      : extractClientIp(c, trustProxy);
    limiter.consume(`${policy.keyPrefix}:${suffix}`);
    await next();
  };
}
