import {
  AdminUpdateUserRequestSchema,
  AUTH_ROUTES,
  type AuthMeResponse,
  ConfirmPasswordResetRequestSchema,
  CreateInviteRequestSchema,
  CreateUserReferralRequestSchema,
  InviteCheckQuerySchema,
  InviteIdParamSchema,
  LoginRequestSchema,
  type LogoutResponse,
  RegisterRequestSchema,
  UpdatePreferencesRequestSchema,
  UpdateSystemSettingsRequestSchema,
  UserIdParamSchema,
} from "@coherence/contracts";
import type Database from "better-sqlite3";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { z } from "zod";
import type { AppEnv } from "../../config/env.js";
import type { AppDatabase } from "../../db/client.js";
import type { AppBindings, AppContext } from "../../shared/context.js";
import { AppError } from "../../shared/errors.js";
import {
  createRateLimiter,
  extractClientIp,
  SlidingWindowRateLimiter,
} from "../../shared/rate-limit.js";
import { SESSION_COOKIE_NAME } from "../../shared/security.js";
import { createRequireAuth, getAuthUser, requireAdmin } from "./middleware.js";
import { DrizzleAuthRepository } from "./repository.js";
import { DefaultAuthService } from "./service.js";

export interface AuthRateLimitOverrides {
  login?: { windowMs?: number; maxRequests?: number };
  register?: { windowMs?: number; maxRequests?: number };
  checkInvite?: { windowMs?: number; maxRequests?: number };
  confirmPasswordReset?: { windowMs?: number; maxRequests?: number };
  createReferral?: { windowMs?: number; maxRequests?: number };
  requestMoreReferrals?: { windowMs?: number; maxRequests?: number };
}

export interface AuthRoutesDeps {
  db: AppDatabase;
  sqlite?: Database.Database;
  env: AppEnv;
  rateLimitOverrides?: AuthRateLimitOverrides;
}

async function parseJsonBody<TSchema extends z.ZodType>(
  c: AppContext,
  schema: TSchema,
): Promise<z.infer<TSchema>> {
  const contentType = c.req.header("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    throw new AppError(
      415,
      "VALIDATION_ERROR",
      "Content-Type must be application/json.",
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    throw new AppError(400, "VALIDATION_ERROR", "Malformed JSON request body.");
  }

  return schema.parse(rawBody);
}

function setSessionCookie(
  c: AppContext,
  token: string,
  env: AppEnv,
  ttlDays: number,
): void {
  setCookie(c, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "Lax",
    path: "/",
    maxAge: ttlDays * 86_400,
  });
}

function clearSessionCookie(c: AppContext, env: AppEnv): void {
  deleteCookie(c, SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "Lax",
    path: "/",
  });
}

