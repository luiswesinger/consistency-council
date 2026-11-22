import type { Locale } from "@coherence/contracts";

export const LOCALE_TAGS: Record<Locale, string> = {
  de: "de-DE",
  en: "en-US",
  es: "es-ES",
};

export const BASE_I18N: Record<
  Locale,
  {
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
    };
    stubNotice: string;
  }
> = {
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
      invites: "Einladungen",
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
      invites: "Invites",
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
      invites: "Invitaciones",
    },
    stubNotice:
      "Estructura del módulo activa. La implementación sigue en el Git worktree asignado.",
  },
};
