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
  LoginBody,
  LoginResponse,
  RegisterBody,
  RegisterResponse,
  UpdatePreferencesBody,
  UpdatePreferencesResponse,
} from "@coherence/contracts";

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
