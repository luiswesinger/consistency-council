import {
  type AuthUser,
  type InviteItem,
  type Locale,
  LocaleSchema,
  type PrototypeImportPayload,
  type UpdatePreferencesBody,
  type UserCreateReferralBody,
  type UserCreateReferralResponse,
  type UserReferralsResponse,
} from "@coherence/contracts";
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { NavArrowIcon } from "../../components/ui/NavArrow.js";
import { ThemeSwitcher } from "../../components/ui/ThemeSwitcher.js";
import {
  openSystemGuide,
  useAdvancedMode,
  useHelpHints,
} from "../../lib/preferences.js";
import { useBodyScrollLock } from "../../lib/scroll-lock.js";
import { useTheme } from "../../lib/theme.js";
import { getTodayInTimezone } from "../dashboard/date-utils.js";
import {
  buildExportFilename,
  type ImportParseResult,
  parseImportFileContent,
} from "../dashboard/import-export.js";
import {
  useExportBundle,
  useImportBundle,
} from "../dashboard/use-dashboard.js";
import { type AuthCopy, getAuthCopy } from "./auth-i18n.js";
import {
  formatPreferencesApiError,
  getBrowserTimezone,
  getSupportedTimezones,
  normalizeAndValidatePreferences,
} from "./preferences-helpers.js";
import {
  useAuthMe,
  useCreateUserReferral,
  useRequestMoreReferrals,
  useRevokeUserReferral,
  useUpdatePreferences,
  useUserReferrals,
} from "./use-auth.js";

const LOCALE_OPTIONS: readonly Locale[] = ["en", "de", "es"];

const REFERRAL_EXPIRY_PRESETS = [
  { hours: 24 as const, key: "referralsExpiry24h" as const },
  { hours: 168 as const, key: "referralsExpiry7d" as const },
  { hours: 720 as const, key: "referralsExpiry30d" as const },
];

