import { z } from "zod";
import type {
  AdminSystemOverview,
  AdminUpdateUserRequest,
  AdminUserSummary,
  AuthUser,
  ConfirmPasswordResetRequest,
  CreateInviteRequest,
  CreateInviteResponse,
  CreatePasswordResetResponse,
  CreateUserReferralRequest,
  InviteCheckResponse,
  InviteItem,
  LoginRequest,
  RegisterRequest,
  RequestMoreInvitesResult,
  SystemSettings,
  UpdatePreferencesRequest,
  UpdateSystemSettingsRequest,
  UserReferralsSnapshot,
} from "../domain/auth.schema.js";

export const AUTH_ROUTES = {
  login: "/api/auth/login",
  logout: "/api/auth/logout",
  me: "/api/auth/me",
  preferences: "/api/auth/me/preferences",
  referrals: "/api/auth/referrals",
  revokeReferral: (inviteId: string) => `/api/auth/referrals/${inviteId}`,
  requestMoreReferrals: "/api/auth/referrals/request-more",
  checkInvite: "/api/auth/invites/check",
  register: "/api/auth/register",
  confirmPasswordReset: "/api/auth/password-reset/confirm",
  adminOverview: "/api/admin/overview",
  adminSettings: "/api/admin/settings",
  adminInvites: "/api/admin/invites",
  adminRevokeInvite: (inviteId: string) => `/api/admin/invites/${inviteId}`,
  adminUsers: "/api/admin/users",
  adminUpdateUser: (userId: string) => `/api/admin/users/${userId}`,
  adminDeleteUser: (userId: string) => `/api/admin/users/${userId}`,
  adminRevokeUserSessions: (userId: string) =>
    `/api/admin/users/${userId}/sessions/revoke`,
  adminCreatePasswordReset: (userId: string) =>
    `/api/admin/users/${userId}/password-reset`,
  adminCleanupSessions: "/api/admin/sessions/cleanup",
} as const;

export const InviteIdParamSchema = z.object({
  inviteId: z.string().min(1).max(64),
});
export type InviteIdParam = z.infer<typeof InviteIdParamSchema>;

export const UserIdParamSchema = z.object({
  userId: z.string().min(1).max(64),
});
export type UserIdParam = z.infer<typeof UserIdParamSchema>;

export type AuthMeResponse = {
  user: AuthUser;
  announcementBanner?: string | null;
};
export type LoginBody = LoginRequest;
export type LoginResponse = { user: AuthUser };
export type LogoutResponse = { loggedOut: true };
export type RegisterBody = RegisterRequest;
export type RegisterResponse = { user: AuthUser };
export type UpdatePreferencesBody = UpdatePreferencesRequest;
export type UpdatePreferencesResponse = { user: AuthUser };
export type CheckInviteResponse = InviteCheckResponse;
export type AdminListInvitesResponse = { invites: InviteItem[] };
export type AdminCreateInviteBody = CreateInviteRequest;
export type AdminCreateInviteResponse = CreateInviteResponse;
export type AdminRevokeInviteResponse = { revoked: true; inviteId: string };
export type AdminListUsersResponse = { users: AdminUserSummary[] };
export type AdminUpdateUserBody = AdminUpdateUserRequest;
export type AdminUpdateUserResponse = { user: AuthUser };
export type AdminDeleteUserResponse = { deleted: true; userId: string };
export type AdminRevokeUserSessionsResponse = {
  revokedCount: number;
  userId: string;
};
export type AdminCleanupSessionsResponse = { deletedCount: number };
export type AdminCreatePasswordResetResponse = CreatePasswordResetResponse;
export type AdminOverviewResponse = AdminSystemOverview;
export type AdminSystemSettingsResponse = { settings: SystemSettings };
export type AdminUpdateSystemSettingsBody = UpdateSystemSettingsRequest;
export type ConfirmPasswordResetBody = ConfirmPasswordResetRequest;
export type ConfirmPasswordResetResponse = { reset: true };
export type UserCreateReferralBody = CreateUserReferralRequest;
export type UserCreateReferralResponse = CreateInviteResponse;
export type UserRevokeReferralResponse = { revoked: true; inviteId: string };
export type UserReferralsResponse = UserReferralsSnapshot;
export type RequestMoreInvitesResponse = RequestMoreInvitesResult;
