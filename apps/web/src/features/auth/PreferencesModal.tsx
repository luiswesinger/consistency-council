import {
  type AuthUser,
  type Locale,
  LocaleSchema,
  type PrototypeImportPayload,
  type UpdatePreferencesBody,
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
import { ThemeSwitcher } from "../../components/ui/ThemeSwitcher.js";
import { useAdvancedMode } from "../../lib/preferences.js";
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
import { getAuthCopy } from "./auth-i18n.js";
import {
  formatPreferencesApiError,
  getBrowserTimezone,
  getSupportedTimezones,
  normalizeAndValidatePreferences,
} from "./preferences-helpers.js";
import { useAuthMe, useUpdatePreferences } from "./use-auth.js";

const LOCALE_OPTIONS: readonly Locale[] = ["en", "de", "es"];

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
  onExportJson,
  onImportPayload,
  isExporting = false,
  isImporting = false,
}: PreferencesModalContentProps) {
  const activeLocale = locale ?? user.locale;
  const copy = getAuthCopy(activeLocale);
  const { preference: themePref, setTheme } = useTheme();
  const { enabled: advancedMode, setAdvancedMode } = useAdvancedMode();
  const titleId = useId();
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

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--backdrop-bg)] p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        aria-label={copy.preferences.close}
        tabIndex={-1}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-transparent"
      />
      <div className="glass-surface relative z-10 max-h-[90vh] w-full max-w-lg overflow-x-hidden overflow-y-auto rounded-2xl p-4 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-border-subtle pb-3">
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

          <div className="mt-2 flex justify-end gap-2 border-t border-border-subtle pt-3">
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
              disabled={isSaving}
              className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? copy.preferences.saving : copy.preferences.save}
            </button>
          </div>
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
              <span
                aria-hidden="true"
                className="shrink-0 text-sm font-semibold text-accent"
              >
                →
              </span>
            </button>
          </div>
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
