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
    themeLabel: string;
    themeHint: string;
    themeDark: string;
    themeLight: string;
    themeSystem: string;
    openAdminSystem: string;
    openAdminInvites: string;
    openWeeklyReview: string;
    openWeeklyReviewHint: string;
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
    advancedModeLabel: string;
    advancedModeHint: string;
    helpHintsLabel: string;
    helpHintsHint: string;
    openSystemGuide: string;
    openSystemGuideHint: string;
    backupSectionTitle: string;
    backupExportBtn: string;
    backupExportingBtn: string;
    backupImportBtn: string;
    backupImportingBtn: string;
    backupExportSuccess: string;
    backupImportSuccess: string;
    backupConfirmReplaceTitle: string;
    backupConfirmReplaceBody: string;
    backupConfirmBtn: string;
    backupCancelBtn: string;
    backupError: string;
    referralsTitle: string;
    referralsHint: string;
    referralsRemainingSuffix: string;
    referralsDisabledNote: string;
    referralsLabelPlaceholder: string;
    referralsCreateBtn: string;
    referralsCreatingBtn: string;
    referralsCopyBtn: string;
    referralsShareBtn: string;
    referralsCopiedMsg: string;
    referralsCopyFailed: string;
    referralsRevokeBtn: string;
    referralsStatusActive: string;
    referralsStatusUsed: string;
    referralsStatusExpired: string;
    referralsStatusRevoked: string;
    referralsQuotaExhausted: string;
    referralsRequestMoreBtn: string;
    referralsRequestingMoreBtn: string;
    referralsRequestPending: string;
    referralsExpiry24h: string;
    referralsExpiry7d: string;
    referralsExpiry30d: string;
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
    forgotPasswordHint: string;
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
    changeInviteCodeBtn: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    usernameHint: string;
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
    dashboardTitle: string;
    dashboardSubtitle: string;
    tabOverview: string;
    tabUsers: string;
    tabInvites: string;
    tabSettings: string;
    kpiAccounts: string;
    kpiSessions: string;
    kpiInvites: string;
    kpiStorage: string;
    systemInfoTitle: string;
    cleanupSessionsBtn: string;
    cleanupSessionsDone: string;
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
    maxUsesHint: string;
    validityLabel: string;
    validityPermanent: string;
    validity24h: string;
    validity7d: string;
    validity30d: string;
    expiresPermanentBadge: string;
    createBtn: string;
    creatingBtn: string;
    createdInvitePrefix: string;
    copyLinkBtn: string;
    shareLinkBtn: string;
    backToTodayBtn: string;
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
    searchUsersPlaceholder: string;
    filterAll: string;
    createdResetPrefix: string;
    copyResetSubject: string;
    colName: string;
    colUsername: string;
    colRole: string;
    colSessions: string;
    colLastSeen: string;
    colInviteQuota: string;
    colActions: string;
    quotaUnlimitedBadge: string;
    quotaDecreaseAria: string;
    quotaIncreaseAria: string;
    quotaRequestedBadge: string;
    quotaApprovePlusTwo: string;
    quotaDismissRequestAria: string;
    statusUserActive: string;
    statusUserDisabled: string;
    createResetBtn: string;
    forceLogoutBtn: string;
    forceLogoutDone: string;
    deactivateBtn: string;
    activateBtn: string;
    deleteUserBtn: string;
    deleteUserConfirmTitle: string;
    deleteUserConfirmBody: string;
    deleteUserConfirmBtn: string;
    settingsTitle: string;
    settingsSubtitle: string;
    settingRegistrationLabel: string;
    settingRegistrationHint: string;
    settingMaxAccountsLabel: string;
    settingMaxAccountsPlaceholder: string;
    settingDefaultLocaleLabel: string;
    settingDefaultTimezoneLabel: string;
    settingSessionTtlLabel: string;
    settingDefaultInviteQuotaLabel: string;
    settingDefaultInviteQuotaHint: string;
    settingBannerLabel: string;
    settingBannerPlaceholder: string;
    settingsSaved: string;
    copiedSuffix: string;
    copyFailed: string;
    errCreateInviteFailed: string;
    errCreateResetFailed: string;
    errActionFailed: string;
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
      themeLabel: "Darstellung",
      themeHint: "Wird lokal für dieses Gerät gespeichert (Standard: Dunkel).",
      themeDark: "Dunkel",
      themeLight: "Hell",
      themeSystem: "System",
      openAdminSystem: "System-Dashboard öffnen",
      openAdminInvites: "Einladungslink erstellen",
      openWeeklyReview: "Wochenreview öffnen",
      openWeeklyReviewHint:
        "Wöchentliche Auswertung, Root-Cause-Analyse & Reports",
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
      advancedModeLabel: "Erweiterter Modus (Superuser)",
      advancedModeHint:
        "Zeigt System / Plan (Wochenplan, Kohärenzbaum, OKRs), Habit-Details, Patch-Historie und Zusatz-Metriken.",
      helpHintsLabel: "Erklär-Hinweise anzeigen",
      helpHintsHint:
        "Blendet kleine (i)-Hilfen neben Fachbegriffen wie MVE, 70-%-Regel oder Invarianten ein.",
      openSystemGuide: "So funktioniert das System (60 Sek.)",
      openSystemGuideHint:
        "5 Ebenen der Vertikalen Kohärenz, MVE, 70-%-Regel & Superuser-Modus kurz erklärt.",
      backupSectionTitle: "Daten & Backup",
      backupExportBtn: "JSON-Backup exportieren",
      backupExportingBtn: "Exportiere...",
      backupImportBtn: "JSON / YAML importieren",
      backupImportingBtn: "Importiere...",
      backupExportSuccess: "Backup wurde heruntergeladen.",
      backupImportSuccess: "Import erfolgreich durchgeführt.",
      backupConfirmReplaceTitle: "Alle bestehenden Daten ersetzen?",
      backupConfirmReplaceBody:
        "Dieser Import ersetzt deine aktuelle Spezifikation, Tageslogs und Reviews.",
      backupConfirmBtn: "Ersetzen & importieren",
      backupCancelBtn: "Abbrechen",
      backupError: "Backup-Aktion fehlgeschlagen.",
      referralsTitle: "Freunde einladen",
      referralsHint: "Einmal-Links für Mitglieder (Standard: 2)",
      referralsRemainingSuffix: "verfügbar",
      referralsDisabledNote: "Registrierungen sind aktuell vom Admin pausiert.",
      referralsLabelPlaceholder: "Name / Notiz (z. B. Lukas)",
      referralsCreateBtn: "Link erstellen",
      referralsCreatingBtn: "Erstelle...",
      referralsCopyBtn: "Kopieren",
      referralsShareBtn: "Teilen",
      referralsCopiedMsg: "Einladungslink kopiert.",
      referralsCopyFailed: "Kopieren fehlgeschlagen — bitte manuell markieren.",
      referralsRevokeBtn: "Widerrufen",
      referralsStatusActive: "Aktiv",
      referralsStatusUsed: "Eingelöst",
      referralsStatusExpired: "Abgelaufen",
      referralsStatusRevoked: "Widerrufen",
      referralsQuotaExhausted: "Kontingent ausgeschöpft",
      referralsRequestMoreBtn: "Mehr Links anfragen",
      referralsRequestingMoreBtn: "Anfrage senden...",
      referralsRequestPending: "Anfrage beim Admin offen",
      referralsExpiry24h: "24h",
      referralsExpiry7d: "7T",
      referralsExpiry30d: "30T",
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
      forgotPasswordHint:
        "Passwort vergessen? Bitte deinen Administrator um einen einmaligen Reset-Link.",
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
      changeInviteCodeBtn: "Ändern",
      usernameLabel: "Benutzername",
      usernamePlaceholder: "z. B. anna",
      usernameHint:
        "Dient zur Anmeldung und als Anzeigename (später änderbar).",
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
      dashboardTitle: "System-Dashboard & Administration",
      dashboardSubtitle:
        "Zentrale Steuerung für Accounts, Sessions, Einladungen und globale Server-Einstellungen.",
      tabOverview: "Übersicht & System",
      tabUsers: "Benutzerverwaltung",
      tabInvites: "Einladungen",
      tabSettings: "System-Einstellungen",
      kpiAccounts: "Accounts",
      kpiSessions: "Aktive Sessions",
      kpiInvites: "Aktive Einladungen",
      kpiStorage: "Datenbank & Speicher",
      systemInfoTitle: "Server-Telemetrie & Datenschutz-Garantie",
      cleanupSessionsBtn: "Abgelaufene Sessions aufräumen",
      cleanupSessionsDone: "abgelaufene Session(s) entfernt.",
      createTitle: "Einladungslink erstellen",
      createSubtitle:
        "Einladungslinks werden nur gehasht gespeichert und einmalig im Klartext angezeigt.",
      inviteOnlyBadge: "INVITE-ONLY",
      labelInput: "Name / Notiz (z. B. Max)",
      labelPlaceholder: "z. B. Mama",
      allowedEmailInput: "E-Mail-Bindung (optional)",
      allowedEmailPlaceholder: "optional@example.com",
      roleLabel: "Rolle",
      roleMember: "Member",
      roleAdmin: "Admin",
      maxUsesLabel: "Max. Nutzungen pro Link",
      maxUsesHint:
        "1 = Einmal-Link für 1 Person · >1 = Gruppen-Link (mehrfach einlösbar)",
      validityLabel: "Gültigkeit",
      validityPermanent: "Unbegrenzt (dauerhaft)",
      validity24h: "24 Std.",
      validity7d: "7 Tage",
      validity30d: "30 Tage",
      expiresPermanentBadge: "Dauerhaft",
      createBtn: "Einladungslink generieren",
      creatingBtn: "Erstelle...",
      createdInvitePrefix: "Einladungslink für",
      copyLinkBtn: "Link kopieren",
      shareLinkBtn: "Link teilen",
      backToTodayBtn: "Zurück zu Heute",
      copyInviteSubject: "Einladungslink",
      invitesTitle: "Einladungen",
      noInvites: "Noch keine Einladungen.",
      colNote: "Notiz",
      colEmailLock: "E-Mail-Lock",
      colUses: "Nutzung",
      colExpires: "Gültigkeit",
      colStatus: "Status",
      colAction: "Aktion",
      statusRevoked: "Widerrufen",
      statusUsed: "Eingelöst",
      statusExpired: "Abgelaufen",
      statusActive: "Aktiv",
      revokeBtn: "Widerrufen",
      accountsTitle: "Benutzerverwaltung & Passwort-Reset",
      accountsPrivacyNote:
        "Datenschutz: Admins sehen ausschließlich Account- & Session-Metadaten, niemals fremde Habit-Logs, Notizen oder Specs.",
      searchUsersPlaceholder: "Nach Name, @username oder E-Mail suchen...",
      filterAll: "Alle",
      createdResetPrefix: "Einmaliger Passwort-Reset-Link (gültig bis",
      copyResetSubject: "Reset-Link",
      colName: "Name",
      colUsername: "Username",
      colRole: "Rolle",
      colSessions: "Sessions",
      colLastSeen: "Zuletzt aktiv",
      colInviteQuota: "Referral-Kontingent",
      colActions: "Aktionen",
      quotaUnlimitedBadge: "∞ Admin",
      quotaDecreaseAria: "Kontingent verringern",
      quotaIncreaseAria: "Kontingent erhöhen",
      quotaRequestedBadge: "Mehr angefragt",
      quotaApprovePlusTwo: "+2 freigeben",
      quotaDismissRequestAria: "Anfrage schließen",
      statusUserActive: "Aktiv",
      statusUserDisabled: "Deaktiviert",
      createResetBtn: "Reset-Link",
      forceLogoutBtn: "Abmelden",
      forceLogoutDone: "Session(s) beendet.",
      deactivateBtn: "Deaktivieren",
      activateBtn: "Aktivieren",
      deleteUserBtn: "Löschen",
      deleteUserConfirmTitle: "Account endgültig löschen?",
      deleteUserConfirmBody:
        "Alle Daten dieses Accounts (Sessions, System-Spec, Habit-Logs und Reviews) werden unwiderruflich gelöscht.",
      deleteUserConfirmBtn: "Endgültig löschen",
      settingsTitle: "Globale System-Einstellungen",
      settingsSubtitle:
        "Steuere Registrierung, Account-Limits, Standardwerte und optionale Hinweisbanner für den gesamten Server.",
      settingRegistrationLabel: "Neue Registrierungen erlauben",
      settingRegistrationHint:
        "Wenn deaktiviert, sind auch aktive Einladungslinks vorübergehend gesperrt.",
      settingMaxAccountsLabel: "Max. Accounts auf dem Server (optional)",
      settingMaxAccountsPlaceholder: "Leer lassen = unbegrenzt",
      settingDefaultLocaleLabel: "Standard-Sprache neuer Accounts",
      settingDefaultTimezoneLabel: "Standard-Zeitzone (IANA)",
      settingSessionTtlLabel: "Session-Laufzeit (Tage)",
      settingDefaultInviteQuotaLabel: "Standard-Referral-Links pro neuem User",
      settingDefaultInviteQuotaHint:
        "0 deaktiviert Self-Service-Referrals für neue Accounts (Standard: 2).",
      settingBannerLabel: "System-Hinweisbanner (optional)",
      settingBannerPlaceholder:
        "z. B. Wartung am Sonntag um 03:00 Uhr (leer = kein Banner)",
      settingsSaved: "System-Einstellungen gespeichert.",
      copiedSuffix: "in Zwischenablage kopiert.",
      copyFailed: "Kopieren nicht möglich – bitte manuell markieren.",
      errCreateInviteFailed: "Einladung konnte nicht erstellt werden.",
      errCreateResetFailed: "Reset-Link fehlgeschlagen.",
      errActionFailed: "Aktion fehlgeschlagen.",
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
      themeLabel: "Appearance",
      themeHint: "Saved locally on this device (default: Dark).",
      themeDark: "Dark",
      themeLight: "Light",
      themeSystem: "System",
      openAdminSystem: "Open System Dashboard",
      openAdminInvites: "Create Invite Link",
      openWeeklyReview: "Open Weekly Review",
      openWeeklyReviewHint:
        "Weekly scorecard, root-cause diagnostics & reports",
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
      advancedModeLabel: "Advanced Mode (Superuser)",
      advancedModeHint:
        "Shows System / Plan (Week Schedule, Coherence Tree, OKRs), habit codes, patch lifecycle, and extra analytics.",
      helpHintsLabel: "Show concept explanations",
      helpHintsHint:
        "Shows subtle (i) info buttons next to concepts like MVE, 70% Rule, or Invariants.",
      openSystemGuide: "How the system works (60 sec)",
      openSystemGuideHint:
        "5 Layers of Vertical Coherence, MVE, 70% rule & Superuser mode explained simply.",
      backupSectionTitle: "Data & Backup",
      backupExportBtn: "Export JSON backup",
      backupExportingBtn: "Exporting...",
      backupImportBtn: "Import JSON / YAML",
      backupImportingBtn: "Importing...",
      backupExportSuccess: "Backup download started.",
      backupImportSuccess: "Backup imported successfully.",
      backupConfirmReplaceTitle: "Replace all existing workspace data?",
      backupConfirmReplaceBody:
        "This import will replace your current spec, daily logs, and weekly reviews.",
      backupConfirmBtn: "Replace & Import",
      backupCancelBtn: "Cancel",
      backupError: "Backup operation failed.",
      referralsTitle: "Invite friends",
      referralsHint: "Single-use member links (default: 2)",
      referralsRemainingSuffix: "available",
      referralsDisabledNote:
        "Registrations are currently paused by an administrator.",
      referralsLabelPlaceholder: "Name / Note (e.g. Alex)",
      referralsCreateBtn: "Create link",
      referralsCreatingBtn: "Creating...",
      referralsCopyBtn: "Copy",
      referralsShareBtn: "Share",
      referralsCopiedMsg: "Invite link copied.",
      referralsCopyFailed: "Copy failed — please select manually.",
      referralsRevokeBtn: "Revoke",
      referralsStatusActive: "Active",
      referralsStatusUsed: "Used",
      referralsStatusExpired: "Expired",
      referralsStatusRevoked: "Revoked",
      referralsQuotaExhausted: "Invite limit reached",
      referralsRequestMoreBtn: "Request more links",
      referralsRequestingMoreBtn: "Requesting...",
      referralsRequestPending: "Request pending admin approval",
      referralsExpiry24h: "24h",
      referralsExpiry7d: "7d",
      referralsExpiry30d: "30d",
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
      forgotPasswordHint:
        "Forgot your password? Ask your workspace admin for a one-time reset link.",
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
      changeInviteCodeBtn: "Change",
      usernameLabel: "Username",
      usernamePlaceholder: "e.g. anna",
      usernameHint:
        "Used for sign-in and as your display name (editable later).",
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
      dashboardTitle: "System Dashboard & Administration",
      dashboardSubtitle:
        "Central control for accounts, sessions, invitations, and global server settings.",
      tabOverview: "Overview & System",
      tabUsers: "User Management",
      tabInvites: "Invitations",
      tabSettings: "System Settings",
      kpiAccounts: "Accounts",
      kpiSessions: "Active Sessions",
      kpiInvites: "Active Invites",
      kpiStorage: "Database & Storage",
      systemInfoTitle: "Server Telemetry & Privacy Guarantee",
      cleanupSessionsBtn: "Clean up expired sessions",
      cleanupSessionsDone: "expired session(s) removed.",
      createTitle: "Create invite link",
      createSubtitle:
        "Invite links are stored hashed only and displayed in plaintext once.",
      inviteOnlyBadge: "INVITE-ONLY",
      labelInput: "Name / Note (e.g. Max)",
      labelPlaceholder: "e.g. Mom",
      allowedEmailInput: "Email lock (optional)",
      allowedEmailPlaceholder: "optional@example.com",
      roleLabel: "Role",
      roleMember: "Member",
      roleAdmin: "Admin",
      maxUsesLabel: "Max uses per link",
      maxUsesHint:
        "1 = personal single-use link · >1 = group link (reusable up to N times)",
      validityLabel: "Validity",
      validityPermanent: "Unlimited (permanent)",
      validity24h: "24h",
      validity7d: "7 days",
      validity30d: "30 days",
      expiresPermanentBadge: "Permanent",
      createBtn: "Generate invite link",
      creatingBtn: "Creating...",
      createdInvitePrefix: "Invite link for",
      copyLinkBtn: "Copy link",
      shareLinkBtn: "Share link",
      backToTodayBtn: "Back to Today",
      copyInviteSubject: "Invite link",
      invitesTitle: "Invitations",
      noInvites: "No invitations yet.",
      colNote: "Note",
      colEmailLock: "Email lock",
      colUses: "Uses",
      colExpires: "Validity",
      colStatus: "Status",
      colAction: "Action",
      statusRevoked: "Revoked",
      statusUsed: "Used",
      statusExpired: "Expired",
      statusActive: "Active",
      revokeBtn: "Revoke",
      accountsTitle: "User Management & Password Reset",
      accountsPrivacyNote:
        "Privacy: Admins see account & session metadata only — never other users' habit logs, notes, or specs.",
      searchUsersPlaceholder: "Search by name, @username, or email...",
      filterAll: "All",
      createdResetPrefix: "One-time password reset link (valid until",
      copyResetSubject: "Reset link",
      colName: "Name",
      colUsername: "Username",
      colRole: "Role",
      colSessions: "Sessions",
      colLastSeen: "Last active",
      colInviteQuota: "Invite quota",
      colActions: "Actions",
      quotaUnlimitedBadge: "∞ Admin",
      quotaDecreaseAria: "Decrease invite quota",
      quotaIncreaseAria: "Increase invite quota",
      quotaRequestedBadge: "Requested more",
      quotaApprovePlusTwo: "+2 approve",
      quotaDismissRequestAria: "Dismiss request",
      statusUserActive: "Active",
      statusUserDisabled: "Disabled",
      createResetBtn: "Reset link",
      forceLogoutBtn: "Force logout",
      forceLogoutDone: "session(s) revoked.",
      deactivateBtn: "Disable",
      activateBtn: "Enable",
      deleteUserBtn: "Delete",
      deleteUserConfirmTitle: "Permanently delete account?",
      deleteUserConfirmBody:
        "All data belonging to this account (sessions, system spec, habit logs, and reviews) will be permanently deleted.",
      deleteUserConfirmBtn: "Delete permanently",
      settingsTitle: "Global System Settings",
      settingsSubtitle:
        "Control registrations, account caps, defaults, and optional announcement banners server-wide.",
      settingRegistrationLabel: "Allow new registrations",
      settingRegistrationHint:
        "When disabled, even active invite links are temporarily blocked.",
      settingMaxAccountsLabel: "Max accounts on server (optional)",
      settingMaxAccountsPlaceholder: "Leave empty = unlimited",
      settingDefaultLocaleLabel: "Default language for new accounts",
      settingDefaultTimezoneLabel: "Default timezone (IANA)",
      settingSessionTtlLabel: "Session lifetime (days)",
      settingDefaultInviteQuotaLabel: "Default referral links per new user",
      settingDefaultInviteQuotaHint:
        "Set to 0 to disable self-service referrals for new accounts (default: 2).",
      settingBannerLabel: "System announcement banner (optional)",
      settingBannerPlaceholder:
        "e.g. Scheduled maintenance on Sunday 03:00 UTC (empty = hidden)",
      settingsSaved: "System settings saved.",
      copiedSuffix: "copied to clipboard.",
      copyFailed: "Unable to copy — please select manually.",
      errCreateInviteFailed: "Could not create invitation.",
      errCreateResetFailed: "Reset link failed.",
      errActionFailed: "Action failed.",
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
      themeLabel: "Apariencia",
      themeHint: "Guardado en este dispositivo (predeterminado: Oscuro).",
      themeDark: "Oscuro",
      themeLight: "Claro",
      themeSystem: "Sistema",
      openAdminSystem: "Abrir panel del sistema",
      openAdminInvites: "Crear enlace de invitación",
      openWeeklyReview: "Abrir revisión semanal",
      openWeeklyReviewHint: "Resumen semanal, diagnóstico de causas e informes",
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
      advancedModeLabel: "Modo avanzado (Superusuario)",
      advancedModeHint:
        "Muestra Sistema / Plan (Semana, Coherencia, OKRs), códigos técnicos, historial de parches y métricas extra.",
      helpHintsLabel: "Mostrar explicaciones de conceptos",
      helpHintsHint:
        "Muestra botones discretos (i) junto a conceptos como MVE, regla del 70 % o invariantes.",
      openSystemGuide: "Cómo funciona el sistema (60 s)",
      openSystemGuideHint:
        "5 niveles de coherencia vertical, MVE, regla del 70 % y modo superusuario en resumen.",
      backupSectionTitle: "Datos y Copia de Seguridad",
      backupExportBtn: "Exportar copia JSON",
      backupExportingBtn: "Exportando...",
      backupImportBtn: "Importar JSON / YAML",
      backupImportingBtn: "Importando...",
      backupExportSuccess: "Descarga de copia de seguridad iniciada.",
      backupImportSuccess: "Importación completada con éxito.",
      backupConfirmReplaceTitle: "¿Reemplazar todos los datos actuales?",
      backupConfirmReplaceBody:
        "Esta importación reemplazará tu especificación, registros diarios y revisiones semanales.",
      backupConfirmBtn: "Reemplazar e importar",
      backupCancelBtn: "Cancelar",
      backupError: "La operación de copia falló.",
      referralsTitle: "Invitar amigos",
      referralsHint: "Enlaces de un solo uso para miembros (predet.: 2)",
      referralsRemainingSuffix: "disponibles",
      referralsDisabledNote:
        "Los registros están pausados temporalmente por el administrador.",
      referralsLabelPlaceholder: "Nombre / Nota (p. ej. Alex)",
      referralsCreateBtn: "Crear enlace",
      referralsCreatingBtn: "Creando...",
      referralsCopyBtn: "Copiar",
      referralsShareBtn: "Compartir",
      referralsCopiedMsg: "Enlace de invitación copiado.",
      referralsCopyFailed: "Error al copiar — selecciona manualmente.",
      referralsRevokeBtn: "Revocar",
      referralsStatusActive: "Activa",
      referralsStatusUsed: "Usada",
      referralsStatusExpired: "Caducada",
      referralsStatusRevoked: "Revocada",
      referralsQuotaExhausted: "Límite alcanzado",
      referralsRequestMoreBtn: "Solicitar más enlaces",
      referralsRequestingMoreBtn: "Solicitando...",
      referralsRequestPending: "Solicitud pendiente de aprobación",
      referralsExpiry24h: "24h",
      referralsExpiry7d: "7d",
      referralsExpiry30d: "30d",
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
      forgotPasswordHint:
        "¿Olvidaste tu contraseña? Pide a tu administrador un enlace único de restablecimiento.",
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
      changeInviteCodeBtn: "Cambiar",
      usernameLabel: "Usuario",
      usernamePlaceholder: "p. ej. anna",
      usernameHint:
        "Se usa para iniciar sesión y como nombre visible (editable luego).",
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
      dashboardTitle: "Panel del Sistema y Administración",
      dashboardSubtitle:
        "Control central de cuentas, sesiones, invitaciones y ajustes globales del servidor.",
      tabOverview: "Resumen y Sistema",
      tabUsers: "Gestión de usuarios",
      tabInvites: "Invitaciones",
      tabSettings: "Ajustes del sistema",
      kpiAccounts: "Cuentas",
      kpiSessions: "Sesiones activas",
      kpiInvites: "Invitaciones activas",
      kpiStorage: "Base de datos y almacenamiento",
      systemInfoTitle: "Telemetría del servidor y garantía de privacidad",
      cleanupSessionsBtn: "Limpiar sesiones caducadas",
      cleanupSessionsDone: "sesión(es) caducada(s) eliminada(s).",
      createTitle: "Crear enlace de invitación",
      createSubtitle:
        "Los enlaces se almacenan solo con hash y se muestran una sola vez.",
      inviteOnlyBadge: "INVITE-ONLY",
      labelInput: "Nombre / Nota (p. ej. Max)",
      labelPlaceholder: "p. ej. Mamá",
      allowedEmailInput: "Bloqueo de correo (opcional)",
      allowedEmailPlaceholder: "opcional@example.com",
      roleLabel: "Rol",
      roleMember: "Miembro",
      roleAdmin: "Admin",
      maxUsesLabel: "Usos máx. por enlace",
      maxUsesHint:
        "1 = enlace personal de un uso · >1 = enlace grupal (reutilizable)",
      validityLabel: "Validez",
      validityPermanent: "Ilimitada (permanente)",
      validity24h: "24 h",
      validity7d: "7 días",
      validity30d: "30 días",
      expiresPermanentBadge: "Permanente",
      createBtn: "Generar enlace de invitación",
      creatingBtn: "Creando...",
      createdInvitePrefix: "Enlace de invitación para",
      copyLinkBtn: "Copiar enlace",
      shareLinkBtn: "Compartir enlace",
      backToTodayBtn: "Volver a Hoy",
      copyInviteSubject: "Enlace de invitación",
      invitesTitle: "Invitaciones",
      noInvites: "Aún no hay invitaciones.",
      colNote: "Nota",
      colEmailLock: "Correo vinculado",
      colUses: "Usos",
      colExpires: "Validez",
      colStatus: "Estado",
      colAction: "Acción",
      statusRevoked: "Revocada",
      statusUsed: "Usada",
      statusExpired: "Caducada",
      statusActive: "Activa",
      revokeBtn: "Revocar",
      accountsTitle: "Gestión de usuarios y restablecimiento",
      accountsPrivacyNote:
        "Privacidad: Los administradores solo ven metadatos de cuenta y sesión, nunca registros de hábitos, notas ni especificaciones.",
      searchUsersPlaceholder: "Buscar por nombre, @usuario o correo...",
      filterAll: "Todos",
      createdResetPrefix: "Enlace único de restablecimiento (válido hasta",
      copyResetSubject: "Enlace de restablecimiento",
      colName: "Nombre",
      colUsername: "Usuario",
      colRole: "Rol",
      colSessions: "Sesiones",
      colLastSeen: "Última actividad",
      colInviteQuota: "Cuota de enlaces",
      colActions: "Acciones",
      quotaUnlimitedBadge: "∞ Admin",
      quotaDecreaseAria: "Reducir cuota",
      quotaIncreaseAria: "Aumentar cuota",
      quotaRequestedBadge: "Solicitó más",
      quotaApprovePlusTwo: "+2 aprobar",
      quotaDismissRequestAria: "Descartar solicitud",
      statusUserActive: "Activa",
      statusUserDisabled: "Desactivada",
      createResetBtn: "Enlace reset",
      forceLogoutBtn: "Cerrar sesión",
      forceLogoutDone: "sesión(es) revocada(s).",
      deactivateBtn: "Desactivar",
      activateBtn: "Activar",
      deleteUserBtn: "Eliminar",
      deleteUserConfirmTitle: "¿Eliminar cuenta permanentemente?",
      deleteUserConfirmBody:
        "Todos los datos de esta cuenta (sesiones, spec, registros de hábitos y revisiones) se eliminarán de forma irreversible.",
      deleteUserConfirmBtn: "Eliminar permanentemente",
      settingsTitle: "Ajustes globales del sistema",
      settingsSubtitle:
        "Controla registros, límites de cuentas, valores predeterminados y avisos globales.",
      settingRegistrationLabel: "Permitir nuevos registros",
      settingRegistrationHint:
        "Si está desactivado, incluso los enlaces de invitación activos quedarán bloqueados.",
      settingMaxAccountsLabel: "Máximo de cuentas en el servidor (opcional)",
      settingMaxAccountsPlaceholder: "Vacío = ilimitado",
      settingDefaultLocaleLabel: "Idioma predeterminado",
      settingDefaultTimezoneLabel: "Zona horaria predeterminada (IANA)",
      settingSessionTtlLabel: "Duración de sesión (días)",
      settingDefaultInviteQuotaLabel: "Enlaces de invitación por defecto",
      settingDefaultInviteQuotaHint:
        "Usa 0 para desactivar invitaciones de usuarios nuevos (predet.: 2).",
      settingBannerLabel: "Aviso del sistema (opcional)",
      settingBannerPlaceholder:
        "p. ej. Mantenimiento el domingo a las 03:00 (vacío = oculto)",
      settingsSaved: "Ajustes del sistema guardados.",
      copiedSuffix: "copiado al portapapeles.",
      copyFailed: "No se pudo copiar — selecciona manualmente.",
      errCreateInviteFailed: "No se pudo crear la invitación.",
      errCreateResetFailed: "Error al generar el enlace.",
      errActionFailed: "La acción falló.",
    },
  },
};

export function getAuthCopy(locale: Locale = "en"): AuthCopy {
  return AUTH_I18N[locale];
}

export const GUEST_LOCALE_STORAGE_KEY = "coherence.guest_locale";
const GUEST_LOCALE_EVENT = "coherence:guest-locale-change";

export function readGuestLocale(): Locale {
  if (typeof window === "undefined") {
    return "en";
  }
  try {
    const raw = window.localStorage.getItem(GUEST_LOCALE_STORAGE_KEY);
    const parsed = LocaleSchema.safeParse(raw);
    return parsed.success ? parsed.data : "en";
  } catch {
    return "en";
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

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  return {
    locale,
    copy: getAuthCopy(locale),
    guestLocale,
    setGuestLocale,
  };
}
