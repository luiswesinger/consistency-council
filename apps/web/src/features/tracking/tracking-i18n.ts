import type {
  BlockCategory,
  EnergyLevel,
  Locale,
  PatchStatus,
  RootCause,
} from "@coherence/contracts";
import { LOCALE_TAGS } from "../../lib/i18n.js";
import { useAuthMe } from "../auth/index.js";

export interface TrackingCopy {
  common: {
    loading: string;
    errorLoad: string;
    noSpecTitle: string;
    noSpecDesc: string;
    save: string;
    saving: string;
    cancel: string;
    edit: string;
    delete: string;
    close: string;
    todayBtn: string;
    notConfigured: string;
    none: string;
  };
  kpi: {
    weeklyRate: string;
    mveShareLabel: string;
    fullLabel: string;
    primaryInvariant: string;
    invariantMinPrefix: string;
    openPatches: string;
    dateNav: string;
  };
  today: {
    title: string;
    prevDay: string;
    nextDay: string;
    openCalendar: string;
    addHabit: string;
    priorityPrefix: string;
    streakDays: string;
    targetPerWeek: string;
    trigger: string;
    action: string;
    mve: string;
    friction: string;
    detailsToggle: string;
    noteDurationToggle: string;
    durationLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    saveLog: string;
    fullBtn: string;
    mveBtn: string;
    missedBtn: string;
    antiGoalsTitle: string;
    antiGoalClean: string;
    antiGoalBreach: string;
    noHabits: string;
    habitOptions: string;
    antiGoalSwitchLabel: string;
    quickBarLabel: string;
    yesterdayBtn: string;
    todayShort: string;
    yesterdayShort: string;
    retroactiveBannerPrefix: string;
    futureBannerPrefix: string;
    backToTodayBtn: string;
    selectWeekdayStatus: string;
    antiGoalNoteLabel: string;
    antiGoalNotePlaceholder: string;
    saveBreachNote: string;
    breachNoteSaved: string;
    todayProgressLabel: string;
    allDoneBadge: string;
    addAntiGoal: string;
    noAntiGoals: string;
    antiGoalOptions: string;
    undoStatusHint: string;
    reviewNudgeTitle: string;
    reviewNudgeCta: string;
    reviewNudgeDismiss: string;
  };
  week: {
    title: string;
    subtitle: string;
    addBlock: string;
    prevWeek: string;
    nextWeek: string;
    currentWeek: string;
    jumpToWeek: string;
    scheduledLoad: string;
    unlockPastDay: string;
    lockPastDay: string;
    historicalUnlockedBanner: string;
    resizeHandle: string;
    advisoriesTitle: string;
    advisoryUltradian: string;
    advisoryWeeklyLoad: string;
    advisoryLateHigh: string;
    errOverlap: string;
    errLaw3: string;
    errMinDuration: string;
    categories: Record<BlockCategory, string>;
    energies: Record<EnergyLevel, string>;
    statusPlanned: string;
    clickToAdd: string;
  };
  coherence: {
    title: string;
    zeroOrphans: string;
    invariantsTitle: string;
    visionTitle: string;
    antiGoalsTitle: string;
    graphTitle: string;
    addKr: string;
    addHabit: string;
    habitsLabel: string;
    blocksLabel: string;
    logsLabel: string;
    antiGoalsLabel: string;
    reviewsLabel: string;
    patchesLabel: string;
    target90dShort: string;
    weeklyTargetShort: string;
    yamlTitle: string;
    yamlDryRun: string;
    yamlSave: string;
    yamlValidMsg: string;
    revisionsTitle: string;
    noRevisions: string;
    loadRevision: string;
    exportImportTitle: string;
    exportJson: string;
    exportYaml: string;
    importJsonLabel: string;
    importYamlLabel: string;
    importPreview: string;
    confirmReplaceAll: string;
    confirmReplaceAllWarning: string;
    importSuccess: string;
    invalidImportFile: string;
  };
  review: {
    title: string;
    prevWeek: string;
    nextWeek: string;
    currentWeek: string;
    habitCol: string;
    krCol: string;
    actualTargetCol: string;
    qualityCol: string;
    rateCol: string;
    mveHighWarn: string;
    diagnosticsTitle: string;
    diagnosticsRequiredHint: string;
    rootCauseLabel: string;
    rootCauses: Record<RootCause, string>;
    systemPatchLabel: string;
    systemPatchPlaceholder: string;
    systemPatchMinLen: string;
    reflectionLabel: string;
    reflectionPlaceholder: string;
    recoveryLabel: string;
    recoveryDoneHint: string;
    recoveryPendingHint: string;
    submitBtn: string;
    savedBanner: string;
    patchLogTitle: string;
    noPatches: string;
    weekCol: string;
    causeCol: string;
    patchCol: string;
    empiricalDeltaCol: string;
    statusCol: string;
    pendingNextWeek: string;
    patchStatuses: Record<PatchStatus, string>;
    stepperLabel: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    step4Title: string;
    nextStepBtn: string;
    prevStepBtn: string;
    editReviewBtn: string;
    jumpToDiagnosticsBtn: string;
    jumpToWrapUpBtn: string;
    habitsBelow70Label: string;
    antiGoalBreachesLabel: string;
    allAbove70Title: string;
    allAbove70Desc: string;
    diagnosticsMissingWarning: string;
    preSaveSummaryTitle: string;
    recapTitle: string;
    recapSavedStatus: string;
    recapNotSavedStatus: string;
    recapNotSavedDesc: string;
    noReflectionHint: string;
    weekPatchesTitle: string;
    recapRecoveryTitle: string;
    skipHabitBtn: string;
    unskipHabitBtn: string;
    skippedBadge: string;
    skipReasonLabel: string;
    skipReasonPlaceholder: string;
    skippedHabitsTitle: string;
    skippedCountLabel: string;
    diagnosedCountLabel: string;
    reportsArchiveTitle: string;
    reportsArchiveEmpty: string;
    reportMessageTitle: string;
    copyMessageBtn: string;
    copiedMessageBtn: string;
    exportPdfBtn: string;
    viewReportBtn: string;
    hideReportBtn: string;
    loadingReport: string;
    openWeekBtn: string;
    activeAvgLabel: string;
    vsPrevWeek: string;
    totalDurationLabel: string;
    notesSectionTitle: string;
    noManualNotes: string;
    breachesSectionTitle: string;
    noBreachesSummary: string;
    noBreachNote: string;
    reportHeaderSubtitle: string;
    reportVisualChartTitle: string;
    reportMatrixTitle: string;
    reportPatchesTitle: string;
    reportGeneratedLabel: string;
    statusSkipped: string;
    statusPatched: string;
    statusOnTrack: string;
    reportCopyFailed: string;
    reportPrintFailed: string;
    reportMsgStrongTitle: string;
    reportMsgWeakTitle: string;
    reportMsgPatchPrefix: string;
    reportMsgBreachesTitle: string;
    reportMsgBreachLabel: string;
    reportMsgReflectionTitle: string;
    patchLogToggleLabel: string;
  };
  modals: {
    blockAddTitle: string;
    blockEditTitle: string;
    blockTitleLabel: string;
    dayLabel: string;
    startLabel: string;
    endLabel: string;
    categoryLabel: string;
    energyLabel: string;
    parentKrLabel: string;
    habitAddTitle: string;
    habitEditTitle: string;
    habitNameLabel: string;
    habitTriggerLabel: string;
    habitActionLabel: string;
    habitDurationLabel: string;
    habitMveLabel: string;
    habitWeeklyDaysLabel: string;
    habitFrictionLabel: string;
    krAddTitle: string;
    krEditTitle: string;
    krIdLabel: string;
    krTitleLabel: string;
    krTarget90dLabel: string;
    krWeeklyTargetLabel: string;
    krUnitLabel: string;
    deleteTitle: string;
    deleteConfirmMsg: string;
    deleteBlockedLastKr: string;
    deleteBlockedLastHabit: string;
    deleteBlockedPrimaryInvariant: string;
    deleteBlockedDependencies: string;
    calendarTitle: string;
    prevMonth: string;
    nextMonth: string;
    duplicateBlock: string;
    copySuffix: string;
    durationUnitShort: string;
    weeklyDaysUnitShort: string;
    habitAdvancedToggle: string;
    habitDurationOptionalToggle: string;
    antiGoalAddTitle: string;
    antiGoalEditTitle: string;
    antiGoalTargetLabel: string;
    antiGoalRuleLabel: string;
    antiGoalRulePlaceholder: string;
    primaryInvariantEditTitle: string;
    primaryInvariantSubtitle: string;
    primaryInvariantHabitLabel: string;
    primaryInvariantMinWeeklyLabel: string;
    primaryInvariantMinWeeklyHint: string;
    primaryInvariantTargetPrefix: string;
    primaryInvariantCustomLabel: string;
    primaryInvariantCustomLabelPlaceholder: string;
    primaryInvariantRemoveBtn: string;
    primaryInvariantConfigureBtn: string;
    primaryInvariantEditAria: string;
    primaryInvariantNoHabitsHint: string;
    habitTemplatePickerToggle: string;
    antiGoalTemplatePickerToggle: string;
    templateAppliedHint: string;
  };
  onboarding: {
    title: string;
    subtitle: string;
    starterPacksTitle: string;
    browseCategoriesTitle: string;
    selectedHabitsTitle: string;
    sweetSpotBadge: string;
    tooManyHabitsWarn: string;
    moreAntiGoalsBtn: string;
    fewerAntiGoalsBtn: string;
    mvePrefix: string;
    habitsStepTitle: string;
    customHabitPlaceholder: string;
    addCustomBtn: string;
    antiGoalsStepTitle: string;
    antiGoalsOptionalHint: string;
    customAntiGoalPlaceholder: string;
    startTrackingBtn: string;
    skipForNowBtn: string;
    atLeastOneHabitHint: string;
    weeklyDaysShort: string;
  };
}

