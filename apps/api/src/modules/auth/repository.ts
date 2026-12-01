import {
  type AdminUserSummary,
  type AuthUser,
  createDynamicStarterSpec,
  type InviteItem,
  type Locale,
  type SystemSettings,
  stringifySpecYaml,
  type UpdateSystemSettingsRequest,
  type UserRole,
} from "@coherence/contracts";
import { and, asc, desc, eq, gt, isNull, lt, lte, or, sql } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  antiGoalLogs,
  dailyLogs,
  invites,
  passwordResetTokens,
  sessions,
  systemPatches,
  systemSettings,
  userSpecs,
  users,
  weeklyReviews,
} from "../../db/schema.js";
import { AppError } from "../../shared/errors.js";

export interface UserWithPasswordRow {
  user: AuthUser;
  passwordHash: string;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
}

export interface InviteRecord extends InviteItem {
  codeHash: string;
  createdBy: string | null;
}

export interface PasswordResetRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
}

export interface CreateUserInput {
  id: string;
  username: string;
  email: string | null;
  displayName: string;
  passwordHash: string;
  role: UserRole;
  timezone: string;
  locale: Locale;
}

export interface UserReferralsSummary {
  quota: number;
  usedCount: number;
  quotaRequestedAt: string | null;
  invites: InviteItem[];
}

export interface SystemCountsSnapshot {
  accounts: {
    total: number;
    active: number;
    disabled: number;
    admins: number;
    members: number;
  };
  sessions: {
    active: number;
    expired: number;
  };
  invites: {
    total: number;
    active: number;
    used: number;
    expired: number;
    revoked: number;
  };
  storage: {
    userSpecsCount: number;
    dailyLogsCount: number;
    antiGoalLogsCount: number;
    weeklyReviewsCount: number;
    systemPatchesCount: number;
  };
}

export interface AuthRepository {
  findUserById(userId: string): Promise<AuthUser | null>;
  findUserByUsername(username: string): Promise<UserWithPasswordRow | null>;
  listUsers(): Promise<AdminUserSummary[]>;
  updateUserPreferences(
    userId: string,
    patch: { displayName?: string; timezone?: string; locale?: Locale },
  ): Promise<AuthUser | null>;
  adminUpdateUser(
    userId: string,
    patch: {
      isActive?: boolean;
      role?: UserRole;
      inviteQuota?: number;
      clearInviteQuotaRequest?: boolean;
    },
  ): Promise<AuthUser | null>;
  deleteUser(userId: string): Promise<boolean>;
  createSession(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    ipAddress: string | null;
    userAgent: string | null;
  }): Promise<void>;
  findValidSessionByTokenHash(
    tokenHash: string,
    nowIso: string,
  ): Promise<{ session: SessionRecord; user: AuthUser } | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  deleteAllSessionsForUser(userId: string): Promise<number>;
  cleanupExpiredSessions(nowIso: string): Promise<number>;
  createInvite(input: {
    id: string;
    codeHash: string;
    label: string;
    allowedEmail: string | null;
    role: UserRole;
    maxUses: number;
    expiresAt: string | null;
    createdBy: string;
  }): Promise<InviteItem>;
  findInviteByCodeHash(codeHash: string): Promise<InviteRecord | null>;
  listInvites(): Promise<InviteItem[]>;
  listUserReferrals(
    userId: string,
    nowIso: string,
  ): Promise<UserReferralsSummary | null>;
  createUserReferralInviteAtomic(
    userId: string,
    input: {
      id: string;
      codeHash: string;
      label: string;
      allowedEmail: string | null;
      expiresAt: string | null;
      nowIso: string;
      maxAccounts: number | null;
      enforceQuota: boolean;
    },
  ): Promise<InviteItem>;
  revokeUserReferralInvite(
    userId: string,
    inviteId: string,
    revokedAt: string,
  ): Promise<boolean>;
  requestMoreInvites(
    userId: string,
    nowIso: string,
  ): Promise<{ requestedAt: string }>;
  revokeInvite(inviteId: string, revokedAt: string): Promise<boolean>;
  redeemInviteAndCreateUser(input: {
    inviteId: string;
    nowIso: string;
    maxAccounts: number | null;
    defaultUserInviteQuota: number;
    user: CreateUserInput;
  }): Promise<AuthUser>;
  createPasswordResetToken(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    createdBy: string;
  }): Promise<void>;
  consumePasswordResetAndUpdatePassword(input: {
    tokenHash: string;
    nowIso: string;
    newPasswordHash: string;
  }): Promise<boolean>;
  createBootstrapAdmin(user: CreateUserInput): Promise<AuthUser>;
  getSystemSettings(defaultSessionTtlDays: number): Promise<SystemSettings>;
  updateSystemSettings(
    patch: UpdateSystemSettingsRequest,
    defaultSessionTtlDays: number,
  ): Promise<SystemSettings>;
  getSystemCounts(nowIso: string): Promise<SystemCountsSnapshot>;
}

