import type {
  AdminCleanupSessionsResponse,
  AdminCreateInviteBody,
  AdminCreateInviteResponse,
  AdminCreatePasswordResetResponse,
  AdminDeleteUserResponse,
  AdminListInvitesResponse,
  AdminListUsersResponse,
  AdminOverviewResponse,
  AdminRevokeInviteResponse,
  AdminRevokeUserSessionsResponse,
  AdminSystemSettingsResponse,
  AdminUpdateSystemSettingsBody,
  AdminUpdateUserBody,
  AdminUpdateUserResponse,
  AuthMeResponse,
  AuthUser,
  CheckInviteResponse,
  ConfirmPasswordResetBody,
  ConfirmPasswordResetResponse,
  LoginBody,
  LoginResponse,
  LogoutResponse,
  RegisterBody,
  RegisterResponse,
  RequestMoreInvitesResponse,
  UpdatePreferencesBody,
  UpdatePreferencesResponse,
  UserCreateReferralBody,
  UserCreateReferralResponse,
  UserReferralsResponse,
  UserRevokeReferralResponse,
} from "@coherence/contracts";
import { AUTH_ROUTES } from "@coherence/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError, apiRequest } from "../../lib/api-client.js";
import { invalidateNonAuthQueries } from "./preferences-helpers.js";

export const AUTH_QUERY_KEYS = {
  me: ["auth", "me"] as const,
  announcement: ["auth", "announcement"] as const,
  referrals: ["auth", "referrals"] as const,
  invites: ["auth", "admin", "invites"] as const,
  users: ["auth", "admin", "users"] as const,
  overview: ["auth", "admin", "overview"] as const,
  settings: ["auth", "admin", "settings"] as const,
  inviteCheck: (code: string) => ["auth", "invite-check", code] as const,
};

export function useAuthMe() {
  const queryClient = useQueryClient();
  return useQuery<AuthUser | null>({
    queryKey: AUTH_QUERY_KEYS.me,
    queryFn: async () => {
      try {
        const res = await apiRequest<AuthMeResponse>(AUTH_ROUTES.me);
        queryClient.setQueryData(
          AUTH_QUERY_KEYS.announcement,
          res.announcementBanner ?? null,
        );
        return res.user;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          queryClient.setQueryData(AUTH_QUERY_KEYS.announcement, null);
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}

export function useAnnouncementBanner() {
  return useQuery<string | null>({
    queryKey: AUTH_QUERY_KEYS.announcement,
    queryFn: () => null,
    enabled: false,
    initialData: null,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginBody) =>
      apiRequest<LoginResponse>(AUTH_ROUTES.login, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_QUERY_KEYS.me, data.user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<LogoutResponse>(AUTH_ROUTES.logout, {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(AUTH_QUERY_KEYS.me, null);
    },
  });
}

export function useCheckInvite(code: string) {
  const trimmed = code.trim();
  return useQuery<CheckInviteResponse>({
    queryKey: AUTH_QUERY_KEYS.inviteCheck(trimmed),
    queryFn: () =>
      apiRequest<CheckInviteResponse>(
        `${AUTH_ROUTES.checkInvite}?code=${encodeURIComponent(trimmed)}`,
      ),
    enabled: trimmed.length >= 16,
    retry: false,
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisterBody) =>
      apiRequest<RegisterResponse>(AUTH_ROUTES.register, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_QUERY_KEYS.me, data.user);
    },
  });
}

export function useConfirmPasswordReset() {
  return useMutation({
    mutationFn: (body: ConfirmPasswordResetBody) =>
      apiRequest<ConfirmPasswordResetResponse>(
        AUTH_ROUTES.confirmPasswordReset,
        {
          method: "POST",
          body: JSON.stringify(body),
        },
      ),
  });
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdatePreferencesBody) =>
      apiRequest<UpdatePreferencesResponse>(AUTH_ROUTES.preferences, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_QUERY_KEYS.me, data.user);
      void invalidateNonAuthQueries(queryClient);
    },
  });
}

export function useAdminInvites(enabled = true) {
  return useQuery<AdminListInvitesResponse>({
    queryKey: AUTH_QUERY_KEYS.invites,
    queryFn: () =>
      apiRequest<AdminListInvitesResponse>(AUTH_ROUTES.adminInvites),
    enabled,
  });
}

