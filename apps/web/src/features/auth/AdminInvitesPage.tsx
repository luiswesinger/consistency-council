import {
  type AdminCreateInviteResponse,
  type AdminCreatePasswordResetResponse,
  type AdminUserSummary,
  type InviteItem,
  type Locale,
  LocaleSchema,
  type UserRole,
  UserRoleSchema,
} from "@coherence/contracts";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ApiClientError } from "../../lib/api-client.js";
import { type AuthCopy, useAuthI18n } from "./auth-i18n.js";
import {
  useAdminInvites,
  useAdminOverview,
  useAdminSettings,
  useAdminUsers,
  useAuthMe,
  useCleanupExpiredSessions,
  useCreateInvite,
  useCreatePasswordReset,
  useDeleteAdminUser,
  useRevokeInvite,
  useRevokeUserSessions,
  useUpdateAdminSettings,
  useUpdateAdminUser,
} from "./use-auth.js";

type AdminTab = "overview" | "users" | "invites" | "settings";

function getInviteStatus(
  inv: InviteItem,
  adminCopy: AuthCopy["admin"],
): {
  label: string;
  tone: string;
} {
  if (inv.revokedAt) {
    return {
      label: adminCopy.statusRevoked,
      tone: "text-[#fca5a5] border-[#ef4444]/40",
    };
  }
  if (inv.usesCount >= inv.maxUses) {
    return {
      label: adminCopy.statusUsed,
      tone: "text-[#7d8b9e] border-white/10",
    };
  }
  if (inv.expiresAt !== null && inv.expiresAt <= new Date().toISOString()) {
    return {
      label: adminCopy.statusExpired,
      tone: "text-[#fcd34d] border-[#f59e0b]/40",
    };
  }
  return {
    label: adminCopy.statusActive,
    tone: "text-[#86efac] border-[#22c55e]/40",
  };
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUptime(uptimeSec: number): string {
  const days = Math.floor(uptimeSec / 86_400);
  const hours = Math.floor((uptimeSec % 86_400) / 3600);
  const mins = Math.floor((uptimeSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${uptimeSec % 60}s`;
}

function formatShortTimestamp(iso: string | null): string {
  if (!iso) return "—";
  return `${iso.slice(0, 16).replace("T", " ")} UTC`;
}

const VALIDITY_PRESETS: readonly {
  hours: number | null;
  key: "validityPermanent" | "validity24h" | "validity7d" | "validity30d";
}[] = [
  { hours: null, key: "validityPermanent" },
  { hours: 24, key: "validity24h" },
  { hours: 24 * 7, key: "validity7d" },
  { hours: 24 * 30, key: "validity30d" },
];

export function AdminInvitesPage({
  locale: explicitLocale,
  initialTab = "overview",
}: {
  locale?: Locale | undefined;
  initialTab?: AdminTab | undefined;
}) {
  const { data: currentUser } = useAuthMe();
  const { copy } = useAuthI18n(explicitLocale);
  const isAdmin = currentUser?.role === "admin";

  const overviewQuery = useAdminOverview(isAdmin);
  const invitesQuery = useAdminInvites(isAdmin);
  const usersQuery = useAdminUsers(isAdmin);
  const settingsQuery = useAdminSettings(isAdmin);

  const createInvite = useCreateInvite();
  const revokeInvite = useRevokeInvite();
  const updateAdminUser = useUpdateAdminUser();
  const deleteAdminUser = useDeleteAdminUser();
  const revokeUserSessions = useRevokeUserSessions();
  const cleanupSessions = useCleanupExpiredSessions();
  const createResetLink = useCreatePasswordReset();
  const updateSettings = useUpdateAdminSettings();

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);

  // Invite form state (permanent by default)
  const [label, setLabel] = useState("");
  const [allowedEmail, setAllowedEmail] = useState("");
  const [role, setRole] = useState<UserRole>("member");
  const [maxUses, setMaxUses] = useState(1);
  const [expiresInHours, setExpiresInHours] = useState<number | null>(null);

  // User search & filter
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | UserRole>("all");
  const [deleteTarget, setDeleteTarget] = useState<AdminUserSummary | null>(
    null,
  );

  // System settings form state
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [maxAccountsInput, setMaxAccountsInput] = useState("");
  const [defaultLocale, setDefaultLocale] = useState<Locale>("de");
  const [defaultTimezone, setDefaultTimezone] = useState("Europe/Berlin");
  const [sessionTtlDays, setSessionTtlDays] = useState(30);
  const [announcementBanner, setAnnouncementBanner] = useState("");

  useEffect(() => {
    const s = settingsQuery.data?.settings;
    if (!s) return;
    setRegistrationEnabled(s.registrationEnabled);
    setMaxAccountsInput(s.maxAccounts !== null ? String(s.maxAccounts) : "");
    setDefaultLocale(s.defaultLocale);
    setDefaultTimezone(s.defaultTimezone);
    setSessionTtlDays(s.sessionTtlDays);
    setAnnouncementBanner(s.announcementBanner ?? "");
  }, [settingsQuery.data?.settings]);

  // Feedback banners
  const [createdInvite, setCreatedInvite] =
    useState<AdminCreateInviteResponse | null>(null);
  const [createdReset, setCreatedReset] =
    useState<AdminCreatePasswordResetResponse | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function showNotice(msg: string) {
    setNoticeMsg(msg);
    setTimeout(() => setNoticeMsg(null), 3500);
  }

  async function copyToClipboard(text: string, labelText: string) {
    try {
      await navigator.clipboard.writeText(text);
      showNotice(`${labelText} ${copy.admin.copiedSuffix}`);
    } catch {
      showNotice(copy.admin.copyFailed);
    }
  }

  async function handleCreateInvite(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedInvite(null);

    try {
      const res = await createInvite.mutateAsync({
        label: label.trim(),
        ...(allowedEmail.trim()
          ? { allowedEmail: allowedEmail.trim().toLowerCase() }
          : {}),
        role,
        maxUses,
        expiresInHours,
      });
      setCreatedInvite(res);
      setLabel("");
      setAllowedEmail("");
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : copy.admin.errCreateInviteFailed,
      );
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedMax = maxAccountsInput.trim();
    const parsedMax = trimmedMax === "" ? null : Number(trimmedMax);

    try {
      await updateSettings.mutateAsync({
        registrationEnabled,
        maxAccounts:
          parsedMax !== null && Number.isInteger(parsedMax) && parsedMax >= 1
            ? parsedMax
            : null,
        defaultLocale,
        defaultTimezone: defaultTimezone.trim(),
        sessionTtlDays,
        announcementBanner: announcementBanner.trim() || null,
      });
      showNotice(copy.admin.settingsSaved);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : copy.admin.errActionFailed,
      );
    }
  }

  async function handleCleanupSessions() {
    setErrorMsg(null);
    try {
      const res = await cleanupSessions.mutateAsync();
      showNotice(`${res.deletedCount} ${copy.admin.cleanupSessionsDone}`);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : copy.admin.errActionFailed,
      );
    }
  }

  async function handleForceLogout(user: AdminUserSummary) {
    setErrorMsg(null);
    try {
      const res = await revokeUserSessions.mutateAsync(user.id);
      showNotice(
        `@${user.username}: ${res.revokedCount} ${copy.admin.forceLogoutDone}`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : copy.admin.errActionFailed,
      );
    }
  }

  async function handleConfirmDeleteUser() {
    if (!deleteTarget) return;
    setErrorMsg(null);
    try {
      await deleteAdminUser.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : copy.admin.errActionFailed,
      );
    }
  }

  const invites = invitesQuery.data?.invites ?? [];
  const users = usersQuery.data?.users ?? [];
  const overview = overviewQuery.data;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== "all" && u.role !== userRoleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.email?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [users, userSearch, userRoleFilter]);

  const deleteModal = deleteTarget ? (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        aria-label={copy.common.close}
        tabIndex={-1}
        onClick={() => setDeleteTarget(null)}
        className="fixed inset-0 cursor-default bg-transparent"
      />
      <div className="glass-surface relative z-10 w-full max-w-md rounded-2xl p-6">
        <h3 className="text-base font-bold text-[#eef2f6]">
          {copy.admin.deleteUserConfirmTitle}
        </h3>
        <p className="mt-2 text-xs text-[#7d8b9e]">
          <span className="font-mono font-semibold text-[#38bdf8]">
            {deleteTarget.displayName} (@{deleteTarget.username})
          </span>{" "}
          — {copy.admin.deleteUserConfirmBody}
        </p>
        <div className="mt-5 flex justify-end gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="cursor-pointer rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-xs font-semibold text-[#7d8b9e] hover:text-white"
          >
            {copy.common.cancel}
          </button>
          <button
            type="button"
            disabled={deleteAdminUser.isPending}
            onClick={() => void handleConfirmDeleteUser()}
            className="cursor-pointer rounded-xl bg-[#ef4444] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {copy.admin.deleteUserConfirmBtn}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="grid gap-6">
      {/* Header & Sub-Navigation */}
      <section className="glass-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#eef2f6]">
                {copy.admin.dashboardTitle}
              </h2>
              <span className="rounded-md border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#38bdf8]">
                ADMIN
              </span>
            </div>
            <p className="mt-1 text-xs text-[#7d8b9e]">
              {copy.admin.dashboardSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#0d1219]/80 p-1">
            {(
              [
                { id: "overview", label: copy.admin.tabOverview },
                { id: "users", label: copy.admin.tabUsers },
                { id: "invites", label: copy.admin.tabInvites },
                { id: "settings", label: copy.admin.tabSettings },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? "bg-[#38bdf8] text-[#071018]"
                    : "text-[#7d8b9e] hover:bg-white/5 hover:text-[#eef2f6]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-4 py-3 text-sm text-[#fecaca]">
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div className="rounded-xl border border-[#38bdf8]/50 bg-[#38bdf8]/15 px-4 py-2.5 text-xs text-[#bae6fd]">
          {noticeMsg}
        </div>
      )}

      {/* TAB 1: OVERVIEW & SYSTEM */}
      {activeTab === "overview" && (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-[#7d8b9e]">
                {copy.admin.kpiAccounts}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#eef2f6]">
                  {overview?.accounts.total ?? users.length}
                </span>
                <span className="font-mono text-xs text-[#86efac]">
                  {overview?.accounts.active ?? 0} aktiv
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-[#7d8b9e]">
                {overview?.accounts.admins ?? 0} Admin ·{" "}
                {overview?.accounts.members ?? 0} Member ·{" "}
                {overview?.accounts.disabled ?? 0} Deaktiviert
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-[#7d8b9e]">
                {copy.admin.kpiSessions}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#38bdf8]">
                  {overview?.sessions.active ?? 0}
                </span>
                <span className="font-mono text-xs text-[#7d8b9e]">
                  ({overview?.sessions.expired ?? 0} abgelaufen)
                </span>
              </div>
              <button
                type="button"
                disabled={cleanupSessions.isPending}
                onClick={() => void handleCleanupSessions()}
                className="mt-2 cursor-pointer rounded-lg border border-white/15 bg-[#161d26] px-2.5 py-1 text-[11px] font-medium text-[#eef2f6] transition hover:border-[#38bdf8] disabled:opacity-50"
              >
                {copy.admin.cleanupSessionsBtn}
              </button>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-[#7d8b9e]">
                {copy.admin.kpiInvites}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#86efac]">
                  {overview?.invites.active ?? 0}
                </span>
                <span className="font-mono text-xs text-[#7d8b9e]">
                  / {overview?.invites.total ?? invites.length}
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-[#7d8b9e]">
                {overview?.invites.used ?? 0} eingelöst ·{" "}
                {overview?.invites.revoked ?? 0} widerrufen ·{" "}
                {overview?.invites.expired ?? 0} abgelaufen
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-[#7d8b9e]">
                {copy.admin.kpiStorage}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#eef2f6]">
                  {formatBytes(overview?.system.dbSizeBytes ?? null)}
                </span>
                <span className="rounded border border-white/10 bg-[#161d26] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#38bdf8]">
                  {overview?.system.dbJournalMode ?? "wal"}
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-[#7d8b9e]">
                Uptime: {formatUptime(overview?.system.uptimeSec ?? 0)}
              </div>
            </div>
          </div>

          <section className="glass-surface rounded-2xl p-6">
            <h3 className="text-base font-bold text-[#eef2f6]">
              {copy.admin.systemInfoTitle}
            </h3>
            <p className="mt-1 text-xs text-[#7d8b9e]">
              {copy.admin.accountsPrivacyNote}
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-[#161d26]/70 p-3">
                <div className="text-[11px] text-[#7d8b9e]">App / Node</div>
                <div className="mt-0.5 font-mono text-xs text-[#eef2f6]">
                  v{overview?.system.appVersion ?? "—"} ·{" "}
                  {overview?.system.nodeVersion ?? "—"}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#161d26]/70 p-3">
                <div className="text-[11px] text-[#7d8b9e]">Security Flags</div>
                <div className="mt-0.5 font-mono text-xs text-[#eef2f6]">
                  CookieSecure: {overview?.system.cookieSecure ? "ON" : "OFF"} ·
                  Proxy: {overview?.system.trustProxy ? "ON" : "OFF"}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#161d26]/70 p-3">
                <div className="text-[11px] text-[#7d8b9e]">App Origin</div>
                <div className="mt-0.5 truncate font-mono text-xs text-[#38bdf8]">
                  {overview?.system.appOrigin ?? "—"}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#161d26]/70 p-3">
                <div className="text-[11px] text-[#7d8b9e]">
                  Anonyme Tabellen-Zähler
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[#eef2f6]">
                  Specs: {overview?.storage.userSpecsCount ?? 0} · Logs:{" "}
                  {overview?.storage.dailyLogsCount ?? 0} · Reviews:{" "}
                  {overview?.storage.weeklyReviewsCount ?? 0}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: USERS */}
      {activeTab === "users" && (
        <section className="glass-surface rounded-2xl p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#eef2f6]">
                {copy.admin.accountsTitle}
              </h3>
              <p className="text-xs text-[#7d8b9e]">
                {copy.admin.accountsPrivacyNote}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={copy.admin.searchUsersPlaceholder}
                className="w-56 rounded-xl border border-white/10 bg-[#161d26] px-3 py-1.5 text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              />
              <select
                value={userRoleFilter}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "all" || v === "admin" || v === "member") {
                    setUserRoleFilter(v);
                  }
                }}
                className="rounded-xl border border-white/10 bg-[#161d26] px-2.5 py-1.5 text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              >
                <option value="all">{copy.admin.filterAll}</option>
                <option value="admin">{copy.admin.roleAdmin}</option>
                <option value="member">{copy.admin.roleMember}</option>
              </select>
            </div>
          </div>

          {createdReset && (
            <div className="mb-4 rounded-xl border border-[#38bdf8]/50 bg-[#38bdf8]/12 p-4">
              <div className="mb-1.5 text-xs font-semibold text-[#bae6fd]">
                {copy.admin.createdResetPrefix}{" "}
                {createdReset.expiresAt.slice(0, 16).replace("T", " ")} UTC):
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded-lg bg-[#090c10] px-3 py-2 font-mono text-xs text-[#eef2f6]">
                  {`${window.location.origin}${createdReset.resetPath}`}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    void copyToClipboard(
                      `${window.location.origin}${createdReset.resetPath}`,
                      copy.admin.copyResetSubject,
                    )
                  }
                  className="cursor-pointer rounded-lg border border-white/15 bg-[#161d26] px-3 py-2 text-xs font-semibold text-white hover:border-[#38bdf8]"
                >
                  {copy.admin.copyLinkBtn}
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase text-[#7d8b9e]">
                  <th className="py-2 pr-3">{copy.admin.colName}</th>
                  <th className="py-2 pr-3">{copy.admin.colUsername}</th>
                  <th className="py-2 pr-3">{copy.admin.colRole}</th>
                  <th className="py-2 pr-3">{copy.admin.colStatus}</th>
                  <th className="py-2 pr-3">{copy.admin.colSessions}</th>
                  <th className="py-2 pr-3">{copy.admin.colLastSeen}</th>
                  <th className="py-2 text-right">{copy.admin.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="border-b border-white/5">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-[#eef2f6]">
                          {u.displayName}
                        </div>
                        {u.email && (
                          <div className="font-mono text-[11px] text-[#7d8b9e]">
                            {u.email}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-[#7d8b9e]">
                        @{u.username}
                      </td>
                      <td className="py-2.5 pr-3">
                        {isSelf ? (
                          <span className="rounded-md border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-2 py-0.5 font-mono text-xs text-[#38bdf8]">
                            {u.role}
                          </span>
                        ) : (
                          <select
                            aria-label={`Role for ${u.username}`}
                            value={u.role}
                            onChange={(e) => {
                              const parsed = UserRoleSchema.safeParse(
                                e.target.value,
                              );
                              if (parsed.success) {
                                updateAdminUser.mutate({
                                  userId: u.id,
                                  body: {
                                    isActive: u.isActive,
                                    role: parsed.data,
                                  },
                                });
                              }
                            }}
                            className="rounded-lg border border-white/10 bg-[#161d26] px-2 py-1 font-mono text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                          >
                            <option value="member">member</option>
                            <option value="admin">admin</option>
                          </select>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-xs ${
                            u.isActive
                              ? "border-[#22c55e]/40 text-[#86efac]"
                              : "border-[#ef4444]/40 text-[#fca5a5]"
                          }`}
                        >
                          {u.isActive
                            ? copy.admin.statusUserActive
                            : copy.admin.statusUserDisabled}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-[#eef2f6]">
                        {u.activeSessionsCount}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-[#7d8b9e]">
                        {formatShortTimestamp(u.lastSeenAt)}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              setErrorMsg(null);
                              try {
                                const res = await createResetLink.mutateAsync(
                                  u.id,
                                );
                                setCreatedReset(res);
                              } catch (err) {
                                setErrorMsg(
                                  err instanceof ApiClientError
                                    ? err.message
                                    : copy.admin.errCreateResetFailed,
                                );
                              }
                            }}
                            className="cursor-pointer rounded-lg border border-white/15 bg-[#161d26] px-2 py-1 text-[11px] text-[#38bdf8] hover:border-[#38bdf8]"
                          >
                            {copy.admin.createResetBtn}
                          </button>

                          {u.activeSessionsCount > 0 && !isSelf && (
                            <button
                              type="button"
                              onClick={() => void handleForceLogout(u)}
                              className="cursor-pointer rounded-lg border border-[#f59e0b]/40 bg-[#161d26] px-2 py-1 text-[11px] text-[#fde68a] hover:bg-[#f59e0b]/15"
                            >
                              {copy.admin.forceLogoutBtn}
                            </button>
                          )}

                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  updateAdminUser.mutate({
                                    userId: u.id,
                                    body: { isActive: !u.isActive },
                                  })
                                }
                                className="cursor-pointer rounded-lg border border-white/15 bg-[#161d26] px-2 py-1 text-[11px] text-[#eef2f6] hover:border-white/30"
                              >
                                {u.isActive
                                  ? copy.admin.deactivateBtn
                                  : copy.admin.activateBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(u)}
                                className="cursor-pointer rounded-lg border border-[#ef4444]/40 bg-[#161d26] px-2 py-1 text-[11px] text-[#fca5a5] hover:bg-[#ef4444]/15"
                              >
                                {copy.admin.deleteUserBtn}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: INVITES */}
      {activeTab === "invites" && (
        <div className="grid gap-6">
          <section className="glass-surface rounded-2xl p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#eef2f6]">
                  {copy.admin.createTitle}
                </h2>
                <p className="text-xs text-[#7d8b9e]">
                  {copy.admin.createSubtitle}
                </p>
              </div>
              <span className="rounded-md border border-white/10 bg-[#161d26] px-2.5 py-0.5 font-mono text-xs text-[#38bdf8]">
                {copy.admin.inviteOnlyBadge}
              </span>
            </div>

            <form
              onSubmit={handleCreateInvite}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
            >
              <label className="grid gap-1 text-xs text-[#7d8b9e] lg:col-span-2">
                {copy.admin.labelInput}
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={copy.admin.labelPlaceholder}
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                />
              </label>

              <label className="grid gap-1 text-xs text-[#7d8b9e] lg:col-span-2">
                {copy.admin.allowedEmailInput}
                <input
                  type="email"
                  value={allowedEmail}
                  onChange={(e) => setAllowedEmail(e.target.value)}
                  placeholder={copy.admin.allowedEmailPlaceholder}
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                />
              </label>

              <label className="grid gap-1 text-xs text-[#7d8b9e]">
                {copy.admin.roleLabel}
                <select
                  value={role}
                  onChange={(e) => {
                    const parsed = UserRoleSchema.safeParse(e.target.value);
                    if (parsed.success) {
                      setRole(parsed.data);
                    }
                  }}
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                >
                  <option value="member">{copy.admin.roleMember}</option>
                  <option value="admin">{copy.admin.roleAdmin}</option>
                </select>
              </label>

              <label className="grid gap-1 text-xs text-[#7d8b9e]">
                {copy.admin.maxUsesLabel}
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxUses}
                  onChange={(e) => setMaxUses(Number(e.target.value) || 1)}
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                />
              </label>

              <div className="grid gap-1.5 text-xs text-[#7d8b9e] sm:col-span-2 lg:col-span-4">
                <span>{copy.admin.validityLabel}</span>
                <div className="flex flex-wrap gap-1.5">
                  {VALIDITY_PRESETS.map((preset) => {
                    const selected = expiresInHours === preset.hours;
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => setExpiresInHours(preset.hours)}
                        className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "border-[#38bdf8] bg-[#38bdf8]/20 text-[#bae6fd]"
                            : "border-white/10 bg-[#161d26] text-[#7d8b9e] hover:border-white/25 hover:text-[#eef2f6]"
                        }`}
                      >
                        {copy.admin[preset.key]}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] text-[#7d8b9e]">
                  {copy.admin.maxUsesHint}
                </span>
              </div>

              <div className="flex items-end justify-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={createInvite.isPending}
                  className="w-full cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2 text-sm font-semibold text-[#071018] transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
                >
                  {createInvite.isPending
                    ? copy.admin.creatingBtn
                    : copy.admin.createBtn}
                </button>
              </div>
            </form>

            {createdInvite && (
              <div className="mt-4 rounded-xl border border-[#22c55e]/50 bg-[#22c55e]/12 p-4">
                <div className="mb-1.5 text-xs font-semibold text-[#86efac]">
                  {copy.admin.createdInvitePrefix} „{createdInvite.invite.label}
                  “:
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="flex-1 overflow-x-auto rounded-lg bg-[#090c10] px-3 py-2 font-mono text-xs text-[#eef2f6]">
                    {`${window.location.origin}${createdInvite.invitePath}`}
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        `${window.location.origin}${createdInvite.invitePath}`,
                        copy.admin.copyInviteSubject,
                      )
                    }
                    className="cursor-pointer rounded-lg border border-white/15 bg-[#161d26] px-3 py-2 text-xs font-semibold text-white hover:border-[#38bdf8]"
                  >
                    {copy.admin.copyLinkBtn}
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="glass-surface rounded-2xl p-6">
            <h3 className="mb-4 text-base font-bold text-[#eef2f6]">
              {copy.admin.invitesTitle}
            </h3>
            {invites.length === 0 ? (
              <p className="text-sm text-[#7d8b9e]">{copy.admin.noInvites}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs uppercase text-[#7d8b9e]">
                      <th className="py-2 pr-4">{copy.admin.colNote}</th>
                      <th className="py-2 pr-4">{copy.admin.colEmailLock}</th>
                      <th className="py-2 pr-4">{copy.admin.colUses}</th>
                      <th className="py-2 pr-4">{copy.admin.colExpires}</th>
                      <th className="py-2 pr-4">{copy.admin.colStatus}</th>
                      <th className="py-2 text-right">
                        {copy.admin.colAction}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {invites.map((inv) => {
                      const status = getInviteStatus(inv, copy.admin);
                      const canRevoke =
                        !inv.revokedAt &&
                        inv.usesCount < inv.maxUses &&
                        (inv.expiresAt === null ||
                          inv.expiresAt > new Date().toISOString());
                      return (
                        <tr key={inv.id} className="border-b border-white/5">
                          <td className="py-2.5 pr-4 font-medium text-[#eef2f6]">
                            {inv.label}
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-[#7d8b9e]">
                            {inv.allowedEmail ?? "—"}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-xs">
                            {inv.usesCount} / {inv.maxUses}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-xs text-[#7d8b9e]">
                            {inv.expiresAt === null ? (
                              <span className="rounded-md border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-2 py-0.5 text-[11px] text-[#bae6fd]">
                                {copy.admin.expiresPermanentBadge}
                              </span>
                            ) : (
                              inv.expiresAt.slice(0, 10)
                            )}
                          </td>
                          <td className="py-2.5 pr-4">
                            <span
                              className={`rounded-md border px-2 py-0.5 text-xs ${status.tone}`}
                            >
                              {status.label}
                            </span>
                          </td>
                          <td className="py-2.5 text-right">
                            {canRevoke && (
                              <button
                                type="button"
                                onClick={() => revokeInvite.mutate(inv.id)}
                                className="cursor-pointer rounded-lg border border-[#ef4444]/40 px-2.5 py-1 text-xs text-[#fca5a5] hover:bg-[#ef4444]/15"
                              >
                                {copy.admin.revokeBtn}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: SYSTEM SETTINGS */}
      {activeTab === "settings" && (
        <section className="glass-surface rounded-2xl p-6">
          <div className="mb-5">
            <h3 className="text-base font-bold text-[#eef2f6]">
              {copy.admin.settingsTitle}
            </h3>
            <p className="mt-0.5 text-xs text-[#7d8b9e]">
              {copy.admin.settingsSubtitle}
            </p>
          </div>

          <form
            onSubmit={handleSaveSettings}
            className="grid gap-4 sm:grid-cols-2"
          >
            <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#161d26]/70 p-3.5 sm:col-span-2">
              <input
                type="checkbox"
                checked={registrationEnabled}
                onChange={(e) => setRegistrationEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#38bdf8]"
              />
              <div>
                <div className="text-sm font-semibold text-[#eef2f6]">
                  {copy.admin.settingRegistrationLabel}
                </div>
                <div className="text-xs text-[#7d8b9e]">
                  {copy.admin.settingRegistrationHint}
                </div>
              </div>
            </label>

            <label className="grid gap-1 text-xs text-[#7d8b9e]">
              {copy.admin.settingMaxAccountsLabel}
              <input
                type="number"
                min={1}
                max={10000}
                value={maxAccountsInput}
                onChange={(e) => setMaxAccountsInput(e.target.value)}
                placeholder={copy.admin.settingMaxAccountsPlaceholder}
                className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              />
            </label>

            <label className="grid gap-1 text-xs text-[#7d8b9e]">
              {copy.admin.settingSessionTtlLabel}
              <input
                type="number"
                min={1}
                max={365}
                required
                value={sessionTtlDays}
                onChange={(e) =>
                  setSessionTtlDays(Number(e.target.value) || 30)
                }
                className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              />
            </label>

            <label className="grid gap-1 text-xs text-[#7d8b9e]">
              {copy.admin.settingDefaultLocaleLabel}
              <select
                value={defaultLocale}
                onChange={(e) => {
                  const parsed = LocaleSchema.safeParse(e.target.value);
                  if (parsed.success) setDefaultLocale(parsed.data);
                }}
                className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              >
                <option value="de">Deutsch (de)</option>
                <option value="en">English (en)</option>
                <option value="es">Español (es)</option>
              </select>
            </label>

            <label className="grid gap-1 text-xs text-[#7d8b9e]">
              {copy.admin.settingDefaultTimezoneLabel}
              <input
                type="text"
                required
                value={defaultTimezone}
                onChange={(e) => setDefaultTimezone(e.target.value)}
                placeholder="Europe/Berlin"
                className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 font-mono text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              />
            </label>

            <label className="grid gap-1 text-xs text-[#7d8b9e] sm:col-span-2">
              {copy.admin.settingBannerLabel}
              <input
                type="text"
                maxLength={280}
                value={announcementBanner}
                onChange={(e) => setAnnouncementBanner(e.target.value)}
                placeholder={copy.admin.settingBannerPlaceholder}
                className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              />
            </label>

            <div className="flex justify-end sm:col-span-2">
              <button
                type="submit"
                disabled={updateSettings.isPending}
                className="cursor-pointer rounded-xl bg-[#38bdf8] px-5 py-2 text-sm font-semibold text-[#071018] transition hover:brightness-110 disabled:opacity-60"
              >
                {updateSettings.isPending
                  ? copy.common.saving
                  : copy.common.save}
              </button>
            </div>
          </form>
        </section>
      )}

      {deleteModal &&
        (typeof document !== "undefined"
          ? createPortal(deleteModal, document.body)
          : deleteModal)}
    </div>
  );
}
