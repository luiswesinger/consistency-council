import { existsSync, statSync } from "node:fs";
import type {
  AdminCleanupSessionsResponse,
  AdminCreateInviteBody,
  AdminCreateInviteResponse,
  AdminCreatePasswordResetResponse,
  AdminDeleteUserResponse,
  AdminListInvitesResponse,
  AdminListUsersResponse,
  AdminOverviewResponse,
  AdminRevokeInviteResponse,
  AdminRevokeUserSessionsResponse,
  AdminSystemSettingsResponse,
  AdminUpdateSystemSettingsBody,
  AdminUpdateUserBody,
  AdminUpdateUserResponse,
  AuthMeResponse,
  CheckInviteResponse,
  ConfirmPasswordResetBody,
  ConfirmPasswordResetResponse,
  Locale,
  LoginBody,
  LoginResponse,
  RegisterBody,
  RegisterResponse,
  RequestMoreInvitesResponse,
  UpdatePreferencesBody,
  UpdatePreferencesResponse,
  UserCreateReferralBody,
  UserCreateReferralResponse,
  UserReferralsResponse,
  UserRevokeReferralResponse,
  UserRole,
} from "@coherence/contracts";
import type Database from "better-sqlite3";
import type { AppEnv } from "../../config/env.js";
import { AppError } from "../../shared/errors.js";
import {
  DUMMY_PASSWORD_HASH,
  generateEntityId,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "./crypto.js";
import type { AuthRepository } from "./repository.js";

export interface AuthService {
  login(
    body: LoginBody,
    meta: { ipAddress: string | null; userAgent: string | null },
  ): Promise<{
    response: LoginResponse;
    sessionToken: string;
    sessionTtlDays: number;
  }>;
  logout(sessionToken: string | undefined): Promise<void>;
  getMe(userId: string): Promise<AuthMeResponse>;
  updatePreferences(
    userId: string,
    body: UpdatePreferencesBody,
  ): Promise<UpdatePreferencesResponse>;
  checkInvite(code: string): Promise<CheckInviteResponse>;
  registerWithInvite(
    body: RegisterBody,
    meta: { ipAddress: string | null; userAgent: string | null },
  ): Promise<{
    response: RegisterResponse;
    sessionToken: string;
    sessionTtlDays: number;
  }>;
  confirmPasswordReset(
    body: ConfirmPasswordResetBody,
  ): Promise<ConfirmPasswordResetResponse>;
  listInvites(): Promise<AdminListInvitesResponse>;
  listUserReferrals(userId: string): Promise<UserReferralsResponse>;
  createUserReferral(
    userId: string,
    body: UserCreateReferralBody,
  ): Promise<UserCreateReferralResponse>;
  revokeUserReferral(
    userId: string,
    inviteId: string,
  ): Promise<UserRevokeReferralResponse>;
  requestMoreReferrals(userId: string): Promise<RequestMoreInvitesResponse>;
  createInvite(
    adminUserId: string,
    body: AdminCreateInviteBody,
  ): Promise<AdminCreateInviteResponse>;
  revokeInvite(inviteId: string): Promise<AdminRevokeInviteResponse>;
  listUsers(): Promise<AdminListUsersResponse>;
  updateUser(
    adminUserId: string,
    targetUserId: string,
    body: AdminUpdateUserBody,
  ): Promise<AdminUpdateUserResponse>;
  deleteUser(
    adminUserId: string,
    targetUserId: string,
  ): Promise<AdminDeleteUserResponse>;
  revokeUserSessions(
    targetUserId: string,
  ): Promise<AdminRevokeUserSessionsResponse>;
  cleanupExpiredSessions(): Promise<AdminCleanupSessionsResponse>;
  createPasswordResetLink(
    adminUserId: string,
    targetUserId: string,
  ): Promise<AdminCreatePasswordResetResponse>;
  getSystemSettings(): Promise<AdminSystemSettingsResponse>;
  updateSystemSettings(
    body: AdminUpdateSystemSettingsBody,
  ): Promise<AdminSystemSettingsResponse>;
  getAdminOverview(): Promise<AdminOverviewResponse>;
}

const PASSWORD_RESET_TTL_MS = 24 * 60 * 60 * 1000;

function assertValidTimezone(tz: string): void {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: tz });
  } catch {
    throw new AppError(422, "VALIDATION_ERROR", `Invalid timezone '${tz}'.`);
  }
}

