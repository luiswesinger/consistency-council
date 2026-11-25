import { type Locale, LocaleSchema } from "@coherence/contracts";
import { useCallback, useEffect, useState } from "react";
import { useAuthMe } from "./use-auth.js";

export interface AuthCopy {
  common: {
    languageLabel: string;
    close: string;
    cancel: string;
    save: string;
    saving: string;
    localeNames: Record<Locale, string>;
  };
  guard: {
    checkingSession: string;
  };
  preferences: {
    title: string;
    subtitle: string;
    usernameLabel: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    localeLabel: string;
    timezoneLabel: string;
    timezonePlaceholder: string;
    timezoneHint: string;
    detectTimezone: string;
    save: string;
    saving: string;
    cancel: string;
    close: string;
    errDisplayNameLength: string;
    errInvalidTimezone: string;
    errInvalidLocale: string;
    errSaveFailed: string;
  };
  login: {
    title: string;
    subtitle: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    submit: string;
    submitting: string;
    invitePrompt: string;
    registerLink: string;
    errorFallback: string;
  };
  register: {
    title: string;
    subtitle: string;
    checkingInvite: string;
    inviteValidPrefix: string;
    inviteEmailRequiredNote: string;
    inviteInvalid: string;
    inviteCodeLabel: string;
    inviteCodePlaceholder: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    emailRequiredLabel: string;
    emailOptionalLabel: string;
    emailPlaceholder: string;
    localeLabel: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    errPasswordLength: string;
    errPasswordMismatch: string;
    submit: string;
    submitting: string;
    alreadyRegistered: string;
    loginLink: string;
    errorFallback: string;
  };
  reset: {
    title: string;
    subtitle: string;
    successMessage: string;
    loginNow: string;
    tokenLabel: string;
    tokenPlaceholder: string;
    newPasswordLabel: string;
    confirmPasswordLabel: string;
    errPasswordLength: string;
    errPasswordMismatch: string;
    submit: string;
    submitting: string;
    errorFallback: string;
  };
  admin: {
    createTitle: string;
    createSubtitle: string;
    inviteOnlyBadge: string;
    labelInput: string;
    labelPlaceholder: string;
    allowedEmailInput: string;
    allowedEmailPlaceholder: string;
    roleLabel: string;
    roleMember: string;
    roleAdmin: string;
    maxUsesLabel: string;
    expiresHoursLabel: string;
    createBtn: string;
    creatingBtn: string;
    createdInvitePrefix: string;
    copyLinkBtn: string;
    copyInviteSubject: string;
    invitesTitle: string;
    noInvites: string;
    colNote: string;
    colEmailLock: string;
    colUses: string;
    colExpires: string;
    colStatus: string;
    colAction: string;
    statusRevoked: string;
    statusUsed: string;
    statusExpired: string;
    statusActive: string;
    revokeBtn: string;
    accountsTitle: string;
    accountsPrivacyNote: string;
    createdResetPrefix: string;
    copyResetSubject: string;
    colName: string;
    colUsername: string;
    colRole: string;
    colActions: string;
    statusUserActive: string;
    statusUserDisabled: string;
    createResetBtn: string;
    deactivateBtn: string;
    activateBtn: string;
    copiedSuffix: string;
    copyFailed: string;
    errCreateInviteFailed: string;
    errCreateResetFailed: string;
  };
}

