import type {
  AuthUser,
  InviteItem,
  Locale,
  UserRole,
} from "@coherence/contracts";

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
}