export function useCreateInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AdminCreateInviteBody) =>
      apiRequest<AdminCreateInviteResponse>(AUTH_ROUTES.adminInvites, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.invites });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.overview,
      });
    },
  });
}

export function useRevokeInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) =>
      apiRequest<AdminRevokeInviteResponse>(
        AUTH_ROUTES.adminRevokeInvite(inviteId),
        { method: "DELETE" },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.invites });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.overview,
      });
    },
  });
}

export function useAdminUsers(enabled = true) {
  return useQuery<AdminListUsersResponse>({
    queryKey: AUTH_QUERY_KEYS.users,
    queryFn: () => apiRequest<AdminListUsersResponse>(AUTH_ROUTES.adminUsers),
    enabled,
  });
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      body,
    }: {
      userId: string;
      body: AdminUpdateUserBody;
    }) =>
      apiRequest<AdminUpdateUserResponse>(AUTH_ROUTES.adminUpdateUser(userId), {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.users });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.overview,
      });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.referrals,
      });
    },
  });
}

export function useDeleteAdminUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      apiRequest<AdminDeleteUserResponse>(AUTH_ROUTES.adminDeleteUser(userId), {
        method: "DELETE",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.users });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.overview,
      });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.referrals,
      });
    },
  });
}

export function useRevokeUserSessions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      apiRequest<AdminRevokeUserSessionsResponse>(
        AUTH_ROUTES.adminRevokeUserSessions(userId),
        { method: "POST" },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.users });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.overview,
      });
    },
  });
}

export function useCleanupExpiredSessions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<AdminCleanupSessionsResponse>(
        AUTH_ROUTES.adminCleanupSessions,
        { method: "POST" },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.overview,
      });
    },
  });
}

export function useAdminOverview(enabled = true) {
  return useQuery<AdminOverviewResponse>({
    queryKey: AUTH_QUERY_KEYS.overview,
    queryFn: () => apiRequest<AdminOverviewResponse>(AUTH_ROUTES.adminOverview),
    enabled,
  });
}

export function useAdminSettings(enabled = true) {
  return useQuery<AdminSystemSettingsResponse>({
    queryKey: AUTH_QUERY_KEYS.settings,
    queryFn: () =>
      apiRequest<AdminSystemSettingsResponse>(AUTH_ROUTES.adminSettings),
    enabled,
  });
}

export function useUpdateAdminSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AdminUpdateSystemSettingsBody) =>
      apiRequest<AdminSystemSettingsResponse>(AUTH_ROUTES.adminSettings, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(AUTH_QUERY_KEYS.settings, data);
      queryClient.setQueryData(
        AUTH_QUERY_KEYS.announcement,
        data.settings.announcementBanner,
      );
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.overview,
      });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.referrals,
      });
    },
  });
}

export function useCreatePasswordReset() {
  return useMutation({
    mutationFn: (userId: string) =>
      apiRequest<AdminCreatePasswordResetResponse>(
        AUTH_ROUTES.adminCreatePasswordReset(userId),
        { method: "POST" },
      ),
  });
}

export function useUserReferrals(enabled = true) {
  return useQuery<UserReferralsResponse>({
    queryKey: AUTH_QUERY_KEYS.referrals,
    queryFn: () => apiRequest<UserReferralsResponse>(AUTH_ROUTES.referrals),
    enabled,
  });
}

export function useCreateUserReferral() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UserCreateReferralBody) =>
      apiRequest<UserCreateReferralResponse>(AUTH_ROUTES.referrals, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.referrals,
      });
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.invites });
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.users });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.overview,
      });
    },
  });
}

export function useRevokeUserReferral() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) =>
      apiRequest<UserRevokeReferralResponse>(
        AUTH_ROUTES.revokeReferral(inviteId),
        { method: "DELETE" },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.referrals,
      });
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.invites });
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.users });
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.overview,
      });
    },
  });
}

export function useRequestMoreReferrals() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<RequestMoreInvitesResponse>(AUTH_ROUTES.requestMoreReferrals, {
        method: "POST",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEYS.referrals,
      });
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.users });
    },
  });
}
