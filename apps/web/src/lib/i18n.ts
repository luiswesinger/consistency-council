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
    },
    stubNotice:
      "Estructura del módulo activa. La implementación sigue en el Git worktree asignado.",
  },
};

export function getBaseCopy(locale: Locale = "de"): BaseCopy {
  return BASE_I18N[locale];
}