export function createAuthRoutes(deps: AuthRoutesDeps): Hono<AppBindings> {
  const router = new Hono<AppBindings>();
  const repo = new DrizzleAuthRepository(deps.db);
  const service = new DefaultAuthService(repo, deps.env, deps.sqlite);
  const requireAuth = createRequireAuth(repo);
  const trustProxy = deps.env.TRUST_PROXY;

  const loginIpLimiter = new SlidingWindowRateLimiter(
    deps.rateLimitOverrides?.login?.windowMs ?? 15 * 60_000,
    deps.rateLimitOverrides?.login?.maxRequests ?? 10,
  );
  const loginAccountLimiter = new SlidingWindowRateLimiter(
    deps.rateLimitOverrides?.login?.windowMs ?? 15 * 60_000,
    deps.rateLimitOverrides?.login?.maxRequests ?? 10,
  );

  const registerLimiter = createRateLimiter({
    windowMs: deps.rateLimitOverrides?.register?.windowMs ?? 60 * 60_000,
    maxRequests: deps.rateLimitOverrides?.register?.maxRequests ?? 5,
    keyPrefix: "auth:register",
    trustProxy,
  });

  const inviteCheckLimiter = createRateLimiter({
    windowMs: deps.rateLimitOverrides?.checkInvite?.windowMs ?? 15 * 60_000,
    maxRequests: deps.rateLimitOverrides?.checkInvite?.maxRequests ?? 15,
    keyPrefix: "auth:invite-check",
    trustProxy,
  });

  const passwordResetLimiter = createRateLimiter({
    windowMs:
      deps.rateLimitOverrides?.confirmPasswordReset?.windowMs ?? 15 * 60_000,
    maxRequests:
      deps.rateLimitOverrides?.confirmPasswordReset?.maxRequests ?? 5,
    keyPrefix: "auth:pw-reset",
    trustProxy,
  });

  const referralCreateLimiter = createRateLimiter({
    windowMs: deps.rateLimitOverrides?.createReferral?.windowMs ?? 60 * 60_000,
    maxRequests: deps.rateLimitOverrides?.createReferral?.maxRequests ?? 15,
    keyPrefix: "auth:referral-create",
    trustProxy,
  });

  const referralRequestLimiter = createRateLimiter({
    windowMs:
      deps.rateLimitOverrides?.requestMoreReferrals?.windowMs ?? 60 * 60_000,
    maxRequests:
      deps.rateLimitOverrides?.requestMoreReferrals?.maxRequests ?? 5,
    keyPrefix: "auth:referral-request",
    trustProxy,
  });

  router.post(AUTH_ROUTES.login, async (c) => {
    const ipAddress = extractClientIp(c, trustProxy);
    loginIpLimiter.consume(`auth:login:ip:${ipAddress}`);

    const body = await parseJsonBody(c, LoginRequestSchema);
    loginAccountLimiter.consume(
      `auth:login:acct:${ipAddress}:${body.username}`,
    );

    const { response, sessionToken, sessionTtlDays } = await service.login(
      body,
      {
        ipAddress,
        userAgent: c.req.header("user-agent") ?? null,
      },
    );
    setSessionCookie(c, sessionToken, deps.env, sessionTtlDays);
    return c.json(response, 200);
  });

  router.post(AUTH_ROUTES.logout, async (c) => {
    const rawToken = getCookie(c, SESSION_COOKIE_NAME);
    await service.logout(rawToken);
    clearSessionCookie(c, deps.env);
    const body: LogoutResponse = { loggedOut: true };
    return c.json(body, 200);
  });

  router.get(AUTH_ROUTES.me, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const body: AuthMeResponse = await service.getMe(user.id);
    return c.json(body, 200);
  });

  router.patch(AUTH_ROUTES.preferences, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const body = await parseJsonBody(c, UpdatePreferencesRequestSchema);
    const response = await service.updatePreferences(user.id, body);
    return c.json(response, 200);
  });

  router.get(AUTH_ROUTES.referrals, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const response = await service.listUserReferrals(user.id);
    return c.json(response, 200);
  });

  router.post(
    AUTH_ROUTES.referrals,
    requireAuth,
    referralCreateLimiter,
    async (c) => {
      const user = getAuthUser(c);
      const body = await parseJsonBody(c, CreateUserReferralRequestSchema);
      const response = await service.createUserReferral(user.id, body);
      return c.json(response, 201);
    },
  );

  router.delete("/api/auth/referrals/:inviteId", requireAuth, async (c) => {
    const user = getAuthUser(c);
    const { inviteId } = InviteIdParamSchema.parse({
      inviteId: c.req.param("inviteId"),
    });
    const response = await service.revokeUserReferral(user.id, inviteId);
    return c.json(response, 200);
  });

  router.post(
    AUTH_ROUTES.requestMoreReferrals,
    requireAuth,
    referralRequestLimiter,
    async (c) => {
      const user = getAuthUser(c);
      const response = await service.requestMoreReferrals(user.id);
      return c.json(response, 200);
    },
  );

  router.get(AUTH_ROUTES.checkInvite, inviteCheckLimiter, async (c) => {
    const parsedQuery = InviteCheckQuerySchema.safeParse({
      code: c.req.query("code"),
    });
    if (!parsedQuery.success) {
      return c.json(
        {
          valid: false,
          label: null,
          requiresEmailMatch: false,
          expiresAt: null,
        },
        200,
      );
    }
    const response = await service.checkInvite(parsedQuery.data.code);
    return c.json(response, 200);
  });

  router.post(AUTH_ROUTES.register, registerLimiter, async (c) => {
    const body = await parseJsonBody(c, RegisterRequestSchema);
    const ipAddress = extractClientIp(c, trustProxy);
    const { response, sessionToken, sessionTtlDays } =
      await service.registerWithInvite(body, {
        ipAddress,
        userAgent: c.req.header("user-agent") ?? null,
      });
    setSessionCookie(c, sessionToken, deps.env, sessionTtlDays);
    return c.json(response, 201);
  });

  router.post(
    AUTH_ROUTES.confirmPasswordReset,
    passwordResetLimiter,
    async (c) => {
      const body = await parseJsonBody(c, ConfirmPasswordResetRequestSchema);
      const response = await service.confirmPasswordReset(body);
      clearSessionCookie(c, deps.env);
      return c.json(response, 200);
    },
  );

  router.get(AUTH_ROUTES.adminInvites, requireAuth, requireAdmin, async (c) => {
    const response = await service.listInvites();
    return c.json(response, 200);
  });

  router.post(
    AUTH_ROUTES.adminInvites,
    requireAuth,
    requireAdmin,
    async (c) => {
      const admin = getAuthUser(c);
      const body = await parseJsonBody(c, CreateInviteRequestSchema);
      const response = await service.createInvite(admin.id, body);
      return c.json(response, 201);
    },
  );

  router.delete(
    "/api/admin/invites/:inviteId",
    requireAuth,
    requireAdmin,
    async (c) => {
      const { inviteId } = InviteIdParamSchema.parse({
        inviteId: c.req.param("inviteId"),
      });
      const response = await service.revokeInvite(inviteId);
      return c.json(response, 200);
    },
  );

  router.get(AUTH_ROUTES.adminUsers, requireAuth, requireAdmin, async (c) => {
    const response = await service.listUsers();
    return c.json(response, 200);
  });

  router.patch(
    "/api/admin/users/:userId",
    requireAuth,
    requireAdmin,
    async (c) => {
      const admin = getAuthUser(c);
      const { userId } = UserIdParamSchema.parse({
        userId: c.req.param("userId"),
      });
      const body = await parseJsonBody(c, AdminUpdateUserRequestSchema);
      const response = await service.updateUser(admin.id, userId, body);
      return c.json(response, 200);
    },
  );

  router.get(
    AUTH_ROUTES.adminOverview,
    requireAuth,
    requireAdmin,
    async (c) => {
      const response = await service.getAdminOverview();
      return c.json(response, 200);
    },
  );

  router.get(
    AUTH_ROUTES.adminSettings,
    requireAuth,
    requireAdmin,
    async (c) => {
      const response = await service.getSystemSettings();
      return c.json(response, 200);
    },
  );

  router.patch(
    AUTH_ROUTES.adminSettings,
    requireAuth,
    requireAdmin,
    async (c) => {
      const body = await parseJsonBody(c, UpdateSystemSettingsRequestSchema);
      const response = await service.updateSystemSettings(body);
      return c.json(response, 200);
    },
  );

  router.post(
    AUTH_ROUTES.adminCleanupSessions,
    requireAuth,
    requireAdmin,
    async (c) => {
      const response = await service.cleanupExpiredSessions();
      return c.json(response, 200);
    },
  );

  router.delete(
    "/api/admin/users/:userId",
    requireAuth,
    requireAdmin,
    async (c) => {
      const admin = getAuthUser(c);
      const { userId } = UserIdParamSchema.parse({
        userId: c.req.param("userId"),
      });
      const response = await service.deleteUser(admin.id, userId);
      return c.json(response, 200);
    },
  );

  router.post(
    "/api/admin/users/:userId/sessions/revoke",
    requireAuth,
    requireAdmin,
    async (c) => {
      const { userId } = UserIdParamSchema.parse({
        userId: c.req.param("userId"),
      });
      const response = await service.revokeUserSessions(userId);
      return c.json(response, 200);
    },
  );

  router.post(
    "/api/admin/users/:userId/password-reset",
    requireAuth,
    requireAdmin,
    async (c) => {
      const admin = getAuthUser(c);
      const { userId } = UserIdParamSchema.parse({
        userId: c.req.param("userId"),
      });
      const response = await service.createPasswordResetLink(admin.id, userId);
      return c.json(response, 201);
    },
  );

  return router;
}
