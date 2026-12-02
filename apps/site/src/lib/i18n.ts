import { type Locale, LocaleSchema } from "@coherence/contracts";
import type {
  PreviewHabitKey,
  PreviewPatchStatus,
  PreviewRootCause,
} from "./preview-engine.js";

export const LOCALE_STORAGE_KEY = "coherence.site.locale";

export const SITE_LOCALES: readonly Locale[] = ["de", "en", "es"] as const;

export const LOCALE_LABELS: Record<Locale, string> = {
  de: "DE",
  en: "EN",
  es: "ES",
};

export interface SiteCopy {
  meta: {
    title: string;
    description: string;
  };
  theme: {
    label: string;
    dark: string;
    light: string;
    system: string;
  };
  localeLabel: string;
  nav: {
    preview: string;
    layers: string;
    laws: string;
    features: string;
    access: string;
    signIn: string;
    menuOpenLabel: string;
    menuCloseLabel: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    ctaPrimary: string;
    ctaSecondary: string;
    ctaSignInPrefix: string;
    ctaSignInLink: string;
    pills: readonly [string, string, string];
    blueprint: {
      headerBadge: string;
      orphansBadge: string;
      nodes: readonly [
        {
          level: string;
          tag: string;
          title: string;
          detail: string;
          tone: "cyan" | "purple" | "ok";
        },
        {
          level: string;
          tag: string;
          title: string;
          detail: string;
          tone: "cyan" | "purple" | "ok";
        },
        {
          level: string;
          tag: string;
          title: string;
          detail: string;
          tone: "cyan" | "purple" | "ok";
        },
        {
          level: string;
          tag: string;
          title: string;
          detail: string;
          tone: "cyan" | "purple" | "ok";
        },
        {
          level: string;
          tag: string;
          title: string;
          detail: string;
          tone: "cyan" | "purple" | "ok";
        },
      ];
      antiGoalChip: {
        label: string;
        status: string;
      };
    };
  };
  preview: {
    eyebrow: string;
    title: string;
    subtitle: string;
    clientOnlyNote: string;
    resetBtn: string;
    tabs: {
      today: string;
      review: string;
      coherence: string;
    };
    summary: {
      todayDone: string;
      weeklyAvg: string;
      antiGoalClean: string;
      antiGoalBreach: string;
    };
    dayLabels: readonly [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    today: {
      actions: {
        full: string;
        mve: string;
        missed: string;
      };
      streakUnit: string;
      targetLabel: string;
      primaryAnchorBadge: string;
      drawerToggle: string;
      triggerLabel: string;
      fullLabel: string;
      mveLabel: string;
      antiGoalTitle: string;
      antiGoalSubtitle: string;
      antiGoalCleanBtn: string;
      antiGoalBreachBtn: string;
    };
    habits: Record<
      PreviewHabitKey,
      {
        title: string;
        domain: string;
        trigger: string;
        fullSpec: string;
        mveSpec: string;
        defaultPatch: string;
        linkedVision: string;
        linkedGoal: string;
        linkedKr: string;
        linkedBlock: string;
      }
    >;
    review: {
      rateTitle: string;
      thresholdLabel: string;
      invariantTitle: string;
      invariantOk: string;
      invariantRisk: string;
      debuggerTitle: string;
      debuggerRequiredBadge: string;
      debuggerHealthyTitle: string;
      debuggerHealthyDesc: string;
      simulateToughWeekBtn: string;
      causeLabel: string;
      patchLabel: string;
      patchPlaceholder: string;
      lifecycleLabel: string;
      advancePatchBtn: string;
      rule70Explainer: string;
      causes: Record<PreviewRootCause, { label: string; hint: string }>;
      patchStatuses: Record<PreviewPatchStatus, string>;
    };
    coherence: {
      scheduleTitle: string;
      scheduleSubtitle: string;
      toggleConflictBtn: string;
      toggleFixBtn: string;
      workoutLabel: string;
      deepWorkLabel: string;
      gapLabel: string;
      conflictAlert: string;
      alignedAlert: string;
      traceTitle: string;
      traceSubtitle: string;
      traceSelectHint: string;
      traceSteps: {
        vision: string;
        okr: string;
        kr: string;
        block: string;
        habit: string;
      };
    };
  };
  layers: {
    eyebrow: string;
    title: string;
    subtitle: string;
    standardBadge: string;
    systemBadge: string;
    antiGoalLabel: string;
    antiGoalTitle: string;
    antiGoalDesc: string;
    items: readonly [
      {
        level: string;
        tag: string;
        title: string;
        summary: string;
        example: string;
        scope: "standard" | "superuser";
        accent: "cyan" | "purple" | "ok";
      },
      {
        level: string;
        tag: string;
        title: string;
        summary: string;
        example: string;
        scope: "standard" | "superuser";
        accent: "cyan" | "purple" | "ok";
      },
      {
        level: string;
        tag: string;
        title: string;
        summary: string;
        example: string;
        scope: "standard" | "superuser";
        accent: "cyan" | "purple" | "ok";
      },
      {
        level: string;
        tag: string;
        title: string;
        summary: string;
        example: string;
        scope: "standard" | "superuser";
        accent: "cyan" | "purple" | "ok";
      },
      {
        level: string;
        tag: string;
        title: string;
        summary: string;
        example: string;
        scope: "standard" | "superuser";
        accent: "cyan" | "purple" | "ok";
      },
    ];
  };
  laws: {
    eyebrow: string;
    title: string;
    subtitle: string;
    items: readonly [
      {
        code: string;
        title: string;
        rule: string;
        why: string;
        badge: string;
      },
      {
        code: string;
        title: string;
        rule: string;
        why: string;
        badge: string;
      },
      {
        code: string;
        title: string;
        rule: string;
        why: string;
        badge: string;
      },
    ];
  };
  features: {
    eyebrow: string;
    title: string;
    subtitle: string;
    items: readonly [
      { tag: string; title: string; body: string },
      { tag: string; title: string; body: string },
      { tag: string; title: string; body: string },
      { tag: string; title: string; body: string },
      { tag: string; title: string; body: string },
      { tag: string; title: string; body: string },
    ];
  };
  access: {
    eyebrow: string;
    title: string;
    subtitle: string;
    steps: readonly [
      { step: string; title: string; body: string },
      { step: string; title: string; body: string },
      { step: string; title: string; body: string },
    ];
    redeem: {
      title: string;
      subtitle: string;
      inputLabel: string;
      inputPlaceholder: string;
      submitBtn: string;
      registerWithoutCodeBtn: string;
      hintDefault: string;
      errorEmpty: string;
      errorInvalid: string;
      needsAppUrlTitle: string;
      needsAppUrlBody: string;
      readyLinkPrefix: string;
    };
    member: {
      title: string;
      subtitle: string;
      ctaBtn: string;
      noUrlHint: string;
      resetNote: string;
    };
  };
  faq: {
    eyebrow: string;
    title: string;
    subtitle: string;
    items: readonly [
      { question: string; answer: string },
      { question: string; answer: string },
      { question: string; answer: string },
      { question: string; answer: string },
      { question: string; answer: string },
    ];
  };
  footer: {
    tagline: string;
    privateBadge: string;
    backToTop: string;
  };
}

export const SITE_COPY: Record<Locale, SiteCopy> = {
  de: {
    meta: {
      title: "Consistency Council — 5-Ebenen-System für vertikale Kohärenz",
      description:
        "Invite-only Multi-User-App, die Prinzipien, Vision, 90-Tage-OKRs, energie-orthogonale Wochen und tägliche Habits mit MVE & 70-%-Debugger verbindet.",
    },
    theme: {
      label: "Darstellung",
      dark: "Dunkel",
      light: "Hell",
      system: "System",
    },
    localeLabel: "Sprache wählen",
    nav: {
      preview: "Live-Vorschau",
      layers: "5 Ebenen",
      laws: "System-Gesetze",
      features: "Plattform",
      access: "Zugang",
      signIn: "Anmelden",
      menuOpenLabel: "Navigation öffnen",
      menuCloseLabel: "Navigation schließen",
    },
    hero: {
      eyebrow: "Private Circle · Vertical Coherence System",
      headline:
        "Jedes tägliche Habit direkt rückwärts bis zu deiner Vision verankert.",
      subheadline:
        "Consistency Council ersetzt isolierte Streak-Counter durch eine strikte 5-Ebenen-Kette: unverhandelbare Invarianten, 90-Tage-Key-Results, energie-orthogonale Wochenblöcke und ehrliche MVE-Check-ins.",
      ctaPrimary: "Einladungscode einlösen",
      ctaSecondary: "System interaktiv testen",
      ctaSignInPrefix: "Bereits Mitglied?",
      ctaSignInLink: "Direkt anmelden",
      pills: [
        "0 Waisen-Tasks",
        "70-%-Weekly-Debugger",
        "Invite-Only · Zero-SMTP",
      ],
      blueprint: {
        headerBadge: "KOHÄRENZ-SPINE · AKTIV",
        orphansBadge: "0 Waisen-Tasks",
        nodes: [
          {
            level: "L1",
            tag: "Ebene 1 · Invariante",
            title: "Physische Basis zuerst",
            detail: "Mindestens 2 Workouts/Woche — auch in Peak-Phasen.",
            tone: "cyan",
          },
          {
            level: "L2",
            tag: "Ebene 2 · Vision",
            title: "Langlebige Energie & tiefer Fokus",
            detail: "Lebensbereiche Gesundheit & Cognitive Craft.",
            tone: "cyan",
          },
          {
            level: "L3",
            tag: "Ebene 3 · 90-Tage-OKR",
            title: "KR 1.1: 36 Kraft-Sessions im Quartal",
            detail: "Jedes Habit zahlt messbar auf genau ein Key Result ein.",
            tone: "purple",
          },
          {
            level: "L4",
            tag: "Ebene 4 · Wochen-Architektur",
            title: "Mo / Mi / Fr 18:00–19:00 · HIGH PHYSICAL",
            detail:
              "≥ 15 Min. Erholungspuffer vor dem nächsten Deep-Work-Block.",
            tone: "purple",
          },
          {
            level: "L5",
            tag: "Ebene 5 · Heute-Check-in",
            title: "Krafttraining · Voll (45m) oder MVE (15m)",
            detail: "Heute geloggt: MVE · Streak bleibt intakt.",
            tone: "ok",
          },
        ],
        antiGoalChip: {
          label: "Anti-Ziel · Kein Doomscrolling nach 22:00",
          status: "Sauber · 6/7 Tage",
        },
      },
    },
    preview: {
      eyebrow: "Interaktive Client-Vorschau · Kein Account nötig",
      title: "Spüre die Mechanik, bevor du einloggst.",
      subtitle:
        "Klicke dich lokal durch tägliches Logging, den 70-%-Debugger und das Energie-Orthogonalitäts-Prüfraster — 100 % clientseitig.",
      clientOnlyNote:
        "Rein lokale Sandbox im Browser · Es werden keine Daten gesendet.",
      resetBtn: "Vorschau zurücksetzen",
      tabs: {
        today: "1. Heute-Check-in",
        review: "2. 70-%-Debugger",
        coherence: "3. Kohärenz & Energie",
      },
      summary: {
        todayDone: "Heute geloggt",
        weeklyAvg: "Wochenschnitt",
        antiGoalClean: "Anti-Ziel: Sauber",
        antiGoalBreach: "Anti-Ziel: Verstoß",
      },
      dayLabels: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
      today: {
        actions: {
          full: "Voll",
          mve: "MVE",
          missed: "Verpasst",
        },
        streakUnit: "Tage Streak",
        targetLabel: "Wochenziel",
        primaryAnchorBadge: "Primäre Invariante",
        drawerToggle: "Trigger & MVE-Regel",
        triggerLabel: "Auslöser",
        fullLabel: "Voll-Version",
        mveLabel: "Minimal-Version (MVE)",
        antiGoalTitle: "Anti-Ziel (Nullsumme)",
        antiGoalSubtitle:
          "Kein passives Social-Media-Scrolling > 20 Min. Mo–Fr nach 22:00",
        antiGoalCleanBtn: "Sauber geblieben",
        antiGoalBreachBtn: "Verstoß loggen",
      },
      habits: {
        strength: {
          title: "Krafttraining & Mobilität",
          domain: "Gesundheit · PHYSICAL / HIGH",
          trigger:
            "Direkt nach Arbeitsende um 17:50 Sporttasche im Flur greifen.",
          fullSpec: "45 Min. strukturiertes Ganzkörpertraining im Studio",
          mveSpec: "15 Min. Liegestütze, Kettlebell-Swings & Mobility zuhause",
          defaultPatch:
            "Trainingskleidung schon morgens im Flur bereitlegen (Friktion senken).",
          linkedVision: "Langlebige Belastbarkeit & Schmerzfreiheit",
          linkedGoal: "O1: Physische Basis stabilisieren",
          linkedKr: "KR 1.1: 36 Kraft-Sessions in 90 Tagen",
          linkedBlock: "Mo / Mi / Fr 18:00–19:00 · HIGH PHYSICAL",
        },
        deepWork: {
          title: "Deep Work Block",
          domain: "Fokus · DEEP_WORK / HIGH",
          trigger:
            "Morgens vor dem ersten Chat-Check Timer auf 75 Min. starten.",
          fullSpec:
            "75 Min. unterbrechungsfreie Konzeption / Code im Fokusmodus",
          mveSpec:
            "20 Min. einen klar abgegrenzten Teil-Pull-Request abschließen",
          defaultPatch:
            "Deep Work auf 08:30 vor das erste Sync verlegen, statt abends zu erzwingen.",
          linkedVision: "Tiefe handwerkliche Souveränität",
          linkedGoal: "O2: Fokus-Kapazität ausbauen",
          linkedKr: "KR 2.1: 45 Deep-Work-Sessions im Quartal",
          linkedBlock: "Di / Do / So 19:30–20:45 · HIGH DEEP_WORK",
        },
        reading: {
          title: "Synthese & Fachlektüre",
          domain: "Lernen · DEEP_WORK / MEDIUM",
          trigger:
            "Nach dem Abendtee Buch auf dem Schreibtisch öffnen (Smartphone im Flur).",
          fullSpec: "30 Min. konzentriertes Lesen inkl. 3 Bullet-Notizen",
          mveSpec: "5 Seiten lesen & 1 Kernaussage festhalten",
          defaultPatch:
            "Buch morgens auf das Kissen legen & Ziel realistisch auf 3x/Woche kalibrieren.",
          linkedVision: "Kontinuierliche Urteilskraft",
          linkedGoal: "O2: Fokus-Kapazität ausbauen",
          linkedKr: "KR 2.2: 6 Fachbücher mit Synthese-Notiz",
          linkedBlock: "Di / Do / Sa / So 21:00–21:30 · MEDIUM READING",
        },
      },
      review: {
        rateTitle: "Live-Wochenauswertung (gekoppelt mit Tab 1)",
        thresholdLabel: "70-%-Schwelle",
        invariantTitle: "Primäre Invariante (Anker)",
        invariantOk: "Anker erfüllt",
        invariantRisk: "Unter Mindestpensum",
        debuggerTitle: "70-%-Weekly-Debugger (Gesetz 5)",
        debuggerRequiredBadge: "Patch erforderlich",
        debuggerHealthyTitle: "Alle Habits liegen bei ≥ 70 %",
        debuggerHealthyDesc:
          "Dank ehrlichem MVE-Puffer liegt diese Woche kein Habit unter der 70-%-Schwelle. Du kannst jederzeit einen Engpass durchspielen:",
        simulateToughWeekBtn: "Stresswoche (< 70 %) simulieren",
        causeLabel: "Ursache diagnostizieren",
        patchLabel: "System-Patch für nächste Woche",
        patchPlaceholder:
          "Konkrete Änderung an Auslöser, Umgebung oder Timing…",
        lifecycleLabel: "Patch-Lifecycle",
        advancePatchBtn: "Nächster Status",
        rule70Explainer:
          "Jedes Habit unter 70 % erzwingt eine strukturelle Ursache statt Selbstvorwürfe.",
        causes: {
          FRICTION: {
            label: "FRICTION (Einstiegshürde)",
            hint: "Vorbereitung oder Umfeld hat den Start unnötig schwer gemacht.",
          },
          ENERGY_COLLISION: {
            label: "ENERGY_COLLISION (Energie)",
            hint: "Block lag energetisch ungünstig direkt nach einem High-Load-Slot.",
          },
          GOAL_CONFLICT: {
            label: "GOAL_CONFLICT (Priorität)",
            hint: "Konkurrierende Termine oder Zielüberladung im Wochenbudget.",
          },
        },
        patchStatuses: {
          OPEN: "OPEN · Geplant",
          APPLIED: "APPLIED · Im Alltag aktiv",
          VERIFIED: "VERIFIED · Quote gestiegen",
        },
      },
      coherence: {
        scheduleTitle: "Energie-Orthogonalität (Gesetz 3)",
        scheduleSubtitle:
          "Prüft in Echtzeit auf Überschneidungen und zu knappe Erholungspuffer (< 15 Min.) zwischen HIGH PHYSICAL und HIGH DEEP_WORK.",
        toggleConflictBtn: "Deep Work auf 19:05 verschieben (5 Min. Puffer)",
        toggleFixBtn: "Erholungspuffer auf 30 Min. (19:30) setzen",
        workoutLabel: "Krafttraining · HIGH PHYSICAL",
        deepWorkLabel: "Deep Work · HIGH DEEP_WORK",
        gapLabel: "Abstand zwischen Blöcken",
        conflictAlert:
          "Verstoß gegen Gesetz 3: Nur 5 Min. nach HIGH PHYSICAL reichen nicht — mindestens 15 Min. Puffer einplanen.",
        alignedAlert:
          "Kalender orthogonal: 30 Min. Erholungspuffer zwischen physischer und kognitiver Spitzenlast.",
        traceTitle: "0 Waisen-Tasks: Kette live inspizieren",
        traceSubtitle:
          "Klicke ein Habit an, um seine lückenlose Herkunft bis zur Vision nachzuverfolgen.",
        traceSelectHint: "Ausgewählte Kette",
        traceSteps: {
          vision: "Vision (L2)",
          okr: "90-Tage-Objective (L3)",
          kr: "Key Result (L3)",
          block: "Wochenblock (L4)",
          habit: "Atomares Habit (L5)",
        },
      },
    },
    layers: {
      eyebrow: "Architektur der Klarheit",
      title: "Fünf vertikale Ebenen — ohne Beschäftigungstherapie.",
      subtitle:
        "Im Alltag loggst du entspannt im fokussierten Standard-Modus (Heute & Review). Darunter hält die 5-Ebenen-Kette jedes Warum stabil — im System-Modus jederzeit anpassbar.",
      standardBadge: "Standard-Modus",
      systemBadge: "System / Plan-Modus",
      antiGoalLabel: "Nullsummen-Schutzschild",
      antiGoalTitle: "Anti-Ziele laufen parallel als täglicher Fokus-Schutz",
      antiGoalDesc:
        "Neben den 5 aufbauenden Ebenen dokumentierst du per einfachem Schalter explizite Grenzen (z. B. kein Late-Night-Scrolling), damit nicht ein Energieräuber die gesamte Woche kippt.",
      items: [
        {
          level: "01",
          tag: "Ebene 1 · Leitplanken",
          title: "Invarianten",
          summary:
            "Unverhandelbare persönliche Grundregeln und ein gewähltes Anker-Habit (Primäre Invariante), das auch unter Stress nicht fällt.",
          example:
            "Beispiel: Mindestens 2x Krafttraining pro Woche — keine Ausnahme.",
          scope: "superuser",
          accent: "cyan",
        },
        {
          level: "02",
          tag: "Ebene 2 · Kompass (1–3 Jahre)",
          title: "Vision je Lebensbereich",
          summary:
            "Qualitativer Horizont pro Lebensbereich, bevor irgendetwas in Zahlen oder Kalenderblöcke gepresst wird.",
          example:
            "Beispiel: Gesundheit & Energie / Tiefe handwerkliche Fokusarbeit.",
          scope: "superuser",
          accent: "cyan",
        },
        {
          level: "03",
          tag: "Ebene 3 · Quartalsetappen",
          title: "90-Tage-OKRs & Key Results",
          summary:
            "Priorisierte Objectives mit konkreten, messbaren Key Results — verknüpft direkt mit deinen täglichen Habits.",
          example:
            "Beispiel: KR 1.1 — 36 strukturierte Trainings im 90-Tage-Zyklus.",
          scope: "superuser",
          accent: "purple",
        },
        {
          level: "04",
          tag: "Ebene 4 · Realitätscheck",
          title: "Wochen-Architektur (15-Min.-Raster)",
          summary:
            "Interaktiver Kalender mit Drag-&-Drop-Zeitblöcken, Energy-Tags (HIGH/MEDIUM/LOW) und Live-Kollisionsprüfung.",
          example:
            "Beispiel: Mo/Mi/Fr 18:00 Krafttraining · Di/Do 19:30 Deep Work.",
          scope: "superuser",
          accent: "purple",
        },
        {
          level: "05",
          tag: "Ebene 5 · Täglicher Kern",
          title: "Atomare Habits mit Voll & MVE",
          summary:
            "In Sekunden vom Handy abhaken: voller Umfang an guten Tagen, ehrliches Minimum Viable Effort (MVE) an vollen Tagen.",
          example:
            "Beispiel: Voll 45 Min. Studio · MVE 15 Min. Kettlebell zuhause.",
          scope: "standard",
          accent: "ok",
        },
      ],
    },
    laws: {
      eyebrow: "Eingebaute System-Gesetze",
      title: "Deterministische Leitplanken statt leerer Motivation.",
      subtitle:
        "Dieselbe reine Validierungs-Engine läuft über ein geteiltes Contract-Paket sowohl im Browser als auch vor jedem Datenbank-Speichern in der API.",
      items: [
        {
          code: "GESETZ 01",
          title: "0 Waisen-Tasks",
          rule: "Kein Objective ohne Vision. Kein Wochenblock und kein Habit ohne gültiges 90-Tage-Key-Result.",
          why: "Verhindert blinden Aktionismus: Jede Routine zeigt jederzeit, welches langfristige Ziel sie trägt.",
          badge: "Graph-Integrität",
        },
        {
          code: "GESETZ 03",
          title: "Energie-Orthogonalität",
          rule: "Keine überlappenden Kalenderblöcke; auf HIGH PHYSICAL darf HIGH DEEP_WORK erst mit mindestens 15 Min. Abstand folgen.",
          why: "Schützt vor Wunschdenken im Wochenplan und verhindert körperlich-mentale Doppelerschöpfung.",
          badge: "Kalender-Schutz",
        },
        {
          code: "GESETZ 05",
          title: "70-%-Weekly-Debugger",
          rule: "Fällt ein Habit im Weekly Review unter 70 %, erzwingt das System Ursache + System-Patch (OPEN → APPLIED → VERIFIED).",
          why: "Perfektion ist unnötig — aber strukturelle Engpässe werden systematisch behoben statt verdrängt.",
          badge: "Feedback-Loop",
        },
      ],
    },
    features: {
      eyebrow: "Technik, Sicherheit & Alltag",
      title: "Gebaut für deinen ruhigen Morgen — nicht für Engagement-Hacks.",
      subtitle:
        "Fokussiert auf schnelles tägliches Logging unterwegs, tiefe Planung am Desktop und echte Datensouveränität.",
      items: [
        {
          tag: "PWA · Mobile-First",
          title: "Schnelles Check-in & iOS-Home-Screen",
          body: "Am Smartphone fokussiert auf Heute, Analytics und Wochenreview — installierbar direkt über den Browser ohne App-Store-Umweg.",
        },
        {
          tag: "Zeitzonen-Logik",
          title: "Ehrlicher Auto-Backfill",
          body: "Ungeloggte Vortage im laufenden Zyklus werden zeitzonenbewusst (IANA) als MISSED nachgetragen und lassen sich jederzeit nachträglich korrigieren.",
        },
        {
          tag: "Zero-SMTP · Auth",
          title: "Invite-Only mit 256-Bit-Tokens",
          body: "Kein offener Public-Signup, kein Mailserver nötig: Admins erstellen zeitlich begrenzte Einladungs- und Einmal-Reset-Links (SHA-256-gehasht in SQLite).",
        },
        {
          tag: "Mandantentrennung",
          title: "Strikte Privatsphäre — auch vor Admins",
          body: "HttpOnly-Session-Cookies, scrypt-Hashing und striktes SQL-Scoping per user_id. Selbst Admins sehen in der Verwaltung niemals deine Habit-Logs oder Notizen.",
        },
        {
          tag: "DE · EN · ES",
          title: "Dreisprachig & Dark / Light / System",
          body: "Vollständige Oberfläche in Deutsch, Englisch und Spanisch sowie flüssiger Wechsel zwischen Dark-, Light- und System-Darstellung.",
        },
        {
          tag: "Portabilität",
          title: "YAML 1.2 Editor, Dry-Run & JSON-Export",
          body: "Eigene Revisions-Historie bei jeder Spec-Änderung, YAML-Dry-Run vor dem Speichern und vollständiger JSON-Export/Import ohne Vendor-Lock-in.",
        },
      ],
    },
    access: {
      eyebrow: "Privat & Invite-Only",
      title: "Zugang über deinen persönlichen Einladungslink.",
      subtitle:
        "Consistency Council läuft als abgeschirmter Circle ohne offene Registrierung. Wenn du eine Einladung erhalten hast, startest du direkt hier.",
      steps: [
        {
          step: "01",
          title: "Einladungslink oder Code erhalten",
          body: "Ein Admin erzeugt einen kryptografischen Einladungslink (optional an deine E-Mail gebunden) und teilt ihn direkt per Messenger.",
        },
        {
          step: "02",
          title: "Account & Zeitzone anlegen",
          body: "Über /register wählst du Benutzernamen, Passwort (≥ 12 Zeichen), Sprache und Zeitzone — sofort mit Starter-System oder eigenem YAML.",
        },
        {
          step: "03",
          title: "Täglich in 20 Sekunden einchecken",
          body: "Als App zum Home-Bildschirm hinzufügen, Voll oder MVE tippen und sonntags im Review mögliche System-Patches schärfen.",
        },
      ],
      redeem: {
        title: "Einladung jetzt einlösen",
        subtitle:
          "Füge deinen kompletten Einladungslink (…/register?code=…) oder nur deinen Code ein.",
        inputLabel: "Einladungscode oder -Link",
        inputPlaceholder:
          "z. B. https://app.example.com/register?code=... oder Code",
        submitBtn: "Zur Registrierung öffnen",
        registerWithoutCodeBtn: "Registrierungsseite öffnen",
        hintDefault:
          "Gültige Links werden ausschließlich lokal geprüft; Codes werden erst beim Registrieren auf dem App-Server verifiziert.",
        errorEmpty:
          "Bitte füge zuerst einen Einladungslink oder Einladungscode ein.",
        errorInvalid:
          "Ungültiges Format. Erlaubt sind vollständige http(s)://…/register?code=… Links oder reine Codes ohne Leerzeichen.",
        needsAppUrlTitle: "Code erkannt — App-Adresse angeben",
        needsAppUrlBody:
          "Dieser statische Build kennt noch keine zentrale VITE_APP_URL. Öffne stattdessen direkt den vollständigen Link deines Admins (?code=…) oder konfiguriere VITE_APP_URL beim Build.",
        readyLinkPrefix: "Bereit für:",
      },
      member: {
        title: "Bereits Mitglied im Circle?",
        subtitle:
          "Melde dich mit deinem Benutzernamen und Passwort direkt in deiner Consistency-Council-Instanz an.",
        ctaBtn: "Zum Login",
        noUrlHint:
          "Hinweis: Für einen direkten Login-Button einfach beim statischen Build VITE_APP_URL=https://deine-domain.de setzen.",
        resetNote:
          "Passwort vergessen? Dein Admin kann dir im System-Bereich jederzeit einen einmaligen 24-Stunden-Reset-Link ohne E-Mail-Server erstellen.",
      },
    },
    faq: {
      eyebrow: "Häufige Fragen",
      title: "Kurz & ehrlich beantwortet.",
      subtitle: "Alles Wichtige rund um Zugang, MVE und Datenschutz.",
      items: [
        {
          question: "Warum gibt es keine offene Registrierung?",
          answer:
            "Consistency Council ist bewusst für private Gruppen, Freunde & Familie oder Self-Hoster gebaut — ohne Tracking-Boilerplate, ohne E-Mail-Server (Zero SMTP) und mit kontrolliertem Invite-Only-Zugang.",
        },
        {
          question: "Was bedeutet MVE (Minimal-Version) konkret?",
          answer:
            "MVE steht für Minimum Viable Effort: Deine kleinste gültige Tagesausführung an stressigen Tagen (z. B. 5 Min. statt 30 Min.). MVE zählt voll für deinen Streak und schützt vor dem Alles-oder-Nichts-Abbruch.",
        },
        {
          question: "Brauche ich eine native App aus dem App Store?",
          answer:
            "Nein. Die Anwendung wird als installierbare Web-App (PWA) ausgeliefert. In Safari (iOS) oder Chrome einfach zum Home-Bildschirm hinzufügen — am Handy erscheint automatisch die fokussierte Logging-Oberfläche.",
        },
        {
          question: "Kann der Admin meine Habits, Notizen oder Reviews lesen?",
          answer:
            "Nein. Admins verwalten ausschließlich Account-Metadaten, Einladungslinks und Passwort-Reset-Links. Sämtliche Specs, Check-ins, Anti-Ziele und System-Patches sind strikt pro user_id isoliert.",
        },
        {
          question: "Wie funktioniert das Passwort-Zurücksetzen ohne E-Mail?",
          answer:
            "Der Admin generiert in der Mitgliederverwaltung ein kryptografisches Einmal-Reset-Token (24 Stunden gültig). Beim Setzen des neuen Passworts werden alle bestehenden Sessions sofort invalidiert.",
        },
      ],
    },
    footer: {
      tagline:
        "Consistency Council — Prinzipien, 90-Tage-OKRs, Wochenarchitektur und tägliche Gewohnheiten aus einem Guss.",
      privateBadge: "Private Invite-Only Edition",
      backToTop: "Nach oben",
    },
  },
  en: {
    meta: {
      title: "Consistency Council — 5-Layer Vertical Coherence System",
      description:
        "Invite-only multi-user system aligning principles, vision, 90-day OKRs, energy-orthogonal weeks, and daily atomic habits with MVE & a 70% weekly debugger.",
    },
    theme: {
      label: "Appearance",
      dark: "Dark",
      light: "Light",
      system: "System",
    },
    localeLabel: "Choose language",
    nav: {
      preview: "Interactive Preview",
      layers: "5 Layers",
      laws: "System Laws",
      features: "Platform",
      access: "Access",
      signIn: "Sign In",
      menuOpenLabel: "Open navigation menu",
      menuCloseLabel: "Close navigation menu",
    },
    hero: {
      eyebrow: "Private Circle · Vertical Coherence System",
      headline:
        "Every daily habit anchored straight back to your long-term vision.",
      subheadline:
        "Consistency Council replaces isolated streak counters with a strict 5-layer chain: non-negotiable invariants, 90-day Key Results, energy-orthogonal weekly blocks, and honest MVE check-ins.",
      ctaPrimary: "Redeem Invite Code",
      ctaSecondary: "Try Interactive Preview",
      ctaSignInPrefix: "Already a member?",
      ctaSignInLink: "Sign in directly",
      pills: [
        "0 Orphan Tasks",
        "70% Weekly Debugger",
        "Invite-Only · Zero SMTP",
      ],
      blueprint: {
        headerBadge: "COHERENCE SPINE · ACTIVE",
        orphansBadge: "0 Orphan Tasks",
        nodes: [
          {
            level: "L1",
            tag: "Layer 1 · Invariant",
            title: "Physical Baseline First",
            detail: "At least 2 workouts per week — even in peak phases.",
            tone: "cyan",
          },
          {
            level: "L2",
            tag: "Layer 2 · Vision",
            title: "Durable Energy & Deep Focus",
            detail: "Life domains Health & Cognitive Craft.",
            tone: "cyan",
          },
          {
            level: "L3",
            tag: "Layer 3 · 90-Day OKR",
            title: "KR 1.1: 36 strength sessions this quarter",
            detail: "Every habit traces up to one explicit Key Result.",
            tone: "purple",
          },
          {
            level: "L4",
            tag: "Layer 4 · Week Architecture",
            title: "Mon / Wed / Fri 18:00–19:00 · HIGH PHYSICAL",
            detail: "≥ 15 min recovery buffer before any HIGH DEEP_WORK block.",
            tone: "purple",
          },
          {
            level: "L5",
            tag: "Layer 5 · Today Check-in",
            title: "Strength Session · Full (45m) or MVE (15m)",
            detail: "Logged today: MVE · Streak preserved.",
            tone: "ok",
          },
        ],
        antiGoalChip: {
          label: "Anti-Goal · No scrolling past 22:00",
          status: "Clean · 6/7 days",
        },
      },
    },
    preview: {
      eyebrow: "Interactive Client Preview · No Account Required",
      title: "Feel the mechanics before you sign in.",
      subtitle:
        "Test daily check-ins, trigger the 70% weekly debugger, and verify Law 3 energy orthogonality — running 100% locally in your browser.",
      clientOnlyNote:
        "Pure client-side sandbox · No network calls or mock logins.",
      resetBtn: "Reset preview",
      tabs: {
        today: "1. Today Check-in",
        review: "2. 70% Debugger",
        coherence: "3. Coherence & Energy",
      },
      summary: {
        todayDone: "Logged today",
        weeklyAvg: "Weekly average",
        antiGoalClean: "Anti-Goal: Clean",
        antiGoalBreach: "Anti-Goal: Breach",
      },
      dayLabels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      today: {
        actions: {
          full: "Full",
          mve: "MVE",
          missed: "Missed",
        },
        streakUnit: "day streak",
        targetLabel: "Weekly target",
        primaryAnchorBadge: "Primary Invariant",
        drawerToggle: "Trigger & MVE rule",
        triggerLabel: "Trigger",
        fullLabel: "Full scope",
        mveLabel: "Minimum Viable Effort (MVE)",
        antiGoalTitle: "Anti-Goal (Zero-Sum)",
        antiGoalSubtitle:
          "No passive social scrolling > 20 min Mon–Fri after 22:00",
        antiGoalCleanBtn: "Kept Clean",
        antiGoalBreachBtn: "Log Breach",
      },
      habits: {
        strength: {
          title: "Strength & Mobility",
          domain: "Health · PHYSICAL / HIGH",
          trigger: "Grab packed gym bag in the hallway right at 17:50.",
          fullSpec: "45 min structured full-body gym session",
          mveSpec: "15 min push-ups, kettlebell swings & mobility at home",
          defaultPatch:
            "Stage workout clothes by the door the night before to lower friction.",
          linkedVision: "Long-term physical resilience & energy",
          linkedGoal: "O1: Stabilize physical baseline",
          linkedKr: "KR 1.1: 36 strength sessions in 90 days",
          linkedBlock: "Mon / Wed / Fri 18:00–19:00 · HIGH PHYSICAL",
        },
        deepWork: {
          title: "Deep Work Block",
          domain: "Focus · DEEP_WORK / HIGH",
          trigger:
            "Start a 75 min timer before opening team chat in the morning.",
          fullSpec: "75 min uninterrupted architecture or coding session",
          mveSpec: "20 min finishing one bounded sub-task cleanly",
          defaultPatch:
            "Move Deep Work slot to 08:30 before first sync instead of late evening.",
          linkedVision: "Deep technical craft & clear thinking",
          linkedGoal: "O2: Expand focused execution capacity",
          linkedKr: "KR 2.1: 45 deep-work sessions this quarter",
          linkedBlock: "Tue / Thu / Sun 19:30–20:45 · HIGH DEEP_WORK",
        },
        reading: {
          title: "Reading & Synthesis",
          domain: "Learning · DEEP_WORK / MEDIUM",
          trigger:
            "Open current book at the desk after evening tea (phone stays out).",
          fullSpec: "30 min focused reading with 3 synthesis bullet notes",
          mveSpec: "Read 5 pages and capture 1 key takeaway",
          defaultPatch:
            "Place book on desk before dinner and recalibrate target to 3x/week.",
          linkedVision: "Compound judgment & synthesis",
          linkedGoal: "O2: Expand focused execution capacity",
          linkedKr: "KR 2.2: Complete 6 technical books with notes",
          linkedBlock: "Tue / Thu / Sat / Sun 21:00–21:30 · MEDIUM READING",
        },
      },
      review: {
        rateTitle: "Live Weekly Telemetry (synced with Tab 1)",
        thresholdLabel: "70% threshold",
        invariantTitle: "Primary Invariant (Anchor)",
        invariantOk: "Anchor satisfied",
        invariantRisk: "Below minimum floor",
        debuggerTitle: "70% Weekly Debugger (Law 5)",
        debuggerRequiredBadge: "Patch required",
        debuggerHealthyTitle: "All habits are at ≥ 70%",
        debuggerHealthyDesc:
          "Thanks to MVE flexibility, no habit fell below 70% this week. You can still simulate a bottleneck to test the debugger:",
        simulateToughWeekBtn: "Simulate tough week (< 70%)",
        causeLabel: "Diagnose root cause",
        patchLabel: "System-Patch for next week",
        patchPlaceholder:
          "Concrete adjustment to trigger, environment, or timing…",
        lifecycleLabel: "Patch lifecycle",
        advancePatchBtn: "Advance status",
        rule70Explainer:
          "Any habit under 70% requires a structural root cause instead of guilt.",
        causes: {
          FRICTION: {
            label: "FRICTION (Setup cost)",
            hint: "Startup steps or environment made starting unnecessarily hard.",
          },
          ENERGY_COLLISION: {
            label: "ENERGY_COLLISION (Fatigue)",
            hint: "Scheduled too close to another high-energy demand.",
          },
          GOAL_CONFLICT: {
            label: "GOAL_CONFLICT (Overload)",
            hint: "Competing commitments or over-scoped weekly target.",
          },
        },
        patchStatuses: {
          OPEN: "OPEN · Planned",
          APPLIED: "APPLIED · Active next week",
          VERIFIED: "VERIFIED · Rate improved",
        },
      },
      coherence: {
        scheduleTitle: "Energy Orthogonality (Law 3)",
        scheduleSubtitle:
          "Validates overlaps and enforces at least a 15-minute recovery buffer after HIGH PHYSICAL before HIGH DEEP_WORK.",
        toggleConflictBtn: "Move Deep Work to 19:05 (5 min gap)",
        toggleFixBtn: "Restore 30 min buffer (19:30)",
        workoutLabel: "Strength · HIGH PHYSICAL",
        deepWorkLabel: "Deep Work · HIGH DEEP_WORK",
        gapLabel: "Recovery gap between blocks",
        conflictAlert:
          "Law 3 violation: Only 5 min after HIGH PHYSICAL leaves insufficient recovery — add ≥ 15 min buffer.",
        alignedAlert:
          "Schedule orthogonal: 30 min recovery buffer separates physical and cognitive peak blocks.",
        traceTitle: "0 Orphan Tasks: Inspect the chain live",
        traceSubtitle:
          "Select a habit to inspect its unbroken vertical lineage up to your vision.",
        traceSelectHint: "Selected lineage",
        traceSteps: {
          vision: "Vision (L2)",
          okr: "90-Day Objective (L3)",
          kr: "Key Result (L3)",
          block: "Weekly Block (L4)",
          habit: "Atomic Habit (L5)",
        },
      },
    },
    layers: {
      eyebrow: "Architecture of Clarity",
      title: "Five vertical layers — zero busywork.",
      subtitle:
        "Day to day, you stay inside focused Standard Mode (Today & Review). Underneath, five connected layers keep the why intact — editable anytime in System Mode.",
      standardBadge: "Standard Mode",
      systemBadge: "System / Plan Mode",
      antiGoalLabel: "Zero-Sum Guardrail",
      antiGoalTitle: "Anti-Goals run alongside the cascade to protect energy",
      antiGoalDesc:
        "Alongside your five constructive layers, a daily Clean/Breach switch tracks energy leaks (like late-night scrolling) before they derail the rest of your week.",
      items: [
        {
          level: "01",
          tag: "Layer 1 · Guardrails",
          title: "Invariants",
          summary:
            "Non-negotiable personal rules plus a single Primary Invariant anchor habit with an explicit weekly minimum floor.",
          example:
            "Example: At least 2 strength sessions/week — no compromise.",
          scope: "superuser",
          accent: "cyan",
        },
        {
          level: "02",
          tag: "Layer 2 · Horizon (1–3 Years)",
          title: "Domain Visions",
          summary:
            "Qualitative direction across life domains before locking anything into numbers or weekly calendar slots.",
          example: "Example: Vitality & Energy / Deep Technical Craft.",
          scope: "superuser",
          accent: "cyan",
        },
        {
          level: "03",
          tag: "Layer 3 · Quarterly Milestones",
          title: "90-Day OKRs & Key Results",
          summary:
            "Prioritized objectives backed by measurable Key Results — linked directly to your weekly schedule and daily habits.",
          example:
            "Example: KR 1.1 — Complete 36 strength sessions in 90 days.",
          scope: "superuser",
          accent: "purple",
        },
        {
          level: "04",
          tag: "Layer 4 · Reality Check",
          title: "Week Architecture (15-min grid)",
          summary:
            "Interactive calendar with drag-and-drop time blocks, energy tags (HIGH/MEDIUM/LOW), and live collision checks.",
          example:
            "Example: Mon/Wed/Fri 18:00 Workout · Tue/Thu 19:30 Deep Work.",
          scope: "superuser",
          accent: "purple",
        },
        {
          level: "05",
          tag: "Layer 5 · Daily Core",
          title: "Atomic Habits with Full & MVE",
          summary:
            "Log in seconds on mobile: Full execution on strong days, honest Minimum Viable Effort (MVE) on hectic days.",
          example: "Example: Full 45m gym · MVE 15m home mobility.",
          scope: "standard",
          accent: "ok",
        },
      ],
    },
    laws: {
      eyebrow: "Built-In System Laws",
      title: "Deterministic guardrails instead of vague willpower.",
      subtitle:
        "The exact same shared contract validator runs interactively in your browser and before every database commit on the server.",
      items: [
        {
          code: "LAW 01",
          title: "0 Orphan Tasks",
          rule: "No Objective without a Vision. No Weekly Block and no Atomic Habit without a valid 90-day Key Result.",
          why: "Eliminates busywork: every daily check-in explains why it exists in the quarter.",
          badge: "Graph Integrity",
        },
        {
          code: "LAW 03",
          title: "Energy Orthogonality",
          rule: "Zero overlapping blocks; HIGH DEEP_WORK requires at least a 15-minute gap after HIGH PHYSICAL.",
          why: "Catches fantasy scheduling early and prevents physical-cognitive burnout.",
          badge: "Calendar Guard",
        },
        {
          code: "LAW 05",
          title: "70% Weekly Debugger",
          rule: "Below 70% completion, Weekly Review requires a root cause plus a concrete System-Patch (OPEN → APPLIED → VERIFIED).",
          why: "Replaces perfectionism with disciplined iteration on triggers and friction.",
          badge: "Feedback Loop",
        },
      ],
    },
    features: {
      eyebrow: "Engineering, Privacy & Daily Flow",
      title: "Built for quiet mornings — never engagement traps.",
      subtitle:
        "Fast daily mobile logging, structured desktop planning, and transparent self-hosted data ownership.",
      items: [
        {
          tag: "PWA · Mobile-First",
          title: "Instant Check-in & Home Screen App",
          body: "On mobile, Consistency Council focuses on Today, Analytics, and Weekly Review — installable directly from Safari or Chrome without an app store.",
        },
        {
          tag: "Timezone-Aware",
          title: "Honest Auto-Backfill",
          body: "Unlogged past days in the current cycle are automatically backfilled as MISSED in your IANA timezone so metrics stay honest (always editable).",
        },
        {
          tag: "Zero SMTP · Auth",
          title: "Invite-Only with 256-Bit Tokens",
          body: "No public signups and no external mail server: admins issue time-bound invite links and one-time reset tokens hashed with SHA-256.",
        },
        {
          tag: "Multi-Tenancy",
          title: "Strict Isolation — Even from Admins",
          body: "HttpOnly cookies, scrypt password hashing, and strict user_id query scoping. Admins only manage accounts and invites — never private logs or notes.",
        },
        {
          tag: "DE · EN · ES",
          title: "Trilingual & Dark / Light / System",
          body: "Complete interface localized in German, English, and Spanish with seamless Dark, Light, and System themes.",
        },
        {
          tag: "Portability",
          title: "YAML 1.2 Editor, Dry-Run & JSON Export",
          body: "Automatic spec revision history on every save, safe YAML dry-runs, and full portable JSON export/import.",
        },
      ],
    },
    access: {
      eyebrow: "Private & Invite-Only",
      title: "Enter with your personal invite link.",
      subtitle:
        "Consistency Council operates as a private circle without open registration. If you received an invite from an admin, you can redeem it right here.",
      steps: [
        {
          step: "01",
          title: "Receive your invite link or code",
          body: "An admin creates a cryptographic invite link (optionally bound to your email) and sends it directly via messenger.",
        },
        {
          step: "02",
          title: "Create account & timezone",
          body: "On /register you pick a username, password (≥ 12 characters), language, and timezone — starting with starter templates or custom YAML.",
        },
        {
          step: "03",
          title: "Log daily in 20 seconds",
          body: "Add to your Home Screen, check off Full or MVE, and use the Sunday review to refine weak spots with System-Patches.",
        },
      ],
      redeem: {
        title: "Redeem an Invite",
        subtitle:
          "Paste your full invite URL (…/register?code=…) or just your invite code.",
        inputLabel: "Invite code or link",
        inputPlaceholder:
          "e.g. https://app.example.com/register?code=... or code",
        submitBtn: "Open Registration",
        registerWithoutCodeBtn: "Open Register Page",
        hintDefault:
          "Link format is validated locally in your browser; actual token validation happens on the app server.",
        errorEmpty: "Please paste an invite link or invite code first.",
        errorInvalid:
          "Invalid format. Paste an http(s)://…/register?code=… link or a clean invite code without spaces.",
        needsAppUrlTitle: "Code recognized — configure app URL",
        needsAppUrlBody:
          "This static build does not yet have VITE_APP_URL set. Open the full /register?code=… URL from your admin directly, or rebuild with VITE_APP_URL.",
        readyLinkPrefix: "Ready for:",
      },
      member: {
        title: "Already part of the circle?",
        subtitle:
          "Sign in with your username and password on your Consistency Council app instance.",
        ctaBtn: "Go to Sign In",
        noUrlHint:
          "Tip: Set VITE_APP_URL=https://your-domain.com when building this static site to enable direct Login links.",
        resetNote:
          "Forgot your password? Your admin can generate a one-time 24h reset link inside System without any email server.",
      },
    },
    faq: {
      eyebrow: "FAQ",
      title: "Clear answers, no fluff.",
      subtitle: "Key details about invites, MVE, privacy, and mobile usage.",
      items: [
        {
          question: "Why is registration invite-only?",
          answer:
            "Consistency Council is designed for trusted circles, friends & family, or self-hosters — keeping noise, spam accounts, and third-party auth dependencies at zero.",
        },
        {
          question: "What does MVE (Minimum Viable Effort) mean?",
          answer:
            "MVE is the smallest valid version of a habit on tough or busy days (for example 5 minutes instead of 30). It still counts toward streaks and stops the all-or-nothing drop-off.",
        },
        {
          question: "Do I need an App Store download?",
          answer:
            "No. Consistency Council ships as an installable web app (PWA). Add it to your Home Screen in iOS Safari or Chrome and get a focused daily logging view automatically.",
        },
        {
          question: "Can admins read my habits, notes, or weekly reviews?",
          answer:
            "No. Admins only see account metadata, invites, and password-reset metadata. All system specs, habit logs, anti-goal logs, and patches are strictly isolated per user_id.",
        },
        {
          question: "How do password resets work without email (Zero SMTP)?",
          answer:
            "An admin issues a 24-hour single-use cryptographic reset token from the admin view. Redeeming it immediately invalidates all prior active sessions.",
        },
      ],
    },
    footer: {
      tagline:
        "Consistency Council — Principles, 90-day OKRs, weekly architecture, and daily habits in one coherent system.",
      privateBadge: "Private Invite-Only Edition",
      backToTop: "Back to top",
    },
  },
  es: {
    meta: {
      title: "Consistency Council — Sistema de Coherencia Vertical en 5 Capas",
      description:
        "Aplicación multiusuario por invitación que alinea principios, visión, OKRs de 90 días, semanas ortogonales en energía y hábitos diarios con MVE y depurador del 70 %.",
    },
    theme: {
      label: "Apariencia",
      dark: "Oscuro",
      light: "Claro",
      system: "Sistema",
    },
    localeLabel: "Elegir idioma",
    nav: {
      preview: "Vista interactiva",
      layers: "5 Capas",
      laws: "Leyes del sistema",
      features: "Plataforma",
      access: "Acceso",
      signIn: "Iniciar sesión",
      menuOpenLabel: "Abrir menú de navegación",
      menuCloseLabel: "Cerrar menú de navegación",
    },
    hero: {
      eyebrow: "Círculo Privado · Sistema de Coherencia Vertical",
      headline:
        "Cada hábito diario conectado directamente con tu visión a largo plazo.",
      subheadline:
        "Consistency Council sustituye los contadores de racha aislados por una cadena estricta de 5 capas: invariantes innegociables, Key Results a 90 días, bloques semanales ortogonales en energía y check-ins honestos con MVE.",
      ctaPrimary: "Canjear código de invitación",
      ctaSecondary: "Probar vista interactiva",
      ctaSignInPrefix: "¿Ya eres miembro?",
      ctaSignInLink: "Iniciar sesión",
      pills: [
        "0 Tareas Huérfanas",
        "Depurador semanal 70 %",
        "Por invitación · Zero-SMTP",
      ],
      blueprint: {
        headerBadge: "COLUMNA DE COHERENCIA · ACTIVA",
        orphansBadge: "0 Tareas Huérfanas",
        nodes: [
          {
            level: "L1",
            tag: "Capa 1 · Invariante",
            title: "Base física primero",
            detail: "Mínimo 2 entrenamientos/semana — incluso en semanas pico.",
            tone: "cyan",
          },
          {
            level: "L2",
            tag: "Capa 2 · Visión",
            title: "Energía duradera y foco profundo",
            detail: "Áreas de vida Salud y Oficio Cognitivo.",
            tone: "cyan",
          },
          {
            level: "L3",
            tag: "Capa 3 · OKR a 90 días",
            title: "KR 1.1: 36 sesiones de fuerza en el trimestre",
            detail: "Cada hábito aporta de forma medible a un Key Result.",
            tone: "purple",
          },
          {
            level: "L4",
            tag: "Capa 4 · Arquitectura semanal",
            title: "Lun / Mié / Vie 18:00–19:00 · HIGH PHYSICAL",
            detail:
              "≥ 15 min de descanso antes de cualquier bloque HIGH DEEP_WORK.",
            tone: "purple",
          },
          {
            level: "L5",
            tag: "Capa 5 · Check-in de hoy",
            title: "Entrenamiento de fuerza · Completo (45m) o MVE (15m)",
            detail: "Registrado hoy: MVE · La racha sigue intacta.",
            tone: "ok",
          },
        ],
        antiGoalChip: {
          label: "Anti-Meta · Sin scroll pasivo después de las 22:00",
          status: "Limpio · 6/7 días",
        },
      },
    },
    preview: {
      eyebrow: "Vista previa interactiva · Sin cuenta requerida",
      title: "Prueba la mecánica antes de entrar.",
      subtitle:
        "Marca hábitos diarios, activa el depurador del 70 % y comprueba la ortogonalidad energética — todo 100 % local en tu navegador.",
      clientOnlyNote:
        "Sandbox local en tu navegador · No se envían datos al servidor.",
      resetBtn: "Restablecer vista",
      tabs: {
        today: "1. Check-in de Hoy",
        review: "2. Depurador 70 %",
        coherence: "3. Coherencia y Energía",
      },
      summary: {
        todayDone: "Registrados hoy",
        weeklyAvg: "Promedio semanal",
        antiGoalClean: "Anti-Meta: Limpio",
        antiGoalBreach: "Anti-Meta: Ruptura",
      },
      dayLabels: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"],
      today: {
        actions: {
          full: "Completo",
          mve: "MVE",
          missed: "Fallado",
        },
        streakUnit: "días de racha",
        targetLabel: "Meta semanal",
        primaryAnchorBadge: "Invariante principal",
        drawerToggle: "Disparador y regla MVE",
        triggerLabel: "Disparador",
        fullLabel: "Versión completa",
        mveLabel: "Mínimo viable (MVE)",
        antiGoalTitle: "Anti-Meta (Suma Cero)",
        antiGoalSubtitle:
          "Sin scroll pasivo en redes > 20 min de lun a vie tras las 22:00",
        antiGoalCleanBtn: "Mantener limpio",
        antiGoalBreachBtn: "Registrar ruptura",
      },
      habits: {
        strength: {
          title: "Fuerza y Movilidad",
          domain: "Salud · PHYSICAL / HIGH",
          trigger:
            "Tomar la bolsa preparada en el pasillo al terminar a las 17:50.",
          fullSpec: "45 min de entrenamiento estructurado de cuerpo completo",
          mveSpec: "15 min de flexiones, kettlebell y movilidad en casa",
          defaultPatch:
            "Dejar la ropa deportiva preparada la noche anterior para reducir fricción.",
          linkedVision: "Energía física duradera y sin dolor",
          linkedGoal: "O1: Estabilizar base física",
          linkedKr: "KR 1.1: 36 sesiones de fuerza en 90 días",
          linkedBlock: "Lun / Mié / Vie 18:00–19:00 · HIGH PHYSICAL",
        },
        deepWork: {
          title: "Bloque de Deep Work",
          domain: "Foco · DEEP_WORK / HIGH",
          trigger:
            "Iniciar temporizador de 75 min antes de abrir chats por la mañana.",
          fullSpec: "75 min de arquitectura o código sin interrupciones",
          mveSpec: "20 min cerrando una subtarea delimitada con claridad",
          defaultPatch:
            "Mover el bloque de Deep Work a las 08:30 antes de la primera reunión.",
          linkedVision: "Maestría técnica y pensamiento claro",
          linkedGoal: "O2: Ampliar capacidad de foco profundo",
          linkedKr: "KR 2.1: 45 sesiones de foco en el trimestre",
          linkedBlock: "Mar / Jue / Dom 19:30–20:45 · HIGH DEEP_WORK",
        },
        reading: {
          title: "Lectura y Síntesis",
          domain: "Aprendizaje · DEEP_WORK / MEDIUM",
          trigger:
            "Abrir el libro en el escritorio tras el té nocturno (móvil fuera).",
          fullSpec: "30 min de lectura concentrada con 3 notas de síntesis",
          mveSpec: "Leer 5 páginas y anotar 1 idea clave",
          defaultPatch:
            "Dejar el libro sobre la mesa antes de cenar y ajustar la meta a 3x/semana.",
          linkedVision: "Criterio compuesto y aprendizaje continuo",
          linkedGoal: "O2: Ampliar capacidad de foco profundo",
          linkedKr: "KR 2.2: Completar 6 libros técnicos con notas",
          linkedBlock: "Mar / Jue / Sáb / Dom 21:00–21:30 · MEDIUM READING",
        },
      },
      review: {
        rateTitle: "Telemetría semanal en vivo (sincronizada con la pestaña 1)",
        thresholdLabel: "Umbral 70 %",
        invariantTitle: "Invariante principal (Ancla)",
        invariantOk: "Ancla cumplida",
        invariantRisk: "Por debajo del mínimo",
        debuggerTitle: "Depurador semanal del 70 % (Ley 5)",
        debuggerRequiredBadge: "Requiere parche",
        debuggerHealthyTitle: "Todos los hábitos están en ≥ 70 %",
        debuggerHealthyDesc:
          "Gracias al margen del MVE, ningún hábito cayó por debajo del 70 %. También puedes simular una semana difícil para probar el depurador:",
        simulateToughWeekBtn: "Simular semana exigente (< 70 %)",
        causeLabel: "Diagnosticar causa raíz",
        patchLabel: "System-Patch para la próxima semana",
        patchPlaceholder: "Ajuste concreto en disparador, entorno o horario…",
        lifecycleLabel: "Ciclo del parche",
        advancePatchBtn: "Avanzar estado",
        rule70Explainer:
          "Todo hábito bajo el 70 % exige diagnosticar la causa estructural en vez de culparte.",
        causes: {
          FRICTION: {
            label: "FRICTION (Fricción inicial)",
            hint: "El entorno o la preparación hicieron difícil empezar.",
          },
          ENERGY_COLLISION: {
            label: "ENERGY_COLLISION (Energía)",
            hint: "Bloque ubicado demasiado cerca de otra carga alta.",
          },
          GOAL_CONFLICT: {
            label: "GOAL_CONFLICT (Prioridades)",
            hint: "Compromisos en conflicto o meta semanal sobredimensionada.",
          },
        },
        patchStatuses: {
          OPEN: "OPEN · Planificado",
          APPLIED: "APPLIED · Activo la próxima semana",
          VERIFIED: "VERIFIED · Tasa mejorada",
        },
      },
      coherence: {
        scheduleTitle: "Ortogonalidad Energética (Ley 3)",
        scheduleSubtitle:
          "Detecta solapamientos y exige al menos 15 min de recuperación tras HIGH PHYSICAL antes de un bloque HIGH DEEP_WORK.",
        toggleConflictBtn: "Mover Deep Work a las 19:05 (5 min margen)",
        toggleFixBtn: "Restaurar margen de 30 min (19:30)",
        workoutLabel: "Fuerza · HIGH PHYSICAL",
        deepWorkLabel: "Deep Work · HIGH DEEP_WORK",
        gapLabel: "Margen entre bloques",
        conflictAlert:
          "Incumplimiento de Ley 3: Solo 5 min tras HIGH PHYSICAL no bastan — añade ≥ 15 min de pausa.",
        alignedAlert:
          "Horario ortogonal: 30 min de recuperación separan la carga física y cognitiva.",
        traceTitle: "0 Tareas Huérfanas: Inspecciona el linaje completo",
        traceSubtitle:
          "Elige un hábito para seguir su conexión exacta hasta la visión.",
        traceSelectHint: "Cadena seleccionada",
        traceSteps: {
          vision: "Visión (L2)",
          okr: "Objetivo a 90 días (L3)",
          kr: "Key Result (L3)",
          block: "Bloque semanal (L4)",
          habit: "Hábito atómico (L5)",
        },
      },
    },
    layers: {
      eyebrow: "Arquitectura de Claridad",
      title: "Cinco capas verticales — cero relleno.",
      subtitle:
        "En el día a día trabajas cómodo en Modo Estándar (Hoy y Revisión). Debajo, cinco capas conectadas sostienen el porqué — editables en Modo Sistema.",
      standardBadge: "Modo Estándar",
      systemBadge: "Modo Sistema / Plan",
      antiGoalLabel: "Escudo de Suma Cero",
      antiGoalTitle: "Las Anti-Metas protegen tu energía en paralelo",
      antiGoalDesc:
        "Junto a tus cinco capas constructivas, un interruptor diario (Limpio / Ruptura) detecta fugas de foco antes de que arruinen el resto de la semana.",
      items: [
        {
          level: "01",
          tag: "Capa 1 · Límites",
          title: "Invariantes",
          summary:
            "Reglas personales innegociables más un hábito ancla (Invariante Principal) con un piso mínimo semanal.",
          example:
            "Ejemplo: Mínimo 2 sesiones de fuerza por semana — sin excusas.",
          scope: "superuser",
          accent: "cyan",
        },
        {
          level: "02",
          tag: "Capa 2 · Horizonte (1–3 años)",
          title: "Visión por área",
          summary:
            "Dirección cualitativa por área vital antes de convertir nada en métricas o bloques horarios.",
          example:
            "Ejemplo: Energía física sostenible y oficio cognitivo profundo.",
          scope: "superuser",
          accent: "cyan",
        },
        {
          level: "03",
          tag: "Capa 3 · Hitos trimestrales",
          title: "OKRs a 90 días y Key Results",
          summary:
            "Objetivos priorizados con Key Results medibles — enlazados directamente a tu calendario y tus hábitos.",
          example:
            "Ejemplo: KR 1.1 — 36 entrenamientos estructurados en 90 días.",
          scope: "superuser",
          accent: "purple",
        },
        {
          level: "04",
          tag: "Capa 4 · Prueba de realidad",
          title: "Arquitectura semanal (cuadrícula 15m)",
          summary:
            "Calendario interactivo con bloques arrastrables, niveles de energía (HIGH/MEDIUM/LOW) y validación en vivo.",
          example:
            "Ejemplo: Lun/Mié/Vie 18:00 Fuerza · Mar/Jue 19:30 Deep Work.",
          scope: "superuser",
          accent: "purple",
        },
        {
          level: "05",
          tag: "Capa 5 · Núcleo diario",
          title: "Hábitos atómicos con Completo y MVE",
          summary:
            "Registro en segundos desde el móvil: ejecución completa en días buenos, MVE honesto en días intensos.",
          example:
            "Ejemplo: Completo 45m gimnasio · MVE 15m movilidad en casa.",
          scope: "standard",
          accent: "ok",
        },
      ],
    },
    laws: {
      eyebrow: "Leyes Integradas",
      title: "Reglas deterministas en lugar de fuerza de voluntad vacía.",
      subtitle:
        "El mismo paquete de contratos compartidos valida tanto en tu navegador como antes de cada guardado en la base de datos.",
      items: [
        {
          code: "LEY 01",
          title: "0 Tareas Huérfanas",
          rule: "Ningún Objetivo sin Visión. Ningún bloque semanal ni hábito sin un Key Result válido de 90 días.",
          why: "Evita el activismo ciego: cada rutina diaria sabe qué meta trimestral impulsa.",
          badge: "Integridad del grafo",
        },
        {
          code: "LEY 03",
          title: "Ortogonalidad Energética",
          rule: "Cero solapamientos; tras HIGH PHYSICAL, cualquier bloque HIGH DEEP_WORK exige ≥ 15 min de pausa.",
          why: "Frena agendas irreales antes de tiempo y protege del agotamiento físico-mental.",
          badge: "Protección horaria",
        },
        {
          code: "LEY 05",
          title: "Depurador Semanal 70 %",
          rule: "Por debajo del 70 %, la revisión semanal obliga a elegir causa raíz y crear un System-Patch (OPEN → APPLIED → VERIFIED).",
          why: "Sustituye la culpa por iteración disciplinada sobre disparadores y fricción.",
          badge: "Ciclo de mejora",
        },
      ],
    },
    features: {
      eyebrow: "Ingeniería, Privacidad y Día a Día",
      title: "Pensado para mañanas tranquilas — no para adicción.",
      subtitle:
        "Registro móvil ultrarrápido, planificación profunda en escritorio y soberanía real sobre tus datos.",
      items: [
        {
          tag: "PWA · Mobile-First",
          title: "Check-in veloz e instalación en inicio",
          body: "En el teléfono prioriza Hoy, Analítica y Revisión semanal — instalable directamente desde Safari o Chrome sin tiendas de apps.",
        },
        {
          tag: "Consciente de zona horaria",
          title: "Auto-Backfill honesto",
          body: "Los días pasados sin registro en el ciclo actual se marcan como MISSED respetando tu zona horaria IANA (siempre editables).",
        },
        {
          tag: "Zero-SMTP · Auth",
          title: "Solo invitación con tokens de 256 bits",
          body: "Sin registro abierto ni servidor de correo: los admins emiten enlaces temporales y resets de un solo uso con hash SHA-256 en SQLite.",
        },
        {
          tag: "Aislamiento estricto",
          title: "Privacidad total — incluso ante admins",
          body: "Cookies HttpOnly, hash scrypt y consultas aisladas por user_id. Los administradores solo ven metadatos de cuenta, jamás tus registros.",
        },
        {
          tag: "DE · EN · ES",
          title: "Trilingüe y tema Oscuro / Claro / Sistema",
          body: "Interfaz completa en alemán, inglés y español con cambio instantáneo entre tema oscuro, claro o del sistema.",
        },
        {
          tag: "Portabilidad",
          title: "Editor YAML 1.2, Dry-Run y Export JSON",
          body: "Historial de revisiones en cada guardado, validación previa en seco y exportación/importación completa en JSON.",
        },
      ],
    },
    access: {
      eyebrow: "Privado y por Invitación",
      title: "Accede con tu enlace personal de invitación.",
      subtitle:
        "Consistency Council funciona como un círculo privado sin registro público. Si recibiste una invitación de un administrador, canjéala aquí.",
      steps: [
        {
          step: "01",
          title: "Recibe tu enlace o código",
          body: "Un administrador genera una invitación criptográfica (opcionalmente ligada a tu correo) y la comparte por mensajería.",
        },
        {
          step: "02",
          title: "Crea cuenta y zona horaria",
          body: "En /register eliges usuario, contraseña (≥ 12 caracteres), idioma y zona horaria — con plantillas iniciales o tu YAML.",
        },
        {
          step: "03",
          title: "Registra tu día en 20 segundos",
          body: "Añádela a tu pantalla de inicio, marca Completo o MVE y afina tu semana cada domingo con System-Patches.",
        },
      ],
      redeem: {
        title: "Canjear invitación",
        subtitle:
          "Pega el enlace completo (…/register?code=…) o únicamente tu código.",
        inputLabel: "Código o enlace de invitación",
        inputPlaceholder:
          "ej. https://app.example.com/register?code=... o código",
        submitBtn: "Ir al registro",
        registerWithoutCodeBtn: "Abrir página de registro",
        hintDefault:
          "El formato se comprueba localmente en tu navegador; el servidor valida el token al crear la cuenta.",
        errorEmpty: "Por favor, pega primero un enlace o código de invitación.",
        errorInvalid:
          "Formato no válido. Usa un enlace http(s)://…/register?code=… o un código sin espacios.",
        needsAppUrlTitle: "Código detectado — falta URL de la app",
        needsAppUrlBody:
          "Esta compilación estática aún no tiene VITE_APP_URL configurada. Abre directamente el enlace completo /register?code=… enviado por tu admin o compila con VITE_APP_URL.",
        readyLinkPrefix: "Listo para:",
      },
      member: {
        title: "¿Ya tienes cuenta en el círculo?",
        subtitle:
          "Inicia sesión con tu usuario y contraseña directamente en tu instancia de Consistency Council.",
        ctaBtn: "Ir a Iniciar Sesión",
        noUrlHint:
          "Consejo: Define VITE_APP_URL=https://tu-dominio.com al compilar esta web estática para activar enlaces directos de Login.",
        resetNote:
          "¿Olvidaste tu contraseña? Tu administrador puede crear un enlace de restablecimiento único (24 h) sin servidor de correo.",
      },
    },
    faq: {
      eyebrow: "Preguntas Frecuentes",
      title: "Respuestas directas.",
      subtitle: "Detalles clave sobre invitaciones, MVE, privacidad y móvil.",
      items: [
        {
          question: "¿Por qué el registro es solo por invitación?",
          answer:
            "Consistency Council está diseñado para círculos privados, familia y amigos o despliegue propio — sin spam, sin cuentas anónimas y sin depender de correo saliente.",
        },
        {
          question: "¿Qué significa exactamente MVE (Mínimo Viable)?",
          answer:
            "MVE es tu versión válida más pequeña para días difíciles o apretados (por ejemplo 5 minutos en lugar de 30). Cuenta para tu racha y evita el abandono de todo o nada.",
        },
        {
          question: "¿Necesito descargar una app desde App Store o Play Store?",
          answer:
            "No. Se distribuye como aplicación web instalable (PWA). En Safari o Chrome añádela a tu pantalla de inicio y tendrás automáticamente la vista rápida de registro.",
        },
        {
          question: "¿Puede el administrador ver mis hábitos o notas?",
          answer:
            "No. Los administradores solo ven metadatos de cuenta, invitaciones y resets. Todas las especificaciones, registros y parches están aislados por user_id.",
        },
        {
          question: "¿Cómo se recupera una contraseña sin correo (Zero SMTP)?",
          answer:
            "El administrador genera un token criptográfico de un solo uso válido 24 horas. Al cambiar la contraseña se invalidan de inmediato todas las sesiones anteriores.",
        },
      ],
    },
    footer: {
      tagline:
        "Consistency Council — Principios, OKRs a 90 días, arquitectura semanal y hábitos diarios en un solo sistema coherente.",
      privateBadge: "Edición Privada por Invitación",
      backToTop: "Volver arriba",
    },
  },
};

export function getSiteCopy(locale: Locale): SiteCopy {
  return SITE_COPY[locale];
}

export function normalizeSiteLocale(raw: unknown): Locale {
  const parsed = LocaleSchema.safeParse(raw);
  return parsed.success ? parsed.data : "de";
}

/** Detect browser language with German default when outside browser or unknown. */
export function detectBrowserLocale(): Locale {
  if (typeof navigator === "undefined") {
    return "de";
  }
  const lang = navigator.language.toLowerCase();
  if (lang.startsWith("es")) {
    return "es";
  }
  if (lang.startsWith("en")) {
    return "en";
  }
  if (lang.startsWith("de")) {
    return "de";
  }
  return "de";
}

export function readStoredLocale(): Locale {
  if (typeof window === "undefined") {
    return "de";
  }
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw) {
      const parsed = LocaleSchema.safeParse(raw);
      if (parsed.success) {
        return parsed.data;
      }
    }
  } catch {
    // Ignore storage access failures in restricted environments.
  }
  return detectBrowserLocale();
}

export function writeStoredLocale(locale: Locale): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}