type UserRow = typeof users.$inferSelect;
type InviteRow = typeof invites.$inferSelect;

function toAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    timezone: row.timezone,
    locale: row.locale,
    isActive: row.isActive,
    createdAt: row.createdAt,
  };
}

function toInviteItem(row: InviteRow): InviteItem {
  return {
    id: row.id,
    label: row.label,
    allowedEmail: row.allowedEmail,
    role: row.role,
    maxUses: row.maxUses,
    usesCount: row.usesCount,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
  };
}

function isInviteConsumingQuota(
  inv: {
    usesCount: number;
    revokedAt: string | null;
    expiresAt: string | null;
  },
  nowIso: string,
): boolean {
  return (
    inv.usesCount > 0 ||
    (inv.revokedAt === null &&
      (inv.expiresAt === null || inv.expiresAt > nowIso))
  );
}

function isSqliteUniqueError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const record = err as { code?: unknown; message?: unknown };
  if (record.code === "SQLITE_CONSTRAINT_UNIQUE") return true;
  return (
    record.code === "SQLITE_CONSTRAINT" &&
    typeof record.message === "string" &&
    record.message.includes("UNIQUE")
  );
}

export class DrizzleAuthRepository implements AuthRepository {
  constructor(private readonly db: AppDatabase) {}

  async findUserById(userId: string): Promise<AuthUser | null> {
    const row = this.db.select().from(users).where(eq(users.id, userId)).get();
    return row ? toAuthUser(row) : null;
  }

  async findUserByUsername(
    username: string,
  ): Promise<UserWithPasswordRow | null> {
    const row = this.db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .get();
    if (!row) return null;
    return {
      user: toAuthUser(row),
      passwordHash: row.passwordHash,
    };
  }

  async listUsers(): Promise<AdminUserSummary[]> {
    const nowIso = new Date().toISOString();
    const rows = this.db
      .select()
      .from(users)
      .orderBy(asc(users.createdAt))
      .all();

    const sessionRows = this.db
      .select({
        userId: sessions.userId,
        expiresAt: sessions.expiresAt,
        lastSeenAt: sessions.lastSeenAt,
      })
      .from(sessions)
      .all();

    const inviteRows = this.db
      .select({
        createdBy: invites.createdBy,
        usesCount: invites.usesCount,
        revokedAt: invites.revokedAt,
        expiresAt: invites.expiresAt,
      })
      .from(invites)
      .all();

    const statsByUser = new Map<
      string,
      { activeSessionsCount: number; lastSeenAt: string | null }
    >();
    for (const s of sessionRows) {
      const current = statsByUser.get(s.userId) ?? {
        activeSessionsCount: 0,
        lastSeenAt: null,
      };
      if (s.expiresAt > nowIso) {
        current.activeSessionsCount += 1;
      }
      if (!current.lastSeenAt || s.lastSeenAt > current.lastSeenAt) {
        current.lastSeenAt = s.lastSeenAt;
      }
      statsByUser.set(s.userId, current);
    }

    const invitesUsedByUser = new Map<string, number>();
    for (const inv of inviteRows) {
      if (inv.createdBy && isInviteConsumingQuota(inv, nowIso)) {
        invitesUsedByUser.set(
          inv.createdBy,
          (invitesUsedByUser.get(inv.createdBy) ?? 0) + 1,
        );
      }
    }

    return rows.map((row) => {
      const stats = statsByUser.get(row.id);
      return {
        ...toAuthUser(row),
        activeSessionsCount: stats?.activeSessionsCount ?? 0,
        lastSeenAt: stats?.lastSeenAt ?? null,
        inviteQuota: row.inviteQuota,
        invitesUsedCount: invitesUsedByUser.get(row.id) ?? 0,
        inviteQuotaRequestedAt: row.inviteQuotaRequestedAt,
      };
    });
  }

