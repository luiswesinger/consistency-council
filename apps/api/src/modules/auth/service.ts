import type {
  AdminCreateInviteBody,
  AdminCreateInviteResponse,
  AdminCreatePasswordResetResponse,
  AdminListInvitesResponse,
  AdminListUsersResponse,
  AdminRevokeInviteResponse,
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
  UpdatePreferencesBody,
  UpdatePreferencesResponse,
  UserRole,
} from "@coherence/contracts";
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
  ): Promise<{ response: LoginResponse; sessionToken: string }>;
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
  ): Promise<{ response: RegisterResponse; sessionToken: string }>;
  confirmPasswordReset(
    body: ConfirmPasswordResetBody,
  ): Promise<ConfirmPasswordResetResponse>;
  listInvites(): Promise<AdminListInvitesResponse>;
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
  createPasswordResetLink(
    adminUserId: string,
    targetUserId: string,
  ): Promise<AdminCreatePasswordResetResponse>;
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
  ) {}

  private async issueSession(
    userId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ): Promise<string> {
    const rawToken = generateOpaqueToken();
    const expiresAt = new Date(
      Date.now() + this.env.SESSION_TTL_DAYS * 86_400_000,
    ).toISOString();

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
  ): Promise<{ response: LoginResponse; sessionToken: string }> {
    const found = await this.repo.findUserByUsername(body.username);
    const passwordOk = await verifyPassword(
      body.password,
      found ? found.passwordHash : DUMMY_PASSWORD_HASH,
    );

    if (!found?.user.isActive || !passwordOk) {
      throw new AppError(401, "UNAUTHORIZED", "Invalid username or password.");
    }

    const sessionToken = await this.issueSession(found.user.id, meta);
    return { response: { user: found.user }, sessionToken };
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
    return { user };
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
    const invite = await this.repo.findInviteByCodeHash(hashToken(code));
    const nowIso = new Date().toISOString();
    const isUsable =
      invite !== null &&
      invite.revokedAt === null &&
      invite.expiresAt > nowIso &&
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
  ): Promise<{ response: RegisterResponse; sessionToken: string }> {
    const timezone = body.timezone ?? "Europe/Berlin";
    assertValidTimezone(timezone);

    const invite = await this.repo.findInviteByCodeHash(
      hashToken(body.inviteCode),
    );
    const nowIso = new Date().toISOString();
    if (
      !invite ||
      invite.revokedAt !== null ||
      invite.expiresAt <= nowIso ||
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
      user: {
        id: generateEntityId(),
        username: body.username,
        email: body.email ?? null,
        displayName: body.displayName,
        passwordHash,
        role: invite.role,
        timezone,
        locale: body.locale ?? "de",
      },
    });

    const sessionToken = await this.issueSession(createdUser.id, meta);
    return { response: { user: createdUser }, sessionToken };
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

  async createInvite(
    adminUserId: string,
    body: AdminCreateInviteBody,
  ): Promise<AdminCreateInviteResponse> {
    const inviteCode = generateOpaqueToken();
    const expiresAt = new Date(
      Date.now() + body.expiresInHours * 3_600_000,
    ).toISOString();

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
    if (adminUserId === targetUserId && !body.isActive) {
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

    const patch: { isActive: boolean; role?: UserRole } = {
      isActive: body.isActive,
    };
    if (body.role !== undefined) {
      patch.role = body.role;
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
}