export interface OnboardingHabitPreset {
  name: string;
  weeklyTargetDays: number;
  durationMin: number;
}

export interface OnboardingAntiGoalPreset {
  target: string;
  rule: string;
}

export const ONBOARDING_HABIT_PRESETS: Record<
  Locale,
  readonly OnboardingHabitPreset[]
> = {
  de: [
    { name: "Bewegung / Training", weeklyTargetDays: 3, durationMin: 30 },
    { name: "Täglicher Spaziergang", weeklyTargetDays: 6, durationMin: 20 },
    { name: "Lesen", weeklyTargetDays: 5, durationMin: 15 },
    { name: "Deep Work Block", weeklyTargetDays: 5, durationMin: 45 },
    { name: "Meditation / Atmung", weeklyTargetDays: 5, durationMin: 10 },
    { name: "Wasser & Schlaf-Routine", weeklyTargetDays: 7, durationMin: 0 },
  ],
  en: [
    { name: "Workout / Exercise", weeklyTargetDays: 3, durationMin: 30 },
    { name: "Daily Walk", weeklyTargetDays: 6, durationMin: 20 },
    { name: "Read", weeklyTargetDays: 5, durationMin: 15 },
    { name: "Deep Work", weeklyTargetDays: 5, durationMin: 45 },
    { name: "Meditate", weeklyTargetDays: 5, durationMin: 10 },
    { name: "Hydration & Sleep", weeklyTargetDays: 7, durationMin: 0 },
  ],
  es: [
    { name: "Ejercicio / Entreno", weeklyTargetDays: 3, durationMin: 30 },
    { name: "Caminata Diaria", weeklyTargetDays: 6, durationMin: 20 },
    { name: "Leer", weeklyTargetDays: 5, durationMin: 15 },
    { name: "Bloque Deep Work", weeklyTargetDays: 5, durationMin: 45 },
    { name: "Meditación", weeklyTargetDays: 5, durationMin: 10 },
    { name: "Agua y Descanso", weeklyTargetDays: 7, durationMin: 0 },
  ],
};

export const ONBOARDING_ANTIGOAL_PRESETS: Record<
  Locale,
  readonly OnboardingAntiGoalPreset[]
> = {
  de: [
    {
      target: "Kein Smartphone im Bett",
      rule: "Handy bleibt abends außerhalb des Schlafzimmers.",
    },
    {
      target: "Kein Doomscrolling",
      rule: "Maximal 15 Min. Social Media am Tag.",
    },
    {
      target: "Keine späten Snacks",
      rule: "Nach 21:00 Uhr nichts mehr essen.",
    },
  ],
  en: [
    { target: "No phone in bed", rule: "Charge phone outside the bedroom." },
    {
      target: "No doomscrolling",
      rule: "Keep recreational scrolling under 15 minutes.",
    },
    {
      target: "No late-night snacks",
      rule: "Kitchen closes after 21:00.",
    },
  ],
  es: [
    {
      target: "Sin móvil en la cama",
      rule: "Dejar el móvil fuera del dormitorio por la noche.",
    },
    {
      target: "Sin scroll sin sentido",
      rule: "Máximo 15 min de redes al día.",
    },
    {
      target: "Sin snacks nocturnos",
      rule: "No comer después de las 21:00.",
    },
  ],
};

export const DAY_LABELS: Record<Locale, readonly string[]> = {
  de: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  es: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"],
};

export const FULL_DAY_NAMES: Record<Locale, readonly string[]> = {
  de: [
    "Montag",
    "Dienstag",
    "Mittwoch",
    "Donnerstag",
    "Freitag",
    "Samstag",
    "Sonntag",
  ],
  en: [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ],
  es: [
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
    "Domingo",
  ],
};

