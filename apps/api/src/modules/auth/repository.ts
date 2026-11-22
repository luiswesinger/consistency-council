import {
  type AuthUser,
  type InviteItem,
  type Locale,
  STARTER_SPEC,
  stringifySpecYaml,
  type UserRole,
} from "@coherence/contracts";
import { and, asc, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  invites,
  passwordResetTokens,
  sessions,
  userSpecs,
  users,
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

export interface AuthRepository {
  findUserById(userId: string): Promise<AuthUser | null>;
  findUserByUsername(username: string): Promise<UserWithPasswordRow | null>;
  listUsers(): Promise<AuthUser[]>;
  updateUserPreferences(
    userId: string,
    patch: { displayName?: string; timezone?: string; locale?: Locale },
  ): Promise<AuthUser | null>;
  adminUpdateUser(
    userId: string,
    patch: { isActive: boolean; role?: UserRole },
  ): Promise<AuthUser | null>;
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
  deleteAllSessionsForUser(userId: string): Promise<void>;
  createInvite(input: {
    id: string;
    codeHash: string;
    label: string;
    allowedEmail: string | null;
    role: UserRole;
    maxUses: number;
    expiresAt: string;
    createdBy: string;
  }): Promise<InviteItem>;
  findInviteByCodeHash(codeHash: string): Promise<InviteRecord | null>;
  listInvites(): Promise<InviteItem[]>;
  revokeInvite(inviteId: string, revokedAt: string): Promise<boolean>;
  redeemInviteAndCreateUser(input: {
    inviteId: string;
    nowIso: string;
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

  async listUsers(): Promise<AuthUser[]> {
    const rows = this.db
      .select()
      .from(users)
      .orderBy(asc(users.createdAt))
      .all();
    return rows.map(toAuthUser);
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
    patch: { isActive: boolean; role?: UserRole },
  ): Promise<AuthUser | null> {
    const nowIso = new Date().toISOString();
    const updated = this.db.transaction((tx) => {
      const setValues: Partial<typeof users.$inferInsert> = {
        isActive: patch.isActive,
        updatedAt: nowIso,
      };
      if (patch.role !== undefined) {
        setValues.role = patch.role;
      }
      const row = tx
        .update(users)
        .set(setValues)
        .where(eq(users.id, userId))
        .returning()
        .get();
      if (!row) return null;

      if (!patch.isActive) {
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

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    this.db.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
  }

  async deleteAllSessionsForUser(userId: string): Promise<void> {
    this.db.delete(sessions).where(eq(sessions.userId, userId)).run();
  }

  async createInvite(input: {
    id: string;
    codeHash: string;
    label: string;
    allowedEmail: string | null;
    role: UserRole;
    maxUses: number;
    expiresAt: string;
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
    user: CreateUserInput;
  }): Promise<AuthUser> {
    const starterJson = JSON.stringify(STARTER_SPEC);
    const starterYaml = stringifySpecYaml(STARTER_SPEC);

    return this.db.transaction((tx) => {
      const updatedInvite = tx
        .update(invites)
        .set({ usesCount: sql`${invites.usesCount} + 1` })
        .where(
          and(
            eq(invites.id, input.inviteId),
            isNull(invites.revokedAt),
            gt(invites.expiresAt, input.nowIso),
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
          schemaVersion: STARTER_SPEC.schema_version,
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
    const starterJson = JSON.stringify(STARTER_SPEC);
    const starterYaml = stringifySpecYaml(STARTER_SPEC);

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
          schemaVersion: STARTER_SPEC.schema_version,
          specJson: starterJson,
          specYaml: starterYaml,
          version: 1,
          updatedAt: nowIso,
        })
        .run();

      return toAuthUser(createdUser);
    });
  }
}
