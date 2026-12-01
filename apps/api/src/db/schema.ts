import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["admin", "member"] })
    .notNull()
    .default("member"),
  timezone: text("timezone").notNull().default("Europe/Berlin"),
  locale: text("locale", { enum: ["de", "en", "es"] })
    .notNull()
    .default("de"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  inviteQuota: integer("invite_quota").notNull().default(2),
  inviteQuotaRequestedAt: text("invite_quota_requested_at"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: text("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    lastSeenAt: text("last_seen_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (table) => [
    index("idx_sessions_user_id").on(table.userId),
    index("idx_sessions_expires_at").on(table.expiresAt),
  ],
);

export const invites = sqliteTable(
  "invites",
  {
    id: text("id").primaryKey(),
    codeHash: text("code_hash").notNull().unique(),
    label: text("label").notNull(),
    allowedEmail: text("allowed_email"),
    role: text("role", { enum: ["admin", "member"] })
      .notNull()
      .default("member"),
    maxUses: integer("max_uses").notNull().default(1),
    usesCount: integer("uses_count").notNull().default(0),
    expiresAt: text("expires_at"),
    revokedAt: text("revoked_at"),
    createdBy: text("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (table) => [
    index("idx_invites_expires_at").on(table.expiresAt),
    index("idx_invites_created_by").on(table.createdBy),
  ],
);

export const passwordResetTokens = sqliteTable(
  "password_reset_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: text("expires_at").notNull(),
    usedAt: text("used_at"),
    createdBy: text("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (table) => [index("idx_password_reset_tokens_user_id").on(table.userId)],
);

export const userSpecs = sqliteTable("user_specs", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  schemaVersion: text("schema_version").notNull().default("2.0"),
  specJson: text("spec_json").notNull(),
  specYaml: text("spec_yaml").notNull(),
  version: integer("version").notNull().default(1),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});

export const userSpecRevisions = sqliteTable(
  "user_spec_revisions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    specYaml: text("spec_yaml").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (table) => [
    index("idx_user_spec_revisions_user_version").on(
      table.userId,
      table.version,
    ),
  ],
);

export const dailyLogs = sqliteTable(
  "daily_logs",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    logDate: text("log_date").notNull(),
    habitId: text("habit_id").notNull(),
    status: text("status", { enum: ["FULL", "MVE", "MISSED"] }).notNull(),
    durationMin: integer("duration_min"),
    note: text("note").notNull().default(""),
    isAutoMissed: integer("is_auto_missed", { mode: "boolean" })
      .notNull()
      .default(false),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.logDate, table.habitId] }),
    index("idx_daily_logs_user_habit_date").on(
      table.userId,
      table.habitId,
      table.logDate,
    ),
  ],
);

export const antiGoalLogs = sqliteTable(
  "anti_goal_logs",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    logDate: text("log_date").notNull(),
    antiGoalId: text("anti_goal_id").notNull(),
    breached: integer("breached", { mode: "boolean" }).notNull().default(false),
    note: text("note").notNull().default(""),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.logDate, table.antiGoalId] }),
  ],
);

export const weeklyReviews = sqliteTable(
  "weekly_reviews",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    weekId: text("week_id").notNull(),
    submittedAt: text("submitted_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    reflectionNote: text("reflection_note").notNull().default(""),
    recoveryCompleted: integer("recovery_completed", { mode: "boolean" })
      .notNull()
      .default(true),
    payloadJson: text("payload_json").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.weekId] })],
);

export const systemPatches = sqliteTable(
  "system_patches",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    weekId: text("week_id").notNull(),
    habitId: text("habit_id").notNull(),
    rootCause: text("root_cause", {
      enum: ["FRICTION", "ENERGY_COLLISION", "GOAL_CONFLICT"],
    }).notNull(),
    systemPatch: text("system_patch").notNull(),
    status: text("status", { enum: ["OPEN", "APPLIED", "VERIFIED"] })
      .notNull()
      .default("OPEN"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (table) => [
    index("idx_system_patches_user_week_status").on(
      table.userId,
      table.weekId,
      table.status,
    ),
  ],
);

export const systemSettings = sqliteTable("system_settings", {
  id: integer("id").primaryKey().default(1),
  registrationEnabled: integer("registration_enabled", { mode: "boolean" })
    .notNull()
    .default(true),
  maxAccounts: integer("max_accounts"),
  defaultLocale: text("default_locale", { enum: ["de", "en", "es"] })
    .notNull()
    .default("de"),
  defaultTimezone: text("default_timezone").notNull().default("Europe/Berlin"),
  sessionTtlDays: integer("session_ttl_days").notNull().default(30),
  defaultUserInviteQuota: integer("default_user_invite_quota")
    .notNull()
    .default(2),
  announcementBanner: text("announcement_banner"),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});
