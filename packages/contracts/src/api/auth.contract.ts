import { z } from "zod";
import type {
  AdminUpdateUserRequest,
  AuthUser,
  ConfirmPasswordResetRequest,
  CreateInviteRequest,
  CreateInviteResponse,
  CreatePasswordResetResponse,
  InviteCheckResponse,
  InviteItem,
  LoginRequest,
  RegisterRequest,
  UpdatePreferencesRequest,
} from "../domain/auth.schema.js";

export const AUTH_ROUTES = {
  login: "/api/auth/login",
  logout: "/api/auth/logout",
  me: "/api/auth/me",
  preferences: "/api/auth/me/preferences",
  checkInvite: "/api/auth/invites/check",
  register: "/api/auth/register",
  confirmPasswordReset: "/api/auth/password-reset/confirm",
  adminInvites: "/api/admin/invites",
  adminRevokeInvite: (inviteId: string) => `/api/admin/invites/${inviteId}`,
  adminUsers: "/api/admin/users",
  adminUpdateUser: (userId: string) => `/api/admin/users/${userId}`,
  adminCreatePasswordReset: (userId: string) =>
    `/api/admin/users/${userId}/password-reset`,
} as const;

export const InviteIdParamSchema = z.object({
  inviteId: z.string().min(1).max(64),
});
export type InviteIdParam = z.infer<typeof InviteIdParamSchema>;

export const UserIdParamSchema = z.object({
  userId: z.string().min(1).max(64),
});
export type UserIdParam = z.infer<typeof UserIdParamSchema>;

export type AuthMeResponse = { user: AuthUser };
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
export type AdminListUsersResponse = { users: AuthUser[] };
export type AdminUpdateUserBody = AdminUpdateUserRequest;
export type AdminUpdateUserResponse = { user: AuthUser };
export type AdminCreatePasswordResetResponse = CreatePasswordResetResponse;
export type ConfirmPasswordResetBody = ConfirmPasswordResetRequest;
export type ConfirmPasswordResetResponse = { reset: true };
