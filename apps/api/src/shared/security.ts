import type { MiddlewareHandler } from "hono";
import type { AppBindings } from "./context.js";
import { AppError } from "./errors.js";

export const SESSION_COOKIE_NAME = "coherence_session";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function securityHeadersMiddleware(): MiddlewareHandler<AppBindings> {
  return async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  };
}

export function assertSameOrigin(
  allowedOrigin: string,
): MiddlewareHandler<AppBindings> {
  const expectedOrigin = new URL(allowedOrigin).origin;
  return async (c, next) => {
    if (!MUTATING_METHODS.has(c.req.method)) {
      await next();
      return;
    }

    const originHeader = c.req.header("origin");
    if (originHeader && originHeader !== expectedOrigin) {
      throw new AppError(403, "FORBIDDEN", "Cross-origin mutation rejected.");
    }

    await next();
  };
}
