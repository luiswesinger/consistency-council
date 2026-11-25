import {
  type AdminCreateInviteResponse,
  type AdminCreatePasswordResetResponse,
  type InviteItem,
  type Locale,
  type UserRole,
  UserRoleSchema,
} from "@coherence/contracts";
import { type FormEvent, useState } from "react";
import { ApiClientError } from "../../lib/api-client.js";
import { type AuthCopy, useAuthI18n } from "./auth-i18n.js";
import {
  useAdminInvites,
  useAdminUsers,
  useAuthMe,
  useCreateInvite,
  useCreatePasswordReset,
  useRevokeInvite,
  useUpdateAdminUser,
} from "./use-auth.js";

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
  if (inv.expiresAt <= new Date().toISOString()) {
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

export function AdminInvitesPage({
  locale: explicitLocale,
}: {
  locale?: Locale | undefined;
}) {
  const { data: currentUser } = useAuthMe();
  const { copy } = useAuthI18n(explicitLocale);
  const invitesQuery = useAdminInvites(currentUser?.role === "admin");
  const usersQuery = useAdminUsers(currentUser?.role === "admin");

  const createInvite = useCreateInvite();
  const revokeInvite = useRevokeInvite();
  const updateAdminUser = useUpdateAdminUser();
  const createResetLink = useCreatePasswordReset();

  const [label, setLabel] = useState("");
  const [allowedEmail, setAllowedEmail] = useState("");
  const [role, setRole] = useState<UserRole>("member");
  const [maxUses, setMaxUses] = useState(1);
  const [expiresInHours, setExpiresInHours] = useState(168);

  const [createdInvite, setCreatedInvite] =
    useState<AdminCreateInviteResponse | null>(null);
  const [createdReset, setCreatedReset] =
    useState<AdminCreatePasswordResetResponse | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function copyToClipboard(text: string, labelText: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(`${labelText} ${copy.admin.copiedSuffix}`);
      setTimeout(() => setCopiedMsg(null), 2500);
    } catch {
      setCopiedMsg(copy.admin.copyFailed);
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

  const invites = invitesQuery.data?.invites ?? [];
  const users = usersQuery.data?.users ?? [];

  return (
    <div className="grid gap-6">
      {errorMsg && (
        <div className="rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-4 py-3 text-sm text-[#fecaca]">
          {errorMsg}
        </div>
      )}

      {copiedMsg && (
        <div className="rounded-xl border border-[#38bdf8]/50 bg-[#38bdf8]/15 px-4 py-2.5 text-xs text-[#bae6fd]">
          {copiedMsg}
        </div>
      )}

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
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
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
              max={25}
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value) || 1)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1 text-xs text-[#7d8b9e]">
            {copy.admin.expiresHoursLabel}
            <input
              type="number"
              min={1}
              max={2160}
              value={expiresInHours}
              onChange={(e) => setExpiresInHours(Number(e.target.value) || 168)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <div className="flex items-end lg:col-span-3">
            <button
              type="submit"
              disabled={createInvite.isPending}
              className="cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2 text-sm font-semibold text-[#071018] transition hover:brightness-110 disabled:opacity-60"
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
              {copy.admin.createdInvitePrefix} „{createdInvite.invite.label}“:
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
                  <th className="py-2 text-right">{copy.admin.colAction}</th>
                </tr>
              </thead>
              <tbody>
                {invites.map((inv) => {
                  const status = getInviteStatus(inv, copy.admin);
                  const canRevoke =
                    !inv.revokedAt &&
                    inv.usesCount < inv.maxUses &&
                    inv.expiresAt > new Date().toISOString();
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
                        {inv.expiresAt.slice(0, 10)}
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

      <section className="glass-surface rounded-2xl p-6">
        <div className="mb-4">
          <h3 className="text-base font-bold text-[#eef2f6]">
            {copy.admin.accountsTitle}
          </h3>
          <p className="text-xs text-[#7d8b9e]">
            {copy.admin.accountsPrivacyNote}
          </p>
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
                <th className="py-2 pr-4">{copy.admin.colName}</th>
                <th className="py-2 pr-4">{copy.admin.colUsername}</th>
                <th className="py-2 pr-4">{copy.admin.colRole}</th>
                <th className="py-2 pr-4">{copy.admin.colStatus}</th>
                <th className="py-2 text-right">{copy.admin.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className="border-b border-white/5">
                    <td className="py-2.5 pr-4 font-medium text-[#eef2f6]">
                      {u.displayName}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-[#7d8b9e]">
                      @{u.username}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{u.role}</td>
                    <td className="py-2.5 pr-4">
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
                    <td className="py-2.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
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
                          className="cursor-pointer rounded-lg border border-white/15 bg-[#161d26] px-2.5 py-1 text-xs text-[#38bdf8] hover:border-[#38bdf8]"
                        >
                          {copy.admin.createResetBtn}
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() =>
                              updateAdminUser.mutate({
                                userId: u.id,
                                body: { isActive: !u.isActive },
                              })
                            }
                            className="cursor-pointer rounded-lg border border-white/15 bg-[#161d26] px-2.5 py-1 text-xs text-[#eef2f6] hover:border-white/30"
                          >
                            {u.isActive
                              ? copy.admin.deactivateBtn
                              : copy.admin.activateBtn}
                          </button>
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
    </div>
  );
}