  async updateUserPreferences(
    userId: string,
    patch: { displayName?: string; timezone?: string; locale?: Locale },
  ): Promise<AuthUser | null> {
    const nowIso = new Date().toISOString();
    const setValues: Partial<typeof users.$inferInsert> = {
      updatedAt: nowIso,
    };
    if (patch.displayName !== undefined) {
      setValues.displayName = patch.displayName;
    }
    if (patch.timezone !== undefined) {
      setValues.timezone = patch.timezone;
    }
    if (patch.locale !== undefined) {
      setValues.locale = patch.locale;
    }

    const updated = this.db
      .update(users)
      .set(setValues)
      .where(eq(users.id, userId))
      .returning()
      .get();
    return updated ? toAuthUser(updated) : null;
  }

  async adminUpdateUser(
    userId: string,
    patch: {
      isActive?: boolean;
      role?: UserRole;
      inviteQuota?: number;
      clearInviteQuotaRequest?: boolean;
    },
  ): Promise<AuthUser | null> {
    const nowIso = new Date().toISOString();
    const updated = this.db.transaction((tx) => {
      const existing = tx
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .get();
      if (!existing) return null;

      const setValues: Partial<typeof users.$inferInsert> = {
        updatedAt: nowIso,
      };
      if (patch.isActive !== undefined) {
        setValues.isActive = patch.isActive;
      }
      if (patch.role !== undefined) {
        setValues.role = patch.role;
      }
      if (patch.inviteQuota !== undefined) {
        setValues.inviteQuota = patch.inviteQuota;
        if (patch.inviteQuota > existing.inviteQuota) {
          setValues.inviteQuotaRequestedAt = null;
        }
      }
      if (patch.clearInviteQuotaRequest === true) {
        setValues.inviteQuotaRequestedAt = null;
      }

      const row = tx
        .update(users)
        .set(setValues)
        .where(eq(users.id, userId))
        .returning()
        .get();
      if (!row) return null;

      if (patch.isActive === false) {
        tx.delete(sessions).where(eq(sessions.userId, userId)).run();
      }
      return toAuthUser(row);
    });
    return updated;
  }