export class DefaultAuthService implements AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly env: AppEnv,
    private readonly sqlite?: Database.Database,
  ) {}

  private async issueSession(
    userId: string,
    ttlDays: number,
    meta: { ipAddress: string | null; userAgent: string | null },
  ): Promise<string> {
    const rawToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + ttlDays * 86_400_000).toISOString();

    await this.repo.createSession({
      id: generateEntityId(),
      userId,
      tokenHash: hashToken(rawToken),
      expiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return rawToken;
  }

  async login(
    body: LoginBody,
    meta: { ipAddress: string | null; userAgent: string | null },
  ): Promise<{
    response: LoginResponse;
    sessionToken: string;
    sessionTtlDays: number;
  }> {
    const found = await this.repo.findUserByUsername(body.username);
    const passwordOk = await verifyPassword(
      body.password,
      found ? found.passwordHash : DUMMY_PASSWORD_HASH,
    );

    if (!found?.user.isActive || !passwordOk) {
      throw new AppError(401, "UNAUTHORIZED", "Invalid username or password.");
    }

    const settings = await this.repo.getSystemSettings(
      this.env.SESSION_TTL_DAYS,
    );
    const sessionToken = await this.issueSession(
      found.user.id,
      settings.sessionTtlDays,
      meta,
    );
    return {
      response: { user: found.user },
      sessionToken,
      sessionTtlDays: settings.sessionTtlDays,
    };
  }

  async logout(sessionToken: string | undefined): Promise<void> {
    if (!sessionToken) return;
    await this.repo.deleteSessionByTokenHash(hashToken(sessionToken));
  }

  async getMe(userId: string): Promise<AuthMeResponse> {
    const user = await this.repo.findUserById(userId);
    if (!user?.isActive) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }
    const settings = await this.repo.getSystemSettings(
      this.env.SESSION_TTL_DAYS,
    );
    return {
      user,
      announcementBanner: settings.announcementBanner,
    };
  }

  async updatePreferences(
    userId: string,
    body: UpdatePreferencesBody,
  ): Promise<UpdatePreferencesResponse> {
    if (body.timezone !== undefined) {
      assertValidTimezone(body.timezone);
    }

    const patch: {
      displayName?: string;
      timezone?: string;
      locale?: Locale;
    } = {};
    if (body.displayName !== undefined) patch.displayName = body.displayName;
    if (body.timezone !== undefined) patch.timezone = body.timezone;
    if (body.locale !== undefined) patch.locale = body.locale;

    const updated = await this.repo.updateUserPreferences(userId, patch);
    if (!updated) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }
    return { user: updated };
  }

  async checkInvite(code: string): Promise<CheckInviteResponse> {
    const settings = await this.repo.getSystemSettings(
      this.env.SESSION_TTL_DAYS,
    );
    if (!settings.registrationEnabled) {
      return {
        valid: false,
        label: null,
        requiresEmailMatch: false,
        expiresAt: null,
      };
    }

    const invite = await this.repo.findInviteByCodeHash(hashToken(code));
    const nowIso = new Date().toISOString();
    const isUsable =
      invite !== null &&
      invite.revokedAt === null &&
      (invite.expiresAt === null || invite.expiresAt > nowIso) &&
      invite.usesCount < invite.maxUses;

    if (!isUsable) {
      return {
        valid: false,
        label: null,
        requiresEmailMatch: false,
        expiresAt: null,
      };
    }

    return {
      valid: true,
      label: invite.label,
      requiresEmailMatch: invite.allowedEmail !== null,
      expiresAt: invite.expiresAt,
    };
  }

  async registerWithInvite(
    body: RegisterBody,
    meta: { ipAddress: string | null; userAgent: string | null },
  ): Promise<{
    response: RegisterResponse;
    sessionToken: string;
    sessionTtlDays: number;
  }> {
    const settings = await this.repo.getSystemSettings(
      this.env.SESSION_TTL_DAYS,
    );
    if (!settings.registrationEnabled) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "New registrations are currently disabled by the administrator.",
      );
    }

    const timezone = body.timezone ?? settings.defaultTimezone;
    assertValidTimezone(timezone);

    const invite = await this.repo.findInviteByCodeHash(
      hashToken(body.inviteCode),
    );
    const nowIso = new Date().toISOString();
    if (
      !invite ||
      invite.revokedAt !== null ||
      (invite.expiresAt !== null && invite.expiresAt <= nowIso) ||
      invite.usesCount >= invite.maxUses
    ) {
      throw new AppError(
        400,
        "INVALID_INVITE",
        "Invite is invalid, expired, revoked, or already used.",
      );
    }

    if (invite.allowedEmail !== null) {
      if (!body.email) {
        throw new AppError(
          400,
          "INVALID_INVITE",
          "Email address is required for this invite.",
        );
      }
      if (body.email.toLowerCase() !== invite.allowedEmail.toLowerCase()) {
        throw new AppError(
          403,
          "INVALID_INVITE",
          "This invite is restricted to a different email address.",
        );
      }
    }

    const passwordHash = await hashPassword(body.password);
    const createdUser = await this.repo.redeemInviteAndCreateUser({
      inviteId: invite.id,
      nowIso: new Date().toISOString(),
      maxAccounts: settings.maxAccounts,
      defaultUserInviteQuota: settings.defaultUserInviteQuota,
      user: {
        id: generateEntityId(),
        username: body.username,
        email: body.email ?? null,
        displayName: body.displayName,
        passwordHash,
        role: invite.role,
        timezone,
        locale: body.locale ?? settings.defaultLocale,
      },
    });

    const sessionToken = await this.issueSession(
      createdUser.id,
      settings.sessionTtlDays,
      meta,
    );
    return {
      response: { user: createdUser },
      sessionToken,
      sessionTtlDays: settings.sessionTtlDays,
    };
  }

  async confirmPasswordReset(
    body: ConfirmPasswordResetBody,
  ): Promise<ConfirmPasswordResetResponse> {
    const newPasswordHash = await hashPassword(body.newPassword);
    const ok = await this.repo.consumePasswordResetAndUpdatePassword({
      tokenHash: hashToken(body.token),
      nowIso: new Date().toISOString(),
      newPasswordHash,
    });
    if (!ok) {
      throw new AppError(
        400,
        "INVALID_RESET_TOKEN",
        "Password reset token is invalid or expired.",
      );
    }
    return { reset: true };
  }

  async listInvites(): Promise<AdminListInvitesResponse> {
    const invites = await this.repo.listInvites();
    return { invites };
  }

  async listUserReferrals(userId: string): Promise<UserReferralsResponse> {
    const user = await this.repo.findUserById(userId);
    if (!user?.isActive) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }
    const nowIso = new Date().toISOString();
    const [summary, settings] = await Promise.all([
      this.repo.listUserReferrals(userId, nowIso),
      this.repo.getSystemSettings(this.env.SESSION_TTL_DAYS),
    ]);
    if (!summary) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }
    const unlimited = user.role === "admin";
    return {
      quota: summary.quota,
      usedCount: summary.usedCount,
      remainingCount: unlimited
        ? 100
        : Math.max(0, summary.quota - summary.usedCount),
      unlimited,
      quotaRequestedAt: summary.quotaRequestedAt,
      registrationEnabled: settings.registrationEnabled,
      invites: summary.invites,
    };
  }

  async createUserReferral(
    userId: string,
    body: UserCreateReferralBody,
  ): Promise<UserCreateReferralResponse> {
    const [user, settings] = await Promise.all([
      this.repo.findUserById(userId),
      this.repo.getSystemSettings(this.env.SESSION_TTL_DAYS),
    ]);
    if (!user?.isActive) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }
    if (!settings.registrationEnabled) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "New registrations are currently disabled by the administrator.",
      );
    }

    const inviteCode = generateOpaqueToken();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expiresAt = new Date(
      nowMs + body.expiresInHours * 3_600_000,
    ).toISOString();

    const invite = await this.repo.createUserReferralInviteAtomic(userId, {
      id: generateEntityId(),
      codeHash: hashToken(inviteCode),
      label: body.label,
      allowedEmail: body.allowedEmail ?? null,
      expiresAt,
      nowIso,
      maxAccounts: settings.maxAccounts,
      enforceQuota: user.role !== "admin",
    });

    return {
      invite,
      inviteCode,
      invitePath: `/register?code=${encodeURIComponent(inviteCode)}`,
    };
  }

  async revokeUserReferral(
    userId: string,
    inviteId: string,
  ): Promise<UserRevokeReferralResponse> {
    const revoked = await this.repo.revokeUserReferralInvite(
      userId,
      inviteId,
      new Date().toISOString(),
    );
    if (!revoked) {
      throw new AppError(
        404,
        "NOT_FOUND",
        "Invite not found, already revoked, or already redeemed.",
      );
    }
    return { revoked: true, inviteId };
  }

  async requestMoreReferrals(
    userId: string,
  ): Promise<RequestMoreInvitesResponse> {
    const { requestedAt } = await this.repo.requestMoreInvites(
      userId,
      new Date().toISOString(),
    );
    return { requested: true, requestedAt };
  }

  async createInvite(
    adminUserId: string,
    body: AdminCreateInviteBody,
  ): Promise<AdminCreateInviteResponse> {
    const inviteCode = generateOpaqueToken();
    const expiresAt =
      body.expiresInHours === null
        ? null
        : new Date(Date.now() + body.expiresInHours * 3_600_000).toISOString();

    const invite = await this.repo.createInvite({
      id: generateEntityId(),
      codeHash: hashToken(inviteCode),
      label: body.label,
      allowedEmail: body.allowedEmail ?? null,
      role: body.role,
      maxUses: body.maxUses,
      expiresAt,
      createdBy: adminUserId,
    });

    return {
      invite,
      inviteCode,
      invitePath: `/register?code=${encodeURIComponent(inviteCode)}`,
    };
  }

  async revokeInvite(inviteId: string): Promise<AdminRevokeInviteResponse> {
    const revoked = await this.repo.revokeInvite(
      inviteId,
      new Date().toISOString(),
    );
    if (!revoked) {
      throw new AppError(
        404,
        "NOT_FOUND",
        "Invite not found or already revoked.",
      );
    }
    return { revoked: true, inviteId };
  }

  async listUsers(): Promise<AdminListUsersResponse> {
    const users = await this.repo.listUsers();
    return { users };
  }

  async updateUser(
    adminUserId: string,
    targetUserId: string,
    body: AdminUpdateUserBody,
  ): Promise<AdminUpdateUserResponse> {
    if (adminUserId === targetUserId && body.isActive === false) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Admins cannot deactivate their own account.",
      );
    }
    if (
      adminUserId === targetUserId &&
      body.role !== undefined &&
      body.role !== "admin"
    ) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Admins cannot remove their own admin role.",
      );
    }

    const patch: {
      isActive?: boolean;
      role?: UserRole;
      inviteQuota?: number;
      clearInviteQuotaRequest?: boolean;
    } = {};
    if (body.isActive !== undefined) {
      patch.isActive = body.isActive;
    }
    if (body.role !== undefined) {
      patch.role = body.role;
    }
    if (body.inviteQuota !== undefined) {
      patch.inviteQuota = body.inviteQuota;
    }
    if (body.clearInviteQuotaRequest !== undefined) {
      patch.clearInviteQuotaRequest = body.clearInviteQuotaRequest;
    }

    const updated = await this.repo.adminUpdateUser(targetUserId, patch);
    if (!updated) {
      throw new AppError(404, "NOT_FOUND", "User not found.");
    }
    return { user: updated };
  }

  async createPasswordResetLink(
    adminUserId: string,
    targetUserId: string,
  ): Promise<AdminCreatePasswordResetResponse> {
    const targetUser = await this.repo.findUserById(targetUserId);
    if (!targetUser) {
      throw new AppError(404, "NOT_FOUND", "User not found.");
    }

    const resetToken = generateOpaqueToken();
    const expiresAt = new Date(
      Date.now() + PASSWORD_RESET_TTL_MS,
    ).toISOString();

    await this.repo.createPasswordResetToken({
      id: generateEntityId(),
      userId: targetUserId,
      tokenHash: hashToken(resetToken),
      expiresAt,
      createdBy: adminUserId,
    });

    return {
      userId: targetUserId,
      resetToken,
      resetPath: `/reset-password?token=${encodeURIComponent(resetToken)}`,
      expiresAt,
    };
  }

  async deleteUser(
    adminUserId: string,
    targetUserId: string,
  ): Promise<AdminDeleteUserResponse> {
    if (adminUserId === targetUserId) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Admins cannot delete their own account.",
      );
    }

    const deleted = await this.repo.deleteUser(targetUserId);
    if (!deleted) {
      throw new AppError(404, "NOT_FOUND", "User not found.");
    }
    return { deleted: true, userId: targetUserId };
  }

  async revokeUserSessions(
    targetUserId: string,
  ): Promise<AdminRevokeUserSessionsResponse> {
    const target = await this.repo.findUserById(targetUserId);
    if (!target) {
      throw new AppError(404, "NOT_FOUND", "User not found.");
    }
    const revokedCount = await this.repo.deleteAllSessionsForUser(targetUserId);
    return { revokedCount, userId: targetUserId };
  }

  async cleanupExpiredSessions(): Promise<AdminCleanupSessionsResponse> {
    const deletedCount = await this.repo.cleanupExpiredSessions(
      new Date().toISOString(),
    );
    return { deletedCount };
  }

  async getSystemSettings(): Promise<AdminSystemSettingsResponse> {
    const settings = await this.repo.getSystemSettings(
      this.env.SESSION_TTL_DAYS,
    );
    return { settings };
  }

  async updateSystemSettings(
    body: AdminUpdateSystemSettingsBody,
  ): Promise<AdminSystemSettingsResponse> {
    if (body.defaultTimezone !== undefined) {
      assertValidTimezone(body.defaultTimezone);
    }

    const normalized: AdminUpdateSystemSettingsBody = {};
    if (body.registrationEnabled !== undefined) {
      normalized.registrationEnabled = body.registrationEnabled;
    }
    if (body.maxAccounts !== undefined) {
      normalized.maxAccounts = body.maxAccounts;
    }
    if (body.defaultLocale !== undefined) {
      normalized.defaultLocale = body.defaultLocale;
    }
    if (body.defaultTimezone !== undefined) {
      normalized.defaultTimezone = body.defaultTimezone;
    }
    if (body.sessionTtlDays !== undefined) {
      normalized.sessionTtlDays = body.sessionTtlDays;
    }
    if (body.defaultUserInviteQuota !== undefined) {
      normalized.defaultUserInviteQuota = body.defaultUserInviteQuota;
    }
    if (body.announcementBanner !== undefined) {
      const trimmed = body.announcementBanner?.trim() ?? "";
      normalized.announcementBanner = trimmed.length > 0 ? trimmed : null;
    }

    const settings = await this.repo.updateSystemSettings(
      normalized,
      this.env.SESSION_TTL_DAYS,
    );
    return { settings };
  }

  async getAdminOverview(): Promise<AdminOverviewResponse> {
    const nowIso = new Date().toISOString();
    const [counts, settings] = await Promise.all([
      this.repo.getSystemCounts(nowIso),
      this.repo.getSystemSettings(this.env.SESSION_TTL_DAYS),
    ]);

    let dbSizeBytes: number | null = null;
    if (
      this.env.DATABASE_PATH !== ":memory:" &&
      existsSync(this.env.DATABASE_PATH)
    ) {
      try {
        dbSizeBytes = statSync(this.env.DATABASE_PATH).size;
      } catch {
        dbSizeBytes = null;
      }
    }

    let dbJournalMode = "unknown";
    if (this.sqlite) {
      try {
        const mode = this.sqlite.pragma("journal_mode", { simple: true });
        if (typeof mode === "string") {
          dbJournalMode = mode;
        }
      } catch {
        dbJournalMode = "unknown";
      }
    }

    return {
      generatedAt: nowIso,
      system: {
        appVersion: this.env.APP_VERSION,
        nodeVersion: process.version,
        uptimeSec: Math.floor(process.uptime()),
        dbSizeBytes,
        dbJournalMode,
        cookieSecure: this.env.COOKIE_SECURE,
        trustProxy: this.env.TRUST_PROXY,
        appOrigin: this.env.APP_ORIGIN,
      },
      accounts: counts.accounts,
      sessions: counts.sessions,
      invites: counts.invites,
      storage: counts.storage,
      settings,
    };
  }
}
