import type { AuthUser } from "@coherence/contracts";
import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import type { AppDatabase } from "../../db/client.js";
import type { AppBindings, AppContext } from "../../shared/context.js";
import { AppError } from "../../shared/errors.js";
import { SESSION_COOKIE_NAME } from "../../shared/security.js";
import { hashToken } from "./crypto.js";
import { type AuthRepository, DrizzleAuthRepository } from "./repository.js";

export function createRequireAuth(
  repo: AuthRepository,
): MiddlewareHandler<AppBindings> {
  return async (c, next) => {
    const rawToken = getCookie(c, SESSION_COOKIE_NAME);
    if (!rawToken) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }

    const sessionResult = await repo.findValidSessionByTokenHash(
      hashToken(rawToken),
      new Date().toISOString(),
    );
    if (!sessionResult) {
      throw new AppError(401, "UNAUTHORIZED", "Session expired or invalid.");
    }

    c.set("authUser", sessionResult.user);
    await next();
  };
}

export function createRequireAuthFromDb(
  db: AppDatabase,
): MiddlewareHandler<AppBindings> {
  return createRequireAuth(new DrizzleAuthRepository(db));
}

export const requireAdmin: MiddlewareHandler<AppBindings> = async (c, next) => {
  const user = c.get("authUser");
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }
  if (user.role !== "admin") {
    throw new AppError(403, "FORBIDDEN", "Administrator access required.");
  }
  await next();
};

export function getAuthUser(c: AppContext): AuthUser {
  const user = c.get("authUser");
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }
  return user;
}