  async createSession(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    ipAddress: string | null;
    userAgent: string | null;
  }): Promise<void> {
    const nowIso = new Date().toISOString();
    this.db
      .insert(sessions)
      .values({
        id: input.id,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        lastSeenAt: nowIso,
        createdAt: nowIso,
      })
      .run();
  }

  async findValidSessionByTokenHash(
    tokenHash: string,
    nowIso: string,
  ): Promise<{ session: SessionRecord; user: AuthUser } | null> {
    const row = this.db
      .select({
        session: sessions,
        user: users,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          gt(sessions.expiresAt, nowIso),
          eq(users.isActive, true),
        ),
      )
      .get();

    if (!row) return null;

    this.db
      .update(sessions)
      .set({ lastSeenAt: nowIso })
      .where(eq(sessions.id, row.session.id))
      .run();

    return {
      session: {
        id: row.session.id,
        userId: row.session.userId,
        tokenHash: row.session.tokenHash,
        expiresAt: row.session.expiresAt,
      },
      user: toAuthUser(row.user),
    };
  }

  async deleteUser(userId: string): Promise<boolean> {
    const deleted = this.db
      .delete(users)
      .where(eq(users.id, userId))
      .returning({ id: users.id })
      .get();
    return deleted !== undefined;
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    this.db.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
  }

  async deleteAllSessionsForUser(userId: string): Promise<number> {
    const result = this.db
      .delete(sessions)
      .where(eq(sessions.userId, userId))
      .run();
    return result.changes;
  }

  async cleanupExpiredSessions(nowIso: string): Promise<number> {
    const result = this.db
      .delete(sessions)
      .where(lte(sessions.expiresAt, nowIso))
      .run();
    return result.changes;
  }

  async createInvite(input: {
    id: string;
    codeHash: string;
    label: string;
    allowedEmail: string | null;
    role: UserRole;
    maxUses: number;
    expiresAt: string | null;
    createdBy: string;
  }): Promise<InviteItem> {
    const nowIso = new Date().toISOString();
    const row = this.db
      .insert(invites)
      .values({
        id: input.id,
        codeHash: input.codeHash,
        label: input.label,
        allowedEmail: input.allowedEmail,
        role: input.role,
        maxUses: input.maxUses,
        usesCount: 0,
        expiresAt: input.expiresAt,
        createdBy: input.createdBy,
        createdAt: nowIso,
      })
      .returning()
      .get();
    return toInviteItem(row);
  }

  async findInviteByCodeHash(codeHash: string): Promise<InviteRecord | null> {
    const row = this.db
      .select()
      .from(invites)
      .where(eq(invites.codeHash, codeHash))
      .get();
    if (!row) return null;
    return {
      ...toInviteItem(row),
      codeHash: row.codeHash,
      createdBy: row.createdBy,
    };
  }

  async listInvites(): Promise<InviteItem[]> {
    const rows = this.db
      .select()
      .from(invites)
      .orderBy(desc(invites.createdAt))
      .all();
    return rows.map(toInviteItem);
  }

  async listUserReferrals(
    userId: string,
    nowIso: string,
  ): Promise<UserReferralsSummary | null> {
    const userRow = this.db
      .select({
        id: users.id,
        inviteQuota: users.inviteQuota,
        inviteQuotaRequestedAt: users.inviteQuotaRequestedAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .get();
    if (!userRow) return null;

    const rows = this.db
      .select()
      .from(invites)
      .where(eq(invites.createdBy, userId))
      .orderBy(desc(invites.createdAt))
      .all();

    let usedCount = 0;
    for (const r of rows) {
      if (isInviteConsumingQuota(r, nowIso)) {
        usedCount += 1;
      }
    }

    return {
      quota: userRow.inviteQuota,
      usedCount,
      quotaRequestedAt: userRow.inviteQuotaRequestedAt,
      invites: rows.map(toInviteItem),
    };
  }

  async createUserReferralInviteAtomic(
    userId: string,
    input: {
      id: string;
      codeHash: string;
      label: string;
      allowedEmail: string | null;
      expiresAt: string | null;
      nowIso: string;
      maxAccounts: number | null;
      enforceQuota: boolean;
    },
  ): Promise<InviteItem> {
    return this.db.transaction((tx) => {
      if (input.maxAccounts !== null) {
        const countRow = tx
          .select({ count: sql<number>`count(*)` })
          .from(users)
          .get();
        if ((countRow?.count ?? 0) >= input.maxAccounts) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Server account limit has been reached.",
          );
        }
      }

      const userRow = tx
        .select({
          id: users.id,
          isActive: users.isActive,
          inviteQuota: users.inviteQuota,
        })
        .from(users)
        .where(eq(users.id, userId))
        .get();

      if (!userRow?.isActive) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
      }

      if (input.enforceQuota) {
        const userInvites = tx
          .select({
            usesCount: invites.usesCount,
            revokedAt: invites.revokedAt,
            expiresAt: invites.expiresAt,
          })
          .from(invites)
          .where(eq(invites.createdBy, userId))
          .all();

        let usedCount = 0;
        for (const inv of userInvites) {
          if (isInviteConsumingQuota(inv, input.nowIso)) {
            usedCount += 1;
          }
        }
        if (usedCount >= userRow.inviteQuota) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Invite quota reached. Ask your administrator for additional invites.",
          );
        }
      }

      const row = tx
        .insert(invites)
        .values({
          id: input.id,
          codeHash: input.codeHash,
          label: input.label,
          allowedEmail: input.allowedEmail,
          role: "member",
          maxUses: 1,
          usesCount: 0,
          expiresAt: input.expiresAt,
          createdBy: userId,
          createdAt: input.nowIso,
        })
        .returning()
        .get();

      return toInviteItem(row);
    });
  }

  async revokeUserReferralInvite(
    userId: string,
    inviteId: string,
    revokedAt: string,
  ): Promise<boolean> {
    const updated = this.db
      .update(invites)
      .set({ revokedAt })
      .where(
        and(
          eq(invites.id, inviteId),
          eq(invites.createdBy, userId),
          isNull(invites.revokedAt),
          eq(invites.usesCount, 0),
        ),
      )
      .returning({ id: invites.id })
      .get();
    return updated !== undefined;
  }

  async requestMoreInvites(
    userId: string,
    nowIso: string,
  ): Promise<{ requestedAt: string }> {
    return this.db.transaction((tx) => {
      const userRow = tx
        .select({
          id: users.id,
          role: users.role,
          isActive: users.isActive,
          inviteQuota: users.inviteQuota,
        })
        .from(users)
        .where(eq(users.id, userId))
        .get();

      if (!userRow?.isActive) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
      }

      const userInvites = tx
        .select({
          usesCount: invites.usesCount,
          revokedAt: invites.revokedAt,
          expiresAt: invites.expiresAt,
        })
        .from(invites)
        .where(eq(invites.createdBy, userId))
        .all();

      let usedCount = 0;
      for (const inv of userInvites) {
        if (isInviteConsumingQuota(inv, nowIso)) {
          usedCount += 1;
        }
      }

      if (userRow.role !== "admin" && usedCount < userRow.inviteQuota) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "You still have available invites remaining.",
        );
      }

      tx.update(users)
        .set({
          inviteQuotaRequestedAt: nowIso,
          updatedAt: nowIso,
        })
        .where(eq(users.id, userId))
        .run();

      return { requestedAt: nowIso };
    });
  }

  async revokeInvite(inviteId: string, revokedAt: string): Promise<boolean> {
    const updated = this.db
      .update(invites)
      .set({ revokedAt })
      .where(and(eq(invites.id, inviteId), isNull(invites.revokedAt)))
      .returning({ id: invites.id })
      .get();
    return updated !== undefined;
  }

  async redeemInviteAndCreateUser(input: {
    inviteId: string;
    nowIso: string;
    maxAccounts: number | null;
    defaultUserInviteQuota: number;
    user: CreateUserInput;
  }): Promise<AuthUser> {
    const starterSpec = createDynamicStarterSpec(input.nowIso.slice(0, 10));
    const starterJson = JSON.stringify(starterSpec);
    const starterYaml = stringifySpecYaml(starterSpec);

    return this.db.transaction((tx) => {
      if (input.maxAccounts !== null) {
        const countRow = tx
          .select({ count: sql<number>`count(*)` })
          .from(users)
          .get();
        if ((countRow?.count ?? 0) >= input.maxAccounts) {
          throw new AppError(
            403,
            "FORBIDDEN",
            "Server account limit has been reached.",
          );
        }
      }

      const updatedInvite = tx
        .update(invites)
        .set({ usesCount: sql`${invites.usesCount} + 1` })
        .where(
          and(
            eq(invites.id, input.inviteId),
            isNull(invites.revokedAt),
            or(isNull(invites.expiresAt), gt(invites.expiresAt, input.nowIso)),
            lt(invites.usesCount, invites.maxUses),
          ),
        )
        .returning()
        .get();

      if (!updatedInvite) {
        throw new AppError(
          400,
          "INVALID_INVITE",
          "Invite is invalid, expired, revoked, or already used.",
        );
      }

      if (updatedInvite.allowedEmail !== null) {
        const provided = input.user.email?.toLowerCase() ?? "";
        if (provided !== updatedInvite.allowedEmail.toLowerCase()) {
          throw new AppError(
            403,
            "INVALID_INVITE",
            "This invite is restricted to a different email address.",
          );
        }
      }

      let createdUser: UserRow;
      try {
        createdUser = tx
          .insert(users)
          .values({
            id: input.user.id,
            username: input.user.username,
            email: input.user.email,
            displayName: input.user.displayName,
            passwordHash: input.user.passwordHash,
            role: updatedInvite.role,
            timezone: input.user.timezone,
            locale: input.user.locale,
            isActive: true,
            inviteQuota: input.defaultUserInviteQuota,
            createdAt: input.nowIso,
            updatedAt: input.nowIso,
          })
          .returning()
          .get();
      } catch (err) {
        if (isSqliteUniqueError(err)) {
          throw new AppError(
            409,
            "CONFLICT",
            "Username or email is already taken.",
          );
        }
        throw err;
      }

      tx.insert(userSpecs)
        .values({
          userId: createdUser.id,
          schemaVersion: starterSpec.schema_version,
          specJson: starterJson,
          specYaml: starterYaml,
          version: 1,
          updatedAt: input.nowIso,
        })
        .run();

      return toAuthUser(createdUser);
    });
  }

  async createPasswordResetToken(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    createdBy: string;
  }): Promise<void> {
    const nowIso = new Date().toISOString();
    this.db
      .insert(passwordResetTokens)
      .values({
        id: input.id,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        createdBy: input.createdBy,
        createdAt: nowIso,
      })
      .run();
  }

  async consumePasswordResetAndUpdatePassword(input: {
    tokenHash: string;
    nowIso: string;
    newPasswordHash: string;
  }): Promise<boolean> {
    return this.db.transaction((tx) => {
      const consumed = tx
        .update(passwordResetTokens)
        .set({ usedAt: input.nowIso })
        .where(
          and(
            eq(passwordResetTokens.tokenHash, input.tokenHash),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, input.nowIso),
          ),
        )
        .returning({ userId: passwordResetTokens.userId })
        .get();

      if (!consumed) {
        return false;
      }

      tx.update(users)
        .set({
          passwordHash: input.newPasswordHash,
          updatedAt: input.nowIso,
        })
        .where(eq(users.id, consumed.userId))
        .run();

      tx.delete(sessions).where(eq(sessions.userId, consumed.userId)).run();
      return true;
    });
  }

  async createBootstrapAdmin(user: CreateUserInput): Promise<AuthUser> {
    const nowIso = new Date().toISOString();
    const starterSpec = createDynamicStarterSpec(nowIso.slice(0, 10));
    const starterJson = JSON.stringify(starterSpec);
    const starterYaml = stringifySpecYaml(starterSpec);

    return this.db.transaction((tx) => {
      let createdUser: UserRow;
      try {
        createdUser = tx
          .insert(users)
          .values({
            id: user.id,
            username: user.username,
            email: user.email,
            displayName: user.displayName,
            passwordHash: user.passwordHash,
            role: "admin",
            timezone: user.timezone,
            locale: user.locale,
            isActive: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
          .returning()
          .get();
      } catch (err) {
        if (isSqliteUniqueError(err)) {
          throw new AppError(
            409,
            "CONFLICT",
            "Username or email is already taken.",
          );
        }
        throw err;
      }

      tx.insert(userSpecs)
        .values({
          userId: createdUser.id,
          schemaVersion: starterSpec.schema_version,
          specJson: starterJson,
          specYaml: starterYaml,
          version: 1,
          updatedAt: nowIso,
        })
        .run();

      return toAuthUser(createdUser);
    });
  }

  async getSystemSettings(
    defaultSessionTtlDays: number,
  ): Promise<SystemSettings> {
    const row = this.db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.id, 1))
      .get();

    if (!row) {
      return {
        registrationEnabled: true,
        maxAccounts: null,
        defaultLocale: "en",
        defaultTimezone: "Europe/Berlin",
        sessionTtlDays: defaultSessionTtlDays,
        defaultUserInviteQuota: 2,
        announcementBanner: null,
        updatedAt: new Date().toISOString(),
      };
    }

    return {
      registrationEnabled: row.registrationEnabled,
      maxAccounts: row.maxAccounts,
      defaultLocale: row.defaultLocale,
      defaultTimezone: row.defaultTimezone,
      sessionTtlDays: row.sessionTtlDays,
      defaultUserInviteQuota: row.defaultUserInviteQuota,
      announcementBanner: row.announcementBanner,
      updatedAt: row.updatedAt,
    };
  }

  async updateSystemSettings(
    patch: UpdateSystemSettingsRequest,
    defaultSessionTtlDays: number,
  ): Promise<SystemSettings> {
    const current = await this.getSystemSettings(defaultSessionTtlDays);
    const nowIso = new Date().toISOString();
    const next: SystemSettings = {
      registrationEnabled:
        patch.registrationEnabled ?? current.registrationEnabled,
      maxAccounts:
        patch.maxAccounts !== undefined
          ? patch.maxAccounts
          : current.maxAccounts,
      defaultLocale: patch.defaultLocale ?? current.defaultLocale,
      defaultTimezone: patch.defaultTimezone ?? current.defaultTimezone,
      sessionTtlDays: patch.sessionTtlDays ?? current.sessionTtlDays,
      defaultUserInviteQuota:
        patch.defaultUserInviteQuota ?? current.defaultUserInviteQuota,
      announcementBanner:
        patch.announcementBanner !== undefined
          ? patch.announcementBanner
          : current.announcementBanner,
      updatedAt: nowIso,
    };

    this.db
      .insert(systemSettings)
      .values({
        id: 1,
        registrationEnabled: next.registrationEnabled,
        maxAccounts: next.maxAccounts,
        defaultLocale: next.defaultLocale,
        defaultTimezone: next.defaultTimezone,
        sessionTtlDays: next.sessionTtlDays,
        defaultUserInviteQuota: next.defaultUserInviteQuota,
        announcementBanner: next.announcementBanner,
        updatedAt: nowIso,
      })
      .onConflictDoUpdate({
        target: systemSettings.id,
        set: {
          registrationEnabled: next.registrationEnabled,
          maxAccounts: next.maxAccounts,
          defaultLocale: next.defaultLocale,
          defaultTimezone: next.defaultTimezone,
          sessionTtlDays: next.sessionTtlDays,
          defaultUserInviteQuota: next.defaultUserInviteQuota,
          announcementBanner: next.announcementBanner,
          updatedAt: nowIso,
        },
      })
      .run();

    return next;
  }

  async getSystemCounts(nowIso: string): Promise<SystemCountsSnapshot> {
    const allUsers = this.db
      .select({ role: users.role, isActive: users.isActive })
      .from(users)
      .all();

    let activeUsers = 0;
    let disabledUsers = 0;
    let admins = 0;
    let members = 0;
    for (const u of allUsers) {
      if (u.isActive) activeUsers += 1;
      else disabledUsers += 1;
      if (u.role === "admin") admins += 1;
      else members += 1;
    }

    const allSessions = this.db
      .select({ expiresAt: sessions.expiresAt })
      .from(sessions)
      .all();
    let activeSessions = 0;
    let expiredSessions = 0;
    for (const s of allSessions) {
      if (s.expiresAt > nowIso) activeSessions += 1;
      else expiredSessions += 1;
    }

    const allInvites = this.db
      .select({
        maxUses: invites.maxUses,
        usesCount: invites.usesCount,
        expiresAt: invites.expiresAt,
        revokedAt: invites.revokedAt,
      })
      .from(invites)
      .all();
    let activeInvites = 0;
    let usedInvites = 0;
    let expiredInvites = 0;
    let revokedInvites = 0;
    for (const inv of allInvites) {
      if (inv.revokedAt !== null) revokedInvites += 1;
      else if (inv.usesCount >= inv.maxUses) usedInvites += 1;
      else if (inv.expiresAt !== null && inv.expiresAt <= nowIso)
        expiredInvites += 1;
      else activeInvites += 1;
    }

    const userSpecsCount =
      this.db.select({ count: sql<number>`count(*)` }).from(userSpecs).get()
        ?.count ?? 0;
    const dailyLogsCount =
      this.db.select({ count: sql<number>`count(*)` }).from(dailyLogs).get()
        ?.count ?? 0;
    const antiGoalLogsCount =
      this.db.select({ count: sql<number>`count(*)` }).from(antiGoalLogs).get()
        ?.count ?? 0;
    const weeklyReviewsCount =
      this.db.select({ count: sql<number>`count(*)` }).from(weeklyReviews).get()
        ?.count ?? 0;
    const systemPatchesCount =
      this.db.select({ count: sql<number>`count(*)` }).from(systemPatches).get()
        ?.count ?? 0;

    return {
      accounts: {
        total: allUsers.length,
        active: activeUsers,
        disabled: disabledUsers,
        admins,
        members,
      },
      sessions: {
        active: activeSessions,
        expired: expiredSessions,
      },
      invites: {
        total: allInvites.length,
        active: activeInvites,
        used: usedInvites,
        expired: expiredInvites,
        revoked: revokedInvites,
      },
      storage: {
        userSpecsCount,
        dailyLogsCount,
        antiGoalLogsCount,
        weeklyReviewsCount,
        systemPatchesCount,
      },
    };
  }
}
