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
import { Link, useInRouterContext } from "react-router";
import { NavArrowIcon } from "../../components/ui/NavArrow.js";
import { ApiClientError } from "../../lib/api-client.js";
import { parseClampedInt } from "../../lib/number-input.js";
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
      tone: "text-bad-fg border-bad/40",
    };
  }
  if (inv.usesCount >= inv.maxUses) {
    return {
      label: adminCopy.statusUsed,
      tone: "text-muted border-border-subtle",
    };
  }
  if (inv.expiresAt !== null && inv.expiresAt <= new Date().toISOString()) {
    return {
      label: adminCopy.statusExpired,
      tone: "text-warn-fg border-warn/40",
    };
  }
  return {
    label: adminCopy.statusActive,
    tone: "text-ok-fg border-ok/40",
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
  const inRouter = useInRouterContext();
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

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Invite form state (permanent by default)
  const [label, setLabel] = useState("");
  const [allowedEmail, setAllowedEmail] = useState("");
  const [role, setRole] = useState<UserRole>("member");
  const [maxUsesInput, setMaxUsesInput] = useState("1");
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
  const [defaultLocale, setDefaultLocale] = useState<Locale>("en");
  const [defaultTimezone, setDefaultTimezone] = useState("Europe/Berlin");
  const [sessionTtlDaysInput, setSessionTtlDaysInput] = useState("30");
  const [defaultUserInviteQuotaInput, setDefaultUserInviteQuotaInput] =
    useState("2");
  const [announcementBanner, setAnnouncementBanner] = useState("");

  useEffect(() => {
    const s = settingsQuery.data?.settings;
    if (!s) return;
    setRegistrationEnabled(s.registrationEnabled);
    setMaxAccountsInput(s.maxAccounts !== null ? String(s.maxAccounts) : "");
    setDefaultLocale(s.defaultLocale);
    setDefaultTimezone(s.defaultTimezone);
    setSessionTtlDaysInput(String(s.sessionTtlDays));
    setDefaultUserInviteQuotaInput(String(s.defaultUserInviteQuota));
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

  const canShareLink =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function copyToClipboard(text: string, labelText: string) {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showNotice(`${labelText} ${copy.admin.copiedSuffix}`);
        return;
      }
    } catch {
      // Fall through to iOS-safe textarea copy fallback
    }

    if (typeof document === "undefined") {
      showNotice(copy.admin.copyFailed);
      return;
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    try {
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      const copied = document.execCommand("copy");
      showNotice(
        copied
          ? `${labelText} ${copy.admin.copiedSuffix}`
          : copy.admin.copyFailed,
      );
    } catch {
      showNotice(copy.admin.copyFailed);
    } finally {
      document.body.removeChild(textarea);
    }
  }

  async function shareInviteLink(
    url: string,
    inviteLabel: string,
    copySubject = copy.admin.copyInviteSubject,
  ) {
    if (
      typeof navigator === "undefined" ||
      typeof navigator.share !== "function"
    ) {
      return;
    }
    try {
      await navigator.share({
        title: inviteLabel,
        url,
      });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        await copyToClipboard(url, copySubject);
      }
    }
  }

  async function handleCreateInvite(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedInvite(null);
    const resolvedMaxUses = parseClampedInt(maxUsesInput, 1, 1, 100);
    setMaxUsesInput(String(resolvedMaxUses));

    try {
      const res = await createInvite.mutateAsync({
        label: label.trim(),
        ...(allowedEmail.trim()
          ? { allowedEmail: allowedEmail.trim().toLowerCase() }
          : {}),
        role,
        maxUses: resolvedMaxUses,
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
    const resolvedSessionTtlDays = parseClampedInt(
      sessionTtlDaysInput,
      30,
      1,
      365,
    );
    const resolvedDefaultQuota = parseClampedInt(
      defaultUserInviteQuotaInput,
      2,
      0,
      100,
    );
    setSessionTtlDaysInput(String(resolvedSessionTtlDays));
    setDefaultUserInviteQuotaInput(String(resolvedDefaultQuota));

    try {
      await updateSettings.mutateAsync({
        registrationEnabled,
        maxAccounts:
          parsedMax !== null && Number.isInteger(parsedMax) && parsedMax >= 1
            ? parsedMax
            : null,
        defaultLocale,
        defaultTimezone: defaultTimezone.trim(),
        sessionTtlDays: resolvedSessionTtlDays,
        defaultUserInviteQuota: resolvedDefaultQuota,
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

  async function handleCreateResetLink(userId: string) {
    setErrorMsg(null);
    try {
      const res = await createResetLink.mutateAsync(userId);
      setCreatedReset(res);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : copy.admin.errCreateResetFailed,
      );
    }
  }

  function handleRoleChange(user: AdminUserSummary, rawRole: string) {
    const parsed = UserRoleSchema.safeParse(rawRole);
    if (parsed.success) {
      updateAdminUser.mutate({
        userId: user.id,
        body: {
          isActive: user.isActive,
          role: parsed.data,
        },
      });
    }
  }

  function renderUserQuotaControls(u: AdminUserSummary) {
    if (u.role === "admin") {
      return (
        <span
          data-admin-user-quota="true"
          className="inline-flex rounded-md border border-accent/40 bg-accent/12 px-2 py-0.5 font-mono text-[11px] text-accent"
        >
          {copy.admin.quotaUnlimitedBadge}
        </span>
      );
    }

    return (
      <div
        data-admin-user-quota="true"
        className="flex flex-wrap items-center gap-1.5"
      >
        <div className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-bg/70 px-1.5 py-0.5">
          <button
            type="button"
            aria-label={`${copy.admin.quotaDecreaseAria} @${u.username}`}
            disabled={updateAdminUser.isPending || u.inviteQuota <= 0}
            onClick={() =>
              updateAdminUser.mutate({
                userId: u.id,
                body: { inviteQuota: Math.max(0, u.inviteQuota - 1) },
              })
            }
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-border-subtle bg-surface-elevated font-mono text-xs font-bold text-text hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            −
          </button>
          <span className="min-w-[3.25rem] text-center font-mono text-xs text-text">
            {u.invitesUsedCount} / {u.inviteQuota}
          </span>
          <button
            type="button"
            aria-label={`${copy.admin.quotaIncreaseAria} @${u.username}`}
            disabled={updateAdminUser.isPending || u.inviteQuota >= 100}
            onClick={() =>
              updateAdminUser.mutate({
                userId: u.id,
                body: { inviteQuota: Math.min(100, u.inviteQuota + 1) },
              })
            }
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-border-subtle bg-surface-elevated font-mono text-xs font-bold text-text hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            +
          </button>
        </div>

        {u.inviteQuotaRequestedAt !== null && (
          <div
            data-admin-quota-request="true"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-warn/50 bg-warn/15 px-1.5 py-0.5"
          >
            <span className="text-[10px] font-semibold text-warn-fg">
              {copy.admin.quotaRequestedBadge}
            </span>
            <button
              type="button"
              disabled={updateAdminUser.isPending}
              onClick={() =>
                updateAdminUser.mutate({
                  userId: u.id,
                  body: {
                    inviteQuota: Math.min(100, u.inviteQuota + 2),
                    clearInviteQuotaRequest: true,
                  },
                })
              }
              className="cursor-pointer rounded bg-warn/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-warn-fg hover:bg-warn/35 disabled:opacity-50"
            >
              {copy.admin.quotaApprovePlusTwo}
            </button>
            <button
              type="button"
              aria-label={`${copy.admin.quotaDismissRequestAria} @${u.username}`}
              disabled={updateAdminUser.isPending}
              onClick={() =>
                updateAdminUser.mutate({
                  userId: u.id,
                  body: { clearInviteQuotaRequest: true },
                })
              }
              className="cursor-pointer rounded px-1 text-[10px] text-muted hover:text-text"
            >
              ✕
            </button>
          </div>
        )}
      </div>
    );
  }

  const invites = invitesQuery.data?.invites ?? [];
  const users = usersQuery.data?.users ?? [];
  const overview = overviewQuery.data;

  const inviteRows = useMemo(() => {
    const nowIso = new Date().toISOString();
    return invites.map((inv) => ({
      inv,
      status: getInviteStatus(inv, copy.admin),
      canRevoke:
        !inv.revokedAt &&
        inv.usesCount < inv.maxUses &&
        (inv.expiresAt === null || inv.expiresAt > nowIso),
    }));
  }, [invites, copy.admin]);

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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-bg)] p-4 backdrop-blur-sm"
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
      <div className="glass-surface relative z-10 w-full max-w-md rounded-2xl p-4 sm:p-6">
        <h3 className="text-base font-bold text-text">
          {copy.admin.deleteUserConfirmTitle}
        </h3>
        <p className="mt-2 text-xs text-muted">
          <span className="font-mono font-semibold text-accent">
            {deleteTarget.displayName} (@{deleteTarget.username})
          </span>{" "}
          — {copy.admin.deleteUserConfirmBody}
        </p>
        <div className="mt-5 flex justify-end gap-2 border-t border-border-subtle pt-3">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="min-h-10 cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-muted hover:text-text sm:min-h-0"
          >
            {copy.common.cancel}
          </button>
          <button
            type="button"
            disabled={deleteAdminUser.isPending}
            onClick={() => void handleConfirmDeleteUser()}
            className="min-h-10 cursor-pointer rounded-xl bg-bad px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50 sm:min-h-0"
          >
            {copy.admin.deleteUserConfirmBtn}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="grid min-w-0 gap-6">
      {/* Header & Sub-Navigation */}
      <section className="glass-surface rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2.5 flex flex-wrap items-center gap-2">
              {inRouter ? (
                <Link
                  to="/today"
                  data-admin-back-to-today="true"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-text transition hover:border-border-hover hover:bg-hover-surface"
                >
                  <NavArrowIcon direction="left" size="sm" />
                  <span>{copy.admin.backToTodayBtn}</span>
                </Link>
              ) : (
                <a
                  href="/today"
                  data-admin-back-to-today="true"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-text transition hover:border-border-hover hover:bg-hover-surface"
                >
                  <NavArrowIcon direction="left" size="sm" />
                  <span>{copy.admin.backToTodayBtn}</span>
                </a>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-text">
                {copy.admin.dashboardTitle}
              </h2>
              <span className="rounded-md border border-accent/40 bg-accent/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-accent">
                ADMIN
              </span>
            </div>
            <p className="mt-1 text-xs text-muted">
              {copy.admin.dashboardSubtitle}
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-1.5 rounded-xl border border-border-subtle bg-surface-deep/80 p-1 sm:flex sm:w-auto sm:flex-wrap">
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
                className={`min-h-10 cursor-pointer rounded-lg px-3 py-1.5 text-center text-xs font-semibold transition sm:min-h-0 ${
                  activeTab === tab.id
                    ? "bg-accent text-accent-ink"
                    : "text-muted hover:bg-hover-surface hover:text-text"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-bad/60 bg-bad/15 px-4 py-3 text-sm text-bad-fg">
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div className="rounded-xl border border-accent/50 bg-accent/15 px-4 py-2.5 text-xs text-accent-fg">
          {noticeMsg}
        </div>
      )}

      {/* TAB 1: OVERVIEW & SYSTEM */}
      {activeTab === "overview" && (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-muted">
                {copy.admin.kpiAccounts}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-text">
                  {overview?.accounts.total ?? users.length}
                </span>
                <span className="font-mono text-xs text-ok-fg">
                  {overview?.accounts.active ?? 0} aktiv
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-muted">
                {overview?.accounts.admins ?? 0} Admin ·{" "}
                {overview?.accounts.members ?? 0} Member ·{" "}
                {overview?.accounts.disabled ?? 0} Deaktiviert
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-muted">
                {copy.admin.kpiSessions}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-accent">
                  {overview?.sessions.active ?? 0}
                </span>
                <span className="font-mono text-xs text-muted">
                  ({overview?.sessions.expired ?? 0} abgelaufen)
                </span>
              </div>
              <button
                type="button"
                disabled={cleanupSessions.isPending}
                onClick={() => void handleCleanupSessions()}
                className="mt-2 cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-text transition hover:border-accent disabled:opacity-50"
              >
                {copy.admin.cleanupSessionsBtn}
              </button>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-muted">
                {copy.admin.kpiInvites}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-ok-fg">
                  {overview?.invites.active ?? 0}
                </span>
                <span className="font-mono text-xs text-muted">
                  / {overview?.invites.total ?? invites.length}
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-muted">
                {overview?.invites.used ?? 0} eingelöst ·{" "}
                {overview?.invites.revoked ?? 0} widerrufen ·{" "}
                {overview?.invites.expired ?? 0} abgelaufen
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs font-medium text-muted">
                {copy.admin.kpiStorage}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-text">
                  {formatBytes(overview?.system.dbSizeBytes ?? null)}
                </span>
                <span className="rounded border border-border-subtle bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] uppercase text-accent">
                  {overview?.system.dbJournalMode ?? "wal"}
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-muted">
                Uptime: {formatUptime(overview?.system.uptimeSec ?? 0)}
              </div>
            </div>
          </div>

          <section className="glass-surface min-w-0 rounded-2xl p-4 sm:p-6">
            <h3 className="text-base font-bold text-text">
              {copy.admin.systemInfoTitle}
            </h3>
            <p className="mt-1 text-xs text-muted">
              {copy.admin.accountsPrivacyNote}
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="min-w-0 rounded-xl border border-border-subtle bg-surface-elevated/70 p-3">
                <div className="text-[11px] text-muted">App / Node</div>
                <div className="mt-0.5 font-mono text-xs text-text">
                  v{overview?.system.appVersion ?? "—"} ·{" "}
                  {overview?.system.nodeVersion ?? "—"}
                </div>
              </div>
              <div className="min-w-0 rounded-xl border border-border-subtle bg-surface-elevated/70 p-3">
                <div className="text-[11px] text-muted">Security Flags</div>
                <div className="mt-0.5 font-mono text-xs text-text">
                  CookieSecure: {overview?.system.cookieSecure ? "ON" : "OFF"} ·
                  Proxy: {overview?.system.trustProxy ? "ON" : "OFF"}
                </div>
              </div>
              <div className="min-w-0 rounded-xl border border-border-subtle bg-surface-elevated/70 p-3">
                <div className="text-[11px] text-muted">App Origin</div>
                <div className="mt-0.5 truncate font-mono text-xs text-accent">
                  {overview?.system.appOrigin ?? "—"}
                </div>
              </div>
              <div className="min-w-0 rounded-xl border border-border-subtle bg-surface-elevated/70 p-3">
                <div className="text-[11px] text-muted">
                  Anonyme Tabellen-Zähler
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-text">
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
        <section className="glass-surface min-w-0 rounded-2xl p-4 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-text">
                {copy.admin.accountsTitle}
              </h3>
              <p className="text-xs text-muted">
                {copy.admin.accountsPrivacyNote}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={copy.admin.searchUsersPlaceholder}
                className="min-h-10 w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-xs text-text outline-none focus:border-accent sm:min-h-0 sm:w-56 sm:py-1.5"
              />
              <select
                value={userRoleFilter}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "all" || v === "admin" || v === "member") {
                    setUserRoleFilter(v);
                  }
                }}
                className="min-h-10 w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-xs text-text outline-none focus:border-accent sm:min-h-0 sm:w-auto sm:py-1.5"
              >
                <option value="all">{copy.admin.filterAll}</option>
                <option value="admin">{copy.admin.roleAdmin}</option>
                <option value="member">{copy.admin.roleMember}</option>
              </select>
            </div>
          </div>

          {createdReset && (
            <div className="mb-4 rounded-xl border border-accent/50 bg-accent/12 p-4">
              <div className="mb-2 text-xs font-semibold text-accent-fg">
                {copy.admin.createdResetPrefix}{" "}
                {createdReset.expiresAt.slice(0, 16).replace("T", " ")} UTC):
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <code className="block w-full min-w-0 flex-1 break-all rounded-lg bg-bg px-3 py-2 font-mono text-xs text-text">
                  {`${window.location.origin}${createdReset.resetPath}`}
                </code>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        `${window.location.origin}${createdReset.resetPath}`,
                        copy.admin.copyResetSubject,
                      )
                    }
                    className="min-h-10 flex-1 cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-3 py-2 text-xs font-semibold text-text hover:border-accent sm:min-h-0 sm:flex-none"
                  >
                    {copy.admin.copyLinkBtn}
                  </button>
                  {canShareLink && (
                    <button
                      type="button"
                      onClick={() =>
                        void shareInviteLink(
                          `${window.location.origin}${createdReset.resetPath}`,
                          copy.admin.copyResetSubject,
                          copy.admin.copyResetSubject,
                        )
                      }
                      className="min-h-10 flex-1 cursor-pointer rounded-lg border border-accent/40 bg-accent/15 px-3 py-2 text-xs font-semibold text-accent-fg hover:bg-accent/25 sm:min-h-0 sm:flex-none"
                    >
                      {copy.admin.shareLinkBtn}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div data-admin-users-mobile="true" className="grid gap-3 md:hidden">
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <article
                  key={u.id}
                  className="grid min-w-0 gap-3 rounded-xl border border-border-subtle bg-surface-elevated/65 p-3.5"
                >
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="break-words text-sm font-semibold text-text">
                        {u.displayName}
                      </div>
                      <div className="break-all font-mono text-xs text-muted">
                        @{u.username}
                      </div>
                      {u.email && (
                        <div className="mt-0.5 truncate font-mono text-[11px] text-muted">
                          {u.email}
                        </div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-xs ${
                        u.isActive
                          ? "border-ok/40 text-ok-fg"
                          : "border-bad/40 text-bad-fg"
                      }`}
                    >
                      {u.isActive
                        ? copy.admin.statusUserActive
                        : copy.admin.statusUserDisabled}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-border-subtle/70 bg-bg/50 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase text-muted">
                        {copy.admin.colSessions}
                      </div>
                      <div className="mt-0.5 font-mono font-semibold text-text">
                        {u.activeSessionsCount}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase text-muted">
                        {copy.admin.colLastSeen}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-text">
                        {formatShortTimestamp(u.lastSeenAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-muted">
                      {copy.admin.colRole}
                    </span>
                    {isSelf ? (
                      <span className="rounded-md border border-accent/40 bg-accent/12 px-2 py-0.5 font-mono text-xs text-accent">
                        {u.role}
                      </span>
                    ) : (
                      <select
                        aria-label={`Mobile role for ${u.username}`}
                        value={u.role}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                        className="min-h-9 rounded-lg border border-border-subtle bg-bg px-2.5 py-1.5 font-mono text-xs text-text outline-none focus:border-accent"
                      >
                        <option value="member">member</option>
                        <option value="admin">admin</option>
                      </select>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-muted">
                      {copy.admin.colInviteQuota}
                    </span>
                    {renderUserQuotaControls(u)}
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-border-subtle/70 pt-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCreateResetLink(u.id)}
                      className={`min-h-9 cursor-pointer rounded-lg border border-border-subtle bg-bg px-2.5 py-1.5 text-xs font-semibold text-accent hover:border-accent ${
                        isSelf ? "col-span-2" : ""
                      }`}
                    >
                      {copy.admin.createResetBtn}
                    </button>

                    {u.activeSessionsCount > 0 && !isSelf && (
                      <button
                        type="button"
                        onClick={() => void handleForceLogout(u)}
                        className="min-h-9 cursor-pointer rounded-lg border border-warn/40 bg-bg px-2.5 py-1.5 text-xs font-semibold text-warn-fg hover:bg-warn/15"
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
                          className="min-h-9 cursor-pointer rounded-lg border border-border-subtle bg-bg px-2.5 py-1.5 text-xs font-semibold text-text hover:border-border-hover"
                        >
                          {u.isActive
                            ? copy.admin.deactivateBtn
                            : copy.admin.activateBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(u)}
                          className="min-h-9 cursor-pointer rounded-lg border border-bad/40 bg-bg px-2.5 py-1.5 text-xs font-semibold text-bad-fg hover:bg-bad/15"
                        >
                          {copy.admin.deleteUserBtn}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <div
            data-admin-users-desktop="true"
            className="hidden overflow-x-auto md:block"
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-xs uppercase text-muted">
                  <th className="py-2 pr-3">{copy.admin.colName}</th>
                  <th className="py-2 pr-3">{copy.admin.colUsername}</th>
                  <th className="py-2 pr-3">{copy.admin.colRole}</th>
                  <th className="py-2 pr-3">{copy.admin.colStatus}</th>
                  <th className="py-2 pr-3">{copy.admin.colInviteQuota}</th>
                  <th className="py-2 pr-3">{copy.admin.colSessions}</th>
                  <th className="py-2 pr-3">{copy.admin.colLastSeen}</th>
                  <th className="py-2 text-right">{copy.admin.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="border-b border-border-subtle">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-text">
                          {u.displayName}
                        </div>
                        {u.email && (
                          <div className="font-mono text-[11px] text-muted">
                            {u.email}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-muted">
                        @{u.username}
                      </td>
                      <td className="py-2.5 pr-3">
                        {isSelf ? (
                          <span className="rounded-md border border-accent/40 bg-accent/12 px-2 py-0.5 font-mono text-xs text-accent">
                            {u.role}
                          </span>
                        ) : (
                          <select
                            aria-label={`Role for ${u.username}`}
                            value={u.role}
                            onChange={(e) =>
                              handleRoleChange(u, e.target.value)
                            }
                            className="rounded-lg border border-border-subtle bg-surface-elevated px-2 py-1 font-mono text-xs text-text outline-none focus:border-accent"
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
                              ? "border-ok/40 text-ok-fg"
                              : "border-bad/40 text-bad-fg"
                          }`}
                        >
                          {u.isActive
                            ? copy.admin.statusUserActive
                            : copy.admin.statusUserDisabled}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        {renderUserQuotaControls(u)}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-text">
                        {u.activeSessionsCount}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-muted">
                        {formatShortTimestamp(u.lastSeenAt)}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCreateResetLink(u.id)}
                            className="cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2 py-1 text-[11px] text-accent hover:border-accent"
                          >
                            {copy.admin.createResetBtn}
                          </button>

                          {u.activeSessionsCount > 0 && !isSelf && (
                            <button
                              type="button"
                              onClick={() => void handleForceLogout(u)}
                              className="cursor-pointer rounded-lg border border-warn/40 bg-surface-elevated px-2 py-1 text-[11px] text-warn-fg hover:bg-warn/15"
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
                                className="cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2 py-1 text-[11px] text-text hover:border-border-hover"
                              >
                                {u.isActive
                                  ? copy.admin.deactivateBtn
                                  : copy.admin.activateBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(u)}
                                className="cursor-pointer rounded-lg border border-bad/40 bg-surface-elevated px-2 py-1 text-[11px] text-bad-fg hover:bg-bad/15"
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
          <section className="glass-surface rounded-2xl p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-text">
                  {copy.admin.createTitle}
                </h2>
                <p className="text-xs text-muted">
                  {copy.admin.createSubtitle}
                </p>
              </div>
              <span className="rounded-md border border-border-subtle bg-surface-elevated px-2.5 py-0.5 font-mono text-xs text-accent">
                {copy.admin.inviteOnlyBadge}
              </span>
            </div>

            <form
              onSubmit={handleCreateInvite}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
            >
              <label className="grid min-w-0 gap-1 text-xs text-muted lg:col-span-2">
                {copy.admin.labelInput}
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={copy.admin.labelPlaceholder}
                  className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
                />
              </label>

              <label className="grid min-w-0 gap-1 text-xs text-muted lg:col-span-2">
                {copy.admin.allowedEmailInput}
                <input
                  type="email"
                  value={allowedEmail}
                  onChange={(e) => setAllowedEmail(e.target.value)}
                  placeholder={copy.admin.allowedEmailPlaceholder}
                  className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
                />
              </label>

              <label className="grid min-w-0 gap-1 text-xs text-muted">
                {copy.admin.roleLabel}
                <select
                  value={role}
                  onChange={(e) => {
                    const parsed = UserRoleSchema.safeParse(e.target.value);
                    if (parsed.success) {
                      setRole(parsed.data);
                    }
                  }}
                  className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
                >
                  <option value="member">{copy.admin.roleMember}</option>
                  <option value="admin">{copy.admin.roleAdmin}</option>
                </select>
              </label>

              <label className="grid min-w-0 gap-1 text-xs text-muted">
                {copy.admin.maxUsesLabel}
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  max={100}
                  value={maxUsesInput}
                  onChange={(e) => setMaxUsesInput(e.target.value)}
                  onBlur={() =>
                    setMaxUsesInput(
                      String(parseClampedInt(maxUsesInput, 1, 1, 100)),
                    )
                  }
                  className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
                />
              </label>

              <div className="grid gap-1.5 text-xs text-muted sm:col-span-2 lg:col-span-4">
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
                            ? "border-accent bg-accent/20 text-accent-fg"
                            : "border-border-subtle bg-surface-elevated text-muted hover:border-border-hover hover:text-text"
                        }`}
                      >
                        {copy.admin[preset.key]}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] text-muted">
                  {copy.admin.maxUsesHint}
                </span>
              </div>

              <div className="flex items-end justify-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={createInvite.isPending}
                  className="min-h-11 w-full cursor-pointer rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-60 sm:min-h-0 sm:w-auto"
                >
                  {createInvite.isPending
                    ? copy.admin.creatingBtn
                    : copy.admin.createBtn}
                </button>
              </div>
            </form>

            {createdInvite && (
              <div className="mt-4 rounded-xl border border-ok/50 bg-ok/12 p-4">
                <div className="mb-2 text-xs font-semibold text-ok-fg">
                  {copy.admin.createdInvitePrefix} „{createdInvite.invite.label}
                  “:
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <code className="block w-full min-w-0 flex-1 break-all rounded-lg bg-bg px-3 py-2 font-mono text-xs text-text">
                    {`${window.location.origin}${createdInvite.invitePath}`}
                  </code>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyToClipboard(
                          `${window.location.origin}${createdInvite.invitePath}`,
                          copy.admin.copyInviteSubject,
                        )
                      }
                      className="min-h-10 flex-1 cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-3 py-2 text-xs font-semibold text-text hover:border-accent sm:min-h-0 sm:flex-none"
                    >
                      {copy.admin.copyLinkBtn}
                    </button>
                    {canShareLink && (
                      <button
                        type="button"
                        onClick={() =>
                          void shareInviteLink(
                            `${window.location.origin}${createdInvite.invitePath}`,
                            createdInvite.invite.label,
                          )
                        }
                        className="min-h-10 flex-1 cursor-pointer rounded-lg border border-accent/40 bg-accent/15 px-3 py-2 text-xs font-semibold text-accent-fg hover:bg-accent/25 sm:min-h-0 sm:flex-none"
                      >
                        {copy.admin.shareLinkBtn}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="glass-surface min-w-0 rounded-2xl p-4 sm:p-6">
            <h3 className="mb-4 text-base font-bold text-text">
              {copy.admin.invitesTitle}
            </h3>
            {inviteRows.length === 0 ? (
              <p className="text-sm text-muted">{copy.admin.noInvites}</p>
            ) : (
              <>
                <div
                  data-admin-invites-mobile="true"
                  className="grid gap-3 md:hidden"
                >
                  {inviteRows.map(({ inv, status, canRevoke }) => (
                    <article
                      key={inv.id}
                      className="grid min-w-0 gap-2.5 rounded-xl border border-border-subtle bg-surface-elevated/65 p-3.5"
                    >
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="break-words text-sm font-semibold text-text">
                            {inv.label}
                          </div>
                          {inv.allowedEmail && (
                            <div className="mt-0.5 truncate font-mono text-[11px] text-muted">
                              {inv.allowedEmail}
                            </div>
                          )}
                        </div>
                        <span
                          className={`shrink-0 rounded-md border px-2 py-0.5 text-xs ${status.tone}`}
                        >
                          {status.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg border border-border-subtle/70 bg-bg/50 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase text-muted">
                            {copy.admin.colUses}
                          </div>
                          <div className="mt-0.5 font-mono font-semibold text-text">
                            {inv.usesCount} / {inv.maxUses}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase text-muted">
                            {copy.admin.colExpires}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-muted">
                            {inv.expiresAt === null ? (
                              <span className="rounded-md border border-accent/40 bg-accent/12 px-2 py-0.5 text-[11px] text-accent-fg">
                                {copy.admin.expiresPermanentBadge}
                              </span>
                            ) : (
                              inv.expiresAt.slice(0, 10)
                            )}
                          </div>
                        </div>
                      </div>

                      {canRevoke && (
                        <button
                          type="button"
                          onClick={() => revokeInvite.mutate(inv.id)}
                          className="min-h-9 w-full cursor-pointer rounded-lg border border-bad/40 bg-bg px-3 py-1.5 text-xs font-semibold text-bad-fg hover:bg-bad/15"
                        >
                          {copy.admin.revokeBtn}
                        </button>
                      )}
                    </article>
                  ))}
                </div>

                <div
                  data-admin-invites-desktop="true"
                  className="hidden overflow-x-auto md:block"
                >
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border-subtle text-xs uppercase text-muted">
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
                      {inviteRows.map(({ inv, status, canRevoke }) => (
                        <tr
                          key={inv.id}
                          className="border-b border-border-subtle"
                        >
                          <td className="py-2.5 pr-4 font-medium text-text">
                            {inv.label}
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-muted">
                            {inv.allowedEmail ?? "—"}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-xs">
                            {inv.usesCount} / {inv.maxUses}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-xs text-muted">
                            {inv.expiresAt === null ? (
                              <span className="rounded-md border border-accent/40 bg-accent/12 px-2 py-0.5 text-[11px] text-accent-fg">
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
                                className="cursor-pointer rounded-lg border border-bad/40 px-2.5 py-1 text-xs text-bad-fg hover:bg-bad/15"
                              >
                                {copy.admin.revokeBtn}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: SYSTEM SETTINGS */}
      {activeTab === "settings" && (
        <section className="glass-surface min-w-0 rounded-2xl p-4 sm:p-6">
          <div className="mb-5">
            <h3 className="text-base font-bold text-text">
              {copy.admin.settingsTitle}
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {copy.admin.settingsSubtitle}
            </p>
          </div>

          <form
            onSubmit={handleSaveSettings}
            className="grid gap-4 sm:grid-cols-2"
          >
            <label className="flex min-w-0 items-start gap-3 rounded-xl border border-border-subtle bg-surface-elevated/70 p-3.5 sm:col-span-2">
              <input
                type="checkbox"
                checked={registrationEnabled}
                onChange={(e) => setRegistrationEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-accent"
              />
              <div>
                <div className="text-sm font-semibold text-text">
                  {copy.admin.settingRegistrationLabel}
                </div>
                <div className="text-xs text-muted">
                  {copy.admin.settingRegistrationHint}
                </div>
              </div>
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {copy.admin.settingMaxAccountsLabel}
              <input
                type="number"
                min={1}
                max={10000}
                value={maxAccountsInput}
                onChange={(e) => setMaxAccountsInput(e.target.value)}
                placeholder={copy.admin.settingMaxAccountsPlaceholder}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              />
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {copy.admin.settingSessionTtlLabel}
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                required
                value={sessionTtlDaysInput}
                onChange={(e) => setSessionTtlDaysInput(e.target.value)}
                onBlur={() =>
                  setSessionTtlDaysInput(
                    String(parseClampedInt(sessionTtlDaysInput, 30, 1, 365)),
                  )
                }
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              />
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {copy.admin.settingDefaultLocaleLabel}
              <select
                value={defaultLocale}
                onChange={(e) => {
                  const parsed = LocaleSchema.safeParse(e.target.value);
                  if (parsed.success) setDefaultLocale(parsed.data);
                }}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              >
                <option value="en">English (en)</option>
                <option value="de">Deutsch (de)</option>
                <option value="es">Español (es)</option>
              </select>
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted">
              {copy.admin.settingDefaultTimezoneLabel}
              <input
                type="text"
                required
                value={defaultTimezone}
                onChange={(e) => setDefaultTimezone(e.target.value)}
                placeholder="Europe/Berlin"
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 font-mono text-sm text-text outline-none focus:border-accent"
              />
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted sm:col-span-2">
              {copy.admin.settingDefaultInviteQuotaLabel}
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                required
                value={defaultUserInviteQuotaInput}
                onChange={(e) => setDefaultUserInviteQuotaInput(e.target.value)}
                onBlur={() =>
                  setDefaultUserInviteQuotaInput(
                    String(
                      parseClampedInt(defaultUserInviteQuotaInput, 2, 0, 100),
                    ),
                  )
                }
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent sm:max-w-xs"
              />
              <span className="text-[11px] text-muted">
                {copy.admin.settingDefaultInviteQuotaHint}
              </span>
            </label>

            <label className="grid min-w-0 gap-1 text-xs text-muted sm:col-span-2">
              {copy.admin.settingBannerLabel}
              <input
                type="text"
                maxLength={280}
                value={announcementBanner}
                onChange={(e) => setAnnouncementBanner(e.target.value)}
                placeholder={copy.admin.settingBannerPlaceholder}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none focus:border-accent"
              />
            </label>

            <div className="flex justify-end sm:col-span-2">
              <button
                type="submit"
                disabled={updateSettings.isPending}
                className="min-h-11 w-full cursor-pointer rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-60 sm:min-h-0 sm:w-auto"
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