async function copyReferralTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to iOS-safe textarea copy fallback
  }

  if (typeof document === "undefined") {
    return false;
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
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

function getReferralItemStatus(
  inv: InviteItem,
  prefsCopy: AuthCopy["preferences"],
  nowIso: string,
): { label: string; tone: string; canRevoke: boolean } {
  if (inv.revokedAt !== null) {
    return {
      label: prefsCopy.referralsStatusRevoked,
      tone: "border-bad/40 text-bad-fg",
      canRevoke: false,
    };
  }
  if (inv.usesCount >= inv.maxUses) {
    return {
      label: prefsCopy.referralsStatusUsed,
      tone: "border-accent/40 text-accent-fg",
      canRevoke: false,
    };
  }
  if (inv.expiresAt !== null && inv.expiresAt <= nowIso) {
    return {
      label: prefsCopy.referralsStatusExpired,
      tone: "border-warn/40 text-warn-fg",
      canRevoke: false,
    };
  }
  return {
    label: prefsCopy.referralsStatusActive,
    tone: "border-ok/40 text-ok-fg",
    canRevoke: true,
  };
}

export interface PreferencesModalContentProps {
  open: boolean;
  user: AuthUser;
  locale?: Locale | undefined;
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSave: (body: UpdatePreferencesBody) => Promise<void> | void;
  onOpenAdmin?: (() => void) | undefined;
  onOpenInvites?: (() => void) | undefined;
  onOpenReview?: (() => void) | undefined;
  referrals?: UserReferralsResponse | null | undefined;
  onCreateReferral?:
    | ((body: UserCreateReferralBody) => Promise<UserCreateReferralResponse>)
    | undefined;
  onRevokeReferral?: ((inviteId: string) => Promise<void>) | undefined;
  onRequestMoreReferrals?: (() => Promise<void>) | undefined;
  isCreatingReferral?: boolean | undefined;
  isRevokingReferral?: boolean | undefined;
  isRequestingMoreReferrals?: boolean | undefined;
  onExportJson?: (() => Promise<void>) | undefined;
  onImportPayload?:
    | ((payload: PrototypeImportPayload) => Promise<{
        specVersion: number;
        dailyLogsCount: number;
        weeklyReviewsCount: number;
      }>)
    | undefined;
  isExporting?: boolean | undefined;
  isImporting?: boolean | undefined;
}

export function PreferencesModalContent({
  open,
  user,
  locale,
  isSaving,
  errorMessage,
  onClose,
  onSave,
  onOpenAdmin,
  onOpenInvites,
  onOpenReview,
  referrals,
  onCreateReferral,
  onRevokeReferral,
  onRequestMoreReferrals,
  isCreatingReferral = false,
  isRevokingReferral = false,
  isRequestingMoreReferrals = false,
  onExportJson,
  onImportPayload,
  isExporting = false,
  isImporting = false,
}: PreferencesModalContentProps) {
  const activeLocale = locale ?? user.locale;
  const copy = getAuthCopy(activeLocale);
  const { preference: themePref, setTheme } = useTheme();
  const { enabled: advancedMode, setAdvancedMode } = useAdvancedMode();
  const { enabled: helpHints, setHelpHints } = useHelpHints();
  useBodyScrollLock(open);
  const titleId = useId();
  const formId = useId();
  const tzListId = useId();
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const [displayName, setDisplayName] = useState(user.displayName);
  const [selectedLocale, setSelectedLocale] = useState<Locale>(user.locale);
  const [timezone, setTimezone] = useState(user.timezone);
  const [clientError, setClientError] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);
  const [pendingReplaceImport, setPendingReplaceImport] = useState<{
    filename: string;
    payload: PrototypeImportPayload;
    cycleId: string;
    dailyLogsCount: number;
    reviewsCount: number;
  } | null>(null);
  const [referralLabel, setReferralLabel] = useState("");
  const [referralExpiresInHours, setReferralExpiresInHours] = useState<
    24 | 168 | 720
  >(168);
  const [createdReferral, setCreatedReferral] =
    useState<UserCreateReferralResponse | null>(null);
  const [referralNotice, setReferralNotice] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setDisplayName(user.displayName);
    setSelectedLocale(user.locale);
    setTimezone(user.timezone);
    setClientError(null);
    setBackupNotice(null);
    setPendingReplaceImport(null);
    setReferralLabel("");
    setReferralExpiresInHours(168);
    setCreatedReferral(null);
    setReferralNotice(null);
  }, [open, user.displayName, user.locale, user.timezone]);

  useEffect(() => {
    if (!open || typeof window === "undefined") {
      return;
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const supportedTimezones = useMemo(
    () => getSupportedTimezones([user.timezone, getBrowserTimezone()]),
    [user.timezone],
  );

  if (!open) {
    return null;
  }

  const displayedError = clientError ?? errorMessage;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setClientError(null);

    const validation = normalizeAndValidatePreferences(
      {
        displayName,
        timezone,
        locale: selectedLocale,
      },
      user,
    );

    if (!validation.ok) {
      switch (validation.errorCode) {
        case "displayNameLength":
          setClientError(copy.preferences.errDisplayNameLength);
          break;
        case "timezoneInvalid":
          setClientError(copy.preferences.errInvalidTimezone);
          break;
        case "localeInvalid":
          setClientError(copy.preferences.errInvalidLocale);
          break;
        case "schemaInvalid":
          setClientError(copy.preferences.errSaveFailed);
          break;
      }
      return;
    }

    await onSave(validation.payload);
  }

  async function runExportBackup() {
    if (!onExportJson) return;
    setBackupNotice(null);
    try {
      await onExportJson();
      setBackupNotice({
        kind: "ok",
        text: copy.preferences.backupExportSuccess,
      });
    } catch (err) {
      setBackupNotice({
        kind: "err",
        text: err instanceof Error ? err.message : copy.preferences.backupError,
      });
    }
  }

  async function submitBackupImport(payload: PrototypeImportPayload) {
    if (!onImportPayload) return;
    setBackupNotice(null);
    try {
      const res = await onImportPayload(payload);
      setPendingReplaceImport(null);
      setBackupNotice({
        kind: "ok",
        text: `${copy.preferences.backupImportSuccess} (v${res.specVersion} · ${res.dailyLogsCount} logs · ${res.weeklyReviewsCount} reviews)`,
      });
    } catch (err) {
      setBackupNotice({
        kind: "err",
        text: err instanceof Error ? err.message : copy.preferences.backupError,
      });
    }
  }

  async function handleBackupFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setBackupNotice(null);
    const rawText = await file.text();
    const parsed: ImportParseResult = parseImportFileContent(
      file.name,
      rawText,
    );
    if (!parsed.ok) {
      setBackupNotice({
        kind: "err",
        text: parsed.details
          ? `${copy.preferences.backupError} (${parsed.details})`
          : copy.preferences.backupError,
      });
      return;
    }
    if (parsed.payload.mode === "replace_all") {
      setPendingReplaceImport({
        filename: file.name,
        payload: parsed.payload,
        cycleId: parsed.summary.cycleId,
        dailyLogsCount: parsed.summary.dailyLogsCount,
        reviewsCount: parsed.summary.reviewsCount,
      });
      return;
    }
    await submitBackupImport(parsed.payload);
  }

  const canShareReferral =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function handleCreateReferral(e: FormEvent) {
    e.preventDefault();
    if (!onCreateReferral) return;
    const trimmed = referralLabel.trim();
    if (!trimmed) return;
    setReferralNotice(null);
    setCreatedReferral(null);
    try {
      const res = await onCreateReferral({
        label: trimmed,
        expiresInHours: referralExpiresInHours,
      });
      setCreatedReferral(res);
      setReferralLabel("");
    } catch (err) {
      setReferralNotice({
        kind: "err",
        text:
          err instanceof Error ? err.message : copy.preferences.errSaveFailed,
      });
    }
  }

  async function handleCopyReferralUrl(url: string) {
    const ok = await copyReferralTextSafe(url);
    setReferralNotice({
      kind: ok ? "ok" : "err",
      text: ok
        ? copy.preferences.referralsCopiedMsg
        : copy.preferences.referralsCopyFailed,
    });
  }

  async function handleShareReferralUrl(url: string, label: string) {
    if (
      typeof navigator === "undefined" ||
      typeof navigator.share !== "function"
    ) {
      return;
    }
    try {
      await navigator.share({ title: label, url });
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        await handleCopyReferralUrl(url);
      }
    }
  }

  async function handleRevokeReferral(inviteId: string) {
    if (!onRevokeReferral) return;
    setReferralNotice(null);
    try {
      await onRevokeReferral(inviteId);
      setCreatedReferral((prev) =>
        prev?.invite.id === inviteId ? null : prev,
      );
    } catch (err) {
      setReferralNotice({
        kind: "err",
        text:
          err instanceof Error ? err.message : copy.preferences.errSaveFailed,
      });
    }
  }

  async function handleRequestMoreReferrals() {
    if (!onRequestMoreReferrals) return;
    setReferralNotice(null);
    try {
      await onRequestMoreReferrals();
    } catch (err) {
      setReferralNotice({
        kind: "err",
        text:
          err instanceof Error ? err.message : copy.preferences.errSaveFailed,
      });
    }
  }

  const nowIso = new Date().toISOString();

  const modal = (
    <div
      className="modal-overlay z-[100]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        aria-label={copy.preferences.close}
        tabIndex={-1}
        onClick={onClose}
        className="fixed inset-0 touch-none cursor-default bg-[var(--backdrop-bg)] backdrop-blur-sm"
      />
      <div className="glass-surface modal-sheet relative z-10 max-w-lg rounded-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border-subtle bg-surface-elevated/90 px-4 py-3.5 backdrop-blur-md sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-bold text-text">
              {copy.preferences.title}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {copy.preferences.subtitle}
            </p>
          </div>
          <button
            type="button"
            aria-label={copy.preferences.close}
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-xs text-muted transition hover:border-border-hover hover:text-text"
          >
            ✕
          </button>
        </div>

        <div className="modal-scroll-body min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between rounded-xl border border-border-subtle bg-surface-elevated/70 px-3 py-2 text-xs">
            <span className="text-muted">{copy.preferences.usernameLabel}</span>
            <span className="font-mono text-accent">@{user.username}</span>
          </div>

          {displayedError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-bad/60 bg-bad/15 px-3 py-2 text-xs text-bad-fg"
            >
              {displayedError}
            </div>
          )}

          <form
            id={formId}
            onSubmit={handleSubmit}
            noValidate
            className="grid min-w-0 grid-cols-1 gap-3.5"
          >
            <label className="grid min-w-0 grid-cols-1 gap-1 text-xs font-medium text-muted">
              {copy.preferences.displayNameLabel}
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={copy.preferences.displayNamePlaceholder}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none transition focus:border-accent"
              />
            </label>

            <label className="grid min-w-0 grid-cols-1 gap-1 text-xs font-medium text-muted">
              {copy.preferences.localeLabel}
              <select
                value={selectedLocale}
                onChange={(e) => {
                  const parsed = LocaleSchema.safeParse(e.target.value);
                  if (parsed.success) {
                    setSelectedLocale(parsed.data);
                  }
                }}
                className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-sm text-text outline-none transition focus:border-accent"
              >
                {LOCALE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {copy.common.localeNames[opt]}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid min-w-0 grid-cols-1 gap-1.5">
              <span className="text-xs font-medium text-muted">
                {copy.preferences.themeLabel}
              </span>
              <ThemeSwitcher
                preference={themePref}
                onChange={setTheme}
                labels={{
                  label: copy.preferences.themeLabel,
                  dark: copy.preferences.themeDark,
                  light: copy.preferences.themeLight,
                  system: copy.preferences.themeSystem,
                }}
                variant="segmented"
              />
              <span className="text-[11px] text-muted">
                {copy.preferences.themeHint}
              </span>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-1.5">
              <label className="grid min-w-0 grid-cols-1 gap-1 text-xs font-medium text-muted">
                {copy.preferences.timezoneLabel}
                <input
                  type="text"
                  list={tzListId}
                  required
                  minLength={2}
                  maxLength={64}
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder={copy.preferences.timezonePlaceholder}
                  className="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 font-mono text-sm text-text outline-none transition focus:border-accent"
                />
              </label>
              <datalist id={tzListId}>
                {supportedTimezones.map((tz) => (
                  <option key={tz} value={tz} />
                ))}
              </datalist>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-muted">
                  {copy.preferences.timezoneHint}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTimezone(getBrowserTimezone());
                    setClientError(null);
                  }}
                  className="cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-accent transition hover:border-accent/60"
                >
                  {copy.preferences.detectTimezone}
                </button>
              </div>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated/60 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text">
                    {copy.preferences.advancedModeLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {copy.preferences.advancedModeHint}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={advancedMode}
                  aria-label={copy.preferences.advancedModeLabel}
                  data-advanced-mode-toggle="true"
                  onClick={() => setAdvancedMode(!advancedMode)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors ${
                    advancedMode
                      ? "border-accent bg-accent/30"
                      : "border-border-subtle bg-surface-elevated"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-4 w-4 rounded-full transition-transform ${
                      advancedMode
                        ? "translate-x-5 bg-accent"
                        : "translate-x-0 bg-muted"
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated/60 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text">
                    {copy.preferences.helpHintsLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {copy.preferences.helpHintsHint}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={helpHints}
                  aria-label={copy.preferences.helpHintsLabel}
                  data-help-hints-toggle="true"
                  onClick={() => setHelpHints(!helpHints)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors ${
                    helpHints
                      ? "border-accent bg-accent/30"
                      : "border-border-subtle bg-surface-elevated"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-4 w-4 rounded-full transition-transform ${
                      helpHints
                        ? "translate-x-5 bg-accent"
                        : "translate-x-0 bg-muted"
                    }`}
                  />
                </button>
              </div>
            </div>

            <button
              type="button"
              data-preferences-open-guide="true"
              onClick={() => {
                onClose();
                openSystemGuide();
              }}
              className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-elevated/70 px-3.5 py-2.5 text-left transition hover:border-accent/50"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-text">
                  {copy.preferences.openSystemGuide}
                </div>
                <div className="mt-0.5 text-[11px] text-muted">
                  {copy.preferences.openSystemGuideHint}
                </div>
              </div>
              <NavArrowIcon
                direction="right"
                size="sm"
                className="shrink-0 text-accent"
              />
            </button>

            {user.role === "admin" && (onOpenInvites || onOpenAdmin) && (
              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                {onOpenInvites && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenInvites();
                    }}
                    className="w-full cursor-pointer rounded-xl border border-accent/45 bg-accent/12 px-3.5 py-2 text-xs font-semibold text-accent transition hover:bg-accent/20"
                  >
                    {copy.preferences.openAdminInvites}
                  </button>
                )}
                {onOpenAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="w-full cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-accent transition hover:border-accent/60"
                  >
                    {copy.preferences.openAdminSystem}
                  </button>
                )}
              </div>
            )}
          </form>

          {onOpenReview && (
            <div className="mt-4 border-t border-border-subtle pt-4">
              <button
                type="button"
                data-preferences-open-review="true"
                onClick={() => {
                  onClose();
                  onOpenReview();
                }}
                className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-elevated/70 px-3.5 py-2.5 text-left transition hover:border-accent/50"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text">
                    {copy.preferences.openWeeklyReview}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {copy.preferences.openWeeklyReviewHint}
                  </div>
                </div>
                <NavArrowIcon
                  direction="right"
                  size="sm"
                  className="shrink-0 text-accent"
                />
              </button>
            </div>
          )}

          {referrals && (
            <details
              data-preferences-referrals="true"
              className="mt-4 rounded-xl border border-border-subtle bg-surface-elevated/55 px-3.5 py-2.5"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-text">
                <div className="min-w-0">
                  <span>{copy.preferences.referralsTitle}</span>
                  <div className="text-[11px] font-normal text-muted">
                    {copy.preferences.referralsHint}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      referrals.remainingCount > 0
                        ? "border-accent/40 bg-accent/15 text-accent"
                        : "border-warn/45 bg-warn/15 text-warn-fg"
                    }`}
                  >
                    {referrals.remainingCount} / {referrals.quota}{" "}
                    {copy.preferences.referralsRemainingSuffix}
                  </span>
                  <span aria-hidden="true" className="text-muted">
                    ▾
                  </span>
                </div>
              </summary>

              <div className="mt-3 grid min-w-0 gap-3 border-t border-border-subtle pt-3">
                {!referrals.registrationEnabled && (
                  <div className="rounded-lg border border-warn/45 bg-warn/12 px-3 py-2 text-xs text-warn-fg">
                    {copy.preferences.referralsDisabledNote}
                  </div>
                )}

                {referralNotice && (
                  <div
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      referralNotice.kind === "ok"
                        ? "border-ok/45 bg-ok/12 text-ok-fg"
                        : "border-bad/50 bg-bad/15 text-bad-fg"
                    }`}
                  >
                    {referralNotice.text}
                  </div>
                )}

                {referrals.remainingCount > 0 &&
                  referrals.registrationEnabled &&
                  onCreateReferral && (
                    <form
                      onSubmit={(e) => void handleCreateReferral(e)}
                      className="grid min-w-0 gap-2"
                    >
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={referralLabel}
                        onChange={(e) => setReferralLabel(e.target.value)}
                        placeholder={copy.preferences.referralsLabelPlaceholder}
                        className="w-full min-w-0 rounded-lg border border-border-subtle bg-bg px-3 py-2 text-xs text-text outline-none focus:border-accent"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1">
                          {REFERRAL_EXPIRY_PRESETS.map((preset) => {
                            const selected =
                              referralExpiresInHours === preset.hours;
                            return (
                              <button
                                key={preset.hours}
                                type="button"
                                onClick={() =>
                                  setReferralExpiresInHours(preset.hours)
                                }
                                className={`cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                  selected
                                    ? "border-accent bg-accent/20 text-accent-fg"
                                    : "border-border-subtle bg-bg text-muted hover:text-text"
                                }`}
                              >
                                {copy.preferences[preset.key]}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="submit"
                          disabled={isCreatingReferral}
                          className="min-h-9 cursor-pointer rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
                        >
                          {isCreatingReferral
                            ? copy.preferences.referralsCreatingBtn
                            : copy.preferences.referralsCreateBtn}
                        </button>
                      </div>
                    </form>
                  )}

                {createdReferral && (
                  <div className="grid gap-2 rounded-lg border border-ok/45 bg-ok/10 p-2.5 text-xs">
                    <code className="block w-full min-w-0 break-all rounded bg-bg px-2.5 py-1.5 font-mono text-[11px] text-text">
                      {`${typeof window !== "undefined" ? window.location.origin : ""}${createdReferral.invitePath}`}
                    </code>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyReferralUrl(
                            `${typeof window !== "undefined" ? window.location.origin : ""}${createdReferral.invitePath}`,
                          )
                        }
                        className="min-h-9 flex-1 cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-text hover:border-accent"
                      >
                        {copy.preferences.referralsCopyBtn}
                      </button>
                      {canShareReferral && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleShareReferralUrl(
                              `${typeof window !== "undefined" ? window.location.origin : ""}${createdReferral.invitePath}`,
                              createdReferral.invite.label,
                            )
                          }
                          className="min-h-9 flex-1 cursor-pointer rounded-lg border border-accent/40 bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent-fg hover:bg-accent/25"
                        >
                          {copy.preferences.referralsShareBtn}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {referrals.remainingCount === 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-xs">
                    <span className="font-medium text-warn-fg">
                      {referrals.quotaRequestedAt
                        ? copy.preferences.referralsRequestPending
                        : copy.preferences.referralsQuotaExhausted}
                    </span>
                    {!referrals.quotaRequestedAt && onRequestMoreReferrals && (
                      <button
                        type="button"
                        data-referrals-request-more="true"
                        disabled={isRequestingMoreReferrals}
                        onClick={() => void handleRequestMoreReferrals()}
                        className="min-h-9 cursor-pointer rounded-lg border border-warn/50 bg-warn/20 px-3 py-1 text-xs font-semibold text-warn-fg hover:bg-warn/30 disabled:opacity-50"
                      >
                        {isRequestingMoreReferrals
                          ? copy.preferences.referralsRequestingMoreBtn
                          : copy.preferences.referralsRequestMoreBtn}
                      </button>
                    )}
                  </div>
                )}

                {referrals.invites.length > 0 && (
                  <div className="grid gap-1.5">
                    {referrals.invites.map((inv) => {
                      const status = getReferralItemStatus(
                        inv,
                        copy.preferences,
                        nowIso,
                      );
                      return (
                        <div
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle/80 bg-bg/60 px-2.5 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium text-text">
                              {inv.label}
                            </div>
                            {inv.expiresAt && (
                              <div className="font-mono text-[10px] text-muted">
                                {inv.expiresAt.slice(0, 10)}
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${status.tone}`}
                            >
                              {status.label}
                            </span>
                            {status.canRevoke && onRevokeReferral && (
                              <button
                                type="button"
                                disabled={isRevokingReferral}
                                onClick={() =>
                                  void handleRevokeReferral(inv.id)
                                }
                                className="cursor-pointer rounded border border-bad/40 px-2 py-0.5 text-[10px] font-semibold text-bad-fg hover:bg-bad/15 disabled:opacity-50"
                              >
                                {copy.preferences.referralsRevokeBtn}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </details>
          )}

          {(onExportJson || onImportPayload) && (
            <section
              data-preferences-backup="true"
              className="mt-4 grid min-w-0 gap-2.5 border-t border-border-subtle pt-4"
            >
              <h3 className="text-xs font-semibold text-text">
                {copy.preferences.backupSectionTitle}
              </h3>

              {backupNotice && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    backupNotice.kind === "ok"
                      ? "border-ok/45 bg-ok/12 text-ok-fg"
                      : "border-bad/50 bg-bad/15 text-bad-fg"
                  }`}
                >
                  {backupNotice.text}
                </div>
              )}

              {pendingReplaceImport && (
                <div className="rounded-xl border border-warn/45 bg-warn/12 p-3 text-xs">
                  <div className="font-semibold text-warn-fg">
                    {copy.preferences.backupConfirmReplaceTitle}:{" "}
                    {pendingReplaceImport.filename}
                  </div>
                  <p className="mt-1 text-text/90">
                    {copy.preferences.backupConfirmReplaceBody} (
                    {pendingReplaceImport.cycleId} ·{" "}
                    {pendingReplaceImport.dailyLogsCount} logs ·{" "}
                    {pendingReplaceImport.reviewsCount} reviews)
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isImporting}
                      onClick={() =>
                        void submitBackupImport(pendingReplaceImport.payload)
                      }
                      className="cursor-pointer rounded-lg bg-warn px-3 py-1.5 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
                    >
                      {copy.preferences.backupConfirmBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingReplaceImport(null)}
                      className="cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-text"
                    >
                      {copy.preferences.backupCancelBtn}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {onExportJson && (
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => void runExportBackup()}
                    className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-xs font-semibold text-text transition hover:border-accent/50 disabled:opacity-50"
                  >
                    {isExporting
                      ? copy.preferences.backupExportingBtn
                      : copy.preferences.backupExportBtn}
                  </button>
                )}

                {onImportPayload && (
                  <>
                    <input
                      ref={backupFileInputRef}
                      type="file"
                      accept=".json,.yaml,.yml,application/json,text/yaml"
                      className="hidden"
                      onChange={(event) => void handleBackupFileChange(event)}
                    />
                    <button
                      type="button"
                      disabled={isImporting}
                      onClick={() => backupFileInputRef.current?.click()}
                      className="cursor-pointer rounded-xl border border-accent/40 bg-accent/12 px-3 py-2 text-xs font-semibold text-accent transition hover:bg-accent/20 disabled:opacity-50"
                    >
                      {isImporting
                        ? copy.preferences.backupImportingBtn
                        : copy.preferences.backupImportBtn}
                    </button>
                  </>
                )}
              </div>
            </section>
          )}
        </div>

        <div
          data-preferences-footer="true"
          className="flex shrink-0 justify-end gap-2 border-t border-border-subtle bg-surface-elevated/90 px-4 py-3 backdrop-blur-md sm:px-6"
        >
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-muted transition hover:text-text disabled:cursor-not-allowed disabled:opacity-50"
          >
            {copy.preferences.cancel}
          </button>
          <button
            type="submit"
            form={formId}
            disabled={isSaving}
            className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? copy.preferences.saving : copy.preferences.save}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modal, document.body);
  }
  return modal;
}

export interface PreferencesModalProps {
  open: boolean;
  onClose: () => void;
  user?: AuthUser | null | undefined;
  locale?: Locale | undefined;
  isSaving?: boolean | undefined;
  errorMessage?: string | null | undefined;
  onSave?: ((body: UpdatePreferencesBody) => Promise<void> | void) | undefined;
  onOpenAdmin?: (() => void) | undefined;
  onOpenInvites?: (() => void) | undefined;
  onOpenReview?: (() => void) | undefined;
  referrals?: UserReferralsResponse | null | undefined;
  onCreateReferral?:
    | ((body: UserCreateReferralBody) => Promise<UserCreateReferralResponse>)
    | undefined;
  onRevokeReferral?: ((inviteId: string) => Promise<void>) | undefined;
  onRequestMoreReferrals?: (() => Promise<void>) | undefined;
}

function ConnectedPreferencesModal({
  open,
  onClose,
  locale,
  onOpenAdmin,
  onOpenInvites,
  onOpenReview,
}: {
  open: boolean;
  onClose: () => void;
  locale?: Locale | undefined;
  onOpenAdmin?: (() => void) | undefined;
  onOpenInvites?: (() => void) | undefined;
  onOpenReview?: (() => void) | undefined;
}) {
  const { data: user } = useAuthMe();
  const updatePreferences = useUpdatePreferences();
  const exportMutation = useExportBundle();
  const importMutation = useImportBundle();
  const referralsEnabled = Boolean(open && user && user.role !== "admin");
  const referralsQuery = useUserReferrals(referralsEnabled);
  const createReferralMutation = useCreateUserReferral();
  const revokeReferralMutation = useRevokeUserReferral();
  const requestMoreMutation = useRequestMoreReferrals();
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSubmitError(null);
    }
  }, [open]);

  if (!open || !user) {
    return null;
  }

  const activeUser = user;
  const activeLocale = locale ?? activeUser.locale;
  const copy = getAuthCopy(activeLocale);

  async function handleSave(body: UpdatePreferencesBody) {
    setSubmitError(null);
    if (Object.keys(body).length === 0) {
      onClose();
      return;
    }
    try {
      await updatePreferences.mutateAsync(body);
      onClose();
    } catch (err) {
      setSubmitError(
        formatPreferencesApiError(err, copy.preferences.errSaveFailed),
      );
    }
  }

  async function handleExportJson() {
    const bundle = await exportMutation.mutateAsync();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = buildExportFilename(
      activeUser.username,
      getTodayInTimezone(activeUser.timezone),
    );
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  async function handleImportPayload(payload: PrototypeImportPayload) {
    return importMutation.mutateAsync(payload);
  }

  return (
    <PreferencesModalContent
      open={open}
      user={activeUser}
      locale={locale}
      isSaving={updatePreferences.isPending}
      errorMessage={submitError}
      onClose={onClose}
      onSave={handleSave}
      onOpenAdmin={onOpenAdmin}
      onOpenInvites={onOpenInvites}
      onOpenReview={onOpenReview}
      referrals={
        activeUser.role !== "admin" ? (referralsQuery.data ?? null) : undefined
      }
      onCreateReferral={
        activeUser.role !== "admin"
          ? (body) => createReferralMutation.mutateAsync(body)
          : undefined
      }
      onRevokeReferral={
        activeUser.role !== "admin"
          ? async (inviteId) => {
              await revokeReferralMutation.mutateAsync(inviteId);
            }
          : undefined
      }
      onRequestMoreReferrals={
        activeUser.role !== "admin"
          ? async () => {
              await requestMoreMutation.mutateAsync();
            }
          : undefined
      }
      isCreatingReferral={createReferralMutation.isPending}
      isRevokingReferral={revokeReferralMutation.isPending}
      isRequestingMoreReferrals={requestMoreMutation.isPending}
      onExportJson={handleExportJson}
      onImportPayload={handleImportPayload}
      isExporting={exportMutation.isPending}
      isImporting={importMutation.isPending}
    />
  );
}

export function PreferencesModal(props: PreferencesModalProps) {
  if (!props.open) {
    return null;
  }

  if (props.user !== undefined) {
    if (!props.user) {
      return null;
    }
    return (
      <PreferencesModalContent
        open={props.open}
        user={props.user}
        locale={props.locale}
        isSaving={props.isSaving ?? false}
        errorMessage={props.errorMessage ?? null}
        onClose={props.onClose}
        onSave={props.onSave ?? (() => {})}
        onOpenAdmin={props.onOpenAdmin}
        onOpenInvites={props.onOpenInvites}
        onOpenReview={props.onOpenReview}
        referrals={props.referrals}
        onCreateReferral={props.onCreateReferral}
        onRevokeReferral={props.onRevokeReferral}
        onRequestMoreReferrals={props.onRequestMoreReferrals}
      />
    );
  }

  return (
    <ConnectedPreferencesModal
      open={props.open}
      onClose={props.onClose}
      locale={props.locale}
      onOpenAdmin={props.onOpenAdmin}
      onOpenInvites={props.onOpenInvites}
      onOpenReview={props.onOpenReview}
    />
  );
}
