import type { Locale } from "@coherence/contracts";

export const HELP_TOPIC_IDS = [
  "mve",
  "antiGoals",
  "primaryInvariant",
  "rule70",
  "systemPatch",
  "patchLifecycle",
  "verticalCoherence",
  "invariants",
  "vision",
  "okrs",
  "orthogonality",
  "habitDesign",
] as const;

export type HelpTopicId = (typeof HELP_TOPIC_IDS)[number];

export interface HelpTopicEntry {
  title: string;
  what: string;
  why: string;
  example: string;
}

export interface GuideLayerItem {
  level: "1" | "2" | "3" | "4" | "5";
  tag: string;
  title: string;
  summary: string;
  scope: "standard" | "superuser";
}

export interface GuidePrincipleItem {
  title: string;
  body: string;
}

export interface HelpGlossaryCopy {
  ui: {
    infoAriaPrefix: string;
    whatLabel: string;
    whyLabel: string;
    exampleLabel: string;
    openGuideLink: string;
    closeLabel: string;
  };
  topics: Record<HelpTopicId, HelpTopicEntry>;
  guide: {
    eyebrow: string;
    title: string;
    subtitle: string;
    layersTitle: string;
    layers: readonly GuideLayerItem[];
    principlesTitle: string;
    principles: readonly GuidePrincipleItem[];
    modesTitle: string;
    standardModeTitle: string;
    standardModeDesc: string;
    superuserModeTitle: string;
    superuserModeDesc: string;
    standardBadge: string;
    superuserBadge: string;
    currentModeBadge: string;
    enableSuperuserBtn: string;
    doneBtn: string;
  };
}