export const AUTH_I18N: Record<Locale, AuthCopy> = {
  de: {
    common: {
      languageLabel: "Sprache",
      close: "Schließen",
      cancel: "Abbrechen",
      save: "Speichern",
      saving: "Speichern...",
      localeNames: {
        de: "Deutsch",
        en: "English",
        es: "Español",
      },
    },
    guard: {
      checkingSession: "Sitzung wird geprüft...",
    },
    preferences: {
      title: "Profil & Einstellungen",
      subtitle:
        "Anzeigename, Sprache und Zeitzone für deinen Account anpassen.",
      usernameLabel: "Account",
      displayNameLabel: "Anzeigename",
      displayNamePlaceholder: "z. B. Alex",
      localeLabel: "Sprache",
      timezoneLabel: "Zeitzone (IANA)",
      timezonePlaceholder: "z. B. Europe/Berlin",
      timezoneHint:
        "Steuert Tageswechsel, Backfill und wöchentliche Telemetrie.",
      detectTimezone: "Browser-Zeitzone übernehmen",
      save: "Änderungen speichern",
      saving: "Speichern...",
      cancel: "Abbrechen",
      close: "Einstellungen schließen",
      errDisplayNameLength:
        "Der Anzeigename muss zwischen 2 und 60 Zeichen lang sein.",
      errInvalidTimezone:
        "Bitte eine gültige IANA-Zeitzone angeben (z. B. Europe/Berlin).",
      errInvalidLocale: "Bitte eine gültige Sprache auswählen.",
      errSaveFailed: "Einstellungen konnten nicht gespeichert werden.",
    },
    login: {
      title: "Anmelden",
      subtitle: "Privater Zugang für eingeladene Freunde & Familie.",
      usernameLabel: "Benutzername",
      usernamePlaceholder: "z. B. alex",
      passwordLabel: "Passwort",
      passwordPlaceholder: "••••••••••••",
      submit: "Anmelden",
      submitting: "Anmelden...",
      invitePrompt: "Einladungscode erhalten?",
      registerLink: "Mit Einladung registrieren",
      errorFallback: "Anmeldung fehlgeschlagen.",
    },
    register: {
      title: "Account per Einladung erstellen",
      subtitle:
        "Die Registrierung ist exklusiv mit einem gültigen Einladungslink möglich.",
      checkingInvite: "Einladungscode wird geprüft...",
      inviteValidPrefix: "Einladung gültig:",
      inviteEmailRequiredNote:
        "Diese Einladung ist an eine feste E-Mail-Adresse gebunden.",
      inviteInvalid:
        "Dieser Einladungscode ist ungültig, abgelaufen oder bereits verwendet.",
      inviteCodeLabel: "Einladungscode",
      inviteCodePlaceholder: "Code aus deinem Einladungslink",
      usernameLabel: "Benutzername",
      usernamePlaceholder: "z. B. anna",
      displayNameLabel: "Anzeigename",
      displayNamePlaceholder: "z. B. Anna",
      emailRequiredLabel: "E-Mail-Adresse (erforderlich)",
      emailOptionalLabel: "E-Mail-Adresse (optional)",
      emailPlaceholder: "name@example.com",
      localeLabel: "Sprache",
      passwordLabel: "Passwort (mind. 12 Zeichen)",
      passwordPlaceholder: "Mindestens 12 Zeichen",
      confirmPasswordLabel: "Passwort bestätigen",
      confirmPasswordPlaceholder: "Passwort wiederholen",
      errPasswordLength: "Das Passwort muss mindestens 12 Zeichen lang sein.",
      errPasswordMismatch: "Die Passwörter stimmen nicht überein.",
      submit: "Account erstellen & starten",
      submitting: "Account wird erstellt...",
      alreadyRegistered: "Schon registriert?",
      loginLink: "Zur Anmeldung",
      errorFallback: "Registrierung fehlgeschlagen.",
    },
    reset: {
      title: "Neues Passwort festlegen",
      subtitle:
        "Nutze den einmaligen Reset-Link deines Administrators. Alle bisherigen Sitzungen werden danach beendet.",
      successMessage: "Dein Passwort wurde erfolgreich aktualisiert.",
      loginNow: "Jetzt anmelden",
      tokenLabel: "Reset-Token",
      tokenPlaceholder: "Token aus dem Reset-Link",
      newPasswordLabel: "Neues Passwort (mind. 12 Zeichen)",
      confirmPasswordLabel: "Passwort bestätigen",
      errPasswordLength:
        "Das neue Passwort muss mindestens 12 Zeichen lang sein.",
      errPasswordMismatch: "Die Passwörter stimmen nicht überein.",
      submit: "Passwort speichern",
      submitting: "Speichern...",
      errorFallback: "Passwort-Reset fehlgeschlagen.",
    },
    admin: {
      createTitle: "Einladungslink erstellen",
      createSubtitle:
        "Single-Use-Links werden nur gehasht gespeichert und einmalig angezeigt.",
      inviteOnlyBadge: "INVITE-ONLY",
      labelInput: "Name / Notiz (z. B. Max)",
      labelPlaceholder: "z. B. Mama",
      allowedEmailInput: "E-Mail-Bindung (optional)",
      allowedEmailPlaceholder: "optional@example.com",
      roleLabel: "Rolle",
      roleMember: "Member",
      roleAdmin: "Admin",
      maxUsesLabel: "Max. Nutzungen",
      expiresHoursLabel: "Gültigkeit (Stunden)",
      createBtn: "Einladungslink generieren",
      creatingBtn: "Erstelle...",
      createdInvitePrefix: "Einmaliger Einladungslink für",
      copyLinkBtn: "Link kopieren",
      copyInviteSubject: "Einladungslink",
      invitesTitle: "Einladungen",
      noInvites: "Noch keine Einladungen.",
      colNote: "Notiz",
      colEmailLock: "E-Mail-Lock",
      colUses: "Nutzung",
      colExpires: "Läuft ab",
      colStatus: "Status",
      colAction: "Aktion",
      statusRevoked: "Widerrufen",
      statusUsed: "Eingelöst",
      statusExpired: "Abgelaufen",
      statusActive: "Aktiv",
      revokeBtn: "Widerrufen",
      accountsTitle: "Accounts & Passwort-Reset",
      accountsPrivacyNote:
        "Datenschutz: Admins sehen ausschließlich Account-Metadaten, niemals fremde Habit-Logs oder Specs.",
      createdResetPrefix: "Einmaliger Passwort-Reset-Link (gültig bis",
      copyResetSubject: "Reset-Link",
      colName: "Name",
      colUsername: "Username",
      colRole: "Rolle",
      colActions: "Aktionen",
      statusUserActive: "Aktiv",
      statusUserDisabled: "Deaktiviert",
      createResetBtn: "Reset-Link erzeugen",
      deactivateBtn: "Deaktivieren",
      activateBtn: "Aktivieren",
      copiedSuffix: "in Zwischenablage kopiert.",
      copyFailed: "Kopieren nicht möglich – bitte manuell markieren.",
      errCreateInviteFailed: "Einladung konnte nicht erstellt werden.",
      errCreateResetFailed: "Reset-Link fehlgeschlagen.",
    },
  },
  en: {
    common: {
      languageLabel: "Language",
      close: "Close",
      cancel: "Cancel",
      save: "Save",
      saving: "Saving...",
      localeNames: {
        de: "Deutsch",
        en: "English",
        es: "Español",
      },
    },
    guard: {
      checkingSession: "Checking session...",
    },
    preferences: {
      title: "Profile & Preferences",
      subtitle:
        "Customize display name, language, and timezone for your account.",
      usernameLabel: "Account",
      displayNameLabel: "Display name",
      displayNamePlaceholder: "e.g. Alex",
      localeLabel: "Language",
      timezoneLabel: "Timezone (IANA)",
      timezonePlaceholder: "e.g. Europe/Berlin",
      timezoneHint:
        "Controls day rollovers, backfill, and weekly telemetry boundaries.",
      detectTimezone: "Use browser timezone",
      save: "Save changes",
      saving: "Saving...",
      cancel: "Cancel",
      close: "Close preferences",
      errDisplayNameLength:
        "Display name must be between 2 and 60 characters long.",
      errInvalidTimezone:
        "Please enter a valid IANA timezone (e.g. Europe/Berlin).",
      errInvalidLocale: "Please select a valid language.",
      errSaveFailed: "Could not save preferences.",
    },
    login: {
      title: "Sign In",
      subtitle: "Private access for invited friends & family.",
      usernameLabel: "Username",
      usernamePlaceholder: "e.g. alex",
      passwordLabel: "Password",
      passwordPlaceholder: "••••••••••••",
      submit: "Sign In",
      submitting: "Signing in...",
      invitePrompt: "Received an invite code?",
      registerLink: "Register with invite",
      errorFallback: "Sign-in failed.",
    },
    register: {
      title: "Create account by invitation",
      subtitle:
        "Registration is exclusively available with a valid invite link.",
      checkingInvite: "Checking invite code...",
      inviteValidPrefix: "Invite valid:",
      inviteEmailRequiredNote:
        "This invitation is bound to a specific email address.",
      inviteInvalid:
        "This invite code is invalid, expired, or has already been used.",
      inviteCodeLabel: "Invite code",
      inviteCodePlaceholder: "Code from your invite link",
      usernameLabel: "Username",
      usernamePlaceholder: "e.g. anna",
      displayNameLabel: "Display name",
      displayNamePlaceholder: "e.g. Anna",
      emailRequiredLabel: "Email address (required)",
      emailOptionalLabel: "Email address (optional)",
      emailPlaceholder: "name@example.com",
      localeLabel: "Language",
      passwordLabel: "Password (min. 12 characters)",
      passwordPlaceholder: "At least 12 characters",
      confirmPasswordLabel: "Confirm password",
      confirmPasswordPlaceholder: "Repeat password",
      errPasswordLength: "Password must be at least 12 characters long.",
      errPasswordMismatch: "Passwords do not match.",
      submit: "Create account & start",
      submitting: "Creating account...",
      alreadyRegistered: "Already registered?",
      loginLink: "Go to Sign In",
      errorFallback: "Registration failed.",
    },
    reset: {
      title: "Set a new password",
      subtitle:
        "Use the one-time reset link from your administrator. All previous sessions will be terminated afterward.",
      successMessage: "Your password has been updated successfully.",
      loginNow: "Sign in now",
      tokenLabel: "Reset token",
      tokenPlaceholder: "Token from the reset link",
      newPasswordLabel: "New password (min. 12 characters)",
      confirmPasswordLabel: "Confirm password",
      errPasswordLength: "New password must be at least 12 characters long.",
      errPasswordMismatch: "Passwords do not match.",
      submit: "Save password",
      submitting: "Saving...",
      errorFallback: "Password reset failed.",
    },
    admin: {
      createTitle: "Create invite link",
      createSubtitle:
        "Single-use links are stored hashed only and displayed once.",
      inviteOnlyBadge: "INVITE-ONLY",
      labelInput: "Name / Note (e.g. Max)",
      labelPlaceholder: "e.g. Mom",
      allowedEmailInput: "Email lock (optional)",
      allowedEmailPlaceholder: "optional@example.com",
      roleLabel: "Role",
      roleMember: "Member",
      roleAdmin: "Admin",
      maxUsesLabel: "Max uses",
      expiresHoursLabel: "Validity (hours)",
      createBtn: "Generate invite link",
      creatingBtn: "Creating...",
      createdInvitePrefix: "One-time invite link for",
      copyLinkBtn: "Copy link",
      copyInviteSubject: "Invite link",
      invitesTitle: "Invitations",
      noInvites: "No invitations yet.",
      colNote: "Note",
      colEmailLock: "Email lock",
      colUses: "Uses",
      colExpires: "Expires",
      colStatus: "Status",
      colAction: "Action",
      statusRevoked: "Revoked",
      statusUsed: "Used",
      statusExpired: "Expired",
      statusActive: "Active",
      revokeBtn: "Revoke",
      accountsTitle: "Accounts & Password Reset",
      accountsPrivacyNote:
        "Privacy: Admins see account metadata only — never other users' habit logs or specs.",
      createdResetPrefix: "One-time password reset link (valid until",
      copyResetSubject: "Reset link",
      colName: "Name",
      colUsername: "Username",
      colRole: "Role",
      colActions: "Actions",
      statusUserActive: "Active",
      statusUserDisabled: "Disabled",
      createResetBtn: "Generate reset link",
      deactivateBtn: "Disable",
      activateBtn: "Enable",
      copiedSuffix: "copied to clipboard.",
      copyFailed: "Unable to copy — please select manually.",
      errCreateInviteFailed: "Could not create invitation.",
      errCreateResetFailed: "Reset link failed.",
    },
  },
  es: {
    common: {
      languageLabel: "Idioma",
      close: "Cerrar",
      cancel: "Cancelar",
      save: "Guardar",
      saving: "Guardando...",
      localeNames: {
        de: "Deutsch",
        en: "English",
        es: "Español",
      },
    },
    guard: {
      checkingSession: "Comprobando sesión...",
    },
    preferences: {
      title: "Perfil y preferencias",
      subtitle: "Ajusta el nombre visible, idioma y zona horaria de tu cuenta.",
      usernameLabel: "Cuenta",
      displayNameLabel: "Nombre visible",
      displayNamePlaceholder: "p. ej. Alex",
      localeLabel: "Idioma",
      timezoneLabel: "Zona horaria (IANA)",
      timezonePlaceholder: "p. ej. Europe/Berlin",
      timezoneHint:
        "Controla el cambio de día, el backfill y los límites de telemetría semanal.",
      detectTimezone: "Usar zona horaria del navegador",
      save: "Guardar cambios",
      saving: "Guardando...",
      cancel: "Cancelar",
      close: "Cerrar preferencias",
      errDisplayNameLength:
        "El nombre visible debe tener entre 2 y 60 caracteres.",
      errInvalidTimezone:
        "Introduce una zona horaria IANA válida (p. ej. Europe/Berlin).",
      errInvalidLocale: "Selecciona un idioma válido.",
      errSaveFailed: "No se pudieron guardar las preferencias.",
    },
    login: {
      title: "Iniciar sesión",
      subtitle: "Acceso privado para amigos y familia invitados.",
      usernameLabel: "Usuario",
      usernamePlaceholder: "p. ej. alex",
      passwordLabel: "Contraseña",
      passwordPlaceholder: "••••••••••••",
      submit: "Iniciar sesión",
      submitting: "Iniciando sesión...",
      invitePrompt: "¿Recibiste un código de invitación?",
      registerLink: "Registrarse con invitación",
      errorFallback: "Error al iniciar sesión.",
    },
    register: {
      title: "Crear cuenta con invitación",
      subtitle:
        "El registro solo está disponible mediante un enlace de invitación válido.",
      checkingInvite: "Comprobando código de invitación...",
      inviteValidPrefix: "Invitación válida:",
      inviteEmailRequiredNote:
        "Esta invitación está vinculada a una dirección de correo específica.",
      inviteInvalid:
        "Este código de invitación no es válido, ha caducado o ya se ha utilizado.",
      inviteCodeLabel: "Código de invitación",
      inviteCodePlaceholder: "Código de tu enlace de invitación",
      usernameLabel: "Usuario",
      usernamePlaceholder: "p. ej. anna",
      displayNameLabel: "Nombre visible",
      displayNamePlaceholder: "p. ej. Anna",
      emailRequiredLabel: "Correo electrónico (obligatorio)",
      emailOptionalLabel: "Correo electrónico (opcional)",
      emailPlaceholder: "nombre@example.com",
      localeLabel: "Idioma",
      passwordLabel: "Contraseña (mín. 12 caracteres)",
      passwordPlaceholder: "Mínimo 12 caracteres",
      confirmPasswordLabel: "Confirmar contraseña",
      confirmPasswordPlaceholder: "Repetir contraseña",
      errPasswordLength: "La contraseña debe tener al menos 12 caracteres.",
      errPasswordMismatch: "Las contraseñas no coinciden.",
      submit: "Crear cuenta y comenzar",
      submitting: "Creando cuenta...",
      alreadyRegistered: "¿Ya estás registrado?",
      loginLink: "Ir a iniciar sesión",
      errorFallback: "Error en el registro.",
    },
    reset: {
      title: "Establecer nueva contraseña",
      subtitle:
        "Usa el enlace de restablecimiento de un solo uso de tu administrador. Todas las sesiones anteriores se cerrarán.",
      successMessage: "Tu contraseña se ha actualizado correctamente.",
      loginNow: "Iniciar sesión ahora",
      tokenLabel: "Token de restablecimiento",
      tokenPlaceholder: "Token del enlace de restablecimiento",
      newPasswordLabel: "Nueva contraseña (mín. 12 caracteres)",
      confirmPasswordLabel: "Confirmar contraseña",
      errPasswordLength:
        "La nueva contraseña debe tener al menos 12 caracteres.",
      errPasswordMismatch: "Las contraseñas no coinciden.",
      submit: "Guardar contraseña",
      submitting: "Guardando...",
      errorFallback: "Error al restablecer la contraseña.",
    },
    admin: {
      createTitle: "Crear enlace de invitación",
      createSubtitle:
        "Los enlaces de un solo uso se almacenan con hash y se muestran una sola vez.",
      inviteOnlyBadge: "INVITE-ONLY",
      labelInput: "Nombre / Nota (p. ej. Max)",
      labelPlaceholder: "p. ej. Mamá",
      allowedEmailInput: "Bloqueo de correo (opcional)",
      allowedEmailPlaceholder: "opcional@example.com",
      roleLabel: "Rol",
      roleMember: "Miembro",
      roleAdmin: "Admin",
      maxUsesLabel: "Usos máx.",
      expiresHoursLabel: "Validez (horas)",
      createBtn: "Generar enlace de invitación",
      creatingBtn: "Creando...",
      createdInvitePrefix: "Enlace de invitación único para",
      copyLinkBtn: "Copiar enlace",
      copyInviteSubject: "Enlace de invitación",
      invitesTitle: "Invitaciones",
      noInvites: "Aún no hay invitaciones.",
      colNote: "Nota",
      colEmailLock: "Correo vinculado",
      colUses: "Usos",
      colExpires: "Caduca",
      colStatus: "Estado",
      colAction: "Acción",
      statusRevoked: "Revocada",
      statusUsed: "Usada",
      statusExpired: "Caducada",
      statusActive: "Activa",
      revokeBtn: "Revocar",
      accountsTitle: "Cuentas y restablecimiento de contraseña",
      accountsPrivacyNote:
        "Privacidad: Los administradores solo ven metadatos de cuenta, nunca registros de hábitos ni especificaciones.",
      createdResetPrefix: "Enlace único de restablecimiento (válido hasta",
      copyResetSubject: "Enlace de restablecimiento",
      colName: "Nombre",
      colUsername: "Usuario",
      colRole: "Rol",
      colActions: "Acciones",
      statusUserActive: "Activa",
      statusUserDisabled: "Desactivada",
      createResetBtn: "Generar enlace de restablecimiento",
      deactivateBtn: "Desactivar",
      activateBtn: "Activar",
      copiedSuffix: "copiado al portapapeles.",
      copyFailed: "No se pudo copiar — selecciona manualmente.",
      errCreateInviteFailed: "No se pudo crear la invitación.",
      errCreateResetFailed: "Error al generar el enlace.",
    },
  },
};