export const TRACKING_DICT: Record<Locale, TrackingCopy> = {
  de: {
    common: {
      loading: "Lade Tracking-Daten...",
      errorLoad: "Daten konnten nicht geladen werden.",
      noSpecTitle: "Keine System-Spezifikation gefunden",
      noSpecDesc:
        "Bitte speichere oder importiere eine gültige YAML-Spezifikation im Tab Kohärenz.",
      save: "Speichern",
      saving: "Speichere...",
      cancel: "Abbrechen",
      edit: "Bearbeiten",
      delete: "Löschen",
      close: "Schließen",
      todayBtn: "Heute",
      notConfigured: "Nicht konfiguriert",
      none: "Keine",
    },
    kpi: {
      weeklyRate: "Wochen-Quote",
      mveShareLabel: "MVE",
      fullLabel: "Voll",
      primaryInvariant: "Primäre Invariante",
      invariantMinPrefix: "Min.",
      openPatches: "Offene Patches",
      dateNav: "Datum",
    },
    today: {
      title: "Tages-Execution",
      prevDay: "Vorheriger Tag",
      nextDay: "Nächster Tag",
      openCalendar: "Kalender öffnen",
      addHabit: "+ Habit",
      priorityPrefix: "P",
      streakDays: "Tage Serie",
      targetPerWeek: "x/Woche",
      trigger: "Trigger",
      action: "Aktion",
      mve: "Minimal-Version (MVE)",
      friction: "Friktions-Design",
      detailsToggle: "Details",
      noteDurationToggle: "Notiz / Dauer",
      durationLabel: "Dauer (Minuten)",
      noteLabel: "Notiz",
      notePlaceholder: "Kontext, Energie oder Beobachtung...",
      saveLog: "Log mit Notiz speichern",
      fullBtn: "Erledigt",
      mveBtn: "Kurz",
      missedBtn: "Verpasst",
      antiGoalsTitle: "Anti-Ziele (Grenzen schützen)",
      antiGoalClean: "Sauber",
      antiGoalBreach: "Verstoß",
      noHabits: "Keine Habits definiert.",
      habitOptions: "Habit-Optionen",
      antiGoalSwitchLabel: "Anti-Ziel Status umschalten",
      quickBarLabel: "Schnellauswahl Datum",
      yesterdayBtn: "Gestern",
      todayShort: "Heute",
      yesterdayShort: "Gestern",
      retroactiveBannerPrefix: "Rückwirkendes Logging",
      futureBannerPrefix: "Geplantes Datum",
      backToTodayBtn: "Zurück zu Heute",
      selectWeekdayStatus: "Tagesstatus wählen",
      antiGoalNoteLabel: "Verstoß-Notiz",
      antiGoalNotePlaceholder: "Kontext / Auslöser des Verstoßes notieren...",
      saveBreachNote: "Notiz speichern",
      breachNoteSaved: "Gespeichert",
      todayProgressLabel: "Heute",
      allDoneBadge: "Alles erledigt",
      addAntiGoal: "+ Anti-Ziel",
      noAntiGoals: "Keine Anti-Ziele aktiv.",
      antiGoalOptions: "Anti-Ziel-Optionen",
      undoStatusHint: "Erneut klicken zum Zurücksetzen",
      reviewNudgeTitle: "Wochenreview für letzte Woche bereit",
      reviewNudgeCta: "Review starten",
      reviewNudgeDismiss: "Ausblenden",
    },
    week: {
      title: "Ebene 4: Wochen-Architektur",
      subtitle:
        "Ziehen zum Verschieben (15-Min-Raster) · Klick auf Block zum Bearbeiten · Klick auf Slot zum Hinzufügen",
      addBlock: "+ Block",
      prevWeek: "Vorherige Woche",
      nextWeek: "Nächste Woche",
      currentWeek: "Aktuelle Woche",
      jumpToWeek: "Zu Woche springen",
      scheduledLoad: "Wochenlast",
      unlockPastDay: "Vergangenen Tag entsperren",
      lockPastDay: "Vergangenen Tag sperren",
      historicalUnlockedBanner:
        "Vergangene Woche automatisch entsperrt — historische Tagesdaten & Wochenarchitektur bearbeitbar",
      resizeHandle: "Blockdauer anpassen",
      advisoriesTitle: "Architektur-Hinweise (nicht blockierend)",
      advisoryUltradian:
        "Ultradian-Puffer (< 15 Min.) zwischen zwei HIGH-Energie-Fokusblöcken",
      advisoryWeeklyLoad: "Geplante Wochenlast überschreitet das Budget",
      advisoryLateHigh:
        "Später HIGH-Energie-Block ab 21:00 Uhr (Schlaf-Risiko)",
      errOverlap: "Zeit-Überlappung mit Block",
      errLaw3:
        "Gesetz-3-Verletzung: HIGH-Fokus (DEEP_WORK) direkt (< 15 Min.) nach HIGH-Sport (PHYSICAL).",
      errMinDuration: "Mindestdauer beträgt 15 Minuten.",
      categories: {
        DEEP_WORK: "Deep Work",
        ACADEMIC: "Akademik",
        PHYSICAL: "Physisch",
        LANGUAGE: "Sprache",
        RECOVERY: "Erholung",
      },
      energies: {
        HIGH: "Hoch",
        MEDIUM: "Mittel",
        LOW: "Niedrig",
      },
      statusPlanned: "Orthogonalität geprüft",
      clickToAdd: "Slot hinzufügen",
    },
    coherence: {
      title: "Vertikale Kohärenz (5 Ebenen)",
      zeroOrphans: "0 WAISEN-TASKS",
      invariantsTitle: "Ebene 1: Invarianten",
      visionTitle: "Ebene 2: Makro-Vision",
      antiGoalsTitle: "Anti-Ziele",
      graphTitle: "Ebene 3 → Ebene 5 Kohärenz-Graph",
      addKr: "+ Key Result",
      addHabit: "+ Habit",
      habitsLabel: "Habits",
      blocksLabel: "Wochen-Blöcke",
      logsLabel: "Logs",
      antiGoalsLabel: "Anti-Ziele",
      reviewsLabel: "Reviews",
      patchesLabel: "Patches",
      target90dShort: "90T-Ziel",
      weeklyTargetShort: "Woche",
      yamlTitle: "Deklarative YAML-Spezifikation",
      yamlDryRun: "Dry-Run Validierung",
      yamlSave: "Validieren & Speichern",
      yamlValidMsg: "Gültige Spezifikation",
      revisionsTitle: "Spec-Revisionen",
      noRevisions: "Noch keine Revisionen gespeichert.",
      loadRevision: "In Editor laden",
      exportImportTitle: "Export & Import",
      exportJson: "JSON-Backup exportieren (v2.0)",
      exportYaml: "YAML herunterladen",
      importJsonLabel: "JSON / Legacy-Backup importieren (Ersetzt alle Daten)",
      importYamlLabel: "YAML-Spec importieren (Logs bleiben erhalten)",
      importPreview: "Vorschau",
      confirmReplaceAll: "Alle Nutzerdaten ersetzen & importieren",
      confirmReplaceAllWarning:
        "Achtung: Alle bestehenden Logs, Reviews und Patches werden durch dieses Backup ersetzt.",
      importSuccess: "Import erfolgreich durchgeführt.",
      invalidImportFile: "Ungültiges JSON-Backup-Format.",
    },
    review: {
      title: "Weekly Review & 70-%-Debugger",
      prevWeek: "Vorherige Woche",
      nextWeek: "Nächste Woche",
      currentWeek: "Aktuelle Woche",
      habitCol: "Habit",
      krCol: "Parent KR",
      actualTargetCol: "Ist / Soll",
      qualityCol: "Ausführungs-Qualität",
      rateCol: "Quote",
      mveHighWarn: "Hoher MVE-Anteil (> 50 %)",
      diagnosticsTitle: "70-%-Debugger (Pflicht bei Quote < 70 %)",
      diagnosticsRequiredHint:
        "Jedes Habit unter 70 % benötigt eine Ursache und einen konkreten System-Patch (min. 5 Zeichen).",
      rootCauseLabel: "Ursache",
      rootCauses: {
        FRICTION: "Friktion / Einstiegshürde",
        ENERGY_COLLISION: "Energie-Kollision",
        GOAL_CONFLICT: "Ziel-Konflikt / Überlastung",
      },
      systemPatchLabel: "System-Patch",
      systemPatchPlaceholder:
        "Konkrete Umgebungs- oder Zeitplan-Änderung (min. 5 Zeichen)...",
      systemPatchMinLen: "Mindestens 5 Zeichen erforderlich.",
      reflectionLabel: "Wochen-Reflexion & Erkenntnisse",
      reflectionPlaceholder:
        "Was hat funktioniert? Welche Erkenntnisse aus Fokus, Studium oder Training nimmst du mit?",
      recoveryLabel:
        "Geschützte Erholungszeit (Selfcare / Reset) eingeplant oder durchgeführt",
      recoveryDoneHint: "Eingeplant oder abgeschlossen — Schutzschild aktiv",
      recoveryPendingHint:
        "Noch offen — Erholungsfenster diese Woche einplanen",
      submitBtn: "Weekly Review speichern",
      savedBanner: "Weekly Review gespeichert.",
      patchLogTitle: "System-Patch-Lifecycle (OPEN → APPLIED → VERIFIED)",
      noPatches: "Noch keine System-Patches vorhanden.",
      weekCol: "Woche",
      causeCol: "Ursache",
      patchCol: "System-Patch",
      empiricalDeltaCol: "Folgewochen-Delta",
      statusCol: "Status",
      pendingNextWeek: "Folgewoche ausstehend",
      patchStatuses: {
        OPEN: "OPEN",
        APPLIED: "APPLIED",
        VERIFIED: "VERIFIED",
      },
      stepperLabel: "Review-Schritte",
      step1Title: "1. Überblick",
      step2Title: "2. 70-%-Diagnose",
      step3Title: "3. Reflexion & Abschluss",
      step4Title: "4. Wochen-Recap & Patches",
      nextStepBtn: "Weiter",
      prevStepBtn: "Zurück",
      editReviewBtn: "Review bearbeiten",
      jumpToDiagnosticsBtn: "Zur 70-%-Diagnose",
      jumpToWrapUpBtn: "Review abschließen",
      habitsBelow70Label: "Habits < 70 %",
      antiGoalBreachesLabel: "Anti-Ziel-Verstöße",
      allAbove70Title: "Alle Habits >= 70 %",
      allAbove70Desc:
        "Alle Habits liegen bei >= 70 % — keine 70-%-Diagnose erforderlich.",
      diagnosticsMissingWarning:
        "Bitte vervollständige zuerst alle Pflicht-Diagnosen für Habits unter 70 %.",
      preSaveSummaryTitle: "Zusammenfassung vor dem Speichern",
      recapTitle: "Wochen-Recap",
      recapSavedStatus: "Review gespeichert",
      recapNotSavedStatus: "Review noch nicht gespeichert",
      recapNotSavedDesc:
        "Für diese Woche liegt noch kein gespeichertes Review vor. Schließe Schritt 3 ab, um den Wochen-Recap zu sichern.",
      noReflectionHint: "Keine Reflexionsnotiz hinterlegt.",
      weekPatchesTitle: "System-Patches dieser Woche",
      recapRecoveryTitle: "Erholung & Schutzschild",
      skipHabitBtn: "Überspringen",
      unskipHabitBtn: "Übersprungen — Rückgängig",
      skippedBadge: "ÜBERSPRUNGEN",
      skipReasonLabel: "Grund (optional)",
      skipReasonPlaceholder: "z. B. Krankheit, Reise oder bewusste Pause...",
      skippedHabitsTitle: "Übersprungene Habits",
      skippedCountLabel: "Übersprungen",
      diagnosedCountLabel: "Diagnostiziert",
      reportsArchiveTitle: "Wochenberichte",
      reportsArchiveEmpty:
        "Noch keine abgeschlossenen Wochenberichte vorhanden.",
      reportMessageTitle: "Kompakter Wochenbericht",
      copyMessageBtn: "Nachricht kopieren",
      copiedMessageBtn: "Kopiert",
      exportPdfBtn: "Als PDF drucken / speichern",
      viewReportBtn: "Bericht anzeigen",
      hideReportBtn: "Ausblenden",
      loadingReport: "Wochenbericht wird geladen...",
      openWeekBtn: "Öffnen",
      activeAvgLabel: "Aktiver Schnitt (ohne übersprungene)",
      vsPrevWeek: "vs. Vorwoche",
      totalDurationLabel: "Log-Zeit gesamt",
      notesSectionTitle: "Notizen zu den geloggten Habits",
      noManualNotes: "Keine manuellen Habit-Notizen in dieser Woche.",
      breachesSectionTitle: "Anti-Ziel-Verstöße & Notizen",
      noBreachesSummary: "Keine Anti-Ziel-Verstöße in dieser Woche.",
      noBreachNote: "Keine Verstoß-Notiz hinterlegt",
      reportHeaderSubtitle: "Ausführlicher Wochenbericht",
      reportVisualChartTitle: "Habit-Umsetzung vs. 70-%-Schwelle",
      reportMatrixTitle: "Tagesmatrix & Ausführungsqualität",
      reportPatchesTitle: "System-Patches & Ausnahmen",
      reportGeneratedLabel: "Review eingereicht",
      statusSkipped: "ÜBERSPRUNGEN",
      statusPatched: "SYSTEM-PATCH",
      statusOnTrack: "IM ZIEL",
      reportCopyFailed:
        "Kopieren in die Zwischenablage fehlgeschlagen — bitte manuell markieren.",
      reportPrintFailed: "PDF-Druckansicht konnte nicht geöffnet werden.",
      reportMsgStrongTitle: "Stark (≥ 70 %)",
      reportMsgWeakTitle: "Verbesserungsbedarf (< 70 %)",
      reportMsgPatchPrefix: "Patch",
      reportMsgBreachesTitle: "Anti-Ziel-Verstöße",
      reportMsgBreachLabel: "Breaches",
      reportMsgReflectionTitle: "Reflexion",
      patchLogToggleLabel: "Patch-Verlauf",
    },
    modals: {
      blockAddTitle: "Wochenblock hinzufügen",
      blockEditTitle: "Wochenblock bearbeiten",
      blockTitleLabel: "Titel",
      dayLabel: "Wochentag",
      startLabel: "Startzeit",
      endLabel: "Endzeit",
      categoryLabel: "Kategorie",
      energyLabel: "Energie-Level",
      parentKrLabel: "Parent Key Result",
      habitAddTitle: "Atomares Habit hinzufügen",
      habitEditTitle: "Atomares Habit bearbeiten",
      habitNameLabel: "Name",
      habitTriggerLabel: "Trigger (Auslöser)",
      habitActionLabel: "Konkrete Aktion",
      habitDurationLabel: "Dauer (Minuten)",
      habitMveLabel: "Minimal Viable Execution (MVE)",
      habitWeeklyDaysLabel: "Wochen-Ziel (Tage 1–7)",
      habitFrictionLabel: "Friktions-Design",
      krAddTitle: "Key Result hinzufügen",
      krEditTitle: "Key Result bearbeiten",
      krIdLabel: "KR-ID",
      krTitleLabel: "Titel",
      krTarget90dLabel: "90-Tage-Ziel",
      krWeeklyTargetLabel: "Wochen-Ziel",
      krUnitLabel: "Einheit",
      deleteTitle: "Eintrag löschen?",
      deleteConfirmMsg:
        "Soll dieses Element dauerhaft aus der System-Spezifikation entfernt werden?",
      deleteBlockedLastKr:
        "Mindestens ein Key Result muss pro Objective erhalten bleiben.",
      deleteBlockedLastHabit:
        "Mindestens ein Habit muss in der Spezifikation erhalten bleiben.",
      deleteBlockedPrimaryInvariant:
        "Dieses Habit ist als primäre Invariante konfiguriert und kann nicht gelöscht werden.",
      deleteBlockedDependencies:
        "Löschen blockiert: Es existieren noch verknüpfte Elemente",
      calendarTitle: "Datum wählen",
      prevMonth: "Vorheriger Monat",
      nextMonth: "Nächster Monat",
      duplicateBlock: "Duplizieren",
      copySuffix: "(Kopie)",
      durationUnitShort: "Min",
      weeklyDaysUnitShort: "x",
      habitAdvancedToggle: "Erweitert (Habit-Design & Ziel — optional)",
      habitDurationOptionalToggle: "Dauer erfassen",
      antiGoalAddTitle: "Anti-Ziel hinzufügen",
      antiGoalEditTitle: "Anti-Ziel bearbeiten",
      antiGoalTargetLabel: "Grenze / Was vermeiden?",
      antiGoalRuleLabel: "Konkrete Regel (optional)",
      antiGoalRulePlaceholder: "z. B. Ab 22:00 Uhr kein Smartphone im Bett",
      primaryInvariantEditTitle: "Primäre Invariante bearbeiten",
      primaryInvariantSubtitle:
        "Wähle dein wichtigstes Habit und das wöchentliche Minimum — ganz ohne YAML.",
      primaryInvariantHabitLabel: "Verknüpftes Habit",
      primaryInvariantMinWeeklyLabel: "Wöchentliches Minimum",
      primaryInvariantMinWeeklyHint:
        "Wochenziel wird automatisch synchronisiert",
      primaryInvariantTargetPrefix: "Wochenziel",
      primaryInvariantCustomLabel: "Anzeigename (optional)",
      primaryInvariantCustomLabelPlaceholder: "z. B. Deep Work oder Sport",
      primaryInvariantRemoveBtn: "Deaktivieren",
      primaryInvariantConfigureBtn: "Festlegen",
      primaryInvariantEditAria: "Primäre Invariante bearbeiten",
      primaryInvariantNoHabitsHint:
        "Lege zuerst mindestens ein Habit an, um eine primäre Invariante zu wählen.",
      habitTemplatePickerToggle: "Ideen & Vorlagen nutzen",
      antiGoalTemplatePickerToggle: "Anti-Ziel-Ideen nutzen",
      templateAppliedHint:
        "Vorlage übernommen — alle Felder bleiben anpassbar.",
    },
    onboarding: {
      title: "In 30 Sekunden startklar",
      subtitle:
        "Wähle ein Starter-Paket oder mische Habits aus verschiedenen Lebensbereichen — jederzeit anpassbar.",
      starterPacksTitle: "Schnellstart-Pakete (optional)",
      browseCategoriesTitle: "Oder stöbere nach Lebensbereich",
      selectedHabitsTitle: "Deine Auswahl",
      sweetSpotBadge: "Empfohlen: 2–4 zum Start",
      tooManyHabitsWarn:
        "Tipp: Starte lieber mit 2–4 Habits — weitere kannst du jederzeit später ergänzen.",
      moreAntiGoalsBtn: "Mehr Ideen",
      fewerAntiGoalsBtn: "Weniger anzeigen",
      mvePrefix: "MVE",
      habitsStepTitle: "1. Welche Habits möchtest du verfolgen?",
      customHabitPlaceholder: "Eigenes Habit eingeben (z. B. Tagebuch)...",
      addCustomBtn: "Hinzufügen",
      antiGoalsStepTitle: "2. Anti-Ziele — Was vermeiden?",
      antiGoalsOptionalHint: "Optional",
      customAntiGoalPlaceholder: "Eigenes Anti-Ziel eingeben...",
      startTrackingBtn: "Tracking starten",
      skipForNowBtn: "Erstmal überspringen",
      atLeastOneHabitHint: "Bitte mindestens 1 Habit auswählen.",
      weeklyDaysShort: "x/Woche",
    },
  },
  en: {
    common: {
      loading: "Loading tracking data...",
      errorLoad: "Failed to load tracking data.",
      noSpecTitle: "No system specification found",
      noSpecDesc:
        "Save or import a valid YAML specification in the Coherence tab.",
      save: "Save",
      saving: "Saving...",
      cancel: "Cancel",
      edit: "Edit",
      delete: "Delete",
      close: "Close",
      todayBtn: "Today",
      notConfigured: "Not configured",
      none: "None",
    },
    kpi: {
      weeklyRate: "Weekly Rate",
      mveShareLabel: "MVE",
      fullLabel: "Full",
      primaryInvariant: "Primary Invariant",
      invariantMinPrefix: "Min.",
      openPatches: "Open Patches",
      dateNav: "Date",
    },
    today: {
      title: "Daily Execution",
      prevDay: "Previous day",
      nextDay: "Next day",
      openCalendar: "Open calendar",
      addHabit: "+ Habit",
      priorityPrefix: "P",
      streakDays: "d streak",
      targetPerWeek: "x/week",
      trigger: "Trigger",
      action: "Action",
      mve: "Minimal Version (MVE)",
      friction: "Friction Design",
      detailsToggle: "Details",
      noteDurationToggle: "Note / Duration",
      durationLabel: "Duration (minutes)",
      noteLabel: "Note",
      notePlaceholder: "Context, energy, or observation...",
      saveLog: "Save log with note",
      fullBtn: "Done",
      mveBtn: "Mini",
      missedBtn: "Missed",
      antiGoalsTitle: "Anti-Goals (Protect Boundaries)",
      antiGoalClean: "Clean",
      antiGoalBreach: "Breach",
      noHabits: "No habits defined.",
      habitOptions: "Habit options",
      antiGoalSwitchLabel: "Toggle anti-goal status",
      quickBarLabel: "Quick date bar",
      yesterdayBtn: "Yesterday",
      todayShort: "Today",
      yesterdayShort: "Yesterday",
      retroactiveBannerPrefix: "Retroactive logging",
      futureBannerPrefix: "Scheduled date",
      backToTodayBtn: "Back to Today",
      selectWeekdayStatus: "Select day status",
      antiGoalNoteLabel: "Breach note",
      antiGoalNotePlaceholder: "Record trigger or context for this breach...",
      saveBreachNote: "Save note",
      breachNoteSaved: "Saved",
      todayProgressLabel: "Today",
      allDoneBadge: "All done",
      addAntiGoal: "+ Anti-Goal",
      noAntiGoals: "No anti-goals active.",
      antiGoalOptions: "Anti-goal options",
      undoStatusHint: "Click again to undo",
      reviewNudgeTitle: "Last week's review is ready",
      reviewNudgeCta: "Start Review",
      reviewNudgeDismiss: "Dismiss",
    },
    week: {
      title: "Layer 4: Weekly Architecture",
      subtitle:
        "Drag to reschedule (15m snap) · Click block to edit · Click empty slot to add",
      addBlock: "+ Block",
      prevWeek: "Previous week",
      nextWeek: "Next week",
      currentWeek: "Current week",
      jumpToWeek: "Jump to week",
      scheduledLoad: "Scheduled",
      unlockPastDay: "Unlock past day",
      lockPastDay: "Lock past day",
      historicalUnlockedBanner:
        "Past week automatically unlocked — historical telemetry and weekly blocks editable",
      resizeHandle: "Resize block duration",
      advisoriesTitle: "Architecture Advisories (non-blocking)",
      advisoryUltradian:
        "Ultradian recovery gap (< 15m) between two HIGH-energy cognitive blocks",
      advisoryWeeklyLoad: "Scheduled weekly hours exceed configured budget",
      advisoryLateHigh:
        "Late HIGH-energy block starting at or after 21:00 (sleep risk)",
      errOverlap: "Time overlap with block",
      errLaw3:
        "Law 3 violation: HIGH-energy DEEP_WORK cannot start within 15m of HIGH-energy PHYSICAL.",
      errMinDuration: "Minimum block duration is 15 minutes.",
      categories: {
        DEEP_WORK: "Deep Work",
        ACADEMIC: "Academic",
        PHYSICAL: "Physical",
        LANGUAGE: "Language",
        RECOVERY: "Recovery",
      },
      energies: {
        HIGH: "High",
        MEDIUM: "Medium",
        LOW: "Low",
      },
      statusPlanned: "Orthogonality validated",
      clickToAdd: "Add block",
    },
    coherence: {
      title: "Vertical Coherence (5 Layers)",
      zeroOrphans: "0 ORPHAN TASKS",
      invariantsTitle: "Layer 1: Invariants",
      visionTitle: "Layer 2: Macro Vision",
      antiGoalsTitle: "Anti-Goals",
      graphTitle: "Layer 3 → Layer 5 Coherence Graph",
      addKr: "+ Key Result",
      addHabit: "+ Habit",
      habitsLabel: "Habits",
      blocksLabel: "Weekly Blocks",
      logsLabel: "Logs",
      antiGoalsLabel: "Anti-Goals",
      reviewsLabel: "Reviews",
      patchesLabel: "Patches",
      target90dShort: "90d Target",
      weeklyTargetShort: "Weekly",
      yamlTitle: "Declarative YAML Specification",
      yamlDryRun: "Dry-Run Validate",
      yamlSave: "Validate & Save",
      yamlValidMsg: "Specification valid",
      revisionsTitle: "Spec Revisions",
      noRevisions: "No revisions saved yet.",
      loadRevision: "Load into Editor",
      exportImportTitle: "Export & Import",
      exportJson: "Export JSON Backup (v2.0)",
      exportYaml: "Download YAML",
      importJsonLabel: "Import JSON / Legacy Backup (Replaces all data)",
      importYamlLabel: "Import YAML Spec (Preserves logs)",
      importPreview: "Preview",
      confirmReplaceAll: "Replace all user data & import",
      confirmReplaceAllWarning:
        "Warning: All existing logs, reviews, and patches will be replaced by this backup.",
      importSuccess: "Import completed successfully.",
      invalidImportFile: "Invalid JSON backup format.",
    },
    review: {
      title: "Weekly Review & 70% Debugger",
      prevWeek: "Previous week",
      nextWeek: "Next week",
      currentWeek: "Current week",
      habitCol: "Habit",
      krCol: "Parent KR",
      actualTargetCol: "Actual / Target",
      qualityCol: "Execution Quality",
      rateCol: "Rate",
      mveHighWarn: "High MVE share (> 50%)",
      diagnosticsTitle: "70% Debugger (Required when rate < 70%)",
      diagnosticsRequiredHint:
        "Every habit below 70% requires a root cause and a concrete system patch (min. 5 chars).",
      rootCauseLabel: "Root Cause",
      rootCauses: {
        FRICTION: "Friction / Activation Barrier",
        ENERGY_COLLISION: "Energy Collision",
        GOAL_CONFLICT: "Goal Conflict / Overload",
      },
      systemPatchLabel: "System Patch",
      systemPatchPlaceholder:
        "Concrete environment or schedule adjustment (min. 5 chars)...",
      systemPatchMinLen: "At least 5 characters required.",
      reflectionLabel: "Weekly Reflection & Insights",
      reflectionPlaceholder:
        "What worked well? What insights from deep work, study, or training stand out?",
      recoveryLabel:
        "Protected recovery / self-care time scheduled or completed",
      recoveryDoneHint: "Scheduled or completed — recovery shield active",
      recoveryPendingHint:
        "Not yet scheduled — protect a recovery window this week",
      submitBtn: "Save Weekly Review",
      savedBanner: "Weekly review saved.",
      patchLogTitle: "System Patch Lifecycle (OPEN → APPLIED → VERIFIED)",
      noPatches: "No system patches recorded yet.",
      weekCol: "Week",
      causeCol: "Root Cause",
      patchCol: "System Patch",
      empiricalDeltaCol: "Next-Week Delta",
      statusCol: "Status",
      pendingNextWeek: "Next week pending",
      patchStatuses: {
        OPEN: "OPEN",
        APPLIED: "APPLIED",
        VERIFIED: "VERIFIED",
      },
      stepperLabel: "Review steps",
      step1Title: "1. Overview",
      step2Title: "2. 70% Diagnostics",
      step3Title: "3. Reflection & Wrap-up",
      step4Title: "4. Weekly Recap & Patches",
      nextStepBtn: "Next",
      prevStepBtn: "Back",
      editReviewBtn: "Edit Review",
      jumpToDiagnosticsBtn: "Go to 70% Diagnostics",
      jumpToWrapUpBtn: "Complete Review",
      habitsBelow70Label: "Habits < 70%",
      antiGoalBreachesLabel: "Anti-Goal Breaches",
      allAbove70Title: "All habits >= 70%",
      allAbove70Desc: "All habits are >= 70% — no 70% diagnostics required.",
      diagnosticsMissingWarning:
        "Please complete all required diagnostics for habits below 70% first.",
      preSaveSummaryTitle: "Pre-save Summary",
      recapTitle: "Weekly Recap",
      recapSavedStatus: "Review saved",
      recapNotSavedStatus: "Review not yet saved",
      recapNotSavedDesc:
        "No saved review exists for this week yet. Complete Step 3 to save your weekly recap.",
      noReflectionHint: "No reflection note recorded.",
      weekPatchesTitle: "This week's system patches",
      recapRecoveryTitle: "Recovery & Shield",
      skipHabitBtn: "Skip habit",
      unskipHabitBtn: "Skipped — Undo",
      skippedBadge: "SKIPPED",
      skipReasonLabel: "Reason (optional)",
      skipReasonPlaceholder: "e.g. Illness, travel, or intentional pause...",
      skippedHabitsTitle: "Skipped Habits",
      skippedCountLabel: "Skipped",
      diagnosedCountLabel: "Diagnosed",
      reportsArchiveTitle: "Weekly Reports",
      reportsArchiveEmpty: "No completed weekly reviews available yet.",
      reportMessageTitle: "Compact Weekly Summary (Copyable Message)",
      copyMessageBtn: "Copy message",
      copiedMessageBtn: "Copied",
      exportPdfBtn: "Export / Print PDF",
      viewReportBtn: "View report",
      hideReportBtn: "Hide",
      loadingReport: "Generating weekly report...",
      openWeekBtn: "Open",
      activeAvgLabel: "Active avg (excl. skipped)",
      vsPrevWeek: "vs. prev week",
      totalDurationLabel: "Total logged time",
      notesSectionTitle: "Notes from Logged Habits",
      noManualNotes: "No manual habit notes recorded this week.",
      breachesSectionTitle: "Anti-Goal Breaches & Notes",
      noBreachesSummary: "Zero anti-goal breaches this week.",
      noBreachNote: "No breach note recorded",
      reportHeaderSubtitle: "Detailed Weekly Review Report",
      reportVisualChartTitle: "Habit Execution Rate vs. 70% Threshold",
      reportMatrixTitle: "7-Day Matrix & Execution Quality",
      reportPatchesTitle: "System Patches & Skipped Habits",
      reportGeneratedLabel: "Review submitted",
      statusSkipped: "SKIPPED",
      statusPatched: "PATCHED",
      statusOnTrack: "ON TRACK",
      reportCopyFailed: "Clipboard copy failed — please copy manually.",
      reportPrintFailed: "Unable to open PDF print view.",
      reportMsgStrongTitle: "Strong (≥ 70%)",
      reportMsgWeakTitle: "Needs Attention (< 70%)",
      reportMsgPatchPrefix: "Patch",
      reportMsgBreachesTitle: "Anti-Goal Breaches",
      reportMsgBreachLabel: "Breaches",
      reportMsgReflectionTitle: "Reflection",
      patchLogToggleLabel: "Patch History",
    },
    modals: {
      blockAddTitle: "Add Weekly Block",
      blockEditTitle: "Edit Weekly Block",
      blockTitleLabel: "Title",
      dayLabel: "Day of Week",
      startLabel: "Start Time",
      endLabel: "End Time",
      categoryLabel: "Category",
      energyLabel: "Energy Level",
      parentKrLabel: "Parent Key Result",
      habitAddTitle: "Add Atomic Habit",
      habitEditTitle: "Edit Atomic Habit",
      habitNameLabel: "Name",
      habitTriggerLabel: "Trigger",
      habitActionLabel: "Action",
      habitDurationLabel: "Duration (minutes)",
      habitMveLabel: "Minimal Viable Execution (MVE)",
      habitWeeklyDaysLabel: "Weekly Target (days 1–7)",
      habitFrictionLabel: "Friction Design",
      krAddTitle: "Add Key Result",
      krEditTitle: "Edit Key Result",
      krIdLabel: "KR ID",
      krTitleLabel: "Title",
      krTarget90dLabel: "90-Day Target",
      krWeeklyTargetLabel: "Weekly Target",
      krUnitLabel: "Unit",
      deleteTitle: "Delete item?",
      deleteConfirmMsg:
        "Permanently remove this item from your system specification?",
      deleteBlockedLastKr:
        "At least one Key Result must remain in each Objective.",
      deleteBlockedLastHabit:
        "At least one Atomic Habit must remain in the specification.",
      deleteBlockedPrimaryInvariant:
        "This habit is configured as the primary invariant and cannot be deleted.",
      deleteBlockedDependencies:
        "Delete blocked: dependent items still reference this element",
      calendarTitle: "Select Date",
      prevMonth: "Previous month",
      nextMonth: "Next month",
      duplicateBlock: "Duplicate",
      copySuffix: "(Copy)",
      durationUnitShort: "min",
      weeklyDaysUnitShort: "x",
      habitAdvancedToggle: "Advanced (Habit Design & Goal — optional)",
      habitDurationOptionalToggle: "Track duration",
      antiGoalAddTitle: "Add Anti-Goal",
      antiGoalEditTitle: "Edit Anti-Goal",
      antiGoalTargetLabel: "Boundary / What to avoid?",
      antiGoalRuleLabel: "Concrete rule (optional)",
      antiGoalRulePlaceholder: "e.g. No phone in bed after 22:00",
      primaryInvariantEditTitle: "Edit Primary Invariant",
      primaryInvariantSubtitle:
        "Pick your most important habit and its weekly minimum — no YAML needed.",
      primaryInvariantHabitLabel: "Linked habit",
      primaryInvariantMinWeeklyLabel: "Weekly minimum",
      primaryInvariantMinWeeklyHint: "Weekly target syncs automatically",
      primaryInvariantTargetPrefix: "Weekly target",
      primaryInvariantCustomLabel: "Display label (optional)",
      primaryInvariantCustomLabelPlaceholder: "e.g. Deep Work or Workout",
      primaryInvariantRemoveBtn: "Disable",
      primaryInvariantConfigureBtn: "Configure",
      primaryInvariantEditAria: "Edit primary invariant",
      primaryInvariantNoHabitsHint:
        "Create at least one habit first to configure a primary invariant.",
      habitTemplatePickerToggle: "Browse ideas & templates",
      antiGoalTemplatePickerToggle: "Browse anti-goal ideas",
      templateAppliedHint:
        "Template applied — feel free to customize any field.",
    },
    onboarding: {
      title: "Ready in 30 seconds",
      subtitle:
        "Pick a starter pack or mix habits across life areas — everything stays customizable.",
      starterPacksTitle: "Quick-start packs (optional)",
      browseCategoriesTitle: "Or browse by life area",
      selectedHabitsTitle: "Your selection",
      sweetSpotBadge: "Recommended: 2–4 to start",
      tooManyHabitsWarn:
        "Tip: Starting with 2–4 habits works best — you can always add more later.",
      moreAntiGoalsBtn: "More ideas",
      fewerAntiGoalsBtn: "Show fewer",
      mvePrefix: "MVE",
      habitsStepTitle: "1. Choose your habits",
      customHabitPlaceholder: "Add custom habit (e.g. Journal)...",
      addCustomBtn: "Add",
      antiGoalsStepTitle: "2. Anti-Goals — What to avoid?",
      antiGoalsOptionalHint: "Optional",
      customAntiGoalPlaceholder: "Add custom boundary...",
      startTrackingBtn: "Start Tracking",
      skipForNowBtn: "Skip for now",
      atLeastOneHabitHint: "Select at least 1 habit to get started.",
      weeklyDaysShort: "x/week",
    },
  },
  es: {
    common: {
      loading: "Cargando datos de seguimiento...",
      errorLoad: "No se pudieron cargar los datos.",
      noSpecTitle: "No se encontró especificación del sistema",
      noSpecDesc:
        "Guarda o importa una especificación YAML válida en la pestaña Coherencia.",
      save: "Guardar",
      saving: "Guardando...",
      cancel: "Cancelar",
      edit: "Editar",
      delete: "Eliminar",
      close: "Cerrar",
      todayBtn: "Hoy",
      notConfigured: "No configurado",
      none: "Ninguno",
    },
    kpi: {
      weeklyRate: "Tasa Semanal",
      mveShareLabel: "MVE",
      fullLabel: "Completo",
      primaryInvariant: "Invariante Principal",
      invariantMinPrefix: "Mín.",
      openPatches: "Parches Abiertos",
      dateNav: "Fecha",
    },
    today: {
      title: "Ejecución Diaria",
      prevDay: "Día anterior",
      nextDay: "Día siguiente",
      openCalendar: "Abrir calendario",
      addHabit: "+ Hábito",
      priorityPrefix: "P",
      streakDays: "d racha",
      targetPerWeek: "x/semana",
      trigger: "Disparador",
      action: "Acción",
      mve: "Versión Mínima (MVE)",
      friction: "Diseño de Fricción",
      detailsToggle: "Detalles",
      noteDurationToggle: "Nota / Duración",
      durationLabel: "Duración (minutos)",
      noteLabel: "Nota",
      notePlaceholder: "Contexto, energía u observación...",
      saveLog: "Guardar registro con nota",
      fullBtn: "Hecho",
      mveBtn: "Mini",
      missedBtn: "Fallado",
      antiGoalsTitle: "Anti-Objetivos (Proteger Límites)",
      antiGoalClean: "Limpio",
      antiGoalBreach: "Infracción",
      noHabits: "No hay hábitos definidos.",
      habitOptions: "Opciones del hábito",
      antiGoalSwitchLabel: "Cambiar estado del anti-objetivo",
      quickBarLabel: "Barra rápida de fecha",
      yesterdayBtn: "Ayer",
      todayShort: "Hoy",
      yesterdayShort: "Ayer",
      retroactiveBannerPrefix: "Registro retroactivo",
      futureBannerPrefix: "Fecha programada",
      backToTodayBtn: "Volver a Hoy",
      selectWeekdayStatus: "Seleccionar estado del día",
      antiGoalNoteLabel: "Nota de infracción",
      antiGoalNotePlaceholder: "Anota el detonante o contexto...",
      saveBreachNote: "Guardar nota",
      breachNoteSaved: "Guardado",
      todayProgressLabel: "Hoy",
      allDoneBadge: "Todo hecho",
      addAntiGoal: "+ Anti-Objetivo",
      noAntiGoals: "Sin anti-objetivos activos.",
      antiGoalOptions: "Opciones",
      undoStatusHint: "Pulsa de nuevo para deshacer",
      reviewNudgeTitle: "Revisión de la semana pasada lista",
      reviewNudgeCta: "Iniciar revisión",
      reviewNudgeDismiss: "Ocultar",
    },
    week: {
      title: "Nivel 4: Arquitectura Semanal",
      subtitle:
        "Arrastra para mover (15m) · Clic en bloque para editar · Clic en espacio para añadir",
      addBlock: "+ Bloque",
      prevWeek: "Semana anterior",
      nextWeek: "Semana siguiente",
      currentWeek: "Semana actual",
      jumpToWeek: "Ir a la semana",
      scheduledLoad: "Carga",
      unlockPastDay: "Desbloquear día pasado",
      lockPastDay: "Bloquear día pasado",
      historicalUnlockedBanner:
        "Semana pasada desbloqueada automáticamente — telemetría histórica y bloques editables",
      resizeHandle: "Ajustar duración del bloque",
      advisoriesTitle: "Avisos de Arquitectura (no bloqueantes)",
      advisoryUltradian:
        "Pausa ultradiana (< 15m) entre dos bloques cognitivos de energía ALTA",
      advisoryWeeklyLoad:
        "Las horas semanales programadas superan el presupuesto",
      advisoryLateHigh:
        "Bloque de energía ALTA a partir de las 21:00 (riesgo de sueño)",
      errOverlap: "Solapamiento con bloque",
      errLaw3:
        "Violación de Ley 3: DEEP_WORK (ALTA) no puede iniciar en < 15m tras PHYSICAL (ALTA).",
      errMinDuration: "La duración mínima del bloque es de 15 minutos.",
      categories: {
        DEEP_WORK: "Deep Work",
        ACADEMIC: "Académico",
        PHYSICAL: "Físico",
        LANGUAGE: "Idioma",
        RECOVERY: "Recuperación",
      },
      energies: {
        HIGH: "Alta",
        MEDIUM: "Media",
        LOW: "Baja",
      },
      statusPlanned: "Ortogonalidad validada",
      clickToAdd: "Añadir bloque",
    },
    coherence: {
      title: "Coherencia Vertical (5 Niveles)",
      zeroOrphans: "0 TAREAS HUÉRFANAS",
      invariantsTitle: "Nivel 1: Invariantes",
      visionTitle: "Nivel 2: Macro-Visión",
      antiGoalsTitle: "Anti-Objetivos",
      graphTitle: "Grafo de Coherencia Nivel 3 → Nivel 5",
      addKr: "+ Resultado Clave",
      addHabit: "+ Hábito",
      habitsLabel: "Hábitos",
      blocksLabel: "Bloques Semanales",
      logsLabel: "Registros",
      antiGoalsLabel: "Anti-Objetivos",
      reviewsLabel: "Revisiones",
      patchesLabel: "Parches",
      target90dShort: "Meta 90d",
      weeklyTargetShort: "Semanal",
      yamlTitle: "Especificación YAML Declarativa",
      yamlDryRun: "Validar (Dry-Run)",
      yamlSave: "Validar y Guardar",
      yamlValidMsg: "Especificación válida",
      revisionsTitle: "Revisiones de Spec",
      noRevisions: "Aún no hay revisiones guardadas.",
      loadRevision: "Cargar en Editor",
      exportImportTitle: "Exportar e Importar",
      exportJson: "Exportar Backup JSON (v2.0)",
      exportYaml: "Descargar YAML",
      importJsonLabel: "Importar Backup JSON / Legacy (Reemplaza todo)",
      importYamlLabel: "Importar Spec YAML (Conserva registros)",
      importPreview: "Vista previa",
      confirmReplaceAll: "Reemplazar todos los datos e importar",
      confirmReplaceAllWarning:
        "Atención: Todos los registros, revisiones y parches actuales serán reemplazados.",
      importSuccess: "Importación completada con éxito.",
      invalidImportFile: "Formato de archivo JSON inválido.",
    },
    review: {
      title: "Revisión Semanal y Depurador 70%",
      prevWeek: "Semana anterior",
      nextWeek: "Semana siguiente",
      currentWeek: "Semana actual",
      habitCol: "Hábito",
      krCol: "KR Padre",
      actualTargetCol: "Real / Meta",
      qualityCol: "Calidad de Ejecución",
      rateCol: "Tasa",
      mveHighWarn: "Alta proporción MVE (> 50%)",
      diagnosticsTitle: "Depurador 70% (Obligatorio si tasa < 70%)",
      diagnosticsRequiredHint:
        "Cada hábito por debajo del 70% requiere una causa raíz y un parche de sistema (mín. 5 caracteres).",
      rootCauseLabel: "Causa Raíz",
      rootCauses: {
        FRICTION: "Fricción / Barrera de inicio",
        ENERGY_COLLISION: "Colisión de Energía",
        GOAL_CONFLICT: "Conflicto de Objetivos / Sobrecarga",
      },
      systemPatchLabel: "Parche del Sistema",
      systemPatchPlaceholder:
        "Ajuste concreto de entorno o calendario (mín. 5 caracteres)...",
      systemPatchMinLen: "Se requieren al menos 5 caracteres.",
      reflectionLabel: "Reflexión Semanal y Aprendizajes",
      reflectionPlaceholder:
        "¿Qué funcionó bien? ¿Qué ideas o aprendizajes destacan?",
      recoveryLabel:
        "Tiempo protegido de recuperación / autocuidado planificado o completado",
      recoveryDoneHint:
        "Planificado o completado — escudo de recuperación activo",
      recoveryPendingHint:
        "Pendiente — protege una ventana de recuperación esta semana",
      submitBtn: "Guardar Revisión Semanal",
      savedBanner: "Revisión semanal guardada.",
      patchLogTitle: "Ciclo de Parches (OPEN → APPLIED → VERIFIED)",
      noPatches: "Aún no hay parches registrados.",
      weekCol: "Semana",
      causeCol: "Causa",
      patchCol: "Parche del Sistema",
      empiricalDeltaCol: "Delta Sem. Siguiente",
      statusCol: "Estado",
      pendingNextWeek: "Pendiente semana siguiente",
      patchStatuses: {
        OPEN: "OPEN",
        APPLIED: "APPLIED",
        VERIFIED: "VERIFIED",
      },
      stepperLabel: "Pasos de revisión",
      step1Title: "1. Resumen",
      step2Title: "2. 70% Diagnóstico",
      step3Title: "3. Reflexión y Cierre",
      step4Title: "4. Recap Semanal y Parches",
      nextStepBtn: "Siguiente",
      prevStepBtn: "Atrás",
      editReviewBtn: "Editar Revisión",
      jumpToDiagnosticsBtn: "Ir a 70% Diagnóstico",
      jumpToWrapUpBtn: "Completar Revisión",
      habitsBelow70Label: "Hábitos < 70%",
      antiGoalBreachesLabel: "Infracciones Anti-Obj.",
      allAbove70Title: "Todos los hábitos >= 70%",
      allAbove70Desc:
        "Todos los hábitos están >= 70% — no se requiere diagnóstico.",
      diagnosticsMissingWarning:
        "Completa primero todos los diagnósticos obligatorios para hábitos < 70%.",
      preSaveSummaryTitle: "Resumen antes de guardar",
      recapTitle: "Recap Semanal",
      recapSavedStatus: "Revisión guardada",
      recapNotSavedStatus: "Revisión aún pendiente",
      recapNotSavedDesc:
        "Aún no hay una revisión guardada para esta semana. Completa el Paso 3 para guardar el recap.",
      noReflectionHint: "Sin nota de reflexión registrada.",
      weekPatchesTitle: "Parches del sistema de esta semana",
      recapRecoveryTitle: "Recuperación y Escudo",
      skipHabitBtn: "Omitir hábito",
      unskipHabitBtn: "Omitido — Deshacer",
      skippedBadge: "OMITIDO",
      skipReasonLabel: "Motivo (opcional)",
      skipReasonPlaceholder: "ej. Enfermedad, viaje o pausa consciente...",
      skippedHabitsTitle: "Hábitos Omitidos",
      skippedCountLabel: "Omitidos",
      diagnosedCountLabel: "Diagnosticados",
      reportsArchiveTitle: "Informes Semanales",
      reportsArchiveEmpty: "Aún no hay informes semanales completados.",
      reportMessageTitle: "Resumen Semanal Compacto (Mensaje Copiable)",
      copyMessageBtn: "Copiar mensaje",
      copiedMessageBtn: "Copiado",
      exportPdfBtn: "Exportar / Imprimir PDF",
      viewReportBtn: "Ver informe",
      hideReportBtn: "Ocultar",
      loadingReport: "Generando informe semanal...",
      openWeekBtn: "Abrir",
      activeAvgLabel: "Promedio activo (sin omitidos)",
      vsPrevWeek: "vs. sem. anterior",
      totalDurationLabel: "Tiempo total registrado",
      notesSectionTitle: "Notas de Hábitos Registrados",
      noManualNotes: "Sin notas manuales de hábitos esta semana.",
      breachesSectionTitle: "Infracciones de Anti-Objetivos y Notas",
      noBreachesSummary: "Sin infracciones de anti-objetivos esta semana.",
      noBreachNote: "Sin nota de infracción registrada",
      reportHeaderSubtitle: "Informe Semanal Detallado",
      reportVisualChartTitle: "Tasa de Hábitos vs. Umbral del 70%",
      reportMatrixTitle: "Matriz Semanal y Calidad",
      reportPatchesTitle: "Parches del Sistema y Hábitos Omitidos",
      reportGeneratedLabel: "Revisión enviada",
      statusSkipped: "OMITIDO",
      statusPatched: "PARCHE",
      statusOnTrack: "EN META",
      reportCopyFailed:
        "No se pudo copiar al portapapeles — copia el texto manualmente.",
      reportPrintFailed: "No se pudo abrir la vista de impresión PDF.",
      reportMsgStrongTitle: "Bien (≥ 70 %)",
      reportMsgWeakTitle: "A mejorar (< 70 %)",
      reportMsgPatchPrefix: "Parche",
      reportMsgBreachesTitle: "Infracciones de Anti-Objetivos",
      reportMsgBreachLabel: "Infracciones",
      reportMsgReflectionTitle: "Reflexión",
      patchLogToggleLabel: "Historial de parches",
    },
    modals: {
      blockAddTitle: "Añadir Bloque Semanal",
      blockEditTitle: "Editar Bloque Semanal",
      blockTitleLabel: "Título",
      dayLabel: "Día de la Semana",
      startLabel: "Hora de Inicio",
      endLabel: "Hora de Fin",
      categoryLabel: "Categoría",
      energyLabel: "Nivel de Energía",
      parentKrLabel: "Resultado Clave Padre",
      habitAddTitle: "Añadir Hábito Atómico",
      habitEditTitle: "Editar Hábito Atómico",
      habitNameLabel: "Nombre",
      habitTriggerLabel: "Disparador",
      habitActionLabel: "Acción",
      habitDurationLabel: "Duración (minutos)",
      habitMveLabel: "Ejecución Mínima Viable (MVE)",
      habitWeeklyDaysLabel: "Meta Semanal (días 1–7)",
      habitFrictionLabel: "Diseño de Fricción",
      krAddTitle: "Añadir Resultado Clave",
      krEditTitle: "Editar Resultado Clave",
      krIdLabel: "ID de KR",
      krTitleLabel: "Título",
      krTarget90dLabel: "Meta 90 Días",
      krWeeklyTargetLabel: "Meta Semanal",
      krUnitLabel: "Unidad",
      deleteTitle: "¿Eliminar elemento?",
      deleteConfirmMsg:
        "¿Eliminar permanentemente este elemento de la especificación del sistema?",
      deleteBlockedLastKr:
        "Debe permanecer al menos un Resultado Clave por Objetivo.",
      deleteBlockedLastHabit:
        "Debe permanecer al menos un Hábito Atómico en la especificación.",
      deleteBlockedPrimaryInvariant:
        "Este hábito es la invariante principal y no puede eliminarse.",
      deleteBlockedDependencies:
        "Eliminación bloqueada: aún hay elementos vinculados",
      calendarTitle: "Seleccionar Fecha",
      prevMonth: "Mes anterior",
      nextMonth: "Mes siguiente",
      duplicateBlock: "Duplicar",
      copySuffix: "(Copia)",
      durationUnitShort: "min",
      weeklyDaysUnitShort: "x",
      habitAdvancedToggle: "Avanzado (Diseño del hábito y meta — opcional)",
      habitDurationOptionalToggle: "Registrar duración",
      antiGoalAddTitle: "Añadir Anti-Objetivo",
      antiGoalEditTitle: "Editar Anti-Objetivo",
      antiGoalTargetLabel: "Límite / ¿Qué evitar?",
      antiGoalRuleLabel: "Regla concreta (opcional)",
      antiGoalRulePlaceholder: "ej. Sin móvil en la cama después de las 22:00",
      primaryInvariantEditTitle: "Editar Invariante Primaria",
      primaryInvariantSubtitle:
        "Elige tu hábito más importante y su mínimo semanal — sin YAML.",
      primaryInvariantHabitLabel: "Hábito vinculado",
      primaryInvariantMinWeeklyLabel: "Mínimo semanal",
      primaryInvariantMinWeeklyHint:
        "La meta semanal se sincroniza automáticamente",
      primaryInvariantTargetPrefix: "Meta semanal",
      primaryInvariantCustomLabel: "Etiqueta (opcional)",
      primaryInvariantCustomLabelPlaceholder: "ej. Deep Work o Entrenamiento",
      primaryInvariantRemoveBtn: "Desactivar",
      primaryInvariantConfigureBtn: "Configurar",
      primaryInvariantEditAria: "Editar invariante primaria",
      primaryInvariantNoHabitsHint:
        "Crea primero al menos un hábito para configurar una invariante primaria.",
      habitTemplatePickerToggle: "Explorar ideas y plantillas",
      antiGoalTemplatePickerToggle: "Explorar ideas de anti-objetivos",
      templateAppliedHint:
        "Plantilla aplicada — puedes editar cualquier campo.",
    },
    onboarding: {
      title: "Listo en 30 segundos",
      subtitle:
        "Elige un pack inicial o combina hábitos de varias áreas — todo es editable después.",
      starterPacksTitle: "Packs de inicio rápido (opcional)",
      browseCategoriesTitle: "O explora por área de vida",
      selectedHabitsTitle: "Tu selección",
      sweetSpotBadge: "Recomendado: 2–4 al empezar",
      tooManyHabitsWarn:
        "Consejo: Mejor empezar con 2–4 hábitos — siempre podrás añadir más después.",
      moreAntiGoalsBtn: "Más ideas",
      fewerAntiGoalsBtn: "Ver menos",
      mvePrefix: "MVE",
      habitsStepTitle: "1. Elige tus hábitos",
      customHabitPlaceholder: "Añadir hábito propio (ej. Diario)...",
      addCustomBtn: "Añadir",
      antiGoalsStepTitle: "2. Anti-Objetivos — ¿Qué evitar?",
      antiGoalsOptionalHint: "Opcional",
      customAntiGoalPlaceholder: "Añadir límite propio...",
      startTrackingBtn: "Empezar a registrar",
      skipForNowBtn: "Omitir por ahora",
      atLeastOneHabitHint: "Elige al menos 1 hábito para empezar.",
      weeklyDaysShort: "x/sem",
    },
  },
};

export function getTrackingCopy(locale: Locale = "en"): TrackingCopy {
  return TRACKING_DICT[locale];
}

export function useTrackingI18n(): {
  locale: Locale;
  localeTag: string;
  t: TrackingCopy;
  dayLabels: readonly string[];
  fullDayNames: readonly string[];
} {
  const { data: user } = useAuthMe();
  const locale: Locale = user?.locale ?? "en";
  return {
    locale,
    localeTag: LOCALE_TAGS[locale],
    t: TRACKING_DICT[locale],
    dayLabels: DAY_LABELS[locale],
    fullDayNames: FULL_DAY_NAMES[locale],
  };
}
