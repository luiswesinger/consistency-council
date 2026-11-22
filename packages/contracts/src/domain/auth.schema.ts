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
  maxUses: z.number().int().min(1).max(25).default(1),
  expiresInHours: z
    .number()
    .int()
    .min(1)
    .max(24 * 90)
    .default(24 * 7),
});
export type CreateInviteRequest = z.infer<typeof CreateInviteRequestSchema>;

export const InviteItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  allowedEmail: z.string().nullable(),
  role: UserRoleSchema,
  maxUses: z.number().int(),
  usesCount: z.number().int(),
  expiresAt: z.string(),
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

export const AdminUpdateUserRequestSchema = z.object({
  isActive: z.boolean(),
  role: UserRoleSchema.optional(),
});
export type AdminUpdateUserRequest = z.infer<
  typeof AdminUpdateUserRequestSchema
>;