export function getAuthCopy(locale: Locale = "de"): AuthCopy {
  return AUTH_I18N[locale];
}

export const GUEST_LOCALE_STORAGE_KEY = "coherence.guest_locale";
const GUEST_LOCALE_EVENT = "coherence:guest-locale-change";

export function readGuestLocale(): Locale {
  if (typeof window === "undefined") {
    return "de";
  }
  try {
    const raw = window.localStorage.getItem(GUEST_LOCALE_STORAGE_KEY);
    const parsed = LocaleSchema.safeParse(raw);
    return parsed.success ? parsed.data : "de";
  } catch {
    return "de";
  }
}

export function writeGuestLocale(locale: Locale): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(GUEST_LOCALE_STORAGE_KEY, locale);
    window.dispatchEvent(new Event(GUEST_LOCALE_EVENT));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function useGuestLocale(): [Locale, (next: Locale) => void] {
  const [guestLocale, setGuestLocaleState] = useState<Locale>(() =>
    readGuestLocale(),
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const sync = () => {
      setGuestLocaleState(readGuestLocale());
    };
    window.addEventListener("storage", sync);
    window.addEventListener(GUEST_LOCALE_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(GUEST_LOCALE_EVENT, sync);
    };
  }, []);

  const setGuestLocale = useCallback((next: Locale) => {
    writeGuestLocale(next);
    setGuestLocaleState(next);
  }, []);

  return [guestLocale, setGuestLocale];
}

export function useAuthI18n(explicitLocale?: Locale | undefined): {
  locale: Locale;
  copy: AuthCopy;
  guestLocale: Locale;
  setGuestLocale: (next: Locale) => void;
} {
  const { data: user } = useAuthMe();
  const [guestLocale, setGuestLocale] = useGuestLocale();
  const locale: Locale = explicitLocale ?? user?.locale ?? guestLocale;
  return {
    locale,
    copy: getAuthCopy(locale),
    guestLocale,
    setGuestLocale,
  };
}
