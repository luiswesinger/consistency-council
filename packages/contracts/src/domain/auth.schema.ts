import { z } from "zod";

export const UserRoleSchema = z.enum(["admin", "member"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const LocaleSchema = z.enum(["de", "en", "es"]);
export type Locale = z.infer<typeof LocaleSchema>;

export const UsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_-]{2,32}$/, "Username must be 2-32 chars (a-z, 0-9, _, -)");

export const PasswordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(128, "Password must be at most 128 characters");

export const TimezoneSchema = z
  .string()
  .min(2)
  .max(64)
  .default("Europe/Berlin");

export const AuthUserSchema = z.object({
  id: z.string(),
  username: UsernameSchema,
  email: z.email().nullable(),
  displayName: z.string().min(2).max(60),
  role: UserRoleSchema,
  timezone: z.string(),
  locale: LocaleSchema,
  isActive: z.boolean(),
  createdAt: z.string(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;

export const LoginRequestSchema = z.object({
  username: UsernameSchema,
  password: z.string().min(1).max(128),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RegisterRequestSchema = z.object({
  inviteCode: z.string().trim().min(16).max(256),
  username: UsernameSchema,
  displayName: z.string().trim().min(2).max(60),
  email: z.email().trim().toLowerCase().optional(),
  password: PasswordSchema,
  timezone: TimezoneSchema.optional(),
  locale: LocaleSchema.optional(),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const UpdatePreferencesRequestSchema = z.object({
  displayName: z.string().trim().min(2).max(60).optional(),
  timezone: TimezoneSchema.optional(),
  locale: LocaleSchema.optional(),
});
export type UpdatePreferencesRequest = z.infer<
  typeof UpdatePreferencesRequestSchema
>;

export const InviteCheckQuerySchema = z.object({
  code: z.string().trim().min(16).max(256),
});
export type InviteCheckQuery = z.infer<typeof InviteCheckQuerySchema>;

export const InviteCheckResponseSchema = z.object({
  valid: z.boolean(),
  label: z.string().nullable(),
  requiresEmailMatch: z.boolean(),
  expiresAt: z.string().nullable(),
});
export type InviteCheckResponse = z.infer<typeof InviteCheckResponseSchema>;

export const CreateInviteRequestSchema = z.object({
  label: z.string().trim().min(1).max(80),
  allowedEmail: z.email().trim().toLowerCase().optional(),
  role: UserRoleSchema.default("member"),
  maxUses: z.number().int().min(1).max(100).default(1),
  expiresInHours: z
    .number()
    .int()
    .min(1)
    .max(24 * 365)
    .nullable()
    .default(null),
});
export type CreateInviteRequest = z.infer<typeof CreateInviteRequestSchema>;

export const InviteItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  allowedEmail: z.string().nullable(),
  role: UserRoleSchema,
  maxUses: z.number().int(),
  usesCount: z.number().int(),
  expiresAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type InviteItem = z.infer<typeof InviteItemSchema>;

export const CreateInviteResponseSchema = z.object({
  invite: InviteItemSchema,
  inviteCode: z.string(),
  invitePath: z.string(),
});
export type CreateInviteResponse = z.infer<typeof CreateInviteResponseSchema>;

export const CreatePasswordResetResponseSchema = z.object({
  userId: z.string(),
  resetToken: z.string(),
  resetPath: z.string(),
  expiresAt: z.string(),
});
export type CreatePasswordResetResponse = z.infer<
  typeof CreatePasswordResetResponseSchema
>;

export const ConfirmPasswordResetRequestSchema = z.object({
  token: z.string().trim().min(16).max(256),
  newPassword: PasswordSchema,
});
export type ConfirmPasswordResetRequest = z.infer<
  typeof ConfirmPasswordResetRequestSchema
>;

export const AdminUpdateUserRequestSchema = z
  .object({
    isActive: z.boolean().optional(),
    role: UserRoleSchema.optional(),
    inviteQuota: z.number().int().min(0).max(100).optional(),
    clearInviteQuotaRequest: z.boolean().optional(),
  })
  .refine(
    (v) =>
      v.isActive !== undefined ||
      v.role !== undefined ||
      v.inviteQuota !== undefined ||
      v.clearInviteQuotaRequest !== undefined,
    {
      message: "At least one user field must be provided.",
    },
  );
export type AdminUpdateUserRequest = z.infer<
  typeof AdminUpdateUserRequestSchema
>;

export const AdminUserSummarySchema = AuthUserSchema.extend({
  activeSessionsCount: z.number().int().min(0),
  lastSeenAt: z.string().nullable(),
  inviteQuota: z.number().int().min(0).max(100),
  invitesUsedCount: z.number().int().min(0),
  inviteQuotaRequestedAt: z.string().nullable(),
});
export type AdminUserSummary = z.infer<typeof AdminUserSummarySchema>;

export const SystemSettingsSchema = z.object({
  registrationEnabled: z.boolean(),
  maxAccounts: z.number().int().min(1).max(10_000).nullable(),
  defaultLocale: LocaleSchema,
  defaultTimezone: z.string().min(2).max(64),
  sessionTtlDays: z.number().int().min(1).max(365),
  defaultUserInviteQuota: z.number().int().min(0).max(100),
  announcementBanner: z.string().max(280).nullable(),
  updatedAt: z.string(),
});
export type SystemSettings = z.infer<typeof SystemSettingsSchema>;

export const UpdateSystemSettingsRequestSchema = z.object({
  registrationEnabled: z.boolean().optional(),
  maxAccounts: z.number().int().min(1).max(10_000).nullable().optional(),
  defaultLocale: LocaleSchema.optional(),
  defaultTimezone: z.string().trim().min(2).max(64).optional(),
  sessionTtlDays: z.number().int().min(1).max(365).optional(),
  defaultUserInviteQuota: z.number().int().min(0).max(100).optional(),
  announcementBanner: z.string().trim().max(280).nullable().optional(),
});
export type UpdateSystemSettingsRequest = z.infer<
  typeof UpdateSystemSettingsRequestSchema
>;

export const CreateUserReferralRequestSchema = z.object({
  label: z.string().trim().min(1).max(80),
  allowedEmail: z.email().trim().toLowerCase().optional(),
  expiresInHours: z
    .number()
    .int()
    .min(1)
    .max(24 * 30)
    .default(24 * 7),
});
export type CreateUserReferralRequest = z.infer<
  typeof CreateUserReferralRequestSchema
>;

export const UserReferralsSnapshotSchema = z.object({
  quota: z.number().int().min(0).max(100),
  usedCount: z.number().int().min(0),
  remainingCount: z.number().int().min(0),
  unlimited: z.boolean(),
  quotaRequestedAt: z.string().nullable(),
  registrationEnabled: z.boolean(),
  invites: z.array(InviteItemSchema),
});
export type UserReferralsSnapshot = z.infer<typeof UserReferralsSnapshotSchema>;

export const RequestMoreInvitesResultSchema = z.object({
  requested: z.literal(true),
  requestedAt: z.string(),
});
export type RequestMoreInvitesResult = z.infer<
  typeof RequestMoreInvitesResultSchema
>;

export const AdminSystemOverviewSchema = z.object({
  generatedAt: z.string(),
  system: z.object({
    appVersion: z.string(),
    nodeVersion: z.string(),
    uptimeSec: z.number().int().min(0),
    dbSizeBytes: z.number().int().min(0).nullable(),
    dbJournalMode: z.string(),
    cookieSecure: z.boolean(),
    trustProxy: z.boolean(),
    appOrigin: z.string(),
  }),
  accounts: z.object({
    total: z.number().int().min(0),
    active: z.number().int().min(0),
    disabled: z.number().int().min(0),
    admins: z.number().int().min(0),
    members: z.number().int().min(0),
  }),
  sessions: z.object({
    active: z.number().int().min(0),
    expired: z.number().int().min(0),
  }),
  invites: z.object({
    total: z.number().int().min(0),
    active: z.number().int().min(0),
    used: z.number().int().min(0),
    expired: z.number().int().min(0),
    revoked: z.number().int().min(0),
  }),
  storage: z.object({
    userSpecsCount: z.number().int().min(0),
    dailyLogsCount: z.number().int().min(0),
    antiGoalLogsCount: z.number().int().min(0),
    weeklyReviewsCount: z.number().int().min(0),
    systemPatchesCount: z.number().int().min(0),
  }),
  settings: SystemSettingsSchema,
});
export type AdminSystemOverview = z.infer<typeof AdminSystemOverviewSchema>;
