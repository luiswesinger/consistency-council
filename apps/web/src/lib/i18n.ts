import type { Locale } from "@coherence/contracts";

export const LOCALE_TAGS: Record<Locale, string> = {
  de: "de-DE",
  en: "en-US",
  es: "es-ES",
};

export interface BaseCopy {
  tabs: {
    today: string;
    week: string;
    coherence: string;
    review: string;
    okrs: string;
  };
  nav: {
    login: string;
    invites: string;
    systemPlan: string;
    systemPlanMenu: string;
    logout: string;
    preferences: string;
    editPreferences: string;
    analytics: string;
    mobileInvitesBtn: string;
    backToToday: string;
    systemGuide: string;
  };
  theme: {
    label: string;
    dark: string;
    light: string;
    system: string;
  };
  mobile: {
    loggingModeBadge: string;
    desktopOnlyTitle: string;
    desktopOnlySubtitle: string;
    backToLogging: string;
    iosInstallTitle: string;
    iosInstallHint: string;
    iosInstallDismiss: string;
  };
  stubNotice: string;
}

export const BASE_I18N: Record<Locale, BaseCopy> = {
  de: {
    tabs: {
      today: "Heute",
      week: "Woche",
      coherence: "Kohärenz",
      review: "Review",
      okrs: "OKRs",
    },
    nav: {
      login: "Anmelden",
      invites: "System",
      systemPlan: "System / Plan",
      systemPlanMenu: "System- & Planungsmenü",
      logout: "Abmelden",
      preferences: "Einstellungen",
      editPreferences: "Profil & Einstellungen öffnen",
      analytics: "Analytics",
      mobileInvitesBtn: "Einladungslink erstellen",
      backToToday: "Zurück zu Heute",
      systemGuide: "So funktioniert das System",
    },
    theme: {
      label: "Darstellung",
      dark: "Dunkel",
      light: "Hell",
      system: "System",
    },
    mobile: {
      loggingModeBadge: "Logging",
      desktopOnlyTitle: "Am Laptop oder Desktop öffnen",
      desktopOnlySubtitle:
        "Auf dem iPhone ist Consistency Council auf schnelles tägliches Logging, Analytics und Wochenreviews fokussiert. Wochenplan, Kohärenzbaum und OKRs stehen am Laptop bereit.",
      backToLogging: "Zurück zum täglichen Logging",
      iosInstallTitle: "Tipp: Als Home-App installieren",
      iosInstallHint:
        "Tippe unten in Safari auf Teilen (□↑) und wähle „Zum Home-Bildschirm“, für schnellen Vollbild-Zugriff.",
      iosInstallDismiss: "Hinweis ausblenden",
    },
    stubNotice:
      "Modul-Grundgerüst aktiv. Feature-Implementierung folgt im zugewiesenen Git-Worktree.",
  },
  en: {
    tabs: {
      today: "Today",
      week: "Week",
      coherence: "Coherence",
      review: "Review",
      okrs: "OKRs",
    },
    nav: {
      login: "Sign In",
      invites: "System",
      systemPlan: "System / Plan",
      systemPlanMenu: "System & Plan menu",
      logout: "Sign Out",
      preferences: "Preferences",
      editPreferences: "Open profile & preferences",
      analytics: "Analytics",
      mobileInvitesBtn: "Create invite link",
      backToToday: "Back to Today",
      systemGuide: "How the system works",
    },
    theme: {
      label: "Appearance",
      dark: "Dark",
      light: "Light",
      system: "System",
    },
    mobile: {
      loggingModeBadge: "Logging",
      desktopOnlyTitle: "Best viewed on Laptop or Desktop",
      desktopOnlySubtitle:
        "On iPhone, Consistency Council focuses on fast daily habit logging, quick analytics, and weekly reviews. Week Schedule, Coherence Tree, and OKRs are available on desktop.",
      backToLogging: "Back to Daily Logging",
      iosInstallTitle: "Tip: Add to Home Screen",
      iosInstallHint:
        "Tap Share (□↑) in Safari and choose “Add to Home Screen” for instant app-like logging.",
      iosInstallDismiss: "Dismiss tip",
    },
    stubNotice:
      "Module scaffold active. Feature implementation follows in the assigned Git worktree.",
  },
  es: {
    tabs: {
      today: "Hoy",
      week: "Semana",
      coherence: "Coherencia",
      review: "Revisión",
      okrs: "OKRs",
    },
    nav: {
      login: "Iniciar Sesión",
      invites: "Sistema",
      systemPlan: "Sistema / Plan",
      systemPlanMenu: "Menú de Sistema y Plan",
      logout: "Cerrar sesión",
      preferences: "Preferencias",
      editPreferences: "Abrir perfil y preferencias",
      analytics: "Analítica",
      mobileInvitesBtn: "Crear invitación",
      backToToday: "Volver a Hoy",
      systemGuide: "Cómo funciona el sistema",
    },
    theme: {
      label: "Apariencia",
      dark: "Oscuro",
      light: "Claro",
      system: "Sistema",
    },
    mobile: {
      loggingModeBadge: "Registro",
      desktopOnlyTitle: "Abrir en portátil o escritorio",
      desktopOnlySubtitle:
        "En iPhone, Consistency Council se centra en el registro diario rápido, analíticas y revisiones semanales. Semana, Coherencia y OKRs están disponibles en escritorio.",
      backToLogging: "Volver al registro diario",
      iosInstallTitle: "Consejo: Añadir a inicio",
      iosInstallHint:
        "Pulsa Compartir (□↑) en Safari y selecciona «Añadir a pantalla de inicio» para acceso directo.",
      iosInstallDismiss: "Ocultar aviso",
    },
    stubNotice:
      "Estructura del módulo activa. La implementación sigue en el Git worktree asignado.",
  },
};

export function getBaseCopy(locale: Locale = "en"): BaseCopy {
  return BASE_I18N[locale];
}
