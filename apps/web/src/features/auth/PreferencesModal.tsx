import {
  type AuthUser,
  type Locale,
  LocaleSchema,
  type UpdatePreferencesBody,
} from "@coherence/contracts";
import { type FormEvent, useEffect, useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ThemeSwitcher } from "../../components/ui/ThemeSwitcher.js";
import { useTheme } from "../../lib/theme.js";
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
}: PreferencesModalContentProps) {
  const activeLocale = locale ?? user.locale;
  const copy = getAuthCopy(activeLocale);
  const { preference: themePref, setTheme } = useTheme();
  const titleId = useId();
  const tzListId = useId();

  const [displayName, setDisplayName] = useState(user.displayName);
  const [selectedLocale, setSelectedLocale] = useState<Locale>(user.locale);
  const [timezone, setTimezone] = useState(user.timezone);
  const [clientError, setClientError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setDisplayName(user.displayName);
    setSelectedLocale(user.locale);
    setTimezone(user.timezone);
    setClientError(null);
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

          {user.role === "admin" && onOpenAdmin && (
            <div className="pt-1">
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
}

function ConnectedPreferencesModal({
  open,
  onClose,
  locale,
  onOpenAdmin,
}: {
  open: boolean;
  onClose: () => void;
  locale?: Locale | undefined;
  onOpenAdmin?: (() => void) | undefined;
}) {
  const { data: user } = useAuthMe();
  const updatePreferences = useUpdatePreferences();
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSubmitError(null);
    }
  }, [open]);

  if (!open || !user) {
    return null;
  }

  const activeLocale = locale ?? user.locale;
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

  return (
    <PreferencesModalContent
      open={open}
      user={user}
      locale={locale}
      isSaving={updatePreferences.isPending}
      errorMessage={submitError}
      onClose={onClose}
      onSave={handleSave}
      onOpenAdmin={onOpenAdmin}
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
      />
    );
  }

  return (
    <ConnectedPreferencesModal
      open={props.open}
      onClose={props.onClose}
      locale={props.locale}
      onOpenAdmin={props.onOpenAdmin}
    />
  );
}