export const HELP_GLOSSARY: Record<Locale, HelpGlossaryCopy> = {
  de: {
    ui: {
      infoAriaPrefix: "Erklärung zu",
      whatLabel: "Was ist das?",
      whyLabel: "Dein Nutzen",
      exampleLabel: "Beispiel",
      openGuideLink: "Gesamtsystem in 60 Sek. verstehen",
      closeLabel: "Erklärung schließen",
    },
    topics: {
      mve: {
        title: "Minimal-Version (MVE)",
        what: "Deine kleinste gültige Tagesausführung („Minimum Viable Execution“) für schlechte oder volle Tage.",
        why: "Zählt als erledigt und hält deine Kette intakt, ohne dass du an Perfektion scheiterst.",
        example:
          "Voll: 30 Min laufen · MVE: 5 Min vor die Tür → Rhythmus bleibt erhalten.",
      },
      antiGoals: {
        title: "Anti-Ziele",
        what: "Klare Grenzen für Dinge, die deine Energie, deinen Schlaf oder deinen Fokus sabotieren.",
        why: "Schützt deine gute Woche vor typischen Energieräubern, bevor sie alle anderen Habits kippen.",
        example:
          "Kein Social Media nach 22:00 Uhr · Verletzungen kurz notieren & erkennen.",
      },
      primaryInvariant: {
        title: "Primäre Invariante",
        what: "Dein einzelnes Anker-Habit, das in jeder Woche ein hartes Mindestpensum hat.",
        why: "Wenn alles drunter und drüber geht, hältst du genau diese eine Basis-Routine stabil.",
        example:
          "Anker „Krafttraining“: Mindestens 2x von 4x geplanten Einheiten halten.",
      },
      rule70: {
        title: "70-%-Regel & Debugger",
        what: "Die Grenze zwischen normalem Alltag (< 100 %) und einem echten Systemproblem (< 70 %).",
        why: "Niemand braucht 100 % — fällt ein Habit unter 70 %, reparierst du im Review den Ablauf statt dir Vorwürfe zu machen.",
        example:
          "Quote 2/5 (40 % < 70 %) → Ursache wählen & Einstiegshürde senken.",
      },
      systemPatch: {
        title: "System-Patch & Ursachen",
        what: "Eine kleine, konkrete Änderung an Auslöser, Umgebung oder Timing für nächste Woche.",
        why: "Wiederholte Ausfälle werden systematisch gelöst, statt immer wieder nur auf Willenskraft zu hoffen.",
        example:
          "Ursache Friktion → Patch: Sporttasche schon abends gepackt in den Flur stellen.",
      },
      patchLifecycle: {
        title: "Patch-Lifecycle (OPEN → APPLIED → VERIFIED)",
        what: "Verfolgt deine Verbesserungen vom Entdecken im Review bis zur echten Bewährung im Alltag.",
        why: "Zeigt schwarz auf weiß, ob eine Anpassung deine Habit-Quote in den Folge-Wochen wirklich gesteigert hat.",
        example:
          "OPEN (geplant) → APPLIED (umgesetzt) → VERIFIED (+25 % Quote nach 2 Wochen).",
      },
      verticalCoherence: {
        title: "Vertikale Kohärenz (5 Ebenen)",
        what: "Jede tägliche Routine hängt über 5 klare Stufen direkt mit deinen langfristigen Zielen zusammen.",
        why: "Es gibt null Beschäftigungstherapie: Du weißt genau, wofür sich jede einzelne Tagesaktion langfristig lohnt.",
        example:
          "Vision „Vitalität“ → 90-Tage-KR „36 Läufe“ → Di/Do 07:30 → Heute 20 Min laufen.",
      },
      invariants: {
        title: "Ebene 1: Invarianten",
        what: "Unverhandelbare Grundregeln zu Schlaf, Regeneration oder Integrität, die über allem stehen.",
        why: "Verhindert, dass du kurzfristige Ziele auf Kosten deiner Gesundheit oder Basis-Werte jagst.",
        example:
          "Mindestens 7 Std. Schlaf vor jedem intensiven Deep-Work-Block.",
      },
      vision: {
        title: "Ebene 2: Vision",
        what: "Deine grobe Richtung für 1–3 Jahre pro Lebensbereich — bevor alles in konkrete Zahlen geht.",
        why: "Sorgt dafür, dass deine 90-Tage-Ziele nicht nur produktiv, sondern in die richtige Richtung gedacht sind.",
        example:
          "Bereich Gesundheit: Körperlich belastbar und schmerzfrei im Alltag.",
      },
      okrs: {
        title: "Ebene 3: 90-Tage-OKRs & Key Results",
        what: "Konkrete Quartalsziele (Objectives) mit messbaren Ergebnissen (Key Results) für ~90 Tage.",
        why: "Macht große Vorsätze in überschaubaren 90-Tage-Etappen messbar und mit deinen Habits verknüpfbar.",
        example:
          "KR 1.1: 36 Deep-Work-Sessions im Quartal (Ziel: 3x pro Woche).",
      },
      orthogonality: {
        title: "Energie-Orthogonalität & Wochenplan",
        what: "Plane anspruchsvolle Aufgaben in energiehohe Zeiten und halte genug Puffer zwischen den Blöcken.",
        why: "Verhindert übervolle Kalender und mentale Erschöpfung schon beim Planen der Woche.",
        example:
          "Deep Work morgens (High Energy) · Keine High-Energy-Blöcke direkt vor dem Schlafen.",
      },
      habitDesign: {
        title: "Habit-Design (Trigger, MVE & Friktion)",
        what: "Vier Stellschrauben, die ein Habit fast automatisch auslösen statt Willenskraft zu kosten.",
        why: "Ein klarer Auslöser und wenig Einstiegswiderstand machen die Umsetzung um ein Vielfaches leichter.",
        example:
          "Trigger: Nach dem Morgenkaffee · Friktion senken: Buch liegt aufgeschlagen auf dem Tisch.",
      },
    },
    guide: {
      eyebrow: "System in 60 Sekunden",
      title: "Wie Consistency Council funktioniert",
      subtitle:
        "Weniger Willenskraft, mehr klares System: Vom großen Ziel bis zum heutigen Haken greift alles ineinander.",
      layersTitle: "Die 5 Ebenen der Vertikalen Kohärenz",
      layers: [
        {
          level: "1",
          tag: "Ebene 1 · Basis",
          title: "Invarianten & Schutzgrenzen",
          summary:
            "Deine unverhandelbaren Grundregeln (z. B. Schlaf, Anker-Habit), die nie verletzt werden.",
          scope: "superuser",
        },
        {
          level: "2",
          tag: "Ebene 2 · Kompass",
          title: "1–3-Jahres-Vision",
          summary:
            "Wohin du dich in Arbeit, Gesundheit oder Projekten langfristig bewegen willst.",
          scope: "superuser",
        },
        {
          level: "3",
          tag: "Ebene 3 · Quartal",
          title: "90-Tage-OKRs (Objectives & Key Results)",
          summary:
            "Messbare Etappenziele für die nächsten 90 Tage als Brücke zur Praxis.",
          scope: "superuser",
        },
        {
          level: "4",
          tag: "Ebene 4 · Kalender",
          title: "Wochenarchitektur & Energie",
          summary:
            "Feste Zeitfenster, die zu deinem Energie-Level passen und Puffer lassen.",
          scope: "superuser",
        },
        {
          level: "5",
          tag: "Ebene 5 · Alltag",
          title: "Tägliche atomare Habits & Anti-Ziele",
          summary:
            "Dein konkreter Tages-Check: Voll, kleine MVE-Version und geschützte Grenzen.",
          scope: "standard",
        },
      ],
      principlesTitle: "3 Kernprinzipien im Alltag",
      principles: [
        {
          title: "MVE schlägt Perfektion",
          body: "An harten Tagen zählt die Mini-Version (MVE). Du hältst die Gewohnheit lebendig, statt ganz abzubrechen.",
        },
        {
          title: "70-%-Systemdiagnose",
          body: "Fällt ein Habit unter 70 %, optimierst du im Weekly Review den Ablauf mit einem System-Patch — ohne Schuldgefühle.",
        },
        {
          title: "Grenzen schützen Fokus",
          body: "Anti-Ziele machen Energieräuber sichtbar, damit ein einzelner Ausrutscher nicht die ganze Woche kippt.",
        },
      ],
      modesTitle: "Standard- vs. Superuser-Modus",
      standardModeTitle: "Standard-Modus (Fokus auf Alltag)",
      standardModeDesc:
        "Ideal für den Einstieg: Tägliches Abhaken (Voll / MVE / Verpasst), Anti-Ziele, Analytics und das Weekly Review mit 70-%-Diagnose.",
      superuserModeTitle: "Superuser-Modus (Alle 5 Ebenen)",
      superuserModeDesc:
        "Schaltet zusätzlich Wochenplan, Kohärenzbaum, 90-Tage-OKRs, Primäre Invariante, Habit-Codes und die Patch-Historie frei.",
      standardBadge: "Standard & Alltag",
      superuserBadge: "Superuser (System)",
      currentModeBadge: "Aktiv",
      enableSuperuserBtn: "Superuser-Modus aktivieren",
      doneBtn: "Verstanden",
    },
  },
  en: {
    ui: {
      infoAriaPrefix: "Explanation for",
      whatLabel: "What is it?",
      whyLabel: "Why it helps",
      exampleLabel: "Example",
      openGuideLink: "Understand the full system in 60 sec",
      closeLabel: "Close explanation",
    },
    topics: {
      mve: {
        title: "Minimum Viable Execution (MVE)",
        what: "Your smallest valid daily fallback version for busy or low-energy days.",
        why: "Still counts toward consistency so your habit survives tough days instead of breaking.",
        example:
          "Full: 30 min run · MVE: 5 min walk outside → rhythm stays intact.",
      },
      antiGoals: {
        title: "Anti-Goals",
        what: "Explicit boundaries for behaviors that drain your focus, sleep, or energy.",
        why: "Protects the rest of your week from silent derailers before they cascade.",
        example:
          "No social scrolling after 22:00 · Log any breach with a short note.",
      },
      primaryInvariant: {
        title: "Primary Invariant",
        what: "Your single anchor habit with a non-negotiable weekly floor.",
        why: "Even when life gets hectic, this one keystone stays standing.",
        example:
          "Anchor “Strength Training”: keep at least 2 of 4 planned sessions.",
      },
      rule70: {
        title: "70% Rule & Debugger",
        what: "The threshold separating normal life variance (< 100%) from a broken setup (< 70%).",
        why: "You never need perfection — when a habit drops below 70%, you fix the system instead of blaming willpower.",
        example:
          "Weekly rate 2/5 (40% < 70%) → pick root cause & lower entry friction.",
      },
      systemPatch: {
        title: "System Patch & Root Causes",
        what: "A small, concrete tweak to your trigger, timing, or environment for next week.",
        why: "Turns recurring misses into permanent design improvements rather than repeated guilt.",
        example:
          "Root cause: Friction → Patch: Place packed gym bag by the front door at night.",
      },
      patchLifecycle: {
        title: "Patch Lifecycle (OPEN → APPLIED → VERIFIED)",
        what: "Tracks your fixes from review diagnosis through real-world verification.",
        why: "Shows empirically whether a tweak actually raised your follow-through in later weeks.",
        example:
          "OPEN (planned) → APPLIED (changed) → VERIFIED (+25% rate after 2 weeks).",
      },
      verticalCoherence: {
        title: "Vertical Coherence (5 Layers)",
        what: "Every daily habit links upward through 5 clear layers to your long-term direction.",
        why: "Eliminates busywork: you always know why today’s action matters 90 days and 3 years out.",
        example:
          "Vision “Vitality” → 90-day KR “36 runs” → Tue/Thu 07:30 → Today 20 min run.",
      },
      invariants: {
        title: "Layer 1: Invariants",
        what: "Non-negotiable baseline principles around sleep, recovery, or integrity.",
        why: "Prevents chasing short-term output by burning out your core foundation.",
        example: "Minimum 7h sleep before any morning deep-work sprint.",
      },
      vision: {
        title: "Layer 2: Vision",
        what: "Your 1–3 year direction per life domain before turning it into hard numbers.",
        why: "Ensures your 90-day targets push in the direction you actually want.",
        example: "Health domain: Strong, energetic, and pain-free year-round.",
      },
      okrs: {
        title: "Layer 3: 90-Day OKRs & Key Results",
        what: "Focused quarterly Objectives paired with measurable Key Results over ~90 days.",
        why: "Bridges abstract vision and concrete weekly/daily execution without overwhelm.",
        example: "KR 1.1: 36 Deep Work sessions per quarter (target: 3x/week).",
      },
      orthogonality: {
        title: "Energy Orthogonality & Week Architecture",
        what: "Match demanding blocks to high-energy hours and leave breathing room between blocks.",
        why: "Stops unrealistic calendars and mental overload before the week even starts.",
        example:
          "Deep work in morning high-energy hours · No heavy blocks right before sleep.",
      },
      habitDesign: {
        title: "Habit Design (Trigger, MVE & Friction)",
        what: "Four practical levers that make starting a habit almost automatic.",
        why: "A sharp cue and low startup friction save willpower every single day.",
        example:
          "Trigger: Right after morning coffee · Lower friction: keep book open on desk.",
      },
    },
    guide: {
      eyebrow: "60-Second Overview",
      title: "How Consistency Council works",
      subtitle:
        "Less willpower, clearer architecture: every daily check connects cleanly from your big direction down to today.",
      layersTitle: "The 5 Layers of Vertical Coherence",
      layers: [
        {
          level: "1",
          tag: "Layer 1 · Foundation",
          title: "Invariants & Guardrails",
          summary:
            "Non-negotiable rules (like sleep or your anchor habit) you refuse to break.",
          scope: "superuser",
        },
        {
          level: "2",
          tag: "Layer 2 · Compass",
          title: "1–3 Year Vision",
          summary:
            "Where you want each life domain to head over the coming years.",
          scope: "superuser",
        },
        {
          level: "3",
          tag: "Layer 3 · Quarter",
          title: "90-Day OKRs (Objectives & Key Results)",
          summary:
            "Measurable quarterly milestones bridging big direction and weekly action.",
          scope: "superuser",
        },
        {
          level: "4",
          tag: "Layer 4 · Calendar",
          title: "Week Architecture & Energy",
          summary:
            "Time blocks matched to your energy curve with realistic buffers.",
          scope: "superuser",
        },
        {
          level: "5",
          tag: "Layer 5 · Daily",
          title: "Atomic Habits & Anti-Goals",
          summary:
            "Your fast daily check-in: Full, tiny MVE fallback, and protected boundaries.",
          scope: "standard",
        },
      ],
      principlesTitle: "3 Everyday Principles",
      principles: [
        {
          title: "MVE beats perfection",
          body: "On rough days, log your tiny MVE version. Keeping the chain alive beats all-or-nothing resets.",
        },
        {
          title: "70% system debugging",
          body: "When a habit drops below 70%, fix the trigger or friction in your Weekly Review instead of blaming yourself.",
        },
        {
          title: "Boundaries protect focus",
          body: "Anti-Goals catch hidden energy leaks early so one slip does not derail the whole week.",
        },
      ],
      modesTitle: "Standard vs. Superuser Mode",
      standardModeTitle: "Standard Mode (Daily Focus)",
      standardModeDesc:
        "Best to start with: fast daily logging (Full / MVE / Missed), Anti-Goals, Analytics, and the 70% Weekly Review.",
      superuserModeTitle: "Superuser Mode (All 5 Layers)",
      superuserModeDesc:
        "Unlocks Week Schedule, Coherence Tree, 90-Day OKRs, Primary Invariant, technical codes, and Patch Lifecycle tracking.",
      standardBadge: "Standard (Daily)",
      superuserBadge: "Superuser (System)",
      currentModeBadge: "Active",
      enableSuperuserBtn: "Enable Superuser Mode",
      doneBtn: "Got it",
    },
  },
  es: {
    ui: {
      infoAriaPrefix: "Explicación de",
      whatLabel: "¿Qué es?",
      whyLabel: "Para qué sirve",
      exampleLabel: "Ejemplo",
      openGuideLink: "Entender todo el sistema en 60 s",
      closeLabel: "Cerrar explicación",
    },
    topics: {
      mve: {
        title: "Versión Mínima (MVE)",
        what: "Tu ejecución mínima válida para días difíciles o con poca energía.",
        why: "Cuenta como completado y mantiene tu racha viva sin exigir perfección diaria.",
        example:
          "Completo: 30 min corriendo · MVE: 5 min caminando fuera → el ritmo sigue.",
      },
      antiGoals: {
        title: "Anti-Objetivos",
        what: "Límites claros frente a conductas que sabotean tu descanso, foco o energía.",
        why: "Protege tu semana de fugas silenciosas antes de que tumben el resto de hábitos.",
        example:
          "Sin redes sociales tras las 22:00 · Anotar brevemente cualquier ruptura.",
      },
      primaryInvariant: {
        title: "Invariante Primaria",
        what: "Tu único hábito ancla con un mínimo semanal innegociable.",
        why: "Incluso en semanas caóticas, esta rutina clave permanece estable.",
        example:
          "Ancla «Fuerza»: mantener al menos 2 de 4 sesiones planificadas.",
      },
      rule70: {
        title: "Regla del 70 % y Depurador",
        what: "El umbral entre variación normal (< 100 %) y un diseño que falla (< 70 %).",
        why: "No necesitas perfección — si baja del 70 %, ajustas el sistema en lugar de culparte.",
        example:
          "Tasa 2/5 (40 % < 70 %) → elegir causa raíz y reducir fricción inicial.",
      },
      systemPatch: {
        title: "Parche del Sistema y Causas",
        what: "Un ajuste concreto en el disparador, horario o entorno para la próxima semana.",
        why: "Convierte fallos repetidos en mejoras reales en vez de depender solo de fuerza de voluntad.",
        example:
          "Causa: Fricción → Parche: dejar la mochila de deporte lista en la puerta.",
      },
      patchLifecycle: {
        title: "Ciclo de Parches (OPEN → APPLIED → VERIFIED)",
        what: "Sigue tus ajustes desde el diagnóstico semanal hasta su impacto real.",
        why: "Demuestra con datos si un cambio realmente mejoró tu constancia.",
        example:
          "OPEN (previsto) → APPLIED (aplicado) → VERIFIED (+25 % en 2 semanas).",
      },
      verticalCoherence: {
        title: "Coherencia Vertical (5 Niveles)",
        what: "Cada hábito diario se conecta por 5 niveles claros con tus metas a largo plazo.",
        why: "Cero tareas vacías: siempre sabes por qué importa lo que haces hoy.",
        example:
          "Visión «Vitalidad» → KR «36 carreras» → Mar/Jue 07:30 → Hoy 20 min.",
      },
      invariants: {
        title: "Nivel 1: Invariantes",
        what: "Principios base innegociables sobre sueño, recuperación o integridad.",
        why: "Evita perseguir metas a corto plazo quemando tu base de salud.",
        example: "Mínimo 7 h de sueño antes de bloques intensos de Deep Work.",
      },
      vision: {
        title: "Nivel 2: Visión",
        what: "Tu dirección a 1–3 años por área vital antes de bajarla a métricas.",
        why: "Asegura que tus objetivos de 90 días apunten en la dirección correcta.",
        example: "Salud: fuerte, con energía y sin dolor durante todo el año.",
      },
      okrs: {
        title: "Nivel 3: OKRs de 90 Días y Key Results",
        what: "Objetivos trimestrales con Resultados Clave medibles en ciclos de ~90 días.",
        why: "Traduce grandes propósitos en metas concretas ligadas a tus hábitos.",
        example:
          "KR 1.1: 36 sesiones de Deep Work en el trimestre (3x/semana).",
      },
      orthogonality: {
        title: "Ortogonalidad Energética y Semana",
        what: "Ubica tareas exigentes en horas de alta energía y deja respiro entre bloques.",
        why: "Evita calendarios irreales y fatiga mental antes de empezar la semana.",
        example:
          "Deep Work por la mañana · Sin bloques intensos justo antes de dormir.",
      },
      habitDesign: {
        title: "Diseño del Hábito (Disparador, MVE y Fricción)",
        what: "Cuatro palancas prácticas para iniciar un hábito casi en automático.",
        why: "Una señal clara y poca fricción ahorran fuerza de voluntad cada día.",
        example:
          "Disparador: tras el café · Menos fricción: libro abierto sobre la mesa.",
      },
    },
    guide: {
      eyebrow: "Resumen en 60 segundos",
      title: "Cómo funciona Consistency Council",
      subtitle:
        "Menos fuerza de voluntad y mejor sistema: todo encaja desde tu visión hasta el check de hoy.",
      layersTitle: "Los 5 Niveles de Coherencia Vertical",
      layers: [
        {
          level: "1",
          tag: "Nivel 1 · Base",
          title: "Invariantes y Protecciones",
          summary:
            "Reglas base innegociables (descanso o hábito ancla) que nunca rompes.",
          scope: "superuser",
        },
        {
          level: "2",
          tag: "Nivel 2 · Brújula",
          title: "Visión a 1–3 años",
          summary:
            "Hacia dónde quieres llevar cada ámbito importante de tu vida.",
          scope: "superuser",
        },
        {
          level: "3",
          tag: "Nivel 3 · Trimestre",
          title: "OKRs de 90 días (Objetivos y Key Results)",
          summary:
            "Metas trimestrales medibles que conectan visión y acción semanal.",
          scope: "superuser",
        },
        {
          level: "4",
          tag: "Nivel 4 · Agenda",
          title: "Arquitectura Semanal y Energía",
          summary:
            "Bloques alineados con tu energía real y márgenes saludables.",
          scope: "superuser",
        },
        {
          level: "5",
          tag: "Nivel 5 · Día a día",
          title: "Hábitos Atómicos y Anti-Objetivos",
          summary:
            "Tu registro diario rápido: Completo, versión MVE y límites claros.",
          scope: "standard",
        },
      ],
      principlesTitle: "3 Principios Clave",
      principles: [
        {
          title: "MVE vence al todo o nada",
          body: "En días duros basta tu versión MVE. Mantener la cadena viva supera a empezar de cero.",
        },
        {
          title: "Depuración al 70 %",
          body: "Si un hábito baja del 70 %, ajustas disparador o fricción en la revisión semanal sin culpa.",
        },
        {
          title: "Límites que protegen foco",
          body: "Los Anti-Objetivos frenan fugas de energía antes de arruinar toda la semana.",
        },
      ],
      modesTitle: "Modo Estándar vs. Superusuario",
      standardModeTitle: "Modo Estándar (Enfoque diario)",
      standardModeDesc:
        "Ideal para empezar: registro diario rápido (Completo / MVE / Fallado), Anti-Objetivos, Analítica y Revisión semanal.",
      superuserModeTitle: "Modo Superusuario (5 Niveles)",
      superuserModeDesc:
        "Activa también Agenda Semanal, Coherencia, OKRs de 90 días, Invariante Primaria, códigos técnicos e historial de parches.",
      standardBadge: "Estándar (Diario)",
      superuserBadge: "Superusuario (Sistema)",
      currentModeBadge: "Activo",
      enableSuperuserBtn: "Activar modo superusuario",
      doneBtn: "Entendido",
    },
  },
};

export function getHelpGlossary(locale: Locale = "en"): HelpGlossaryCopy {
  return HELP_GLOSSARY[locale];
}
